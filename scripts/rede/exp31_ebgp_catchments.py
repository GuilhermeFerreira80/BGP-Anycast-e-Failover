#!/usr/bin/env python3
"""Exp. 3.1 (GF2-1): Arranque eBGP na hierarquia, anúncio anycast e catchments.
Gera capturas/DD-2627-Proj-Grp04-Cap03-01.pcapng e imprime métricas reais.
"""

import re
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAPTURAS = ROOT / "capturas"
RAW_PCAP = CAPTURAS / "_cap03_01_raw.pcap"
OUT_PCAPNG = CAPTURAS / "DD-2627-Proj-Grp04-Cap03-01.pcapng"
EDITCAP = r"C:\Program Files\Wireshark\editcap.exe"
TSHARK = r"C:\Program Files\Wireshark\tshark.exe"


def run(cmd: list[str], check: bool = True) -> str:
    res = subprocess.run(cmd, capture_output=True, text=True, check=check)
    return res.stdout.strip()


def main() -> None:
    CAPTURAS.mkdir(exist_ok=True)
    if RAW_PCAP.exists():
        RAW_PCAP.unlink()

    # Arranca captura tcpdump no namespace de rede de frr-isp-a
    cap_name = "cap-exp31"
    subprocess.run(["docker", "rm", "-f", cap_name], capture_output=True)
    cap_proc = subprocess.Popen(
        [
            "docker", "run", "--rm", "--name", cap_name,
            "--net=container:frr-isp-a",
            "-v", f"{CAPTURAS}:/capturas",
            "--entrypoint", "tcpdump",
            "gns3-client-a",
            "-i", "any", "-U", "-w", "/capturas/_cap03_01_raw.pcap",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.5)

    try:
        # Reinicia sessoes eBGP no frr-isp-a para capturar OPEN, UPDATE e KEEPALIVE
        t0 = time.monotonic()
        run(["docker", "exec", "frr-isp-a", "vtysh", "-c", "clear bgp *"])

        # Aguarda convergencia (ambos os caminhos para 192.168.100.0/24 presentes)
        converged_s = None
        for _ in range(40):
            out = run(["docker", "exec", "frr-isp-a", "vtysh", "-c", "show bgp ipv4 unicast 192.168.100.0/24"], check=False)
            if "Paths: (2 available" in out:
                converged_s = time.monotonic() - t0
                break
            time.sleep(0.25)

        time.sleep(2.0)

        # Verifica Hold Time / Keepalive negociados
        nbr_out = run(["docker", "exec", "frr-isp-a", "vtysh", "-c", "show bgp neighbor 10.1.1.2"])
        m_hold = re.search(r"Hold time is (\d+), keepalive interval is (\d+)", nbr_out)
        hold_s, keep_s = (m_hold.group(1), m_hold.group(2)) if m_hold else ("?", "?")

        # Testa catchments: client-a -> zona A, client-b -> zona B
        resp_a = run(["docker", "exec", "client-a", "curl", "-s", "http://192.168.100.1/"])
        resp_b = run(["docker", "exec", "client-b", "curl", "-s", "http://192.168.100.1/"])

        # Mede RTT baseline (10 pings) de client-a e client-b ao VIP anycast
        ping_a = run(["docker", "exec", "client-a", "ping", "-c", "10", "-i", "0.2", "192.168.100.1"])
        ping_b = run(["docker", "exec", "client-b", "ping", "-c", "10", "-i", "0.2", "192.168.100.1"])
        rtt_a = re.search(r"round-trip min/avg/max = ([\d.]+)/([\d.]+)/([\d.]+)", ping_a)
        rtt_b = re.search(r"round-trip min/avg/max = ([\d.]+)/([\d.]+)/([\d.]+)", ping_b)

        print(f"Convergencia eBGP (2 caminhos anycast): {converged_s:.2f} s" if converged_s else "Nao convergiu!")
        print(f"Timers negociados (ISP-A <-> Edge-A): Hold={hold_s}s, Keepalive={keep_s}s")
        print(f"Catchment client-a -> '{resp_a}' | RTT avg={rtt_a.group(2) if rtt_a else '?'} ms")
        print(f"Catchment client-b -> '{resp_b}' | RTT avg={rtt_b.group(2) if rtt_b else '?'} ms")
    finally:
        subprocess.run(["docker", "stop", "-t", "2", cap_name], capture_output=True)
        cap_proc.wait(timeout=10)

    # Converte para pcapng oficial
    subprocess.run([EDITCAP, "-F", "pcapng", str(RAW_PCAP), str(OUT_PCAPNG)], check=True)
    RAW_PCAP.unlink(missing_ok=True)

    # Valida com tshark
    bgp_summary = run([TSHARK, "-r", str(OUT_PCAPNG), "-Y", "bgp", "-T", "fields", "-e", "bgp.type"], check=False)
    types = bgp_summary.splitlines()
    print(f"Captura gravada: {OUT_PCAPNG.name} ({OUT_PCAPNG.stat().st_size} bytes)")
    print(f"Mensagens BGP capturadas (total={len(types)}): OPEN={types.count('1')}, UPDATE={types.count('2')}, NOTIF={types.count('3')}, KEEPALIVE={types.count('4')}")


if __name__ == "__main__":
    main()
