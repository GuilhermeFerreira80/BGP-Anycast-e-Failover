"""Exp. 5.2 — cliente de medição da latência de escrita.

Corre num contentor DENTRO da zona de origem (172.16.<z>.100, rota para a outra zona via router
"wan"), lançado por exp52.sh: comporta-se como um nó dessa zona. O pedido à app ou ao nó de base
de dados da própria zona é local; o que atravessa a WAN é o que a base de dados precisa de fazer
para confirmar a escrita (ou, no Redis a partir da Zona B, o próprio pedido ao primário na Zona A).

Uso: python exp52_cliente.py <base> <rtt> <n> <autor> <origem A|B> <nivel app|bd> <lease> [captura]
  nivel app : POST /api/cart/items em app-<origem>1 (transação da app: INSERT + SELECT + COMMIT)
  nivel bd  : uma única escrita diretamente na base de dados, a partir da zona de origem
              redis     -> HINCRBY no primário (descoberto pelo Sentinel)
              cockroach -> INSERT ... ON CONFLICT em autocommit, no nó CockroachDB da zona de origem
  lease     : zona-a | zona-b (CockroachDB) ou "-" (Redis); só vai para a coluna "variante"

Escreve uma linha CSV por repetição (colunas de logs/goncalo/MEDICOES.csv). Com [captura],
escreve também no stderr "JANELA <inicio_epoch> <fim_epoch>" por escrita, para a análise.
"""
from __future__ import annotations

import csv
import datetime as dt
import http.client
import json
import sys
import time
import uuid

APPS = {"A": ("172.16.1.21", 8000), "B": ("172.16.2.21", 8000)}
CRDB = {"A": "172.16.1.31", "B": "172.16.2.31"}
SENTINELS = {  # primeiro o(s) Sentinel(s) da própria zona
    "A": [("172.16.1.36", 26379), ("172.16.2.36", 26379), ("172.16.2.37", 26379)],
    "B": [("172.16.2.36", 26379), ("172.16.2.37", 26379), ("172.16.1.36", 26379)],
}
AQUECIMENTO = 3
PAUSA_S = 0.1


def escritor_app(origem):
    conn = http.client.HTTPConnection(*APPS[origem], timeout=10)

    def escrever(sid):
        conn.request("POST", "/api/cart/items", body=json.dumps({"item": "exp52", "qty": 1}),
                     headers={"Cookie": f"SESSIONID={sid}", "Content-Type": "application/json"})
        r = conn.getresponse()
        r.read()
        if r.status != 201:
            raise RuntimeError(f"HTTP {r.status}")
    return escrever, "POST /api/cart/items"


def escritor_bd(base, origem):
    if base == "redis":
        from redis.sentinel import Sentinel
        primario = Sentinel(SENTINELS[origem], socket_timeout=5).master_for("mymaster", socket_timeout=5)

        def escrever(sid):
            primario.hincrby(f"cart:{sid}", "exp52", 1)
        return escrever, "HINCRBY direto no primário"

    import psycopg
    conn = psycopg.connect(f"postgresql://root@{CRDB[origem]}:26257/cdn?sslmode=disable", autocommit=True)

    def escrever(sid):
        conn.execute(
            """INSERT INTO cart_items (session_id, item, qty) VALUES (%s, 'exp52', 1)
               ON CONFLICT (session_id, item) DO UPDATE SET qty = cart_items.qty + excluded.qty""",
            (sid,))
    return escrever, f"INSERT ON CONFLICT autocommit direto em db-{origem.lower()}1"


def main() -> int:
    base, rtt, n, autor, origem, nivel, lease = sys.argv[1:8]
    n = int(n)
    captura = sys.argv[8] if len(sys.argv) > 8 else ""
    escrever, operacao = escritor_app(origem) if nivel == "app" else escritor_bd(base, origem)
    # Sem vírgulas: a variante vai para uma coluna do CSV lido com awk -F,
    variante = f"origem {origem}; {'app' if nivel == 'app' else 'BD direta'}"
    if base == "cockroach":
        variante += f"; lease em {lease}"
    if captura:
        variante = "captura: " + variante
    out = csv.writer(sys.stdout, lineterminator="\n")

    for _ in range(AQUECIMENTO):          # abre ligações; não é registado
        escrever(uuid.uuid4().hex)

    for i in range(1, n + 1):
        sid = uuid.uuid4().hex
        quando = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        e0 = time.time()
        t0 = time.perf_counter_ns()
        obs = ""
        try:
            escrever(sid)
        except Exception as e:  # registado, não escondido
            obs = f"erro: {type(e).__name__}: {e}"
        t1 = time.perf_counter_ns()
        e1 = time.time()
        if captura:
            print(f"JANELA {e0:.6f} {e1:.6f}", file=sys.stderr)
        out.writerow([quando, autor, "5.2", variante, i, base, rtt, operacao,
                      f"{(t1 - t0) / 1e6:.3f}", "", "", "", captura, obs])
        sys.stdout.flush()
        time.sleep(PAUSA_S)
    return 0


if __name__ == "__main__":
    sys.exit(main())
