#!/usr/bin/env bash
#---------------------------------------------------------------------
# Validação funcional do contrato da Camada 2 (CDN Edge — HAProxy)
# Responsável: Rodrigo Andrade (branch rodrigo)
# Uso:
#   ./scripts/edge/test_contrato.sh [EDGE_URL] [--test-failover]
# Exemplo:
#   ./scripts/edge/test_contrato.sh http://127.0.0.1:8080
#   ./scripts/edge/test_contrato.sh http://127.0.0.1:8080 --test-failover
#---------------------------------------------------------------------
set -euo pipefail

EDGE_URL="http://127.0.0.1:8080"
TEST_FAILOVER=false

for arg in "$@"; do
  case "$arg" in
    --test-failover) TEST_FAILOVER=true ;;
    http://*|https://*) EDGE_URL="$arg" ;;
  esac
done

PASS=0
FAIL=0
COOKIE_JAR="$(mktemp)"
HDR_FILE="$(mktemp)"
BODY_FILE="$(mktemp)"

cleanup() {
  rm -f "$COOKIE_JAR" "$HDR_FILE" "$BODY_FILE"
}
trap cleanup EXIT

ok()   { echo "  [PASS] $1"; PASS=$((PASS + 1)); }
fail() { echo "  [FAIL] $1"; FAIL=$((FAIL + 1)); }

get_header() {
  local name="$1"
  grep -i "^${name}:" "$HDR_FILE" | tail -n 1 | cut -d':' -f2- | tr -d '\r' | sed 's/^ *//;s/ *$//'
}

echo "============================================================"
echo " Validação do Contrato — Camada 2 CDN Edge"
echo " Alvo: ${EDGE_URL}"
echo "============================================================"

# ------------------------------------------------------------------
# 1. GET /health (local no proxy) + X-Edge-Node
# ------------------------------------------------------------------
echo ""
echo "[1/5] GET /health (200 OK + X-Edge-Node)"
HTTP_CODE="$(curl -sS -D "$HDR_FILE" -o "$BODY_FILE" -w '%{http_code}' "${EDGE_URL}/health")"
EDGE_HDR="$(get_header "X-Edge-Node")"

if [[ "$HTTP_CODE" == "200" ]]; then
  ok "GET /health devolveu HTTP 200 (corpo: $(cat "$BODY_FILE"))"
else
  fail "GET /health devolveu HTTP ${HTTP_CODE} (esperado 200)"
fi

if [[ -n "$EDGE_HDR" ]]; then
  ok "Cabeçalho X-Edge-Node presente: ${EDGE_HDR}"
else
  fail "Cabeçalho X-Edge-Node ausente em /health"
fi

# ------------------------------------------------------------------
# 2. GET /static/teste.txt — Cache MISS -> HIT + X-Cache-Status
# ------------------------------------------------------------------
echo ""
echo "[2/5] Cache HTTP em /static/teste.txt (MISS -> HIT)"
RUN_ID="$(date +%s)"
STATIC_URL="${EDGE_URL}/static/teste.txt?v=${RUN_ID}"

curl -sS -D "$HDR_FILE" -o "$BODY_FILE" "$STATIC_URL"
STATUS_1="$(get_header "X-Cache-Status")"
CC_1="$(get_header "Cache-Control")"
EDGE_1="$(get_header "X-Edge-Node")"

if [[ "$STATUS_1" == "MISS" ]]; then
  ok "1.º pedido /static/ devolveu X-Cache-Status: MISS"
else
  fail "1.º pedido /static/ devolveu X-Cache-Status: '${STATUS_1}' (esperado MISS)"
fi

if [[ "$CC_1" == *"max-age=3600"* ]]; then
  ok "Cache-Control preservado: ${CC_1}"
else
  fail "Cache-Control inesperado: '${CC_1}'"
fi

