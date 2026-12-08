#!/bin/sh
# Exp. 5.3 — queda de uma zona: disponibilidade de escrita, perda de dados e quórum (GN2-3).
#
# Uso (Git Bash ou Linux, com o ambiente arrancado por zonas.sh up):
#   sh scripts/app/exp53.sh medir [reps]                 todas as combinações (omissão: 3 repetições)
#   sh scripts/app/exp53.sh uma <base> <falha> <rep> [captura]   uma corrida (redis|cockroach; queda-A|queda-B|particao)
#   sh scripts/app/exp53.sh resumo
#
# Cada corrida (60 s, RTT 60 ms): escritores contínuos nas duas zonas (POST a cada 50 ms, sessão
# própria); aos 10 s injeta-se a falha, aos 40 s recupera-se; no fim lê-se o carrinho de cada
# sessão e compara-se com as escritas confirmadas.
#   queda-A  : docker kill a todos os contentores da Zona A (app, db-a1, redis-a1, sentinel-a1)
#   queda-B  : docker kill a todos os contentores da Zona B (zona com a maioria dos nós)
#   particao : as duas zonas vivas mas isoladas (interface da Zona A do router wan em baixo)
# CockroachDB com o leaseholder fixado na Zona B (decisão do grupo para a integração).
# Dados brutos de cada corrida em logs/goncalo/exp53/ ; uma linha por escritor em MEDICOES.csv.
set -eu
. "$(dirname "$0")/lib_exp.sh"

PY=${PYTHON:-python}
DIR="$ROOT/logs/goncalo/exp53"
RTT=60
DURACAO=60; ANTES=10; FALHA_S=30
ZONA_A="app-a1 app-a2 db-a1 redis-a1 sentinel-a1"
ZONA_B="app-b1 app-b2 db-b1 db-b2 redis-b1 sentinel-b1 sentinel-b2"

agora() { docker exec wan date +%s.%N; }   # relógio da VM do Docker (o mesmo dos contentores)

iface_a() { docker exec wan ip -o -4 addr show | awk '$4 ~ /^172\.16\.1\.1\// {print $2}'; }

falhar() {
  case "$1" in
    queda-A)  docker kill $ZONA_A >/dev/null ;;
    queda-B)  docker kill $ZONA_B >/dev/null ;;
    particao) docker exec wan ip link set dev "$(iface_a)" down ;;
  esac
}

recuperar() {
  case "$1" in
    queda-A)  docker start $ZONA_A >/dev/null; sh "$ROOT/scripts/app/zonas.sh" rotas >/dev/null ;;
    queda-B)  docker start $ZONA_B >/dev/null; sh "$ROOT/scripts/app/zonas.sh" rotas >/dev/null ;;
    particao) docker exec wan ip link set dev "$(iface_a)" up; netem_rtt "$RTT" ;;
  esac
}

esperar_apps() {
  for _ in $(seq 1 60); do
    ok=1
    for c in app-a1 app-b1; do
      [ "$(docker inspect -f '{{.State.Health.Status}}' $c 2>/dev/null)" = healthy ] || ok=0
    done
    [ $ok = 1 ] && return 0
    sleep 1
  done
  echo "   AVISO: apps não ficaram saudáveis em 60 s"
}

repor_redis() {  # volta a pôr o primário na Zona A (redis-a1), se um failover o tiver mudado
  for _ in $(seq 1 120); do
    m=$(docker exec sentinel-b1 redis-cli -p 26379 sentinel get-master-addr-by-name mymaster | head -1 | tr -d '\r')
    [ "$m" = "172.16.1.35" ] && return 0
    if docker exec redis-a1 redis-cli info replication 2>/dev/null | tr -d '\r' | grep -q '^master_link_status:up'; then
      docker exec sentinel-b1 redis-cli -p 26379 sentinel failover mymaster >/dev/null 2>&1 || true
      sleep 5
    else
      sleep 2
    fi
  done
  echo "   AVISO: não foi possível repor o primário Redis em redis-a1"; exit 1
}

crdb_3_vivos() {  # crdb_3_vivos <tentativas> : espera (2 s por tentativa) até haver 3 nós vivos
  for _ in $(seq 1 "$1"); do
    vivos=$(docker exec db-b1 ./cockroach node status --insecure --host=172.16.2.31 --format=csv 2>/dev/null \
            | awk -F, 'NR>1 && $NF=="true"' | wc -l)
    [ "$vivos" = 3 ] && return 0
    sleep 2
  done
  return 1
}

preparar() {  # preparar <base>
  if [ "$1" = redis ]; then
    repor_redis
    backend redis primario
  else
    # Antes de cada corrida o cluster tem de ter os 3 nós vivos. Observado (2026-12-08): depois das
    # quedas/partições das corridas Redis, o db-a1 ficou ~25 min sem voltar ao cluster apesar de a
    # rede estar reposta, e só voltou com um reinício. Se acontecer, reiniciam-se os nós (antes da
    # corrida, nunca durante) e fica um AVISO na saída.
    if ! crdb_3_vivos 15; then
      echo "   AVISO: CockroachDB sem os 3 nós vivos; a reiniciar db-a1 db-b1 db-b2 antes da corrida"
      docker restart db-a1 db-b1 db-b2 >/dev/null
      sh "$ROOT/scripts/app/zonas.sh" rotas >/dev/null
      crdb_3_vivos 60 || { echo "   ERRO: o cluster não recuperou"; exit 1; }
    fi
    backend cockroach
    fixar_lease zona-b
  fi
  netem_rtt "$RTT"
  esperar_apps
}

