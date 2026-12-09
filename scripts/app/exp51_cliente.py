"""Exp. 5.1 — cliente de medição do atraso de replicação (escrita na Zona A -> leitura na Zona B).

Corre DENTRO de um contentor ligado às duas redes (172.16.1.100 e 172.16.2.100), lançado por
scripts/app/exp51.sh. Assim o pedido à app de cada zona não atravessa a WAN: só a replicação
entre bases de dados atravessa o router "wan" (com o netem). O relógio é o mesmo para a escrita
e para a leitura (sem problemas de sincronização entre máquinas).

Cada repetição:
  1. POST /api/cart/items em app-a1 (Zona A), sessão nova  -> t_ack (resposta 201 recebida)
  2. GET /api/cart em app-b1 (Zona B) em ciclo, sem pausa, até o item aparecer (máx. 5 s)
  atraso_replicacao_ms = fim da 1.ª leitura que vê o item - t_ack   (limite superior; inclui
                         a duração dessa leitura, registada em latencia_leitura_ms)

Escreve uma linha CSV por repetição no stdout, com as colunas de logs/goncalo/MEDICOES.csv.
Uso: python exp51_cliente.py <base_dados> <rtt_ms> <n> <autor> [ficheiro_captura] [variante]
Só usa a biblioteca padrão.
"""
from __future__ import annotations

import csv
import datetime as dt
import http.client
import json
import sys
import time
import uuid

APP_A = ("172.16.1.21", 8000)   # app-a1
APP_B = ("172.16.2.21", 8000)   # app-b1
TIMEOUT_S = 5.0
PAUSA_S = 0.2


class Cliente:
    """Ligação HTTP persistente (keep-alive), refeita se cair."""

    def __init__(self, host_port):
        self.host_port = host_port
        self.conn = None

    def pedido(self, method, path, sid, body=None):
        headers = {"Cookie": f"SESSIONID={sid}"}
        data = None
        if body is not None:
            data = json.dumps(body)
            headers["Content-Type"] = "application/json"
        for tentativa in (1, 2):
            try:
                if self.conn is None:
                    self.conn = http.client.HTTPConnection(*self.host_port, timeout=TIMEOUT_S)
                self.conn.request(method, path, body=data, headers=headers)
                r = self.conn.getresponse()
                return r.status, r.read()
            except (OSError, http.client.HTTPException):
                self.conn = None
                if tentativa == 2:
                    raise


def ms(a: int, b: int) -> str:
    return f"{(b - a) / 1e6:.3f}"


def main() -> int:
    base, rtt, n, autor = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
    captura = sys.argv[5] if len(sys.argv) > 5 else ""
    variante = (sys.argv[6] if len(sys.argv) > 6 else "") or "escrita app-a1 -> leitura app-b1"
    a, b = Cliente(APP_A), Cliente(APP_B)
    out = csv.writer(sys.stdout, lineterminator="\n")

    # Aquecimento: abre as ligações e garante que os dois nós respondem.
    for c in (a, b):
        st, _ = c.pedido("GET", "/health", "0" * 32)
        if st != 200:
            print(f"# nó {c.host_port} não está saudável ({st})", file=sys.stderr)
            return 1

    for i in range(1, n + 1):
        sid = uuid.uuid4().hex
        item = f"exp51-{i}"
        quando = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        t0 = time.perf_counter_ns()
        st, _ = a.pedido("POST", "/api/cart/items", sid, {"item": item, "qty": 1})
        t_ack = time.perf_counter_ns()
        if st != 201:
            out.writerow([quando, autor, "5.1", variante, i, base, rtt, "POST A / GET B",
                          ms(t0, t_ack), "", "", "", captura, f"POST falhou: HTTP {st}"])
            continue

        leituras, visto, s, e = 0, False, t_ack, t_ack
        while (time.perf_counter_ns() - t_ack) / 1e9 < TIMEOUT_S:
            s = time.perf_counter_ns()
            st, data = b.pedido("GET", "/api/cart", sid)
            e = time.perf_counter_ns()
            leituras += 1
            if st == 200 and any(x["item"] == item for x in json.loads(data)["items"]):
                visto = True
                break

        out.writerow([
            quando, autor, "5.1", variante, i, base, rtt, "POST A / GET B",
            ms(t0, t_ack),                      # latencia_escrita_ms
            ms(s, e),                           # latencia_leitura_ms (a leitura que viu o item)
            ms(t_ack, e) if visto else "",      # atraso_replicacao_ms
            0 if visto else f"não visível em {TIMEOUT_S:.0f} s",
            captura,
            f"leituras até ver={leituras}",
        ])
        sys.stdout.flush()
        time.sleep(PAUSA_S)
    return 0


if __name__ == "__main__":
    sys.exit(main())
