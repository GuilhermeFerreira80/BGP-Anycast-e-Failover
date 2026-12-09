#!/usr/bin/env python3
"""Experiência 4.1 — Cache HIT vs MISS (latência, débito e carga nos backends).

Responsável: Rodrigo Andrade (branch rodrigo)
Grava medições reais no formato de logs/rodrigo/MEDICOES.csv:
  data_hora,autor,exp,variante,repeticao_n,url,cache_status,latencia_ms,
  pedidos_por_s,taxa_hit_pct,no_app_servidor,ficheiro_captura,observacoes

Exemplos de uso:
  python scripts/edge/exp41_cache_benchmark.py --dry-run
  python scripts/edge/exp41_cache_benchmark.py --path /static/payload-100k.txt --requests 200 --repetitions 5 --captura DD-2627-Proj-Grp04-Cap04-01.pcapng
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import datetime, timezone
import json
from pathlib import Path
import statistics
import time
import urllib.error
import urllib.request


REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CSV = REPO_ROOT / "logs" / "rodrigo" / "MEDICOES.csv"
CSV_HEADER = [
    "data_hora",
    "autor",
    "exp",
    "variante",
    "repeticao_n",
    "url",
    "cache_status",
    "latencia_ms",
    "pedidos_por_s",
    "taxa_hit_pct",
    "no_app_servidor",
    "ficheiro_captura",
    "observacoes",
]


def http_request(url: str, method: str = "GET", timeout: float = 5.0) -> tuple[int, dict[str, str], bytes, float]:
    req = urllib.request.Request(url, method=method)
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        body = resp.read()
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        headers = {k.lower(): v for k, v in resp.headers.items()}
        return resp.status, headers, body, elapsed_ms


def reset_stub_stats(stub_urls: list[str]) -> None:
    for base in stub_urls:
        try:
            http_request(f"{base.rstrip('/')}/_stub/reset", method="POST", timeout=2.0)
        except Exception:
            pass


def read_stub_static_hits(stub_urls: list[str]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for base in stub_urls:
        try:
            _, _, body, _ = http_request(f"{base.rstrip('/')}/_stub/stats", method="GET", timeout=2.0)
            data = json.loads(body.decode("utf-8"))
            node = data.get("node", base)
            counts[node] = int(data.get("stats", {}).get("static_requests", 0))
        except Exception:
            counts[base] = -1
    return counts


def run_batch(urls: list[str], concurrency: int) -> dict:
    latencies: list[float] = []
    cache_statuses: list[str] = []
    app_nodes: set[str] = set()
    errors = 0

    def _worker(u: str) -> tuple[float, str, str, bool]:
        try:
            status, headers, _, ms = http_request(u)
            if status != 200:
                return ms, "ERR", "", True
            cs = headers.get("x-cache-status", "UNKNOWN").upper()
            node = headers.get("x-app-node", "")
            return ms, cs, node, False
        except Exception:
            return 0.0, "ERR", "", True

    t_start = time.perf_counter()
    if concurrency <= 1:
        results = [_worker(u) for u in urls]
    else:
        with ThreadPoolExecutor(max_workers=concurrency) as pool:
            results = list(pool.map(_worker, urls))
    total_s = time.perf_counter() - t_start

    for ms, cs, node, is_err in results:
        if is_err:
            errors += 1
        else:
            latencies.append(ms)
            cache_statuses.append(cs)
            if node:
                app_nodes.add(node)

    ok_count = len(latencies)
    hit_count = sum(1 for s in cache_statuses if s == "HIT")
    miss_count = sum(1 for s in cache_statuses if s == "MISS")
    hit_pct = (hit_count / ok_count * 100.0) if ok_count else 0.0
    rps = (ok_count / total_s) if total_s > 0 else 0.0
    mean_ms = statistics.mean(latencies) if latencies else 0.0
    p95_ms = (
        sorted(latencies)[max(0, int(0.95 * ok_count) - 1)]
        if ok_count >= 2
        else mean_ms
    )

    return {
        "ok": ok_count,
        "errors": errors,
        "hits": hit_count,
        "misses": miss_count,
        "hit_pct": hit_pct,
        "mean_ms": mean_ms,
        "p95_ms": p95_ms,
        "rps": rps,
        "app_nodes": sorted(app_nodes),
    }


def append_csv_rows(csv_path: Path, rows: list[dict]) -> None:
    file_exists = csv_path.exists() and csv_path.stat().st_size > 0
    with csv_path.open("a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=CSV_HEADER)
        if not file_exists:
            writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Exp. 4.1 — Benchmark Cache HIT vs MISS (Camada 2 CDN Edge)")
    parser.add_argument("--edge-url", default="http://127.0.0.1:8080", help="URL base do proxy edge")
    parser.add_argument(
        "--stubs",
        default="http://127.0.0.1:8001,http://127.0.0.1:8002",
        help="URLs dos stubs para contabilizar carga real nos backends (vazio para ignorar)",
    )
    parser.add_argument("--path", default="/static/payload-100k.txt", help="Caminho estático a testar")
    parser.add_argument("--requests", type=int, default=100, help="Pedidos por repetição e variante")
    parser.add_argument("--repetitions", type=int, default=3, help="Número de repetições")
    parser.add_argument("--concurrency", type=int, default=4, help="Concorrência de pedidos HTTP")
    parser.add_argument("--autor", default="Rodrigo Andrade", help="Nome do autor para o CSV")
    parser.add_argument("--captura", default="", help="Nome do ficheiro .pcapng associado (ex: DD-2627-Proj-Grp04-Cap04-01.pcapng)")
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV, help="Ficheiro CSV de saída")
    parser.add_argument("--dry-run", action="store_true", help="Não grava no CSV; apenas imprime os resultados")
    args = parser.parse_args()

    base = args.edge_url.rstrip("/")
    stub_urls = [s.strip() for s in args.stubs.split(",") if s.strip()]
    run_tag = int(time.time())
    rows_to_save: list[dict] = []

    print(f"=== Exp. 4.1: Cache HIT vs MISS | {base}{args.path} | {args.requests} reqs x {args.repetitions} reps (conc={args.concurrency}) ===")

    for rep in range(1, args.repetitions + 1):
        # --- Variante MISS (query string única força MISS real na cache) ---
        reset_stub_stats(stub_urls)
        miss_urls = [f"{base}{args.path}?exp=miss&run={run_tag}&r={rep}&i={i}" for i in range(args.requests)]
        res_miss = run_batch(miss_urls, args.concurrency)
        backend_hits_miss = read_stub_static_hits(stub_urls)
        total_backend_miss = sum(v for v in backend_hits_miss.values() if v >= 0)

        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        row_miss = {
            "data_hora": now_iso,
            "autor": args.autor,
            "exp": "Exp4.1",
            "variante": f"MISS_c{args.concurrency}_n{args.requests}",
            "repeticao_n": rep,
            "url": args.path,
            "cache_status": "MISS",
            "latencia_ms": f"{res_miss['mean_ms']:.3f}",
            "pedidos_por_s": f"{res_miss['rps']:.2f}",
            "taxa_hit_pct": f"{res_miss['hit_pct']:.2f}",
            "no_app_servidor": "+".join(res_miss["app_nodes"]) or "n/a",
            "ficheiro_captura": args.captura,
            "observacoes": f"p95={res_miss['p95_ms']:.3f}ms;erros={res_miss['errors']};carga_backends={total_backend_miss}({backend_hits_miss})",
        }
        rows_to_save.append(row_miss)
        print(
            f"[Rep {rep}] MISS | mean={res_miss['mean_ms']:.2f}ms p95={res_miss['p95_ms']:.2f}ms "
            f"| {res_miss['rps']:.1f} req/s | hit={res_miss['hit_pct']:.1f}% | backend_reqs={total_backend_miss}"
        )

        # --- Variante HIT (1 pedido warm-up + N pedidos ao mesmo URL em cache) ---
        hit_url = f"{base}{args.path}?exp=hit&run={run_tag}&r={rep}"
        http_request(hit_url)  # warm-up (MISS inicial)
        reset_stub_stats(stub_urls)
        hit_urls = [hit_url for _ in range(args.requests)]
        res_hit = run_batch(hit_urls, args.concurrency)
        backend_hits_hit = read_stub_static_hits(stub_urls)
        total_backend_hit = sum(v for v in backend_hits_hit.values() if v >= 0)

        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        row_hit = {
            "data_hora": now_iso,
            "autor": args.autor,
            "exp": "Exp4.1",
            "variante": f"HIT_c{args.concurrency}_n{args.requests}",
            "repeticao_n": rep,
            "url": args.path,
            "cache_status": "HIT",
            "latencia_ms": f"{res_hit['mean_ms']:.3f}",
            "pedidos_por_s": f"{res_hit['rps']:.2f}",
            "taxa_hit_pct": f"{res_hit['hit_pct']:.2f}",
            "no_app_servidor": "cache-edge",
            "ficheiro_captura": args.captura,
            "observacoes": f"p95={res_hit['p95_ms']:.3f}ms;erros={res_hit['errors']};carga_backends={total_backend_hit}({backend_hits_hit})",
        }
        rows_to_save.append(row_hit)
        print(
            f"[Rep {rep}] HIT  | mean={res_hit['mean_ms']:.2f}ms p95={res_hit['p95_ms']:.2f}ms "
            f"| {res_hit['rps']:.1f} req/s | hit={res_hit['hit_pct']:.1f}% | backend_reqs={total_backend_hit}"
        )

    if args.dry_run:
        print("\n[dry-run] Nenhuma linha escrita no CSV.")
    else:
        append_csv_rows(args.csv, rows_to_save)
        print(f"\nGravadas {len(rows_to_save)} medições reais em: {args.csv}")


if __name__ == "__main__":
    main()
