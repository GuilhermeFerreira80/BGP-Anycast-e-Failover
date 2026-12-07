#!/usr/bin/env python3
"""Experiência 4.2 — Session Stickiness (cookie SERVERID) e queda de backend.

Responsável: Rodrigo Andrade (branch rodrigo)
Valida e mede:
  1. Estabilidade do stickiness: N pedidos consecutivos de um cliente mantêm-se no mesmo nó.
  2. (Com --with-failover) Queda do backend fixado (`docker stop`): verifica redirecionamento
     automático pelo HAProxy (`option redispatch`) e atualização do cookie `SERVERID`.
  3. (Com --with-total-outage) Queda de ambos os backends: mede tempo até `GET /health` -> 503
     e reposição automática dos contentores no final.

Grava resultados reais em logs/rodrigo/MEDICOES.csv (exceto com --dry-run).
"""

from __future__ import annotations

import argparse
import csv
from datetime import datetime, timezone
import http.cookiejar
from pathlib import Path
import statistics
import subprocess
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


def make_opener() -> tuple[urllib.request.OpenerDirector, http.cookiejar.CookieJar]:
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    return opener, jar


def get_cookie(jar: http.cookiejar.CookieJar, name: str) -> str:
    for c in jar:
        if c.name == name:
            return c.value
    return ""


def call_endpoint(opener: urllib.request.OpenerDirector, url: str, timeout: float = 10.0) -> tuple[int, dict[str, str], float]:
    t0 = time.perf_counter()
    try:
        with opener.open(url, timeout=timeout) as resp:
            resp.read()
            ms = (time.perf_counter() - t0) * 1000.0
            headers = {k.lower(): v for k, v in resp.headers.items()}
            return resp.status, headers, ms
    except urllib.error.HTTPError as exc:
        ms = (time.perf_counter() - t0) * 1000.0
        headers = {k.lower(): v for k, v in exc.headers.items()}
        return exc.code, headers, ms
    except (urllib.error.URLError, TimeoutError, OSError):
        ms = (time.perf_counter() - t0) * 1000.0
        return 0, {}, ms


def docker_cmd(action: str, containers: list[str]) -> None:
    subprocess.run(["docker", action, *containers], check=True, stdout=subprocess.DEVNULL)


def wait_health(opener: urllib.request.OpenerDirector, health_url: str, target_status: int, timeout_s: float = 15.0) -> tuple[bool, float]:
    t0 = time.perf_counter()
    while time.perf_counter() - t0 < timeout_s:
        status, _, _ = call_endpoint(opener, health_url)
        if status == target_status:
            return True, (time.perf_counter() - t0) * 1000.0
        time.sleep(0.25)
    return False, (time.perf_counter() - t0) * 1000.0


