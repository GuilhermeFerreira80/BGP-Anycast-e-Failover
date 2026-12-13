#!/usr/bin/env bash
# Demonstrações Visuais Guiadas no Browser (DD-2627 Grp04)
# Uso:
#   ./scripts/rede/demo_visual.sh reset   -> Limpa tudo e arranca os 21 contentores de raiz
#   ./scripts/rede/demo_visual.sh 1       -> Exp. Visual 1: Cache MISS->HIT vs Estado Global (60 ms)
#   ./scripts/rede/demo_visual.sh 2       -> Exp. Visual 2: Falha Silenciosa BGP+BFD (~1,6s) + Carrinho
#   ./scripts/rede/demo_visual.sh 3       -> Exp. Visual 3: Falha Aplicacional (HAProxy 503 + HC ~11s) + Recuperação

set -euo pipefail
export MSYS_NO_PATHCONV=1

STATS_A="${STATS_PORT_A:-18404}"
STATS_B="${STATS_PORT_B:-18405}"
CLI_A="${CLIENT_A_PORT:-18081}"
CLI_B="${CLIENT_B_PORT:-18082}"

pause() {
  echo ""
  read -r -p ">>> Prime ENTER para continuar... " _
  echo ""
}

print_urls() {
  echo "=================================================================="
  echo "  Painéis Visuais Prontos no Browser:"
  echo "  - Cliente A (Zona A):   http://127.0.0.1:${CLI_A}/static/index.html"
  echo "  - Cliente B (Zona B):   http://localhost:${CLI_B}/static/index.html"
  echo "  - HAProxy Zona A:       http://127.0.0.1:${STATS_A}/stats"
  echo "  - HAProxy Zona B:       http://127.0.0.1:${STATS_B}/stats"
  echo "  - CockroachDB Console:  http://127.0.0.1:8080"
  echo "=================================================================="
}

ensure_prefix_a() {
  docker exec frr-edge-a vtysh \
    -c "configure terminal" \
    -c "router bgp 65101" \
    -c "address-family ipv4 unicast" \
    -c "network 192.168.100.0/24" >/dev/null 2>&1 || true
}

cmd_reset() {
  echo "=== [RESET] A parar e limpar todo o ambiente integrado ==="
  ./scripts/rede/integracao_rede.sh hc-off >/dev/null 2>&1 || true
  ./scripts/rede/netem.sh clear >/dev/null 2>&1 || true
  docker compose -f edge/docker-compose.integrado.yml down >/dev/null 2>&1 || true
  ./scripts/app/integracao_app.sh down >/dev/null 2>&1 || true
  ./scripts/rede/integracao_rede.sh down >/dev/null 2>&1 || true

  echo ""
  echo "=== [1/4] A subir Camada 1 (Rede FRR + BFD + túneis Anycast) ==="
  CLIENT_A_PORT="$CLI_A" CLIENT_B_PORT="$CLI_B" ./scripts/rede/integracao_rede.sh up
  ./scripts/rede/integracao_rede.sh bfd-on

  echo ""
  echo "=== [2/4] A subir Camada 3 (App FastAPI + CockroachDB + Redis) ==="
  ./scripts/app/integracao_app.sh up

  echo ""
  echo "=== [3/4] A subir Camada 2 (Proxies HAProxy edge-a / edge-b) ==="
  STATS_PORT_A="$STATS_A" STATS_PORT_B="$STATS_B" docker compose -f edge/docker-compose.integrado.yml up -d --build

  echo ""
  echo "=== [4/4] A validar integração ponta a ponta ==="
  sleep 4
  ./scripts/edge/test_integracao_edge.sh
  echo ""
  print_urls
}

cmd_exp1() {
  echo "=================================================================="
  echo "  EXP. VISUAL 1: Cache HTTP (MISS -> HIT) vs Estado Global (60ms)"
  echo "=================================================================="
  ensure_prefix_a
  echo "[1/3] A reiniciar edge-a para esvaziar a cache RAM e provar MISS -> HIT via Anycast (18081)..."
  docker restart edge-a >/dev/null
  sleep 4
  RUN_TAG="$(date +%s)"
  echo "  -> 1.o pedido (cache fria):"
  H1="$(curl -sSi "http://127.0.0.1:${CLI_A}/static/teste.txt?demo=${RUN_TAG}" | tr -d '\r')"
  printf '%s\n' "$H1" | grep -iE "^(HTTP/|x-edge-node|x-cache-status|age)" | sed 's/^/     /' || true
  echo "  -> 2.o pedido (cache quente em RAM):"
  H2="$(curl -sSi "http://127.0.0.1:${CLI_A}/static/teste.txt?demo=${RUN_TAG}" | tr -d '\r')"
  printf '%s\n' "$H2" | grep -iE "^(HTTP/|x-edge-node|x-cache-status|age)" | sed 's/^/     /' || true
  # Aquece tambem /static/teste.txt sem query para o browser em janela anonima ver HIT imediato
  curl -sS "http://127.0.0.1:${CLI_A}/static/teste.txt" >/dev/null || true
  echo "[2/3] A ativar atraso WAN de 60 ms RTT (30 ms/sentido no frr-tier1)..."
  ./scripts/rede/netem.sh set 60

  echo ""
  echo "[3/3] Agora no browser em janela ANONIMA em http://127.0.0.1:${CLI_A}/static/index.html:"
  echo "  1. Clica em 'Testar Cache /static/teste.txt' -> HIT (verde) + Age, latencia ~2-5 ms (100% RAM edge-a)!"
  echo "  2. Clica em 'Ler Carrinho' (/api/cart) -> BYPASS, latencia ~75 ms"
  echo "     (porque o leaseholder CockroachDB esta na Zona B a 60 ms de distancia)."
  pause

  echo "A limpar tc netem..."
  ./scripts/rede/netem.sh clear
  echo "Exp. Visual 1 concluida."
}

