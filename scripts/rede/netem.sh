#!/usr/bin/env bash
# GF1-7: Emulação de latência, jitter e perda com tc netem nos links de trânsito (frr-tier1)
# Convenção alinhada com Gonçalo (Camada 3): o valor principal é o RTT alvo entre zonas (0/30/60/100 ms);
# o script aplica metade (RTT/2) na saída de cada interface de trânsito do frr-tier1.
#
# Uso:
#   ./netem.sh set <rtt_ms> [jitter_ms] [loss_pct]
#   ./netem.sh clear
#   ./netem.sh status

set -euo pipefail
export MSYS_NO_PATHCONV=1

ROUTER="${TIER1_CONTAINER:-frr-tier1}"

get_ifaces() {
  docker exec "$ROUTER" sh -c "
    ip -o -4 addr show | awk '\$4 ~ /^10\\.0\\.(1|2)\\.1\\// {print \$2}'
  "
}

cmd_status() {
  echo "=== Estado tc qdisc em $ROUTER ==="
  for dev in $(get_ifaces); do
    echo "--- $dev ---"
    docker exec "$ROUTER" tc qdisc show dev "$dev"
  done
}

cmd_clear() {
  for dev in $(get_ifaces); do
    docker exec "$ROUTER" tc qdisc del dev "$dev" root 2>/dev/null || true
    echo "[$ROUTER] Limpo netem em $dev"
  done
}

cmd_set() {
  local rtt_ms="${1:-}"
  local jitter_ms="${2:-0}"
  local loss_pct="${3:-0}"

  if [ -z "$rtt_ms" ]; then
    echo "Uso: $0 set <rtt_ms> [jitter_ms] [loss_pct]" >&2
    exit 1
  fi

  # Metade do RTT alvo em cada sentido (awk suporta decimais ex.: 15 -> 7.5ms)
  local one_way_ms
  one_way_ms=$(awk -v r="$rtt_ms" 'BEGIN { printf "%.2f", r / 2.0 }')

  cmd_clear

  if [ "$rtt_ms" = "0" ] && [ "$jitter_ms" = "0" ] && [ "$loss_pct" = "0" ]; then
    echo "[$ROUTER] RTT=0ms (sem atraso aplicado)."
    return 0
  fi

  local netem_args="delay ${one_way_ms}ms"
  if [ "$jitter_ms" != "0" ]; then
    netem_args="$netem_args ${jitter_ms}ms distribution normal"
  fi
  if [ "$loss_pct" != "0" ]; then
    netem_args="$netem_args loss ${loss_pct}%"
  fi

  for dev in $(get_ifaces); do
    docker exec "$ROUTER" tc qdisc add dev "$dev" root netem $netem_args
    echo "[$ROUTER] Aplicado em $dev: $netem_args (RTT alvo ~${rtt_ms}ms)"
  done
}

case "${1:-}" in
  set)
    shift
    cmd_set "$@"
    ;;
  clear)
    cmd_clear
    ;;
  status)
    cmd_status
    ;;
  *)
    echo "Uso: $0 {set <rtt_ms> [jitter_ms] [loss_pct]|clear|status}" >&2
    exit 1
    ;;
esac