uma() {  # uma <base> <falha> <rep> [captura]
  base=$1; falha=$2; rep=$3; cap=${4:-}
  p="$DIR/${base}_${falha}_r${rep}"
  mkdir -p "$DIR"
  echo ">> $base, $falha, repetição $rep"
  preparar "$base"

  if [ -n "$cap" ]; then
    ba="br-$(docker network inspect -f '{{.Id}}' grp04-app_zona-a | cut -c1-12)"
    bb="br-$(docker network inspect -f '{{.Id}}' grp04-app_zona-b | cut -c1-12)"
    docker rm -f cap53 >/dev/null 2>&1 || true
    docker run -d --name cap53 --net host --cap-add NET_ADMIN --cap-add NET_RAW grp04-wan \
      dumpcap -q -s 200 -f "tcp port 6379 or tcp port 26379 or tcp port 8000" -i "$ba" -i "$bb" -w /tmp/cap.pcapng >/dev/null
    # -s 200: só os primeiros 200 bytes de cada pacote (cabeçalhos + início do comando HTTP/Redis),
    # para a captura de 60 s caber no GitHub
    sleep 2
  fi

  cliente A "$ROOT/scripts/app/exp53_escritor.py" A "$DURACAO" 50 3 > "${p}_A.csv" &
  pa=$!
  cliente B "$ROOT/scripts/app/exp53_escritor.py" B "$DURACAO" 50 3 > "${p}_B.csv" &
  pb=$!
  sleep "$ANTES"
  tf=$(agora); falhar "$falha"; echo "   falha injetada"
  sleep "$FALHA_S"
  tr=$(agora); recuperar "$falha"; echo "   recuperação injetada"
  wait $pa $pb || true
  printf 'falha %s\nrecuperacao %s\n' "$tf" "$tr" > "${p}_meta.txt"

  esperar_apps; sleep 10   # deixa terminar a ressincronização antes de verificar os dados
  for z in A B; do
    sid=$(head -1 "${p}_${z}.csv" | awk '{print $2}' | tr -d '\r')
    docker run --rm --network name=grp04-app_zona-b,ip=172.16.2.101 grp04-app \
      curl -s -m 10 -H "Cookie: SESSIONID=$sid" http://172.16.2.21:8000/api/cart > "${p}_final_${z}.json"
  done

  if [ -n "$cap" ]; then
    docker kill -s INT cap53 >/dev/null; sleep 2
    docker cp cap53:/tmp/cap.pcapng "$ROOT/capturas/$cap"
    docker rm -f cap53 >/dev/null
  fi
  # Devolve 3 se a corrida for inválida (ambiente não cumpriu o guião; ver exp53_analisar.py)
  PYTHONIOENCODING=utf-8 $PY "$ROOT/scripts/app/exp53_analisar.py" "$p" "$base" "$falha" "$rep" "$RTT" "$AUTOR" "$CSV" "$cap"
}

uma_valida() {  # uma_valida <base> <falha> <rep> [captura] : repete (rep, repb, repc) até ter uma corrida válida
  for suf in "" b c; do
    if uma "$1" "$2" "$3$suf" "${4:-}"; then return 0; fi
    echo "   a repetir a corrida $1 $2 $3"
  done
  echo "   ERRO: 3 corridas inválidas seguidas para $1 $2 $3"; return 1
}

medir() {  # medir [reps] [bases]
  reps=${1:-3}
  for base in ${2:-redis cockroach}; do
    for falha in queda-A queda-B particao; do
      for r in $(seq 1 "$reps"); do
        cap=""
        # Cap05-03: partição com Redis (split-brain), 1.ª repetição
        [ "$base-$falha-$r" = redis-particao-1 ] && cap=DD-2627-Proj-Grp04-Cap05-03.pcapng
        uma_valida "$base" "$falha" "$r" "$cap"
      done
    done
  done
  netem_rtt 0
  [ "$(lease_atual)" = "region=zona-b " ] || fixar_lease zona-b
}

resumo() {
  echo "Exp. 5.3 — queda de uma zona (RTT $RTT ms), de $CSV:"
  awk -F, '$3=="5.3" { printf "  %-9s %-30s r%s perdidas=%s\n      %s\n", $6, $4, $5, $12, $14 }' "$CSV"
}

case "${1:-}" in
  medir)  medir "${2:-3}" "${3:-redis cockroach}" ;;
  uma)    uma_valida "${2:?base}" "${3:?falha}" "${4:-1}" "${5:-}" ;;
  resumo) resumo ;;
  *) sed -n '2,19p' "$0"; exit 1 ;;
esac
