#!/usr/bin/env python3
"""Exp. 6.1 (I3-4): Failover ponta a ponta nas 3 camadas integradas
(FRR BGP+BFD + tc netem 60ms + HAProxy edge-a/b + FastAPI + CockroachDB).
Gera capturas/DD-2627-Proj-Grp04-Cap06-01.pcapng (rede), Cap06-02.pcapng (edge)
e Cap06-03.pcapng (app) e escreve logs/integracao/MEDICOES.csv.
"""

import csv
import json
import re
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAPTURAS = ROOT / "capturas"
MEDICOES_CSV = ROOT / "logs" / "integracao" / "MEDICOES.csv"
EDITCAP = r"C:\Program Files\Wireshark\editcap.exe"
TSHARK = r"C:\Program Files\Wireshark\tshark.exe"
BASH = r"C:\Program Files\Git\bin\bash.exe"


def run(cmd: list[str], check: bool = True) -> str:
    res = subprocess.run(cmd, capture_output=True, text=True, check=check)
    return res.stdout.strip()


def get_iface_by_ip(container: str, ip_prefix: str) -> str:
    out = run(["docker", "exec", container, "sh", "-c", f"ip -o -4 addr show | awk '$4 ~ /^{ip_prefix}\\// {{print $2}}'"])
    return out.splitlines()[0].strip()


def wait_bfd_up(timeout_s: float = 20.0) -> None:
    t0 = time.monotonic()
    while time.monotonic() - t0 < timeout_s:
        out = run(["docker", "exec", "frr-isp-a", "vtysh", "-c", "show bfd peers brief"], check=False)
        if "up" in out.lower():
            return
        time.sleep(0.25)


def curl_client_a(method: str, path: str, data: str | None = None, timeout: float = 1.0) -> tuple[int, dict[str, str], str]:
    cmd = [
        "docker", "exec", "client-a", "curl", "-s", "-i",
        "--max-time", str(timeout),
        "-b", "/tmp/exp61_cookies.txt", "-c", "/tmp/exp61_cookies.txt",
        "-X", method,
    ]
    if data is not None:
        cmd.extend(["-H", "Content-Type: application/json", "-d", data])
    cmd.append(f"http://192.168.100.1{path}")
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not res.stdout:
        return 0, {}, ""
    parts = res.stdout.replace("\r\n", "\n").split("\n\n", 1)
    hdr_block = parts[0]
    body = parts[1] if len(parts) > 1 else ""
    lines = hdr_block.splitlines()
    m = re.match(r"HTTP/\S+\s+(\d+)", lines[0]) if lines else None
    code = int(m.group(1)) if m else 0
    headers: dict[str, str] = {}
    for ln in lines[1:]:
        if ":" in ln:
            k, v = ln.split(":", 1)
            headers[k.strip().lower()] = v.strip()
    return code, headers, body.strip()


def wait_zone_a_ready(timeout_s: float = 30.0) -> None:
    t0 = time.monotonic()
    while time.monotonic() - t0 < timeout_s:
        code, hdrs, _ = curl_client_a("GET", "/api/whoami", timeout=1.0)
        if code == 200 and hdrs.get("x-zone") == "A":
            return
        time.sleep(0.3)
    raise RuntimeError("Zona A nao ficou pronta a tempo")


