#!/usr/bin/env python3
"""Exp. 3.3 (GF2-3): Efeito do tc netem (0/30/60/100 ms RTT) e da política BGP
(local-preference e AS path prepending) na seleção de caminho anycast.
Gera capturas/DD-2627-Proj-Grp04-Cap03-03.pcapng e guarda resultados em _exp33_results.json.
"""

import json
import re
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAPTURAS = ROOT / "capturas"
RAW_PCAP = CAPTURAS / "_cap03_03_raw.pcap"
OUT_PCAPNG = CAPTURAS / "DD-2627-Proj-Grp04-Cap03-03.pcapng"
RESULTS_JSON = ROOT / "scripts" / "rede" / "_exp33_results.json"
EDITCAP = r"C:\Program Files\Wireshark\editcap.exe"
TSHARK = r"C:\Program Files\Wireshark\tshark.exe"
BASH = r"C:\Program Files\Git\bin\bash.exe"


def run(cmd: list[str], check: bool = True) -> str:
    res = subprocess.run(cmd, capture_output=True, text=True, check=check)
    return res.stdout.strip()


def vtysh(container: str, *cmds: str) -> str:
    args = ["docker", "exec", container, "vtysh"]
    for c in cmds:
        args.extend(["-c", c])
    return run(args, check=False)


def get_iface_by_ip(container: str, ip_prefix: str) -> str:
    out = run(["docker", "exec", container, "sh", "-c", f"ip -o -4 addr show | awk '$4 ~ /^{ip_prefix}\\// {{print $2}}'"])
    return out.splitlines()[0].strip()


def ping_avg(container: str, target: str, count: int = 10) -> float:
    out = run(["docker", "exec", container, "ping", "-c", str(count), "-i", "0.2", target])
    m = re.search(r"min/avg/max(?:/mdev)? = [\d.]+/([\d.]+)/[\d.]+", out)
    return float(m.group(1)) if m else -1.0


