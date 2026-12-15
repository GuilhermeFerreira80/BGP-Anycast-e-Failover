#!/usr/bin/env bash
# I3-1: Orquestração da Camada 1 para o ambiente integrado (Fase 3)
# Uso: ./scripts/rede/integracao_rede.sh {up|down|bfd-on|bfd-off|hc-on|hc-off|status}

set -euo pipefail
export MSYS_NO_PATHCONV=1

COMPOSE_INT="gns3/docker-compose.integrado.yml"
COMPOSE_ISO="gns3/docker-compose.yml"

vtysh_exec() {
  local router="$1"; shift
  local args=()
  for c in "$@"; do
    args+=(-c "$c")
  done
  docker exec "$router" vtysh "${args[@]}" >/dev/null 2>&1 || true
}

cmd_up() {
  # Desliga eventual stack isolado da Fase 1/2 para evitar colisão de nomes/sub-redes
  docker compose -f "$COMPOSE_ISO" down >/dev/null 2>&1 || true
  docker compose -f "$COMPOSE_INT" up -d --build

  echo "A aguardar convergência eBGP (192.168.100.0/24 com 2 caminhos em frr-tier1)..."
  for _ in $(seq 1 30); do
    if docker exec frr-tier1 vtysh -c "show bgp ipv4 unicast 192.168.100.0/24" 2>/dev/null | grep -q "Paths: (2 available"; then
      echo "Camada 1 integrada pronta! Redes criadas: grp04-zona-a (172.16.1.0/24) e grp04-zona-b (172.16.2.0/24)."
      return 0
    fi
    sleep 1
  done
  echo "Aviso: BGP ainda não convergiu totalmente após 30s." >&2
  return 1
}

cmd_bfd_on() {
  for pair in "frr-isp-a:65001:10.1.1.2" "frr-edge-a:65101:10.1.1.1" "frr-isp-b:65002:10.2.1.2" "frr-edge-b:65102:10.2.1.1"; do
    IFS=: read -r rtr asn peer <<< "$pair"
    vtysh_exec "$rtr" \
      "configure terminal" \
      "bfd" "profile fast" "transmit-interval 300" "receive-interval 300" "detect-multiplier 3" "exit" "exit" \
      "router bgp $asn" "neighbor $peer bfd profile fast"
  done
  echo "BFD (300ms x 3) ativado nos pares ISP-A<->Edge-A e ISP-B<->Edge-B."
}

cmd_bfd_off() {
  for pair in "frr-isp-a:65001:10.1.1.2" "frr-edge-a:65101:10.1.1.1" "frr-isp-b:65002:10.2.1.2" "frr-edge-b:65102:10.2.1.1"; do
    IFS=: read -r rtr asn peer <<< "$pair"
    vtysh_exec "$rtr" "configure terminal" "router bgp $asn" "no neighbor $peer bfd"
  done
  echo "BFD desativado nos pares Edge."
}

cmd_hc_on() {
  local script_dir
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  for z in a b; do
    local pidfile="/tmp/grp04-hc-${z}.pid"
    local logfile="/tmp/grp04-hc-${z}.log"
    if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
      echo "Healthcheck BGP Zona ${z^^} já está ativo (PID $(cat "$pidfile"))."
    else
      nohup bash "$script_dir/healthcheck_bgp.sh" "$z" 1 3 2 >"$logfile" 2>&1 &
      echo $! >"$pidfile"
      echo "Healthcheck BGP Zona ${z^^} ativado (PID $!, log: $logfile)."
    fi
  done
}

cmd_hc_off() {
  for z in a b; do
    local pidfile="/tmp/grp04-hc-${z}.pid"
    if [ -f "$pidfile" ]; then
      local pid
      pid="$(cat "$pidfile")"
      kill "$pid" 2>/dev/null || true
      rm -f "$pidfile"
      echo "Healthcheck BGP Zona ${z^^} parado (PID $pid)."
    fi
  done
}

cmd_status() {
  echo "=== Contentores da Camada 1 ==="
  docker compose -f "$COMPOSE_INT" ps --format "table {{.Name}}\t{{.Status}}"
  echo "=== BGP Tier-1 ==="
  docker exec frr-tier1 vtysh -c "show bgp summary" 2>/dev/null | grep -E "Neighbor|10\.0\."
  echo "=== BFD Peers (ISP-A) ==="
  docker exec frr-isp-a vtysh -c "show bfd peers brief" 2>/dev/null || true
  echo "=== Redes das Zonas (prontas para edge/ e app/) ==="
  docker network ls --filter "name=grp04-zona" --format "table {{.Name}}\t{{.Driver}}"
  echo "=== Proxies Edge detetados ==="
  for z in "1:edge-a" "2:edge-b"; do
    IFS=: read -r num name <<< "$z"
    code=$(docker exec "frr-edge-${name#edge-}" sh -c "wget -q -S -T 1 -O /dev/null http://172.16.${num}.10/health 2>&1 | awk '/^  HTTP\\//{c=\$2} END{print (c?c:\"offline\")}'" 2>/dev/null || echo "offline")
    echo "  $name (172.16.${num}.10/health): $code"
  done
  echo "=== Healthcheck BGP (hc-on/hc-off) ==="
  for z in a b; do
    local pidfile="/tmp/grp04-hc-${z}.pid"
    if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
      echo "  Zona ${z^^}: ATIVO (PID $(cat "$pidfile"), log: /tmp/grp04-hc-${z}.log)"
    else
      echo "  Zona ${z^^}: inativo (ativar com: $0 hc-on)"
    fi
  done
}

cmd_down() {
  cmd_hc_off
  docker compose -f "$COMPOSE_INT" down
}

case "${1:-}" in
  up) cmd_up ;;
  down) cmd_down ;;
  bfd-on) cmd_bfd_on ;;
  bfd-off) cmd_bfd_off ;;
  hc-on) cmd_hc_on ;;
  hc-off) cmd_hc_off ;;
  status) cmd_status ;;
  *)
    echo "Uso: $0 {up|down|bfd-on|bfd-off|hc-on|hc-off|status}" >&2
    exit 1
    ;;
esac
