#!/bin/sh
# Camada 3 no ambiente INTEGRADO (Fase 3, I3-3) — Gonçalo.
#
# Pré-requisito: a Camada 1 (Guilherme) já está a correr e criou as redes grp04-zona-a e grp04-zona-b:
#   bash scripts/rede/integracao_rede.sh up
#
# Uso (Git Bash no Windows, ou Linux), a partir da raiz do repositório:
#   sh scripts/app/integracao_app.sh up         arranca app + BD nas LANs das zonas, rotas via FRR, cockroach init, lease em B
#   sh scripts/app/integracao_app.sh rotas      repõe as rotas (obrigatório depois de reiniciar/arrancar um contentor)
#   sh scripts/app/integracao_app.sh vigiar     fica a correr e repõe as rotas sozinho sempre que um contentor arranca (Exp. 6.1)
#   sh scripts/app/integracao_app.sh verificar  testes do I3-3: rotas, caminho pelos FRR, /health, contrato, edge
#   sh scripts/app/integracao_app.sh estado     contentores, nós CockroachDB, papéis Redis
#   sh scripts/app/integracao_app.sh down       para e apaga os contentores desta camada (as redes são da Camada 1)
#
# Backend de estado: STATE_BACKEND=redis sh scripts/app/integracao_app.sh up   (omissão: cockroach)
#
# Encaminhamento (sem o contentor "wan" das Fases 1/2): em cada contentor da zona <z>
#   172.16.<outra>.0/24  via 172.16.<z>.1   -> replicação e tráfego entre zonas pelos routers FRR + tc netem do frr-tier1
#   10.10.0.0/16         via 172.16.<z>.1   -> respostas aos clientes (client-a 10.10.1.100, client-b 10.10.2.100)
# A rota por omissão continua no gateway Docker (.254), para as portas publicadas no anfitrião (127.0.0.1:80xx).
# As imagens do CockroachDB e do Redis não têm o comando "ip": as rotas são instaladas por um contentor
# auxiliar (imagem grp04-wan, só com iproute2) que partilha o namespace de rede de cada contentor.
set -eu
export MSYS_NO_PATHCONV=1   # Git Bash: não converter caminhos nos argumentos do docker

ROOT=$(cd "$(dirname "$0")/../.." && { pwd -W 2>/dev/null || pwd; })
COMPOSE="docker compose -f $ROOT/app/docker-compose.integrado.yml"
COMPOSE_ISOLADO="docker compose -f $ROOT/app/docker-compose.yml"
PY=${PYTHON:-python}

ZONA_A="app-a1 app-a2 db-a1 redis-a1 sentinel-a1"
ZONA_B="app-b1 app-b2 db-b1 db-b2 redis-b1 sentinel-b1 sentinel-b2"
APPS="app-a1:8011 app-a2:8012 app-b1:8021 app-b2:8022"

aux() {  # aux <contentor> <comando...> : corre um comando no namespace de rede do contentor
  c=$1; shift
  docker run --rm --net "container:$c" --cap-add NET_ADMIN --cap-add NET_RAW grp04-wan "$@"
}

zona_de() { case " $ZONA_A " in *" $1 "*) echo 1 ;; *) echo 2 ;; esac; }

imagem_aux() {
  docker image inspect grp04-wan >/dev/null 2>&1 || docker build -q -t grp04-wan "$ROOT/app/wan" >/dev/null
}

redes_camada1() {
  for n in grp04-zona-a grp04-zona-b; do
    docker network inspect "$n" >/dev/null 2>&1 || {
      echo "ERRO: a rede $n não existe. Arranque primeiro a Camada 1: bash scripts/rede/integracao_rede.sh up" >&2
      exit 1
    }
  done
}

rota_contentor() {  # rota_contentor <contentor>
  c=$1
  [ "$(docker inspect -f '{{.State.Running}}' "$c" 2>/dev/null)" = "true" ] || { echo "  $c: parado (ignorado)"; return 0; }
  z=$(zona_de "$c"); o=$((3 - z)); gw=172.16.$z.1
  aux "$c" sh -c "ip route replace 172.16.$o.0/24 via $gw && ip route replace 10.10.0.0/16 via $gw"
  echo "  $c: 172.16.$o.0/24 e 10.10.0.0/16 via $gw"
}