cmd_exp2() {
  echo "=================================================================="
  echo "  EXP. VISUAL 2: Falha Silenciosa BGP+BFD (~1,6s) + Carrinho"
  echo "=================================================================="
  ensure_prefix_a
  ./scripts/rede/integracao_rede.sh hc-off >/dev/null 2>&1 || true
  ./scripts/rede/integracao_rede.sh bfd-on
  ./scripts/rede/netem.sh set 60

  echo ""
  echo "Prepara o browser:"
  echo "  - Cliente A: http://127.0.0.1:${CLI_A}/static/index.html (adiciona um item + clica 'Iniciar Monitorizacao (1s)')"
  echo "  - Cliente B: http://localhost:${CLI_B}/static/index.html (SESSIONID independente)"
  echo "  - CockroachDB: http://127.0.0.1:8080 (separador Nodes)"
  echo ""
  echo "Quando estiveres pronto, vamos cortar o enlace ISP-A <-> Edge-A (loss 100% bidirecional)."
  pause

  DEV_ISP=$(docker exec frr-isp-a sh -c "ip -o -4 addr show | awk '\$4 ~ /^10\.1\.1\.1\// {print \$2}'")
  DEV_EDG=$(docker exec frr-edge-a sh -c "ip -o -4 addr show | awk '\$4 ~ /^10\.1\.1\.2\// {print \$2}'")
  echo "[FAILOVER] A injetar perda 100% bidirecional em frr-isp-a ($DEV_ISP) e frr-edge-a ($DEV_EDG)..."
  docker exec frr-isp-a tc qdisc replace dev "$DEV_ISP" root netem loss 100%
  docker exec frr-edge-a tc qdisc replace dev "$DEV_EDG" root netem loss 100%

  echo ""
  echo "Observa no browser agora:"
  echo "  - Apenas 1-2 falhas vermelhas -> linha amarela de Failover (Zona A -> Zona B) em ~1,6 s!"
  echo "  - Mesmo SESSIONID e carrinho 100% preservado em edge-b / app-b1 ou app-b2!"
  echo "  - No CockroachDB (8080), db-a1 passa a Suspect (amarelo), mas Unavailable = 0."
  pause

  echo "[RECUPERACAO] A restaurar o enlace ISP-A <-> Edge-A..."
  docker exec frr-isp-a tc qdisc del dev "$DEV_ISP" root 2>/dev/null || true
  docker exec frr-edge-a tc qdisc del dev "$DEV_EDG" root 2>/dev/null || true
  echo "Aguarda ~5 s no browser para ver a reconvergencia automatica Zona B -> Zona A!"
  sleep 5
  ./scripts/rede/netem.sh clear
  echo "Exp. Visual 2 concluida."
}

cmd_exp3() {
  echo "=================================================================="
  echo "  EXP. VISUAL 3: Falha Aplicacional (HAProxy 503 + HC) + Retorno"
  echo "=================================================================="
  ensure_prefix_a
  ./scripts/rede/netem.sh set 60
  ./scripts/rede/integracao_rede.sh hc-on

  echo ""
  echo "Prepara lado a lado no browser:"
  echo "  - Cliente A:      http://127.0.0.1:${CLI_A}/static/index.html (item no carrinho + 'Iniciar Monitorizacao (1s)')"
  echo "  - HAProxy Zona A: http://127.0.0.1:${STATS_A}/stats"
  echo "  - HAProxy Zona B: http://127.0.0.1:${STATS_B}/stats"
  echo ""
  echo "Quando estiveres pronto, vamos parar app-a1 e app-a2 (os routers continuam vivos!)."
  pause

  echo "[FAILOVER] A parar app-a1 e app-a2..."
  docker stop -t 1 app-a1 app-a2 >/dev/null
  echo "Observa nos paineis:"
  echo "  - HAProxy Zona A (${STATS_A}/stats): app1 e app2 ficam VERMELHOS (DOWN) em ~4s."
  echo "  - Browser (${CLI_A}): ~10s de HTTP 503 -> linha amarela Zona A -> Zona B com carrinho intacto!"
  echo "  - HAProxy Zona B (${STATS_B}/stats): sessoes a subir em bk_app."
  pause

  echo "[RECUPERACAO] A religar app-a1 e app-a2 e repor rotas via frr-edge-a..."
  docker start app-a1 app-a2 >/dev/null
  for c in app-a1 app-a2; do
    docker exec "$c" ip route replace 172.16.2.0/24 via 172.16.1.1
    docker exec "$c" ip route replace 10.10.0.0/16 via 172.16.1.1
  done
  echo "A aguardar 10 s com hc-on ATIVO para o BGP reconvergir sozinho para a Zona A..."
  sleep 10
  echo "Verifica no browser: linha amarela de retorno Zona B -> Zona A!"
  pause

  ./scripts/rede/integracao_rede.sh hc-off
  ./scripts/rede/netem.sh clear
  echo "Exp. Visual 3 concluida."
}

case "${1:-}" in
  reset) cmd_reset ;;
  1) cmd_exp1 ;;
  2) cmd_exp2 ;;
  3) cmd_exp3 ;;
  *)
    echo "Uso: $0 {reset|1|2|3}" >&2
    exit 1
    ;;
esac
