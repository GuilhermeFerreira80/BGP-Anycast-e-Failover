#!/usr/bin/env bash
#---------------------------------------------------------------------
# Validação da Fase 3 (I3-2) — Camada 2 Edge no stack integrado
# Responsável: Rodrigo Andrade (branch rodrigo)
#
# Valida em edge-a e edge-b:
#   1. VIP anycast 192.168.100.1/32 configurado na interface lo
#   2. Rota por omissão via 172.16.1.1 (frr-edge-a) / 172.16.2.1 (frr-edge-b)
#   3. GET http://192.168.100.1/health (200 OK se apps reais UP + X-Edge-Node)
#   4. GET /static/teste.txt (X-Cache-Status: MISS -> HIT)
#   5. GET /api/whoami (BYPASS, SERVERID, X-App-Node real e stickiness 5/5)
#   6. Se client-a/client-b existirem, valida acesso ponta a ponta ao VIP 192.168.100.1
#
# Uso:
#   bash scripts/edge/test_integracao_edge.sh [--only-network]
#---------------------------------------------------------------------
set -euo pipefail
export MSYS_NO_PATHCONV=1

ONLY_NETWORK=false
if [[ "${1:-}" == "--only-network" ]]; then
  ONLY_NETWORK=true
fi

PASS=0
FAIL=0

ok()   { echo "  [PASS] $1"; PASS=$((PASS + 1)); }
fail() { echo "  [FAIL] $1"; FAIL=$((FAIL + 1)); }

check_edge_net() {
  local ctr="$1"
  local expected_gw="$2"

  echo ""
  echo "[Rede] ${ctr}: VIP anycast na lo + rota via ${expected_gw}"
  if docker exec "$ctr" ip -4 addr show dev lo | grep -q "192.168.100.1/32"; then
    ok "${ctr}: VIP 192.168.100.1/32 ativo na interface lo"
  else
    fail "${ctr}: VIP 192.168.100.1/32 ausente na interface lo"
  fi

  local def_route
  def_route="$(docker exec "$ctr" ip route show default | head -n 1)"
  if [[ "$def_route" == *"via ${expected_gw}"* ]]; then
    ok "${ctr}: rota por omissão OK (${def_route})"
  else
    fail "${ctr}: rota por omissão inesperada ('${def_route}', esperado via ${expected_gw})"
  fi
}

check_edge_http_local() {
  local ctr="$1"
  local expected_edge="$2"
  local run_id
  run_id="$(date +%s)"

  echo ""
  echo "[HTTP via VIP 192.168.100.1] Dentro de ${ctr}"

  # /health
  local h_hdr h_code h_edge
  h_hdr="$(docker exec "$ctr" curl -sS -D - -o /dev/null --max-time 4 http://192.168.100.1/health)"
  h_code="$(printf '%s\n' "$h_hdr" | awk 'NR==1 {print $2}' | tr -d '\r')"
  h_edge="$(printf '%s\n' "$h_hdr" | grep -i '^x-edge-node:' | tail -n1 | cut -d':' -f2- | tr -d '\r ')"

  if [[ "$h_code" == "200" && "$h_edge" == "$expected_edge" ]]; then
    ok "${ctr}: GET /health -> 200 OK (X-Edge-Node=${h_edge})"
  else
    fail "${ctr}: GET /health -> HTTP ${h_code}, X-Edge-Node='${h_edge}' (esperado 200 / ${expected_edge})"
  fi

  # /static/teste.txt MISS -> HIT
  local s1 s2
  s1="$(docker exec "$ctr" curl -sS -D - -o /dev/null --max-time 4 "http://192.168.100.1/static/teste.txt?i32=${run_id}" | grep -i '^x-cache-status:' | tail -n1 | cut -d':' -f2- | tr -d '\r ')"
  s2="$(docker exec "$ctr" curl -sS -D - -o /dev/null --max-time 4 "http://192.168.100.1/static/teste.txt?i32=${run_id}" | grep -i '^x-cache-status:' | tail -n1 | cut -d':' -f2- | tr -d '\r ')"

  if [[ "$s1" == "MISS" && "$s2" == "HIT" ]]; then
    ok "${ctr}: /static/teste.txt transitou MISS -> HIT"
  else
    fail "${ctr}: /static/teste.txt devolveu '${s1}' -> '${s2}' (esperado MISS -> HIT)"
  fi

  # /api/whoami + stickiness (5 pedidos com cookie jar)
  local api_out first_node same_cnt
  api_out="$(docker exec "$ctr" sh -c '
    jar=$(mktemp)
    trap "rm -f $jar" EXIT
    for i in 1 2 3 4 5; do
      curl -sS -b "$jar" -c "$jar" -D - -o /dev/null --max-time 4 http://192.168.100.1/api/whoami \
        | grep -iE "^(x-app-node|x-cache-status|x-edge-node):" | tr -d "\r"
      echo "---"
    done
    grep SERVERID "$jar" | awk "{print \"SERVERID=\" \$7}" || true
  ')"

  first_node="$(printf '%s\n' "$api_out" | grep -i '^x-app-node:' | head -n1 | cut -d':' -f2- | tr -d ' ')"
  same_cnt="$(printf '%s\n' "$api_out" | grep -ic "^x-app-node: *${first_node}$" || true)"

  if [[ -n "$first_node" && "$same_cnt" -eq 5 ]] && printf '%s\n' "$api_out" | grep -q "SERVERID=${first_node}"; then
    ok "${ctr}: /api/whoami stickiness 5/5 em ${first_node} (SERVERID=${first_node}, BYPASS)"
  else
    fail "${ctr}: /api/whoami stickiness falhou (node='${first_node}', hits=${same_cnt}/5)"
  fi
}

check_client_e2e() {
  local cli="$1"
  local expected_edge="$2"
  if ! docker ps --format '{{.Names}}' | grep -qx "$cli"; then
    return
  fi

  echo ""
  echo "[E2E BGP Anycast] ${cli} -> http://192.168.100.1/api/whoami (esperado ${expected_edge})"
  local out edge_hdr app_hdr
  out="$(docker exec "$cli" curl -sS -D - -o /dev/null --max-time 4 http://192.168.100.1/api/whoami || true)"
  edge_hdr="$(printf '%s\n' "$out" | grep -i '^x-edge-node:' | tail -n1 | cut -d':' -f2- | tr -d '\r ')"
  app_hdr="$(printf '%s\n' "$out" | grep -i '^x-app-node:' | tail -n1 | cut -d':' -f2- | tr -d '\r ')"

  if [[ "$edge_hdr" == "$expected_edge" && -n "$app_hdr" ]]; then
    ok "${cli}: encaminhado via Anycast para ${edge_hdr} -> ${app_hdr}"
  else
    fail "${cli}: resposta inesperada (X-Edge-Node='${edge_hdr}', X-App-Node='${app_hdr}')"
  fi
}

echo "============================================================"
echo " Validação Fase 3 (I3-2) — Camada 2 CDN Edge Integrada"
echo "============================================================"

check_edge_net edge-a 172.16.1.1
check_edge_net edge-b 172.16.2.1

if [[ "$ONLY_NETWORK" == false ]]; then
  check_edge_http_local edge-a edge-a
  check_edge_http_local edge-b edge-b
  check_client_e2e client-a edge-a
  check_client_e2e client-b edge-b
fi

echo ""
echo "============================================================"
echo " Resultado I3-2: ${PASS} PASS | ${FAIL} FAIL"
echo "============================================================"
[[ "$FAIL" -eq 0 ]]