rotas() {
  imagem_aux
  echo "Rotas via routers FRR (frr-edge-a 172.16.1.1 / frr-edge-b 172.16.2.1):"
  for c in $ZONA_A $ZONA_B; do rota_contentor "$c"; done
}

vigiar() {
  imagem_aux
  echo "A vigiar arranques de contentores da Camada 3 (Ctrl+C para sair)..."
  docker events --filter type=container --filter event=start --format '{{.Actor.Attributes.name}}' |
  while read -r c; do
    case " $ZONA_A $ZONA_B " in *" $c "*) sleep 1; rota_contentor "$c" ;; esac
  done
}

init_crdb() {
  echo "CockroachDB init:"
  i=0
  until out=$(docker exec db-b1 ./cockroach init --insecure --host=172.16.2.31:26257 2>&1); do
    case "$out" in *"already been initialized"*) echo "  já inicializado"; return 0 ;; esac
    i=$((i + 1)); [ $i -ge 30 ] && { echo "$out"; return 1; }
    sleep 2
  done
  echo "  $out"
}

lease_b() {  # decisão do grupo (app/ESCOLHA_BD.md, 5.1): leaseholder na Zona B, junto da maioria
  docker exec db-b1 ./cockroach sql --insecure --host=172.16.2.31 -e \
    "CREATE DATABASE IF NOT EXISTS cdn; ALTER DATABASE cdn CONFIGURE ZONE USING constraints = '[]', lease_preferences = '[[+region=zona-b]]'" \
    >/dev/null && echo "  lease_preferences da base de dados cdn: region=zona-b"
}

