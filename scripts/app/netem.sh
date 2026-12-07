#!/bin/sh
# Simulação da WAN entre a Zona A e a Zona B com tc netem (GN1-4).
#
# O netem é aplicado no router "wan" (app/docker-compose.yml), à saída das DUAS
# interfaces: A->B sai pela interface da Zona B e B->A pela da Zona A.
# Por isso o valor indicado é o atraso NUM SENTIDO e o RTT entre zonas fica ~ 2 x atraso.
#
# Uso (Git Bash ou Linux, com o ambiente arrancado por zonas.sh up):
#   sh scripts/app/netem.sh set <atraso_ms> [jitter_ms] [perda_%]   ex.: set 30   |  set 30 5 0.5
#   sh scripts/app/netem.sh off                                      remove o netem (atraso 0)
#   sh scripts/app/netem.sh show                                     mostra os qdiscs ativos
#   sh scripts/app/netem.sh rtt [n]                                  ping app-a1 -> db-b1 (n pacotes, omissão 10)
#
# Nota: com jitter > 0 o netem pode reordenar pacotes (comportamento normal do netem);
# para as medições da Exp. 5.2 usar jitter 0 salvo indicação em contrário.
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
    delay=${2:?indicar o atraso em ms}
    jitter=${3:-0}
    loss=${4:-0}
    args="delay ${delay}ms"
    [ "$jitter" != "0" ] && args="$args ${jitter}ms distribution normal"
    [ "$loss" != "0" ] && args="$args loss ${loss}%"
    for i in $(ifaces); do
      # shellcheck disable=SC2086
      docker exec "$ROUTER" tc qdisc replace dev "$i" root netem $args limit 10000
      echo "  $ROUTER/$i: netem $args"
    done
    echo "RTT esperado entre zonas: ~$((2 * delay)) ms"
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
  *) sed -n '2,17p' "$0"; exit 1 ;;
esac
