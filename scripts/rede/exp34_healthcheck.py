#!/usr/bin/env python3
"""Exp. 3.4 (GF2-4): Falha aplicacional com router vivo — sem health check vs com healthcheck_bgp.sh.
Gera capturas/DD-2627-Proj-Grp04-Cap03-04.pcapng e guarda resultados em _exp34_results.json.
"""

import json
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAPTURAS = ROOT / "capturas"
RAW_PCAP = CAPTURAS / "_cap03_04_raw.pcap"
OUT_PCAPNG = CAPTURAS / "DD-2627-Proj-Grp04-Cap03-04.pcapng"
RESULTS_JSON = ROOT / "scripts" / "rede" / "_exp34_results.json"
EDITCAP = r"C:\Program Files\Wireshark\editcap.exe"
TSHARK = r"C:\Program Files\Wireshark\tshark.exe"
BASH = r"C:\Program Files\Git\bin\bash.exe"


def run(cmd: list[str], check: bool = True) -> str:
    res = subprocess.run(cmd, capture_output=True, text=True, check=check)
    return res.stdout.strip()


def wait_zone(expected: str, timeout_s: float = 20.0) -> float:
    t0 = time.monotonic()
    while time.monotonic() - t0 < timeout_s:
        out = run(["docker", "exec", "client-a", "curl", "-s", "--max-time", "0.5", "http://192.168.100.1/"], check=False)
        if out.strip() == expected:
            return time.monotonic() - t0
        time.sleep(0.1)
    return -1.0


def main() -> None:
    CAPTURAS.mkdir(exist_ok=True)
    if RAW_PCAP.exists():
        RAW_PCAP.unlink()

    results = []

    # 1) Baseline SEM health check: falha aplicacional (/health -> 503) nao altera BGP
    run(["docker", "exec", "stub-edge-a", "touch", "/tmp/unhealthy"])
    time.sleep(2.0)
    code_no_hc = run(["docker", "exec", "client-a", "curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "http://192.168.100.1/health"])
    zone_no_hc = run(["docker", "exec", "client-a", "curl", "-s", "http://192.168.100.1/"])
    results.append({"variante": "sem_healthcheck", "rep": 1, "http_code": code_no_hc, "zona_final": zone_no_hc, "failover_s": -1.0, "recuperacao_s": -1.0})
    print(f"[sem_healthcheck] /health -> HTTP {code_no_hc}, zona='{zone_no_hc}' (BGP mantem rota para servico degradado)")
    run(["docker", "exec", "stub-edge-a", "rm", "-f", "/tmp/unhealthy"])
    time.sleep(1.0)

    # 2) COM healthcheck_bgp.sh (interval=1s, fail_threshold=3, ok_threshold=2), N=3
    hc_proc = subprocess.Popen(
        [BASH, "scripts/rede/healthcheck_bgp.sh", "a", "1", "3", "2"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.5)

    cap_name = "cap-exp34"
    subprocess.run(["docker", "rm", "-f", cap_name], capture_output=True)
    cap_proc = subprocess.Popen(
        [
            "docker", "run", "--rm", "--name", cap_name,
            "--net=container:frr-edge-a",
            "-v", f"{CAPTURAS}:/capturas",
            "--entrypoint", "tcpdump",
            "gns3-client-a",
            "-i", "any", "-U", "-w", "/capturas/_cap03_04_raw.pcap",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.5)

    try:
        for n in range(1, 4):
            assert wait_zone("zona A", timeout_s=15.0) >= 0, "Zona A nao ativa"
            run(["docker", "exec", "stub-edge-a", "touch", "/tmp/unhealthy"])
            fo_s = wait_zone("zona B", timeout_s=20.0)
            time.sleep(1.0)
            run(["docker", "exec", "stub-edge-a", "rm", "-f", "/tmp/unhealthy"])
            rec_s = wait_zone("zona A", timeout_s=20.0)
            results.append({
                "variante": "com_healthcheck_3falhas",
                "rep": n,
                "http_code": "200->503->200",
                "zona_final": "zona B -> zona A",
                "failover_s": round(fo_s, 2),
                "recuperacao_s": round(rec_s, 2),
            })
            print(f"[com_healthcheck #{n}] failover={fo_s:.2f}s | recuperacao={rec_s:.2f}s")
            if n == 1:
                subprocess.run(["docker", "stop", "-t", "2", cap_name], capture_output=True)
                cap_proc.wait(timeout=10)
    finally:
        run(["docker", "exec", "stub-edge-a", "rm", "-f", "/tmp/unhealthy"], check=False)
        hc_proc.terminate()
        try:
            hc_proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            hc_proc.kill()
        subprocess.run(["docker", "stop", "-t", "2", cap_name], capture_output=True)

    subprocess.run([EDITCAP, "-F", "pcapng", str(RAW_PCAP), str(OUT_PCAPNG)], check=True)
    RAW_PCAP.unlink(missing_ok=True)
    RESULTS_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")

    http_cnt = len(run([TSHARK, "-r", str(OUT_PCAPNG), "-Y", "http"], check=False).splitlines())
    bgp_cnt = len(run([TSHARK, "-r", str(OUT_PCAPNG), "-Y", "bgp"], check=False).splitlines())
    print(f"Captura gravada: {OUT_PCAPNG.name} ({OUT_PCAPNG.stat().st_size} bytes) | HTTP pkts={http_cnt}, BGP pkts={bgp_cnt}")


if __name__ == "__main__":
    main()
