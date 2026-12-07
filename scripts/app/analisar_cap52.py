"""Análise da captura Cap05-02: quantas idas e voltas pela WAN custa cada escrita.

Entrada (stdin): linhas "epoch,ip_src,ip_dst,tcp_len" (tshark: segmentos com dados, porta 26257,
capturados na bridge da Zona B). Argumentos: <ficheiro de janelas> <rtt_ms> [-v]
O ficheiro de janelas (escrito pelo exp52_cliente.py) tem linhas "# lease em ..., origem ..."
seguidas de "JANELA <inicio_epoch> <fim_epoch>", uma por escrita.

Método:
 1. Em cada escrita, só os segmentos que atravessam a WAN (origem e destino em zonas diferentes).
 2. Segmentos seguidos no mesmo sentido (< 2 ms) juntam-se numa "rajada"; uma rajada seguida, em
    menos de 3 ms, de outra no sentido oposto é uma "troca" (pedido + resposta). Como a captura é
    na bridge da Zona B, a resposta de B sai logo a seguir ao pedido chegar; quando o pedido parte
    de B, a resposta chega um RTT depois e a troca não aparece junta (é visível em -v).
 3. Ruído: o CockroachDB troca mensagens de fundo (heartbeats, liveness) a toda a hora. Só contam
    as trocas que aparecem em TODAS as escritas do grupo, no mesmo instante (±6 ms) e com tamanho
    semelhante (pedido ou resposta ±25 %).
 4. Trocas comuns separadas por menos de RTT/2 pertencem à mesma "ronda". N.º de rondas = n.º de
    idas e voltas pela WAN que a escrita teve de esperar.
"""
from __future__ import annotations

import sys


def zona(ip: str) -> str:
    return {"1": "A", "2": "B"}.get(ip.split(".")[2], "?")


def rajadas(cruz):
    out = []  # [t_inicio, sentido, bytes, t_fim]
    for t, sentido, n in cruz:
        if out and out[-1][1] == sentido and t - out[-1][3] < 0.002:
            out[-1][2] += n
            out[-1][3] = t
        else:
            out.append([t, sentido, n, t])
    return out


def trocas(raj, ini):
    out = []  # (offset_ms, sentido_pedido, bytes_pedido, bytes_resposta)
    for a, b in zip(raj, raj[1:]):
        if a[1] != b[1] and b[0] - a[3] < 0.003:
            out.append((1000 * (a[0] - ini), a[1], a[2], b[2]))
    return out


def parecido(x, y):
    return abs(x - y) <= 0.25 * max(x, y)


def main() -> int:
    janelas_f, rtt = sys.argv[1], float(sys.argv[2])
    verboso = "-v" in sys.argv
    pacotes = []
    for linha in sys.stdin:
        p = linha.strip().split(",")
        if len(p) == 4 and p[3]:
            pacotes.append((float(p[0]), p[1], p[2], int(p[3])))
    pacotes.sort()

    grupos, atual = [], None
    with open(janelas_f, encoding="utf-8") as f:
        for linha in f:
            linha = linha.strip()
            if linha.startswith("#"):
                atual = (linha[1:].strip(), [])
                grupos.append(atual)
            elif linha.startswith("JANELA") and atual:
                _, ini, fim = linha.split()
                atual[1].append((float(ini), float(fim)))

    for nome, janelas in grupos:
        print(f"\n=== {nome}  (RTT {rtt:g} ms, {len(janelas)} escritas)")
        por_escrita = []
        for k, (ini, fim) in enumerate(janelas, 1):
            cruz = [(t, f"{zona(s)}->{zona(d)}", n) for t, s, d, n in pacotes
                    if ini <= t <= fim and zona(s) != zona(d)]
            raj = rajadas(cruz)
            tr = trocas(raj, ini)
            por_escrita.append(tr)
            print(f"  escrita {k}: {1000 * (fim - ini):6.1f} ms, {len(cruz):3d} segmentos na WAN, {len(tr):2d} trocas")
            if verboso:
                for r in raj:
                    print(f"       +{1000 * (r[0] - ini):7.1f} ms  {r[1]}  {r[2]:6d} B")

        comuns = [x for x in por_escrita[0]
                  if all(any(abs(x[0] - y[0]) <= 6 and x[1] == y[1]
                             and (parecido(x[2], y[2]) or parecido(x[3], y[3])) for y in outra)
                         for outra in por_escrita[1:])]
        rondas = []
        for x in comuns:
            if rondas and x[0] - rondas[-1][-1][0] < rtt / 2:
                rondas[-1].append(x)
            else:
                rondas.append([x])
        print(f"  trocas comuns às {len(janelas)} escritas (offset na escrita 1, pedido -> resposta):")
        for i, r in enumerate(rondas, 1):
            desc = "; ".join(f"+{x[0]:.1f} ms {x[1]} {x[2]} B -> {x[3]} B" for x in r)
            print(f"    ronda {i}: {desc}")
        if not rondas:
            print("    nenhuma")
        print(f"  => idas e voltas pela WAN por escrita: {len(rondas)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
