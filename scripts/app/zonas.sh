#!/bin/sh
# Gestão do ambiente da Camada 3 (2 zonas) — GN1-3.
#
# Uso (Git Bash no Windows, ou Linux):
#   sh scripts/app/zonas.sh up        arranca tudo, põe as rotas entre zonas e inicializa o CockroachDB
#   sh scripts/app/zonas.sh rotas     repõe as rotas (necessário depois de reiniciar um contentor)
#   sh scripts/app/zonas.sh estado    mostra contentores, nós CockroachDB e papel dos Redis
#   sh scripts/app/zonas.sh down      para e apaga tudo (os dados não são persistentes)
#
# Backend de estado da app:  STATE_BACKEND=redis sh scripts/app/zonas.sh up   (omissão: cockroach)
set -eu

DIR=$(cd "$(dirname "$0")/../../app" && pwd)
COMPOSE="docker compose -f $DIR/docker-compose.yml"

ZONA_A="app-a1 app-a2 db-a1 redis-a1 sentinel-a1"
ZONA_B="app-b1 app-b2 db-b1 db-b2 redis-b1 sentinel-b1 sentinel-b2"

# Adiciona a rota para a outra zona via router "wan", dentro do namespace de rede de
# cada contentor. Usa um contentor auxiliar (imagem grp04-wan, que tem o comando ip),
# para não ser preciso instalar nada nas imagens do Redis e do CockroachDB.
rota() {  # rota <contentor> <rede-destino> <gateway>
  if [ "$(docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null)" = "true" ]; then
    docker run --rm --net "container:$1" --cap-add NET_ADMIN grp04-wan \
      ip route replace "$2" via "$3"
    echo "  $1: $2 via $3"
  else
    echo "  $1: parado (ignorado)"
  fi
}

rotas() {
  echo "Rotas entre zonas:"
  for c in $ZONA_A; do rota "$c" 172.16.2.0/24 172.16.1.1; done
  for c in $ZONA_B; do rota "$c" 172.16.1.0/24 172.16.2.1; done
}

init_crdb() {
  echo "CockroachDB init:"
  i=0
  until out=$(docker exec db-b1 ./cockroach init --insecure --host=172.16.2.31:26257 2>&1); do
    case "$out" in *"already been initialized"*) echo "  já inicializado"; return 0 ;; esac
    i=$((i + 1)); [ $i -ge 20 ] && { echo "$out"; return 1; }
    sleep 2
  done
  echo "  $out"
}

lease_b() {
  # Decisão do grupo (app/ESCOLHA_BD.md, 5.1): leaseholder na Zona B, junto da maioria dos nós.
  # Fica ao nível da base de dados cdn (as tabelas herdam, salvo configuração própria).
  docker exec db-b1 ./cockroach sql --insecure --host=172.16.2.31 -e \
    "CREATE DATABASE IF NOT EXISTS cdn; ALTER DATABASE cdn CONFIGURE ZONE USING constraints = '[]', lease_preferences = '[[+region=zona-b]]'" \
    >/dev/null && echo "  lease_preferences da base de dados cdn: region=zona-b"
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
  printf '  primário segundo o Sentinel: '
  docker exec sentinel-b1 redis-cli -p 26379 sentinel get-master-addr-by-name mymaster 2>/dev/null | tr '\n' ' '
  echo
}

case "${1:-}" in
  up)
    $COMPOSE up -d --build
    rotas
    init_crdb
    lease_b
    echo "Pronto. Apps: http://localhost:8011 8012 (Zona A), 8021 8022 (Zona B); CockroachDB UI: http://localhost:8080"
    ;;
  rotas)  rotas ;;
  estado) estado ;;
  down)   $COMPOSE down -v ;;
  *) sed -n '2,12p' "$0"; exit 1 ;;
esac