def main() -> None:
    CAPTURAS.mkdir(exist_ok=True)
    if RAW_PCAP.exists():
        RAW_PCAP.unlink()

    results = []

    # Parte 1: Calibracao tc netem inter-zona (0 / 30 / 60 / 100 ms RTT alvo)
    for rtt_target in [0, 30, 60, 100]:
        run([BASH, "scripts/rede/netem.sh", "set", str(rtt_target)])
        time.sleep(0.5)
        avg = ping_avg("stub-edge-a", "172.16.2.10", count=10)
        results.append({"fase": "calibracao_netem", "netem_rtt_alvo_ms": rtt_target, "rtt_medido_ms": round(avg, 3), "zona": "A->B"})
        print(f"[netem {rtt_target}ms] stub-edge-a -> stub-edge-b RTT avg = {avg:.3f} ms")
    run([BASH, "scripts/rede/netem.sh", "clear"])

    # Parte 2: BGP ignora latencia vs politica (local-preference e AS path prepending)
    dev_isp_a = get_iface_by_ip("frr-isp-a", r"10\.1\.1\.1")
    dev_edge_a = get_iface_by_ip("frr-edge-a", r"10\.1\.1\.2")

    cap_name = "cap-exp33"
    subprocess.run(["docker", "rm", "-f", cap_name], capture_output=True)
    cap_proc = subprocess.Popen(
        [
            "docker", "run", "--rm", "--name", cap_name,
            "--net=container:frr-isp-a",
            "-v", f"{CAPTURAS}:/capturas",
            "--entrypoint", "tcpdump",
            "gns3-client-a",
            "-i", "any", "-U", "-w", "/capturas/_cap03_03_raw.pcap",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.5)

    try:
        # Injeta 100ms RTT (50ms cada sentido) no link direto ISP-A <-> Edge-A
        run(["docker", "exec", "frr-isp-a", "tc", "qdisc", "replace", "dev", dev_isp_a, "root", "netem", "delay", "50ms"])
        run(["docker", "exec", "frr-edge-a", "tc", "qdisc", "replace", "dev", dev_edge_a, "root", "netem", "delay", "50ms"])
        time.sleep(1.0)

        # (a) Sem politica: BGP mantem Zona A apesar de ~100ms vs <1ms da Zona B
        z_base = run(["docker", "exec", "client-a", "curl", "-s", "http://192.168.100.1/"])
        rtt_base = ping_avg("client-a", "192.168.100.1", count=10)
        results.append({"fase": "sem_politica_netem100", "netem_rtt_alvo_ms": 100, "rtt_medido_ms": round(rtt_base, 3), "zona": z_base})
        print(f"[sem_politica + 100ms em A] client-a -> '{z_base}' | RTT avg = {rtt_base:.3f} ms")

        # (b) Local-Preference 200 na entrada de Tier-1 em frr-isp-a -> comuta para Zona B
        vtysh(
            "frr-isp-a",
            "configure terminal",
            "route-map PREF-B permit 10",
            "set local-preference 200",
            "exit",
            "router bgp 65001",
            "address-family ipv4 unicast",
            "neighbor 10.0.1.1 route-map PREF-B in",
        )
        vtysh("frr-isp-a", "clear bgp 10.0.1.1 soft in")
        time.sleep(2.0)
        z_lp = run(["docker", "exec", "client-a", "curl", "-s", "http://192.168.100.1/"])
        rtt_lp = ping_avg("client-a", "192.168.100.1", count=10)
        results.append({"fase": "local_preference_200", "netem_rtt_alvo_ms": 100, "rtt_medido_ms": round(rtt_lp, 3), "zona": z_lp})
        print(f"[local-preference 200] client-a -> '{z_lp}' | RTT avg = {rtt_lp:.3f} ms")

        # Remove local-preference antes de testar AS path prepending
        vtysh(
            "frr-isp-a",
            "configure terminal",
            "router bgp 65001",
            "address-family ipv4 unicast",
            "no neighbor 10.0.1.1 route-map PREF-B in",
            "exit",
            "exit",
            "no route-map PREF-B",
        )
        vtysh("frr-isp-a", "clear bgp 10.0.1.1 soft in")
        time.sleep(2.0)

        # (c) AS Path Prepending (3x 65101 -> total 4 ASNs vs 3 ASNs de B) na saida de frr-edge-a
        vtysh(
            "frr-edge-a",
            "configure terminal",
            "route-map PREPEND-A permit 10",
            "set as-path prepend 65101 65101 65101",
            "exit",
            "router bgp 65101",
            "address-family ipv4 unicast",
            "neighbor 10.1.1.1 route-map PREPEND-A out",
        )
        vtysh("frr-edge-a", "clear bgp 10.1.1.1 soft out")
        time.sleep(2.0)
        z_prep = run(["docker", "exec", "client-a", "curl", "-s", "http://192.168.100.1/"])
        rtt_prep = ping_avg("client-a", "192.168.100.1", count=10)
        results.append({"fase": "as_path_prepending_3x", "netem_rtt_alvo_ms": 100, "rtt_medido_ms": round(rtt_prep, 3), "zona": z_prep})
        print(f"[as-path prepending 3x] client-a -> '{z_prep}' | RTT avg = {rtt_prep:.3f} ms")
    finally:
        # Limpa todas as politicas e netem
        vtysh(
            "frr-edge-a",
            "configure terminal",
            "router bgp 65101",
            "address-family ipv4 unicast",
            "no neighbor 10.1.1.1 route-map PREPEND-A out",
            "exit",
            "exit",
            "no route-map PREPEND-A",
        )
        vtysh("frr-edge-a", "clear bgp 10.1.1.1 soft out")
        run(["docker", "exec", "frr-isp-a", "tc", "qdisc", "del", "dev", dev_isp_a, "root"], check=False)
        run(["docker", "exec", "frr-edge-a", "tc", "qdisc", "del", "dev", dev_edge_a, "root"], check=False)
        subprocess.run(["docker", "stop", "-t", "2", cap_name], capture_output=True)
        cap_proc.wait(timeout=10)

    subprocess.run([EDITCAP, "-F", "pcapng", str(RAW_PCAP), str(OUT_PCAPNG)], check=True)
    RAW_PCAP.unlink(missing_ok=True)
    RESULTS_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")

    bgp_cnt = len(run([TSHARK, "-r", str(OUT_PCAPNG), "-Y", "bgp"], check=False).splitlines())
    print(f"Captura gravada: {OUT_PCAPNG.name} ({OUT_PCAPNG.stat().st_size} bytes) | BGP pkts={bgp_cnt}")


if __name__ == "__main__":
    main()
