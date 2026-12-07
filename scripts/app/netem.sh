#!/bin/sh
# Simulação da WAN entre a Zona A e a Zona B com tc netem (GN1-4).
#
# CONVENÇÃO DO GRUPO: os níveis 0 / 30 / 60 / 100 ms do plano são o RTT entre zonas.
# O netem é aplicado no router "wan" (app/docker-compose.yml), à saída das DUAS
# interfaces (A->B e B->A), com metade do RTT em cada sentido.
#
# Uso (Git Bash ou Linux, com o ambiente arrancado por zonas.sh up):
#   sh scripts/app/netem.sh set <rtt_ms> [jitter_ms] [perda_%]   ex.: set 60  |  set 60 5 0.5
#   sh scripts/app/netem.sh off                                   remove o netem (RTT ~0)
#   sh scripts/app/netem.sh show                                  mostra os qdiscs ativos
#   sh scripts/app/netem.sh rtt [n]                               ping app-a1 -> db-b1 (n pacotes, omissão 10)
#
# O jitter e a perda aplicam-se em cada sentido. Com jitter > 0 o netem pode reordenar
# pacotes (comportamento normal do netem); nas medições da Exp. 5.2 usar jitter 0.
set -eu

ROUTER=wan
SRC=app-a1          # contentor de onde se mede o RTT
DST=172.16.2.31     # db-b1

# Descobre as interfaces do router pelas redes (não depende da ordem eth0/eth1).
ifaces() {
  docker exec "$ROUTER" ip -o -4 addr show | awk '$4 ~ /^172\.16\.[12]\.1\// {print $2}'
}

case "${1:-}" in
  set)
    rtt=${2:?indicar o RTT em ms}
    jitter=${3:-0}
    loss=${4:-0}
    half=$(awk -v r="$rtt" 'BEGIN { printf "%g", r / 2 }')
    args="delay ${half}ms"
    [ "$jitter" != "0" ] && args="$args ${jitter}ms distribution normal"
    [ "$loss" != "0" ] && args="$args loss ${loss}%"
    for i in $(ifaces); do
      # shellcheck disable=SC2086
      docker exec "$ROUTER" tc qdisc replace dev "$i" root netem $args limit 10000
      echo "  $ROUTER/$i: netem $args"
    done
    echo "RTT alvo entre zonas: $rtt ms ($half ms em cada sentido)"
    ;;
  off)
    for i in $(ifaces); do
      docker exec "$ROUTER" tc qdisc del dev "$i" root 2>/dev/null || true
      echo "  $ROUTER/$i: sem netem"
    done
    ;;
  show)
    for i in $(ifaces); do
      printf '  %s/%s: ' "$ROUTER" "$i"
      docker exec "$ROUTER" tc qdisc show dev "$i" | head -1
    done
    ;;
  rtt)
    n=${2:-10}
    docker run --rm --net "container:$SRC" grp04-wan ping -n -q -c "$n" -i 0.2 "$DST" | tail -2
    ;;
  *) sed -n '2,18p' "$0"; exit 1 ;;
esac
