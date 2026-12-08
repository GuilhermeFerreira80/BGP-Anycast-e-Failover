"""Exp. 5.3 — análise de uma corrida (corre no PC, só biblioteca padrão).

Uso: python exp53_analisar.py <prefixo> <base> <falha> <rep> <rtt> <autor> <csv_medicoes> [captura]
Lê:  <prefixo>_meta.txt          (linhas "falha <epoch>" e "recuperacao <epoch>")
     <prefixo>_<Z>.csv            (saída do exp53_escritor.py, Z = A e B)
     <prefixo>_final_<Z>.json     (GET /api/cart da sessão do escritor Z, no fim)
Acrescenta uma linha por escritor a <csv_medicoes> e imprime o resumo.

Métricas por escritor:
  confirmadas     escritas com HTTP 201
  falhadas        escritas sem 201 (erro HTTP, timeout, ligação recusada)
  perdidas        confirmadas que NÃO estão no carrinho final (perda de dados)
  sem_confirmacao falhadas no cliente que ESTÃO no carrinho final (resultado ambíguo: a base
                  de dados aplicou, mas a resposta não chegou)
  indisponibilidade  maior intervalo entre duas escritas confirmadas com pelo menos uma falha
                  pelo meio (ms); 0 se nunca falhou
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import statistics
import sys


def main() -> int:
    prefixo, base, falha, rep, rtt, autor, csv_med = sys.argv[1:8]
    captura = sys.argv[8] if len(sys.argv) > 8 else ""
    meta = {}
    with open(f"{prefixo}_meta.txt", encoding="utf-8") as f:
        for linha in f:
            k, v = linha.split()
            meta[k] = float(v)
    t_falha, t_rec = meta["falha"], meta["recuperacao"]

    # Validação da corrida: o ambiente (Docker) tem de ter cumprido o guião. Observado em 2026-12-08:
    # o Docker Desktop bloqueou em algumas corridas, os escritores pararam antes do fim e/ou a
    # recuperação foi injetada muito depois dos 30 s. Essas corridas não medem o sistema.
    motivos = []
    if not 29 <= t_rec - t_falha <= 35:
        motivos.append(f"recuperacao injetada a +{t_rec - t_falha:.1f} s (esperado ~30 s)")
    for z in ("A", "B"):
        with open(f"{prefixo}_{z}.csv", encoding="utf-8") as f:
            ts = [float(l.split(",")[0]) for l in f if l[:1].isdigit()]
        if not ts or ts[-1] - ts[0] < 58:
            motivos.append(f"escritor {z} so cobriu {ts[-1] - ts[0] if ts else 0:.1f} s (esperado 60 s)")
    invalida = bool(motivos)

    linhas = []
    for z in ("A", "B"):
        ops = []
        with open(f"{prefixo}_{z}.csv", encoding="utf-8") as f:
            for linha in f:
                linha = linha.strip()
                if not linha or linha.startswith("SID"):
                    continue
                t, seq, item, res, lat = linha.split(",")
                ops.append((float(t), item, res, float(lat)))
        try:
            with open(f"{prefixo}_final_{z}.json", encoding="utf-8") as f:
                final = {x["item"] for x in json.load(f)["items"]}
        except (OSError, ValueError, KeyError):
            final = None

        ok = [o for o in ops if o[2] == "201"]
        nok = [o for o in ops if o[2] != "201"]
        conf = {o[1] for o in ok}
        perdidas = len(conf - final) if final is not None else ""
        ambiguas = len({o[1] for o in nok} & final) if final is not None else ""

        janela, ultimo_ok, houve_falha = 0.0, None, False
        for t, _, res, lat in ops:
            if res == "201":
                if ultimo_ok is not None and houve_falha:
                    janela = max(janela, (t + lat / 1000 - ultimo_ok) * 1000)
                ultimo_ok, houve_falha = t + lat / 1000, False
            else:
                houve_falha = True
        if houve_falha and ultimo_ok is not None:      # nunca recuperou até ao fim
            janela = max(janela, (ops[-1][0] - ultimo_ok) * 1000)

        primeira_falha = next((t for t, _, r, _ in ops if r != "201" and t >= t_falha - 1), None)
        rec_ok = next((t for t, _, r, _ in ops if r == "201" and primeira_falha and t > primeira_falha), None)
        erros = {}
        for o in nok:
            erros[o[2]] = erros.get(o[2], 0) + 1

        obs = (f"confirmadas={len(ok)}; falhadas={len(nok)}; indisponibilidade={janela:.0f} ms; "
               f"1.a falha={'+%.0f ms apos a falha' % ((primeira_falha - t_falha) * 1000) if primeira_falha else 'nenhuma'}; "
               f"1.a escrita ok depois={'+%.0f ms apos a falha' % ((rec_ok - t_falha) * 1000) if rec_ok else '-'}; "
               f"recuperacao injetada=+{(t_rec - t_falha) * 1000:.0f} ms; "
               f"aplicadas sem confirmacao={ambiguas}; erros={' '.join(f'{k}:{v}' for k, v in sorted(erros.items())) or '-'}")
        mediana = f"{statistics.median(o[3] for o in ok):.3f}" if ok else ""
        quando = dt.datetime.fromtimestamp(t_falha).strftime("%Y-%m-%d %H:%M:%S")
        if invalida:
            obs = "INVALIDA (" + " / ".join(motivos) + "); " + obs
        linhas.append([quando, autor, "5.3-invalida" if invalida else "5.3",
                       f"{falha}; escritor na zona {z}", rep, base, rtt,
                       "POST continuo a cada 50 ms (60 s)", mediana, "", "", perdidas, captura, obs])
        print(f"   escritor {z}: perdidas={perdidas} | {obs}")

    with open(csv_med, "a", encoding="utf-8", newline="") as f:
        csv.writer(f, lineterminator="\n").writerows(linhas)
    if invalida:
        print("   CORRIDA INVÁLIDA: " + " / ".join(motivos))
        return 3
    return 0


if __name__ == "__main__":
    sys.exit(main())