esperar_health() {
  echo "À espera de GET /health = 200 nos 4 nós de aplicação:"
  for par in $APPS; do
    c=${par%%:*}; i=0; code=000
    while [ $i -lt 60 ]; do
      code=$(docker exec "$c" curl -s -o /dev/null -w '%{http_code}' --max-time 3 http://localhost:8000/health 2>/dev/null || echo 000)
      [ "$code" = 200 ] && break
      i=$((i + 1)); sleep 2
    done
    echo "  $c: $code"
  done
}

up() {
  redes_camada1
  # O ambiente isolado das Fases 1/2 usa as mesmas sub-redes e nomes de contentores: tem de estar em baixo.
  $COMPOSE_ISOLADO down -v >/dev/null 2>&1 || true
  $COMPOSE up -d --build
  rotas
  init_crdb
  lease_b
  esperar_health
  echo "Pronto. Apps no anfitrião: http://127.0.0.1:8011 8012 (Zona A), 8021 8022 (Zona B); CockroachDB UI: http://127.0.0.1:8080"
}

verificar() {
  imagem_aux
  falhas=0
  ok()  { echo "  OK    $*"; }
  nok() { echo "  FALHA $*"; falhas=$((falhas + 1)); }

  echo "1) Rotas instaladas (via .1 = router FRR da zona):"
  for c in $ZONA_A $ZONA_B; do
    z=$(zona_de "$c"); o=$((3 - z))
    r=$(aux "$c" ip route get 172.16.$o.31 2>/dev/null | head -1)
    case "$r" in *"via 172.16.$z.1 "*) ok "$c -> 172.16.$o.0/24 via 172.16.$z.1" ;; *) nok "$c: $r" ;; esac
  done

  echo "2) Caminho entre zonas (traceroute app-a1 -> db-b1) — deve passar pelos routers FRR:"
  aux app-a1 traceroute -n -w 1 -q 1 -m 8 172.16.2.31 2>/dev/null | sed 's/^/     /'
  saltos=$(aux app-a1 traceroute -n -w 1 -q 1 -m 8 172.16.2.31 2>/dev/null | tail -n +2 | wc -l)
  [ "$saltos" -ge 3 ] && ok "$saltos saltos (não é ligação direta)" || nok "só $saltos saltos"

  echo "3) RTT entre zonas (ping app-a1 -> db-b1, 5 pacotes; depende do netem do frr-tier1):"
  aux app-a1 ping -c 5 -i 0.2 -q 172.16.2.31 2>/dev/null | tail -2 | sed 's/^/     /'

  echo "4) Respostas aos clientes (rota 10.10.0.0/16):"
  for c in app-a1 app-b1; do
    z=$(zona_de "$c")
    r=$(aux "$c" ip route get 10.10.$z.100 2>/dev/null | head -1)
    case "$r" in *"via 172.16.$z.1 "*) ok "$c -> 10.10.$z.100 via 172.16.$z.1" ;; *) nok "$c: $r" ;; esac
  done
  if docker inspect client-a >/dev/null 2>&1; then
    for par in client-a:172.16.1.21 client-b:172.16.2.21 client-a:172.16.2.21; do
      cl=${par%%:*}; ip=${par#*:}
      body=$(docker exec "$cl" sh -c "wget -q -T 3 -O - http://$ip:8000/api/whoami 2>/dev/null || curl -s -m 3 http://$ip:8000/api/whoami" 2>/dev/null || true)
      case "$body" in *'"node"'*) ok "$cl -> $ip:8000/api/whoami: $body" ;; *) nok "$cl -> $ip:8000/api/whoami sem resposta" ;; esac
    done
  else
    echo "     (client-a/client-b não estão a correr: teste ignorado)"
  fi

  echo "5) CockroachDB: nós vivos e leaseholder em B:"
  vivos=$(docker exec db-b1 ./cockroach node status --insecure --host=172.16.2.31 --format=csv 2>/dev/null \
          | awk -F, 'NR>1 && $(NF-1)=="true" && $NF=="true"' | wc -l)
  [ "$vivos" -eq 3 ] && ok "3 nós vivos" || nok "$vivos nós vivos (esperado 3)"
  pref=$(docker exec db-b1 ./cockroach sql --insecure --host=172.16.2.31 --format=csv -e \
         "SHOW ZONE CONFIGURATION FROM DATABASE cdn" 2>/dev/null | grep -o 'zona-b' | head -1)
  [ "$pref" = zona-b ] && ok "lease_preferences = region=zona-b" || nok "lease_preferences não encontrado"

  echo "6) GET /health nos 4 nós de aplicação:"
  for par in $APPS; do
    c=${par%%:*}
    code=$(docker exec "$c" curl -s -o /dev/null -w '%{http_code}' --max-time 3 http://localhost:8000/health 2>/dev/null || echo 000)
    [ "$code" = 200 ] && ok "$c /health 200" || nok "$c /health $code"
  done

  echo "7) Contrato e sessão partilhada entre zonas (smoke_test.py pelas portas do anfitrião):"
  if $PY "$ROOT/scripts/app/smoke_test.py" http://127.0.0.1:8011 http://127.0.0.1:8021 >/tmp/smoke_int.txt 2>&1; then
    ok "smoke_test: $(tail -1 /tmp/smoke_int.txt)"
  else
    nok "smoke_test"; sed 's/^/     /' /tmp/smoke_int.txt
  fi

  echo "8) Proxies edge do Rodrigo (se estiverem a correr):"
  for e in edge-a:1 edge-b:2; do
    n=${e%%:*}; z=${e#*:}
    if [ "$(docker inspect -f '{{.State.Running}}' "$n" 2>/dev/null)" = "true" ]; then
      h=$(aux "$n" wget -q -T 3 -O - "http://172.16.$z.10/health" 2>/dev/null || true)
      case "$h" in *'"healthy_backends":2'*) ok "$n /health: $h" ;; *) nok "$n /health: ${h:-sem resposta}" ;; esac
    else
      echo "     $n não está a correr (Camada 2 ainda não arrancada): ignorado"
    fi
  done

  echo
  [ "$falhas" -eq 0 ] && echo "I3-3: TUDO OK" || { echo "I3-3: $falhas falha(s)"; return 1; }
}

estado() {
  $COMPOSE ps --format 'table {{.Name}}\t{{.Status}}'
  echo; echo "CockroachDB (nós):"
  docker exec db-b1 ./cockroach node status --insecure --host=172.16.2.31:26257 \
    --format=csv 2>/dev/null | awk -F, '{printf "  %-4s %-20s %-16s %s\n", $1, $2, $7, $NF}' \
    || echo "  indisponível"
  echo; echo "Redis (papéis):"
  for r in redis-a1 redis-b1; do
    printf '  %s: ' "$r"
    docker exec "$r" redis-cli info replication 2>/dev/null | grep -E '^role' | tr -d '\r' || echo "parado"
  done
}

case "${1:-}" in
  up)        up ;;
  rotas)     rotas ;;
  vigiar)    vigiar ;;
  verificar) verificar ;;
  estado)    estado ;;
  down)      $COMPOSE down -v ;;
  *) sed -n '2,25p' "$0"; exit 1 ;;
esac