curl -sS -D "$HDR_FILE" -o "$BODY_FILE" "$STATIC_URL"
STATUS_2="$(get_header "X-Cache-Status")"
EDGE_2="$(get_header "X-Edge-Node")"

if [[ "$STATUS_2" == "HIT" ]]; then
  ok "2.º pedido /static/ devolveu X-Cache-Status: HIT"
else
  fail "2.º pedido /static/ devolveu X-Cache-Status: '${STATUS_2}' (esperado HIT)"
fi

if [[ -n "$EDGE_1" && -n "$EDGE_2" ]]; then
  ok "X-Edge-Node presente em MISS (${EDGE_1}) e HIT (${EDGE_2})"
else
  fail "X-Edge-Node ausente numa das respostas /static/"
fi

# ------------------------------------------------------------------
# 3. GET /api/whoami — Sem cache + cabeçalhos de contrato
# ------------------------------------------------------------------
echo ""
echo "[3/5] /api/whoami (sem cache, X-App-Node, X-Zone, X-Forwarded-For, SERVERID)"
curl -sS -c "$COOKIE_JAR" -D "$HDR_FILE" -o "$BODY_FILE" "${EDGE_URL}/api/whoami"
API_CACHE="$(get_header "X-Cache-Status")"
API_CC="$(get_header "Cache-Control")"
API_NODE="$(get_header "X-App-Node")"
API_ZONE="$(get_header "X-Zone")"
API_EDGE="$(get_header "X-Edge-Node")"
API_COOKIE="$(get_header "Set-Cookie")"
API_BODY="$(cat "$BODY_FILE")"

if [[ "$API_CACHE" != "HIT" ]]; then
  ok "/api/whoami não foi servido da cache (X-Cache-Status: ${API_CACHE:-<ausente>})"
else
  fail "/api/whoami foi servido da cache (HIT não permitido em /api/*)"
fi

if [[ "$API_CC" == *"no-store"* ]]; then
  ok "Cache-Control em /api/whoami contém no-store (${API_CC})"
else
  fail "Cache-Control em /api/whoami sem no-store ('${API_CC}')"
fi

if [[ -n "$API_NODE" && -n "$API_ZONE" && -n "$API_EDGE" ]]; then
  ok "Cabeçalhos de identificação OK (X-Edge-Node=${API_EDGE}, X-App-Node=${API_NODE}, X-Zone=${API_ZONE})"
else
  fail "Cabeçalhos incompletos (Edge='${API_EDGE}', App='${API_NODE}', Zone='${API_ZONE}')"
fi

if grep -q "SERVERID" "$COOKIE_JAR"; then
  SERVERID_VAL="$(awk '$6 == "SERVERID" {print $7}' "$COOKIE_JAR" | tail -n 1)"
  ok "Cookie SERVERID emitido pelo proxy: SERVERID=${SERVERID_VAL}"
else
  fail "Cookie SERVERID não encontrado na resposta (${API_COOKIE})"
  SERVERID_VAL=""
fi

if echo "$API_BODY" | grep -q '"x_forwarded_for": "[^"]\+"'; then
  ok "X-Forwarded-For encaminhado para o backend (${API_BODY})"
else
  fail "X-Forwarded-For ausente ou vazio no backend (${API_BODY})"
fi

# ------------------------------------------------------------------
# 4. Session Stickiness (10 pedidos consecutivos com cookie SERVERID)
# ------------------------------------------------------------------
echo ""
echo "[4/5] Session Stickiness (10 pedidos com SERVERID=${SERVERID_VAL})"
STICKY_OK=true
for i in $(seq 1 10); do
  curl -sS -b "$COOKIE_JAR" -c "$COOKIE_JAR" -D "$HDR_FILE" -o "$BODY_FILE" "${EDGE_URL}/api/whoami"
  CUR_NODE="$(get_header "X-App-Node")"
  CUR_CACHE="$(get_header "X-Cache-Status")"
  if [[ "$CUR_NODE" != "$API_NODE" || "$CUR_CACHE" == "HIT" ]]; then
    STICKY_OK=false
    fail "Pedido #${i} desviou para '${CUR_NODE}' (esperado '${API_NODE}', cache='${CUR_CACHE}')"
    break
  fi