def start_captures() -> list[tuple[str, subprocess.Popen, Path, Path]]:
    specs = [
        ("cap-exp61-rede", "frr-isp-a", CAPTURAS / "_cap06_01.pcap", CAPTURAS / "DD-2627-Proj-Grp04-Cap06-01.pcapng"),
        ("cap-exp61-edge", "edge-b",    CAPTURAS / "_cap06_02.pcap", CAPTURAS / "DD-2627-Proj-Grp04-Cap06-02.pcapng"),
        ("cap-exp61-app",  "app-b1",    CAPTURAS / "_cap06_03.pcap", CAPTURAS / "DD-2627-Proj-Grp04-Cap06-03.pcapng"),
    ]
    procs = []
    for cname, target, raw_p, out_p in specs:
        subprocess.run(["docker", "rm", "-f", cname], capture_output=True)
        raw_p.unlink(missing_ok=True)
        p = subprocess.Popen(
            [
                "docker", "run", "--rm", "--name", cname,
                f"--net=container:{target}",
                "-v", f"{CAPTURAS}:/capturas",
                "--entrypoint", "tcpdump",
                "grp04-client",
                "-i", "any", "-U", "-w", f"/capturas/{raw_p.name}",
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        procs.append((cname, p, raw_p, out_p))
    time.sleep(2.0)
    return procs


def stop_captures(procs: list[tuple[str, subprocess.Popen, Path, Path]]) -> None:
    for cname, p, raw_p, out_p in procs:
        subprocess.run(["docker", "stop", "-t", "2", cname], capture_output=True)
        try:
            p.wait(timeout=10)
        except subprocess.TimeoutExpired:
            p.kill()
        if raw_p.exists() and raw_p.stat().st_size > 0:
            subprocess.run([EDITCAP, "-F", "pcapng", str(raw_p), str(out_p)], check=True)
            raw_p.unlink(missing_ok=True)
            pkts = len(run([TSHARK, "-r", str(out_p)], check=False).splitlines())
            print(f"Captura {out_p.name}: {out_p.stat().st_size} bytes, {pkts} tramas")


def main() -> None:
    CAPTURAS.mkdir(exist_ok=True)

    # Aplica tc netem 60ms RTT entre zonas no frr-tier1 e confirma BFD Up
    run([BASH, "scripts/rede/netem.sh", "set", "60"])
    wait_bfd_up()

    rows = []
    cap_procs = None

    try:
        # === Variante 1: Falha silenciosa bidirecional do enlace ISP-A <-> Edge-A com BFD (N=3) ===
        for rep in range(1, 4):
            wait_zone_a_ready()
            wait_bfd_up()
            run(["docker", "exec", "client-a", "rm", "-f", "/tmp/exp61_cookies.txt"])

            if rep == 1:
                cap_procs = start_captures()

            # 1. Cliente A cria carrinho na Zona A
            c1, h1, b1 = curl_client_a("POST", "/api/cart/items", '{"item":"router-frr","qty":1}', timeout=2.0)
            c2, h2, b2 = curl_client_a("POST", "/api/cart/items", '{"item":"switch-l3","qty":2}', timeout=2.0)
            assert c1 == 201 and c2 == 201, f"Falha ao criar carrinho: c1={c1} c2={c2}"
            zone_before = h2.get("x-zone", "?")
            edge_before = h2.get("x-edge-node", "?")
            app_before = h2.get("x-app-node", "?")
            cart_before = json.loads(b2)
            sid_before = cart_before.get("session_id", "")

            # 2. Injeta falha silenciosa bidirecional (loss 100% nos dois lados do enlace ISP-A <-> Edge-A)
            dev_isp = get_iface_by_ip("frr-isp-a", r"10\.1\.1\.1")
            dev_edge = get_iface_by_ip("frr-edge-a", r"10\.1\.1\.2")
            t0 = time.monotonic()
            ts_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            run(["docker", "exec", "frr-isp-a", "tc", "qdisc", "replace", "dev", dev_isp, "root", "netem", "loss", "100%"])
            run(["docker", "exec", "frr-edge-a", "tc", "qdisc", "replace", "dev", dev_edge, "root", "netem", "loss", "100%"])

            # 3. Sondagem continua GET /api/cart ate Zona B responder 200 OK
            failed_reqs = 0
            interruption_s = -1.0
            zone_after = "?"
            edge_after = "?"
            app_after = "?"
            preserved = False
            while time.monotonic() - t0 < 20.0:
                code, hdrs, body = curl_client_a("GET", "/api/cart", timeout=0.5)
                if code == 200 and hdrs.get("x-zone") == "B":
                    interruption_s = round(time.monotonic() - t0, 2)
                    zone_after = hdrs.get("x-zone", "?")
                    edge_after = hdrs.get("x-edge-node", "?")
                    app_after = hdrs.get("x-app-node", "?")
                    cart_after = json.loads(body)
                    preserved = (
                        cart_after.get("session_id") == sid_before
                        and cart_after.get("items") == cart_before.get("items")
                    )
                    break
                failed_reqs += 1
                time.sleep(0.15)

            # Faz mais 2 pedidos em Zona B para aparecer claramente em Cap06-02 e Cap06-03
            curl_client_a("GET", "/api/cart", timeout=2.0)
            curl_client_a("GET", "/api/whoami", timeout=2.0)

            print(
                f"[Exp6.1 BFD #{rep}] {zone_before}({edge_before}/{app_before}) -> {zone_after}({edge_after}/{app_after}) | "
                f"interrupcao={interruption_s}s | falhados={failed_reqs} | estado_preservado={preserved}"
            )

            # Restaura enlace e aguarda reconvergencia
            run(["docker", "exec", "frr-isp-a", "tc", "qdisc", "del", "dev", dev_isp, "root"], check=False)
            run(["docker", "exec", "frr-edge-a", "tc", "qdisc", "del", "dev", dev_edge, "root"], check=False)
            time.sleep(3.5)

            if rep == 1 and cap_procs is not None:
                stop_captures(cap_procs)
                cap_procs = None

            # Regista linha para as 3 camadas nesta repeticao
            obs_common = f"netem=60ms;bfd=300msx3;{edge_before}/{app_before}->{edge_after}/{app_after};sid={sid_before[:8]}"
            rows.append([ts_utc, "Guilherme", "6.1", "failover_enlace_bfd_60ms", rep, "rede", interruption_s, failed_reqs, str(preserved), zone_before, zone_after, "DD-2627-Proj-Grp04-Cap06-01.pcapng", obs_common])
            rows.append([ts_utc, "Rodrigo", "6.1", "failover_enlace_bfd_60ms", rep, "edge", interruption_s, failed_reqs, str(preserved), zone_before, zone_after, "DD-2627-Proj-Grp04-Cap06-02.pcapng", obs_common])
            rows.append([ts_utc, "Goncalo", "6.1", "failover_enlace_bfd_60ms", rep, "app", interruption_s, failed_reqs, str(preserved), zone_before, zone_after, "DD-2627-Proj-Grp04-Cap06-03.pcapng", obs_common])

        # === Variante 2: Falha aplicacional total na Zona A (stop app-a1/app-a2 -> HAProxy /health 503 -> healthcheck_bgp.sh) ===
        wait_zone_a_ready()
        run(["docker", "exec", "client-a", "rm", "-f", "/tmp/exp61_cookies.txt"])
        hc_proc = subprocess.Popen([BASH, "scripts/rede/healthcheck_bgp.sh", "a", "1", "3", "2"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1.5)
        try:
            c1, h1, b1 = curl_client_a("POST", "/api/cart/items", '{"item":"bgp-book","qty":1}', timeout=2.0)
            assert c1 == 201, f"Falha criar carrinho var2: {c1}"
            cart_before = json.loads(b1)
            sid_before = cart_before.get("session_id", "")

            t0 = time.monotonic()
            ts_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            run(["docker", "stop", "-t", "1", "app-a1", "app-a2"])

            failed_reqs = 0
            interruption_s = -1.0
            preserved = False
            edge_after = "?"
            app_after = "?"
            while time.monotonic() - t0 < 25.0:
                code, hdrs, body = curl_client_a("GET", "/api/cart", timeout=0.8)
                if code == 200 and hdrs.get("x-zone") == "B":
                    interruption_s = round(time.monotonic() - t0, 2)
                    edge_after = hdrs.get("x-edge-node", "?")
                    app_after = hdrs.get("x-app-node", "?")
                    cart_after = json.loads(body)
                    preserved = (
                        cart_after.get("session_id") == sid_before
                        and cart_after.get("items") == cart_before.get("items")
                    )
                    break
                failed_reqs += 1
                time.sleep(0.25)

            print(
                f"[Exp6.1 App-Outage+HC #1] A -> B({edge_after}/{app_after}) | "
                f"interrupcao={interruption_s}s | falhados={failed_reqs} | estado_preservado={preserved}"
            )
            obs_app = f"netem=60ms;stop=app-a1+app-a2;haproxy_health_503+healthcheck_bgp;{edge_after}/{app_after};sid={sid_before[:8]}"
            rows.append([ts_utc, "Guilherme+Rodrigo+Goncalo", "6.1", "failover_app_healthcheck_60ms", 1, "integrado", interruption_s, failed_reqs, str(preserved), "A", "B", "DD-2627-Proj-Grp04-Cap06-01.pcapng", obs_app])
        finally:
            run(["docker", "start", "app-a1", "app-a2"], check=False)
            time.sleep(4.0)
            # Reaplica rotas nos app-a1/a2 reiniciados
            for c in ["app-a1", "app-a2"]:
                run(["docker", "exec", c, "ip", "route", "replace", "172.16.2.0/24", "via", "172.16.1.1"], check=False)
                run(["docker", "exec", c, "ip", "route", "replace", "10.10.0.0/16", "via", "172.16.1.1"], check=False)
            time.sleep(4.0)
            hc_proc.terminate()
            try:
                hc_proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                hc_proc.kill()

        # Grava logs/integracao/MEDICOES.csv
        header = [
            "data_hora", "autor", "exp", "variante", "repeticao_n", "camada_medida",
            "tempo_interrupcao_s", "pedidos_falhados", "estado_preservado",
            "zona_antes", "zona_depois", "ficheiro_captura", "observacoes",
        ]
        with MEDICOES_CSV.open("w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(header)
            w.writerows(rows)
        print(f"Gravadas {len(rows)} linhas em {MEDICOES_CSV}")
    finally:
        if cap_procs is not None:
            stop_captures(cap_procs)
        run([BASH, "scripts/rede/netem.sh", "clear"], check=False)


if __name__ == "__main__":
    main()
