#!/bin/sh
# Exp. 5.1 — atraso de replicação: escrita na Zona A -> leitura na Zona B (GN2-1).
#
# Uso (Git Bash ou Linux, com o ambiente arrancado por zonas.sh up):
#   sh scripts/app/exp51.sh medir   [n]   Redis e CockroachDB x RTT 0/30/60/100 ms, n repetições (omissão 30)
#   sh scripts/app/exp51.sh captura [n]   captura Cap05-01 (Redis, RTT 60 ms, n repetições, omissão 5)
#   sh scripts/app/exp51.sh resumo        mediana / p95 / máx. do atraso por base de dados e RTT
#
# As linhas são acrescentadas a logs/goncalo/MEDICOES.csv (só valores medidos).
# Variantes:
#   redis     -> app-b1 lê da réplica local redis-b1 (REDIS_READ_URL_B); escritas no primário redis-a1
#   cockroach -> leituras consistentes (pelo leaseholder de cada range, onde quer que esteja)
set -eu
export MSYS_NO_PATHCONV=1   # Git Bash: não converter caminhos /tmp/... nos comandos docker

# No Git Bash, "pwd -W" dá C:/... (o docker.exe percebe); no Linux usa-se o pwd normal.
ROOT=$(cd "$(dirname "$0")/../.." && { pwd -W 2>/dev/null || pwd; })
COMPOSE="docker compose -f $ROOT/app/docker-compose.yml"
CSV="${MEDICOES_CSV:-$ROOT/logs/goncalo/MEDICOES.csv}"   # MEDICOES_CSV=/tmp/x.csv para ensaios
CLIENTE="$ROOT/scripts/app/exp51_cliente.py"
AUTOR="Gonçalo Fresco"
NETEM="sh $ROOT/scripts/app/netem.sh"
CAPTURA_NOME="DD-2627-Proj-Grp04-Cap05-01.pcapng"

backend() {  # backend redis|cockroach : recria as apps com esse backend e repõe as rotas
  echo ">> backend $1"
  if [ "$1" = redis ]; then
    STATE_BACKEND=redis REDIS_READ_URL_B=redis://172.16.2.35:6379/0 \
      $COMPOSE up -d app-a1 app-a2 app-b1 app-b2 >/dev/null 2>&1
  else
    STATE_BACKEND=cockroach $COMPOSE up -d app-a1 app-a2 app-b1 app-b2 >/dev/null 2>&1
  fi
  sh "$ROOT/scripts/app/zonas.sh" rotas >/dev/null
  for i in $(seq 1 30); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' app-b1)" = healthy ] && \
    [ "$(docker inspect -f '{{.State.Health.Status}}' app-a1)" = healthy ] && return 0
    sleep 1
  done
  echo "apps não ficaram saudáveis"; exit 1
}

verificar_redis() {  # o primário tem de estar na Zona A (redis-a1) para a experiência fazer sentido
  m=$(docker exec sentinel-b1 redis-cli -p 26379 sentinel get-master-addr-by-name mymaster | head -1 | tr -d '\r')
  if [ "$m" != "172.16.1.35" ]; then
    echo "O primário Redis é $m (devia ser 172.16.1.35). Fazer: sh scripts/app/zonas.sh down && sh scripts/app/zonas.sh up"
    exit 1
  fi
}

correr() {  # correr <base> <rtt> <n> [captura] [variante]
  docker run --rm -i \
    --network name=grp04-app_zona-a,ip=172.16.1.100 \
    --network name=grp04-app_zona-b,ip=172.16.2.100 \
    grp04-app sh -c 'cat > /tmp/c.py && python /tmp/c.py "$@"' _ \
    "$1" "$2" "$3" "$AUTOR" "${4:-}" "${5:-}" < "$CLIENTE" | tee -a "$CSV" \
    | awk -F, '{printf "   rep %-3s escrita %8s ms  atraso %8s ms  %s\n", $5, $9, $11, $NF}'
}

medir() {
  n=${1:-30}
  verificar_redis
  for base in redis cockroach; do
    backend "$base"
    for rtt in 0 30 60 100; do
      if [ "$rtt" = 0 ]; then $NETEM off >/dev/null; else $NETEM set "$rtt" >/dev/null; fi
      echo ">> $base, RTT $rtt ms, $n repetições"
      correr "$base" "$rtt" "$n" | tail -3
    done
  done
  $NETEM off >/dev/null
  backend cockroach
  resumo
}

captura() {
  n=${1:-5}
  verificar_redis
  backend redis
  $NETEM set 60 >/dev/null
  ba="br-$(docker network inspect -f '{{.Id}}' grp04-app_zona-a | cut -c1-12)"
  bb="br-$(docker network inspect -f '{{.Id}}' grp04-app_zona-b | cut -c1-12)"
  docker rm -f cap51 >/dev/null 2>&1 || true
  # Captura nas duas bridges das zonas (namespace de rede da VM do Docker): HTTP do cliente
  # (porta 8000) e replicação Redis (6379). O tráfego que atravessa o router aparece nas duas.
  docker run -d --name cap51 --net host --cap-add NET_ADMIN --cap-add NET_RAW grp04-wan \
    dumpcap -q -f "tcp port 8000 or tcp port 6379" -i "$ba" -i "$bb" -w /tmp/cap.pcapng >/dev/null
  sleep 3
  correr redis 60 "$n" "$CAPTURA_NOME" "captura: escrita app-a1 -> leitura app-b1"
  sleep 1
  docker kill -s INT cap51 >/dev/null; sleep 2
  mkdir -p "$ROOT/capturas"
  docker cp cap51:/tmp/cap.pcapng "$ROOT/capturas/$CAPTURA_NOME"
  docker rm -f cap51 >/dev/null
  $NETEM off >/dev/null
  backend cockroach
  ls -l "$ROOT/capturas/$CAPTURA_NOME"
}

resumo() {
  # Só as linhas da Exp. 5.1 que não são da captura; mediana, p95 e máximo do atraso.
  awk -F, '$3=="5.1" && $4 !~ /^captura/ && $11!="" {print $6, $7, $11, $9}' "$CSV" | sort -k1,1 -k2,2n -k3,3g | awk '
    function flush() {
      if (n == 0) return
      p50 = v[int((n + 1) / 2)]; p95 = v[int(0.95 * n + 0.999)]
      printf "  %-9s RTT %3s ms  n=%-3d atraso mediana %8.3f  p95 %8.3f  máx %8.3f ms | escrita média %7.3f ms\n", b, r, n, p50, p95, v[n], w / n
    }
    { if ($1 != b || $2 != r) { flush(); b = $1; r = $2; n = 0; w = 0 } v[++n] = $3; w += $4 }
    END { flush() }'
}

case "${1:-}" in
  medir)   medir "${2:-30}" ;;
  captura) captura "${2:-5}" ;;
  resumo)  echo "Exp. 5.1 — atraso de replicação (ms), de $CSV:"; resumo ;;
  *) sed -n '2,13p' "$0"; exit 1 ;;
esac
