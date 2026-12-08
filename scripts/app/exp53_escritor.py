"""Exp. 5.3 — escritor contínuo (corre num contentor dentro de uma zona, lançado por exp53.sh).

Faz POST /api/cart/items no nó app-<zona>1 a intervalos fixos, durante <duracao_s>, sempre na
mesma sessão, com um item diferente por escrita ("<zona>-<seq>"). Assim, no fim, comparar o
carrinho com as escritas confirmadas (HTTP 201) diz exatamente que escritas se perderam.

Uso: python exp53_escritor.py <zona A|B> <duracao_s> <intervalo_ms> <timeout_s>
Saída: 1.ª linha "SID <session_id>"; depois uma linha por escrita:
       <epoch_inicio>,<seq>,<item>,<resultado>,<latencia_ms>
       resultado = código HTTP (201 = confirmada) ou nome da exceção (ex.: timeout)
"""
from __future__ import annotations

import http.client
import json
import sys
import time
import uuid

APPS = {"A": "172.16.1.21", "B": "172.16.2.21"}


def main() -> int:
    zona, dur, intervalo, timeout = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]) / 1000, float(sys.argv[4])
    sid = uuid.uuid4().hex
    print(f"SID {sid}", flush=True)
    conn = None
    seq = 0
    fim = time.time() + dur
    proximo = time.time()
    while time.time() < fim:
        seq += 1
        item = f"{zona}-{seq}"
        t0 = time.time()
        p0 = time.perf_counter()
        try:
            if conn is None:
                conn = http.client.HTTPConnection(APPS[zona], 8000, timeout=timeout)
            conn.request("POST", "/api/cart/items", body=json.dumps({"item": item, "qty": 1}),
                         headers={"Cookie": f"SESSIONID={sid}", "Content-Type": "application/json"})
            r = conn.getresponse()
            r.read()
            res = str(r.status)
        except Exception as e:  # falha registada, nunca escondida
            res = type(e).__name__
            try:
                conn.close()
            except Exception:
                pass
            conn = None
        lat = (time.perf_counter() - p0) * 1000
        print(f"{t0:.6f},{seq},{item},{res},{lat:.3f}", flush=True)
        proximo += intervalo
        espera = proximo - time.time()
        if espera > 0:
            time.sleep(espera)
        else:
            proximo = time.time()   # atrasado (ex.: timeout): não acumular rajadas
    return 0


if __name__ == "__main__":
    sys.exit(main())