done

if [[ "$STICKY_OK" == true ]]; then
  ok "10/10 pedidos encaminhados consistentemente para ${API_NODE}"
fi

# ------------------------------------------------------------------
# 5. Failover e /health -> 503 (opcional: --test-failover)
# ------------------------------------------------------------------
echo ""
if [[ "$TEST_FAILOVER" == true ]]; then
  echo "[5/5] Failover de backend + GET /health -> 503 (--test-failover)"
  OTHER_NODE="app-a2"
  if [[ "$API_NODE" == "app-a2" ]]; then
    OTHER_NODE="app-a1"
  fi

  restore_backends() {
    docker start "$API_NODE" "$OTHER_NODE" >/dev/null 2>&1 || true
  }
  trap 'restore_backends; cleanup' EXIT

  echo "  -> A parar o nó fixado (${API_NODE})..."
  docker stop "$API_NODE" >/dev/null

  curl -sS -b "$COOKIE_JAR" -c "$COOKIE_JAR" -D "$HDR_FILE" -o "$BODY_FILE" "${EDGE_URL}/api/whoami"
  NEW_NODE="$(get_header "X-App-Node")"
  NEW_SERVERID="$(awk '$6 == "SERVERID" {print $7}' "$COOKIE_JAR" | tail -n 1)"

  if [[ "$NEW_NODE" == "$OTHER_NODE" ]]; then
    ok "Failover automático bem-sucedido: ${API_NODE} -> ${NEW_NODE} (SERVERID=${NEW_SERVERID})"
  else
    fail "Failover falhou: recebeu '${NEW_NODE}' (esperado '${OTHER_NODE}')"
  fi

  echo "  -> A parar também o segundo nó (${OTHER_NODE}) para testar /health -> 503..."
  docker stop "$OTHER_NODE" >/dev/null

  HEALTH_503=""
  for _ in $(seq 1 10); do
    HEALTH_503="$(curl -sS -D "$HDR_FILE" -o "$BODY_FILE" -w '%{http_code}' "${EDGE_URL}/health")"
    if [[ "$HEALTH_503" == "503" ]]; then
      break
    fi
    sleep 1
  done
  EDGE_503="$(get_header "X-Edge-Node")"

  if [[ "$HEALTH_503" == "503" && -n "$EDGE_503" ]]; then
    ok "GET /health devolveu 503 com X-Edge-Node=${EDGE_503} quando todos os backends caíram"
  else
    fail "GET /health devolveu '${HEALTH_503}' (esperado 503) / X-Edge-Node='${EDGE_503}'"
  fi

  echo "  -> A repor ambos os nós (${API_NODE}, ${OTHER_NODE})..."
  docker start "$API_NODE" "$OTHER_NODE" >/dev/null
  HEALTH_RECOVERED=""
  for _ in $(seq 1 10); do
    HEALTH_RECOVERED="$(curl -sS -o /dev/null -w '%{http_code}' "${EDGE_URL}/health")"
    if [[ "$HEALTH_RECOVERED" == "200" ]]; then
      break
    fi
    sleep 1
  done
  if [[ "$HEALTH_RECOVERED" == "200" ]]; then
    ok "GET /health recuperou para 200 após reposição dos backends"
  else
    fail "GET /health não recuperou para 200 (recebeu '${HEALTH_RECOVERED}')"
  fi
else
  echo "[5/5] Failover não executado (passa --test-failover para testar queda de backends e /health 503)"
fi

echo ""
echo "============================================================"
echo " Resultado: ${PASS} PASS | ${FAIL} FAIL"
echo "============================================================"
[[ "$FAIL" -eq 0 ]]
