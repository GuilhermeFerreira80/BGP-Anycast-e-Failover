#!/bin/sh
# Exp. 5.2 — latência de escrita vs RTT entre zonas: Redis (assíncrono) vs CockroachDB (consenso) (GN2-2).
#
# Uso (Git Bash ou Linux, com o ambiente arrancado por zonas.sh up):
#   sh scripts/app/exp52.sh medir [n]     todas as combinações, n repetições (omissão 30)
#   sh scripts/app/exp52.sh captura [n]   captura Cap05-02 (CockroachDB, RTT 60, lease em B e em A, n escritas)
#   sh scripts/app/exp52.sh analisar [-v] idas e voltas pela WAN por escrita capturada (-v: linha temporal completa)
#   sh scripts/app/exp52.sh resumo        mediana / p95 da latência de escrita por variante e RTT
#
# Combinações de "medir":
#   base de dados : redis | cockroach com lease em zona-b | cockroach com lease em zona-a
#   origem        : A | B   (zona de onde parte a escrita)
#   nível         : app (POST /api/cart/items) | bd (uma escrita direta na base de dados)
#   RTT           : 0 / 30 / 60 / 100 ms
set -eu
. "$(dirname "$0")/lib_exp.sh"

CLIENTE="$ROOT/scripts/app/exp52_cliente.py"
CAPTURA_NOME="DD-2627-Proj-Grp04-Cap05-02.pcapng"
JANELAS="$ROOT/logs/goncalo/exp52_janelas_captura.txt"
PY=${PYTHON:-python}

correr() {  # correr <base> <rtt> <n> <origem> <nivel> <lease> [captura]
  cliente "$4" "$CLIENTE" "$1" "$2" "$3" "$AUTOR" "$4" "$5" "$6" "${7:-}" | tee -a "$CSV" \
    | awk -F, '{ s += $9; n++ } END { if (n) printf "      %-4s n=%-3d escrita média %9.3f ms\n", "'"$5"'", n, s / n }'
}

medir() {
  n=${1:-30}
  verificar_redis
  backend redis
  for rtt in 0 30 60 100; do
    netem_rtt "$rtt"
    for o in A B; do
      echo ">> redis, RTT $rtt ms, origem $o"
      for nv in app bd; do correr redis "$rtt" "$n" "$o" "$nv" -; done
    done
  done
  backend cockroach
  for z in zona-b zona-a; do
    fixar_lease "$z"
    for rtt in 0 30 60 100; do
      netem_rtt "$rtt"
      for o in A B; do
        echo ">> cockroach, lease em $z, RTT $rtt ms, origem $o"
        for nv in app bd; do correr cockroach "$rtt" "$n" "$o" "$nv" "$z"; done
      done
      l=$(lease_atual)
      [ "$l" = "region=$z " ] || echo "   ATENÇÃO: o leaseholder saiu de $z durante a série (atual: $l)"
    done
  done
  netem_rtt 0
  resumo
}

captura() {
  n=${1:-3}
  backend cockroach
  netem_rtt 60
  bb="br-$(docker network inspect -f '{{.Id}}' grp04-app_zona-b | cut -c1-12)"
  docker rm -f cap52 >/dev/null 2>&1 || true
  : > "$JANELAS"
  # Bridge da Zona B, porta 26257: todo o tráfego CockroachDB que atravessa a WAN passa aqui
  # exatamente uma vez, e também se vê o tráfego interno da Zona B (db-b1 <-> db-b2).
  docker run -d --name cap52 --net host --cap-add NET_ADMIN --cap-add NET_RAW grp04-wan \
    dumpcap -q -f "tcp port 26257" -i "$bb" -w /tmp/cap.pcapng >/dev/null
  sleep 2
  for z in zona-b zona-a; do
    fixar_lease "$z"
    for o in A B; do
      echo ">> captura: lease em $z, origem $o, $n escritas pela app"
      echo "# lease em $z, origem $o" >> "$JANELAS"
      cliente "$o" "$CLIENTE" cockroach 60 "$n" "$AUTOR" "$o" app "$z" "$CAPTURA_NOME" \
        2>> "$JANELAS" | tee -a "$CSV" | awk -F, '{printf "   rep %s escrita %s ms\n", $5, $9}'
    done
  done
  sleep 1
  docker kill -s INT cap52 >/dev/null; sleep 2
  docker cp cap52:/tmp/cap.pcapng "$ROOT/capturas/$CAPTURA_NOME"
  docker rm -f cap52 >/dev/null
  netem_rtt 0
  ls -l "$ROOT/capturas/$CAPTURA_NOME"
}

analisar() {
  docker run --rm -i grp04-wan sh -c 'cat > /tmp/c.pcapng && tshark -r /tmp/c.pcapng -Y "tcp.len>0" \
      -T fields -E separator=, -e frame.time_epoch -e ip.src -e ip.dst -e tcp.len' \
    < "$ROOT/capturas/$CAPTURA_NOME" | PYTHONIOENCODING=utf-8 $PY "$ROOT/scripts/app/analisar_cap52.py" "$JANELAS" 60 ${1:-}
}

resumo() {
  echo "Exp. 5.2 — latência de escrita (ms), de $CSV:"
  awk -F, -v OFS='|' '$3=="5.2" && $4 !~ /^captura/ && $14=="" { print $6 ", " $4, $7, $9 }' "$CSV" \
  | sort -t'|' -k1,1 -k2,2n -k3,3g | awk -F'|' '
    function med(a, n) { return (n % 2) ? a[(n + 1) / 2] : (a[n / 2] + a[n / 2 + 1]) / 2 }
    function flush() {
      if (n == 0) return
      printf "  %-52s RTT %3s ms  n=%-3d mediana %8.3f  p95 %8.3f  mín %8.3f  máx %8.3f\n", \
        k, r, n, med(v, n), v[int(0.95 * n + 0.999)], v[1], v[n]
    }
    { if ($1 != k || $2 != r) { flush(); k = $1; r = $2; n = 0 } v[++n] = $3 }
    END { flush() }'
  e=$(awk -F, '$3=="5.2" && $14!=""' "$CSV" | wc -l)
  [ "$e" = 0 ] || echo "  ($e escritas com erro, excluídas do resumo; ver coluna observacoes)"
}

case "${1:-}" in
  medir)    medir "${2:-30}" ;;
  captura)  captura "${2:-3}" ;;
  analisar) analisar "${2:-}" ;;
  resumo)   resumo ;;
  *) sed -n '2,16p' "$0"; exit 1 ;;
esac
