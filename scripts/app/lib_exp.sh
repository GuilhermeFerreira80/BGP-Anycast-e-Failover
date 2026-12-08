#!/bin/sh
# Funções comuns às experiências da Camada 3 (Exp. 5.2 e seguintes). Usar com:  . "$(dirname "$0")/lib_exp.sh"
# (o exp51.sh tem as suas próprias cópias, porque já tinha produzido medições quando esta biblioteca foi criada)

export MSYS_NO_PATHCONV=1   # Git Bash: não converter caminhos /tmp/... nos comandos docker

# No Git Bash, "pwd -W" dá C:/... (o docker.exe percebe); no Linux usa-se o pwd normal.
ROOT=${ROOT:-$(cd "$(dirname "$0")/../.." && { pwd -W 2>/dev/null || pwd; })}
COMPOSE="docker compose -f $ROOT/app/docker-compose.yml"
CSV="${MEDICOES_CSV:-$ROOT/logs/goncalo/MEDICOES.csv}"   # MEDICOES_CSV=/caminho/ensaio.csv para ensaios
AUTOR="Gonçalo Fresco"

netem_rtt() {  # netem_rtt <rtt_ms> : 0 remove o netem
  if [ "$1" = 0 ]; then sh "$ROOT/scripts/app/netem.sh" off >/dev/null
  else sh "$ROOT/scripts/app/netem.sh" set "$1" >/dev/null; fi
}

backend() {  # backend redis|cockroach [primario] : recria as apps com esse backend e repõe as rotas
  # Redis: por omissão a Zona B lê da réplica local; com "primario" lê do primário (Exp. 5.3).
  echo ">> backend $1 ${2:-}"
  if [ "$1" = redis ] && [ "${2:-}" = primario ]; then
    STATE_BACKEND=redis $COMPOSE up -d app-a1 app-a2 app-b1 app-b2 >/dev/null 2>&1
  elif [ "$1" = redis ]; then
    STATE_BACKEND=redis REDIS_READ_URL_B=redis://172.16.2.35:6379/0 \
      $COMPOSE up -d app-a1 app-a2 app-b1 app-b2 >/dev/null 2>&1
  else
    STATE_BACKEND=cockroach $COMPOSE up -d app-a1 app-a2 app-b1 app-b2 >/dev/null 2>&1
  fi
  sh "$ROOT/scripts/app/zonas.sh" rotas >/dev/null
  for _ in $(seq 1 30); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' app-b1)" = healthy ] && \
    [ "$(docker inspect -f '{{.State.Health.Status}}' app-a1)" = healthy ] && return 0
    sleep 1
  done
  echo "apps não ficaram saudáveis"; exit 1
}

verificar_redis() {  # o primário tem de estar na Zona A (redis-a1)
  m=$(docker exec sentinel-b1 redis-cli -p 26379 sentinel get-master-addr-by-name mymaster | head -1 | tr -d '\r')
  if [ "$m" != "172.16.1.35" ]; then
    echo "O primário Redis é $m (devia ser 172.16.1.35). Fazer: sh scripts/app/zonas.sh down && sh scripts/app/zonas.sh up"
    exit 1
  fi
}

sql() {  # sql "<instrução>" : corre no CockroachDB (saída CSV, sem cabeçalho)
  docker exec db-b1 ./cockroach sql --insecure --host=172.16.2.31 --format=csv -e "$1" | tail -n +2
}

lease_atual() {  # localidades distintas dos leaseholders dos ranges da base de dados cdn
  sql "SELECT DISTINCT lease_holder_locality FROM [SHOW RANGES FROM DATABASE cdn WITH DETAILS]" | tr -d '\r' | tr '\n' ' '
}

fixar_lease() {  # fixar_lease zona-a|zona-b : lease_preferences nas tabelas e espera que o lease mude
  z=$1
  for t in cart_items sessions; do
    # constraints='[]' (sem restrições às réplicas) é exigido pelo CockroachDB para aceitar lease_preferences.
    docker exec db-b1 ./cockroach sql --insecure --host=172.16.2.31 -e \
      "ALTER TABLE cdn.$t CONFIGURE ZONE USING constraints = '[]', lease_preferences = '[[+region=$z]]'" >/dev/null
  done
  printf ">> lease_preferences = region=%s; à espera do leaseholder" "$z"
  for i in $(seq 1 60); do
    if [ "$(lease_atual)" = "region=$z " ]; then echo " ok (${i}x2 s)"; return 0; fi
    printf '.'; sleep 2
  done
  echo; echo "O leaseholder não mudou para $z em 120 s (atual: $(lease_atual))"; exit 1
}

cliente() {  # cliente <A|B> <script.py> <args...> : corre um script Python num contentor DENTRO da zona
  # indicada (172.16.<z>.100), com a rota para a outra zona via router "wan", como um nó dessa zona.
  case "$1" in
    A) rede=grp04-app_zona-a ip=172.16.1.100 outra=172.16.2.0/24 gw=172.16.1.1 ;;
    B) rede=grp04-app_zona-b ip=172.16.2.100 outra=172.16.1.0/24 gw=172.16.2.1 ;;
    *) echo "cliente: zona inválida $1"; exit 1 ;;
  esac
  s=$2; shift 2
  docker run --rm -i --network "name=$rede,ip=$ip" --cap-add NET_ADMIN grp04-app \
    sh -c 'ip route add "$1" via "$2" && shift 2 && cat > /tmp/c.py && python /tmp/c.py "$@"' _ \
    "$outra" "$gw" "$@" < "$s"
}
