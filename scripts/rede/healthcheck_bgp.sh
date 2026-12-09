#!/usr/bin/env bash
# GF1-6: Health check HTTP -> retirada/reposição automática do anúncio BGP Anycast
# Uso: ./healthcheck_bgp.sh <a|b> [interval_s] [fail_threshold] [ok_threshold]

set -euo pipefail
export MSYS_NO_PATHCONV=1

ZONE="${1:-a}"
INTERVAL="${2:-1}"
FAIL_THRESHOLD="${3:-3}"
OK_THRESHOLD="${4:-2}"

case "$ZONE" in
  a|A)
    ROUTER="frr-edge-a"
    ASN="65101"
    HEALTH_URL="http://172.16.1.10/health"
    ;;
  b|B)
    ROUTER="frr-edge-b"
    ASN="65102"
    HEALTH_URL="http://172.16.2.10/health"
    ;;
  *)
    echo "Uso: $0 <a|b> [interval_s] [fail_threshold] [ok_threshold]" >&2
    exit 1
    ;;
esac

PREFIX="192.168.100.0/24"
announced=1
fail_count=0
ok_count=0

withdraw_prefix() {
  echo "[$(date -Is)] [$ROUTER] Retirando $PREFIX do BGP (AS $ASN)..."
  docker exec "$ROUTER" vtysh \
    -c "configure terminal" \
    -c "router bgp $ASN" \
    -c "address-family ipv4 unicast" \
    -c "no network $PREFIX"
  announced=0
}

announce_prefix() {
  echo "[$(date -Is)] [$ROUTER] Repondo $PREFIX no BGP (AS $ASN)..."
  docker exec "$ROUTER" vtysh \
    -c "configure terminal" \
    -c "router bgp $ASN" \
    -c "address-family ipv4 unicast" \
    -c "network $PREFIX"
  announced=1
}

echo "[$(date -Is)] Health check iniciado para Zona ${ZONE^^} ($HEALTH_URL -> $ROUTER AS $ASN)"

while true; do
  code=$(docker exec "$ROUTER" sh -c "
    if command -v curl >/dev/null 2>&1; then
      curl -s -o /dev/null -w '%{http_code}' --max-time 1 '$HEALTH_URL' || echo 000
    elif command -v wget >/dev/null 2>&1; then
      wget -q -S -T 1 -O /dev/null '$HEALTH_URL' 2>&1 | awk '/^  HTTP\\// {c=\$2} END {print (c?c:\"000\")}'
    else
      echo 000
    fi
  " 2>/dev/null || echo "000")

  if [ "$code" = "200" ]; then
    fail_count=0
    ok_count=$((ok_count + 1))
    if [ "$announced" -eq 0 ] && [ "$ok_count" -ge "$OK_THRESHOLD" ]; then
      announce_prefix
    fi
  else
    ok_count=0
    fail_count=$((fail_count + 1))
    echo "[$(date -Is)] [$ROUTER] Falha #$fail_count ($HEALTH_URL -> HTTP $code)"
    if [ "$announced" -eq 1 ] && [ "$fail_count" -ge "$FAIL_THRESHOLD" ]; then
      withdraw_prefix
    fi
  fi

  sleep "$INTERVAL"
done