def append_csv_rows(csv_path: Path, rows: list[dict]) -> None:
    file_exists = csv_path.exists() and csv_path.stat().st_size > 0
    with csv_path.open("a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=CSV_HEADER)
        if not file_exists:
            writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Exp. 4.2 — Stickiness por SERVERID e failover de backend")
    parser.add_argument("--edge-url", default="http://127.0.0.1:8080", help="URL base do proxy edge")
    parser.add_argument("--requests", type=int, default=20, help="Pedidos por fase")
    parser.add_argument("--repetitions", type=int, default=1, help="Número de repetições")
    parser.add_argument("--backends", default="app-a1,app-a2", help="Nomes dos containers de backend")
    parser.add_argument("--with-failover", action="store_true", help="Para o backend fixado para testar failover do SERVERID")
    parser.add_argument("--with-total-outage", action="store_true", help="Para ambos os backends para medir /health -> 503")
    parser.add_argument("--autor", default="Rodrigo Andrade", help="Nome do autor para o CSV")
    parser.add_argument("--captura", default="", help="Nome do ficheiro .pcapng associado (ex: DD-2627-Proj-Grp04-Cap04-02.pcapng)")
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV, help="Ficheiro CSV de saída")
    parser.add_argument("--dry-run", action="store_true", help="Não grava no CSV; apenas imprime os resultados")
    args = parser.parse_args()

    base = args.edge_url.rstrip("/")
    api_url = f"{base}/api/whoami"
    health_url = f"{base}/health"
    backend_list = [b.strip() for b in args.backends.split(",") if b.strip()]
    rows_to_save: list[dict] = []

    print(f"=== Exp. 4.2: Stickiness & Failover | {api_url} | reps={args.repetitions} ===")

    try:
        for rep in range(1, args.repetitions + 1):
            opener, jar = make_opener()

            # --- Fase A: Stickiness normal ---
            latencies: list[float] = []
            nodes: list[str] = []
            t_start = time.perf_counter()
            for _ in range(args.requests):
                status, headers, ms = call_endpoint(opener, api_url)
                if status == 200:
                    latencies.append(ms)
                    nodes.append(headers.get("x-app-node", "unknown"))
            dur_s = time.perf_counter() - t_start

            pinned = nodes[0] if nodes else "unknown"
            same_count = sum(1 for n in nodes if n == pinned)
            sticky_pct = (same_count / len(nodes) * 100.0) if nodes else 0.0
            cookie_val = get_cookie(jar, "SERVERID")
            mean_ms = statistics.mean(latencies) if latencies else 0.0
            rps = len(latencies) / dur_s if dur_s > 0 else 0.0

            rows_to_save.append(
                {
                    "data_hora": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "autor": args.autor,
                    "exp": "Exp4.2",
                    "variante": "stickiness_estavel",
                    "repeticao_n": rep,
                    "url": "/api/whoami",
                    "cache_status": "BYPASS",
                    "latencia_ms": f"{mean_ms:.3f}",
                    "pedidos_por_s": f"{rps:.2f}",
                    "taxa_hit_pct": "0.00",
                    "no_app_servidor": pinned,
                    "ficheiro_captura": args.captura,
                    "observacoes": f"stickiness={same_count}/{len(nodes)}({sticky_pct:.1f}%);SERVERID={cookie_val}",
                }
            )
            print(
                f"[Rep {rep}] Stickiness normal: {same_count}/{len(nodes)} ({sticky_pct:.1f}%) "
                f"em {pinned} | SERVERID={cookie_val} | mean={mean_ms:.2f}ms"
            )

            # --- Fase B: Queda do nó fixado ---
            if args.with_failover and pinned in backend_list and len(backend_list) >= 2:
                other = [b for b in backend_list if b != pinned][0]
                print(f"  -> A parar {pinned} para medir failover para {other}...")
                docker_cmd("stop", [pinned])

                fo_latencies: list[float] = []
                fo_nodes: list[str] = []
                fo_errors = 0
                t_fo = time.perf_counter()
                for _ in range(args.requests):
                    status, headers, ms = call_endpoint(opener, api_url)
                    if status == 200:
                        fo_latencies.append(ms)
                        fo_nodes.append(headers.get("x-app-node", "unknown"))
                    else:
                        fo_errors += 1
                fo_dur_s = time.perf_counter() - t_fo

                new_cookie = get_cookie(jar, "SERVERID")
                new_node = fo_nodes[-1] if fo_nodes else "none"
                fo_mean_ms = statistics.mean(fo_latencies) if fo_latencies else 0.0
                fo_rps = len(fo_latencies) / fo_dur_s if fo_dur_s > 0 else 0.0

                rows_to_save.append(
                    {
                        "data_hora": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "autor": args.autor,
                        "exp": "Exp4.2",
                        "variante": "failover_1_backend",
                        "repeticao_n": rep,
                        "url": "/api/whoami",
                        "cache_status": "BYPASS",
                        "latencia_ms": f"{fo_mean_ms:.3f}",
                        "pedidos_por_s": f"{fo_rps:.2f}",
                        "taxa_hit_pct": "0.00",
                        "no_app_servidor": new_node,
                        "ficheiro_captura": args.captura,
                        "observacoes": f"parou={pinned};novo_SERVERID={new_cookie};erros={fo_errors};ok={len(fo_latencies)}/{args.requests}",
                    }
                )
                print(
                    f"[Rep {rep}] Failover {pinned} -> {new_node} | novo SERVERID={new_cookie} "
                    f"| erros={fo_errors} | mean={fo_mean_ms:.2f}ms"
                )

                # --- Fase C: Queda total (ambos os backends) -> /health 503 ---
                if args.with_total_outage:
                    print(f"  -> A parar {other} para medir deteção /health -> 503...")
                    docker_cmd("stop", [other])
                    reached_503, detect_ms = wait_health(opener, health_url, 503, timeout_s=15.0)
                    rows_to_save.append(
                        {
                            "data_hora": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                            "autor": args.autor,
                            "exp": "Exp4.2",
                            "variante": "queda_total_health_503",
                            "repeticao_n": rep,
                            "url": "/health",
                            "cache_status": "BYPASS",
                            "latencia_ms": f"{detect_ms:.1f}",
                            "pedidos_por_s": "0.00",
                            "taxa_hit_pct": "0.00",
                            "no_app_servidor": "none",
                            "ficheiro_captura": args.captura,
                            "observacoes": f"health_503={reached_503};tempo_detecao_ms={detect_ms:.1f}",
                        }
                    )
                    print(f"[Rep {rep}] Queda total: /health->503={reached_503} em {detect_ms:.1f}ms")

                # Repor backends e aguardar recuperação antes da próxima repetição
                print(f"  -> A repor {backend_list}...")
                docker_cmd("start", backend_list)
                recovered, rec_ms = wait_health(opener, health_url, 200, timeout_s=15.0)
                print(f"  -> Recuperação /health->200={recovered} em {rec_ms:.1f}ms")
                time.sleep(2.5)  # aguarda ambos os nós passarem rise=2

    finally:
        if args.with_failover or args.with_total_outage:
            try:
                docker_cmd("start", backend_list)
            except Exception:
                pass

    if args.dry_run:
        print("\n[dry-run] Nenhuma linha escrita no CSV.")
    else:
        append_csv_rows(args.csv, rows_to_save)
        print(f"\nGravadas {len(rows_to_save)} medições reais em: {args.csv}")


if __name__ == "__main__":
    main()
