#!/usr/bin/env bash
# Script guiado para gravar vídeos curtos da apresentação (30-45 s cada)
# Corre diretamente na VM 106100 (Proxmox) ou em Docker Desktop com o stack integrado ligado.
# Uso:
#   ./scripts/rede/demo_apresentacao.sh 1   # Demo 1: BGP Anycast + Catchments + Failover BFD
#   ./scripts/rede/demo_apresentacao.sh 2   # Demo 2: Exp. 6.1 Failover ponta a ponta com carrinho preservado

set -euo pipefail
export MSYS_NO_PATHCONV=1

CYN="\033[1;36m"
GRN="\033[1;32m"
YLW="\033[1;33m"
RED="\033[1;31m"
RST="\033[0m"

pause() {
  echo -e "\n${YLW}>>> Prima ENTER para o próximo passo...${RST}"
  read -r
}

get_iface() {
  docker exec "$1" sh -c "ip -o -4 addr show | awk '\$4 ~ /^$2\\// {print \$2}'" | head -n1
}

demo1_bgp_bfd() {
  clear
  echo -e "${CYN}==============================================================${RST}"
  echo -e "${CYN} DEMO 1 — Camada 1: BGP Anycast, Catchments e Failover BFD${RST}"
  echo -e "${CYN}==============================================================${RST}"

  echo -e "\n${GRN}[1/4] Sessões eBGP no Tier-1 Core (AS 65000):${RST}"
  docker exec frr-tier1 vtysh -c "show bgp summary" 2>/dev/null | grep -E "Neighbor|10\.0\."
  pause

  echo -e "${GRN}[2/4] Tabela BGP Anycast em ISP-A (2 caminhos para 192.168.100.0/24):${RST}"
  docker exec frr-isp-a vtysh -c "show bgp ipv4 unicast 192.168.100.0/24" 2>/dev/null | head -n 14
  pause

  echo -e "${GRN}[3/4] Catchments normais (Cliente A -> Zona A | Cliente B -> Zona B):${RST}"
  echo -n "client-a -> "
  docker exec client-a curl -s http://192.168.100.1/api/whoami; echo ""
  echo -n "client-b -> "
  docker exec client-b curl -s http://192.168.100.1/api/whoami; echo ""
  pause

  echo -e "${RED}[4/4] Injetando falha silenciosa bidirecional (loss 100%) no enlace ISP-A <-> Edge-A com BFD 300ms x3...${RST}"
  DEV_ISP=$(get_iface frr-isp-a '10\.1\.1\.1')
  DEV_EDG=$(get_iface frr-edge-a '10\.1\.1\.2')
  docker exec frr-isp-a tc qdisc replace dev "$DEV_ISP" root netem loss 100%
  docker exec frr-edge-a tc qdisc replace dev "$DEV_EDG" root netem loss 100%

  sleep 1.5
  echo -e "${GRN}Resposta de client-a após ~1,5s (failover automático para Zona B):${RST}"
  docker exec client-a curl -s -i http://192.168.100.1/api/whoami | grep -E "HTTP/|x-edge-node|x-app-node|x-zone|\{\"node\""

  # Restaura enlace no fim
  docker exec frr-isp-a tc qdisc del dev "$DEV_ISP" root 2>/dev/null || true
  docker exec frr-edge-a tc qdisc del dev "$DEV_EDG" root 2>/dev/null || true
  echo -e "\n${CYN}Enlace restaurado. Fim da Demo 1.${RST}"
}

demo2_exp61_carrinho() {
  clear
  echo -e "${CYN}==============================================================${RST}"
  echo -e "${CYN} DEMO 2 — Exp. 6.1: Failover Ponta a Ponta (Estado Preservado)${RST}"
  echo -e "${CYN}==============================================================${RST}"

  ./scripts/rede/netem.sh set 60 >/dev/null
  docker exec client-a rm -f /tmp/demo_cookies.txt
  echo -e "${GRN}[1/4] Latência inter-zona ativa: tc netem RTT 60 ms (30 ms por sentido).${RST}"
  pause

  echo -e "${GRN}[2/4] client-a cria carrinho na Zona A (POST /api/cart/items):${RST}"
  docker exec client-a curl -s -i -c /tmp/demo_cookies.txt -b /tmp/demo_cookies.txt \
    -X POST -H "Content-Type: application/json" \
    -d '{"item":"router-frr","qty":1}' http://192.168.100.1/api/cart/items \
    | grep -E "HTTP/|x-edge-node|x-app-node|x-zone|set-cookie|\{\"session_id\""
  pause

  echo -e "${RED}[3/4] Injetando falha silenciosa bidirecional na Zona A (ISP-A <-> Edge-A)...${RST}"
  DEV_ISP=$(get_iface frr-isp-a '10\.1\.1\.1')
  DEV_EDG=$(get_iface frr-edge-a '10\.1\.1\.2')
  docker exec frr-isp-a tc qdisc replace dev "$DEV_ISP" root netem loss 100%
  docker exec frr-edge-a tc qdisc replace dev "$DEV_EDG" root netem loss 100%

  sleep 2
  echo -e "${GRN}[4/4] client-a lê o carrinho (GET /api/cart) com o MESMO SESSIONID:${RST}"
  for _ in $(seq 1 12); do
    RESP=$(docker exec client-a curl -s -i -b /tmp/demo_cookies.txt http://192.168.100.1/api/cart)
    if echo "$RESP" | grep -q "HTTP/1.1 200 OK"; then
      echo "$RESP" | grep -E "HTTP/|x-edge-node|x-app-node|x-zone|set-cookie|\{\"session_id\""
      break
    fi
    sleep 1
  done

  # Restaura enlace e limpa netem
  docker exec frr-isp-a tc qdisc del dev "$DEV_ISP" root 2>/dev/null || true
  docker exec frr-edge-a tc qdisc del dev "$DEV_EDG" root 2>/dev/null || true
  ./scripts/rede/netem.sh clear >/dev/null
  echo -e "\n${CYN}Enlace restaurado e netem limpo. Fim da Demo 2.${RST}"
}

case "${1:-}" in
  1) demo1_bgp_bfd ;;
  2) demo2_exp61_carrinho ;;
  *)
    echo "Uso: $0 {1|2}"
    echo "  1 -> Demo Camada 1 (BGP Anycast + Catchments + Failover BFD)"
    echo "  2 -> Demo Integracao Exp. 6.1 (Failover com carrinho preservado)"
    exit 1
    ;;
esac
