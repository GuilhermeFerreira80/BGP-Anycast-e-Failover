#!/usr/bin/env python3
"""Exp. 3.2 (GF2-2): Failover — paragem de nó, retirada controlada e falha silenciosa
(timers por omissão 60/180s, timers reduzidos 3/9s e BGP+BFD 300ms x3).
Gera capturas/DD-2627-Proj-Grp04-Cap03-02.pcapng e imprime medições reais em CSV.
"""

import json
import re
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAPTURAS = ROOT / "capturas"
RAW_PCAP = CAPTURAS / "_cap03_02_raw.pcap"
OUT_PCAPNG = CAPTURAS / "DD-2627-Proj-Grp04-Cap03-02.pcapng"
RESULTS_JSON = ROOT / "scripts" / "rede" / "_exp32_results.json"
EDITCAP = r"C:\Program Files\Wireshark\editcap.exe"
TSHARK = r"C:\Program Files\Wireshark\tshark.exe"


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


def wait_zone(expected: str, timeout_s: float = 210.0) -> float:
    t0 = time.monotonic()
    while time.monotonic() - t0 < timeout_s:
        out = run(["docker", "exec", "client-a", "curl", "-s", "--max-time", "0.5", "http://192.168.100.1/"], check=False)
        if out.strip() == expected:
            return time.monotonic() - t0
        time.sleep(0.1)
    return -1.0


def set_bgp_timers(keepalive: int, hold: int, enable_bfd: bool) -> None:
    # Aplica timers e BFD no par frr-isp-a <-> frr-edge-a
    for router, asn, peer in [("frr-isp-a", "65001", "10.1.1.2"), ("frr-edge-a", "65101", "10.1.1.1")]:
        cmds = [
            "configure terminal",
            f"router bgp {asn}",
            f"neighbor {peer} timers {keepalive} {hold}",
        ]
        if enable_bfd:
            cmds.extend([
                f"neighbor {peer} bfd profile fast",
                "exit",
                "bfd",
                "profile fast",
                "transmit-interval 300",
                "receive-interval 300",
                "detect-multiplier 3",
            ])
        else:
            cmds.append(f"no neighbor {peer} bfd")
        vtysh(router, *cmds)

    # Reinicia sessao para negociar novos timers/BFD
    vtysh("frr-isp-a", "clear bgp 10.1.1.2")
    time.sleep(4.0)
    wait_zone("zona A", timeout_s=20.0)


def wait_bfd_up(timeout_s: float = 15.0) -> None:
    t0 = time.monotonic()
    while time.monotonic() - t0 < timeout_s:
        out = vtysh("frr-isp-a", "show bfd peers brief")
        if "up" in out.lower():
            return
        time.sleep(0.25)


def measure_failover(variant: str, inject_fn, restore_fn, max_wait: float = 30.0, require_bfd: bool = False) -> dict:
    # Garante zona A ativa (e BFD Up quando aplicavel) antes de iniciar
    assert wait_zone("zona A", timeout_s=25.0) >= 0, f"Zona A nao ativa antes de {variant}"
    if require_bfd:
        wait_bfd_up(timeout_s=15.0)

    # Arranca ping continuo a 10 pkt/s no client-a
    ping_proc = subprocess.Popen(
        ["docker", "exec", "client-a", "ping", "-i", "0.1", "192.168.100.1"],
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        text=True,
    )
    time.sleep(1.0)

    ts_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    inject_fn()

    # Espera ate o BGP retirar a rota de frr-edge-a e o VIP responder zona B
    conv_s = wait_zone("zona B", timeout_s=max_wait)
    time.sleep(1.0)

    # Para o ping e analisa pacotes perdidos (gaps de icmp_seq)
    ping_proc.terminate()
    try:
        ping_out, _ = ping_proc.communicate(timeout=5)
    except subprocess.TimeoutExpired:
        ping_proc.kill()
        ping_out, _ = ping_proc.communicate()

    seqs = [int(m) for m in re.findall(r"icmp_seq=(\d+)", ping_out)]
    lost = 0
    if len(seqs) >= 2:
        expected_total = seqs[-1] - seqs[0] + 1
        lost = max(0, expected_total - len(seqs))

    # Restaura estado normal e espera reconvergencia completa (e BFD Up se aplicavel)
    restore_fn()
    rec_s = wait_zone("zona A", timeout_s=30.0)
    if require_bfd:
        wait_bfd_up(timeout_s=15.0)

    return {
        "timestamp_utc": ts_utc,
        "variant": variant,
        "convergencia_s": round(conv_s, 2),
        "pacotes_perdidos": lost,
        "recuperacao_s": round(rec_s, 2),
    }


def main() -> None:
    CAPTURAS.mkdir(exist_ok=True)
    if RAW_PCAP.exists():
        RAW_PCAP.unlink()

    results = []

    def silent_inject():
        # Resolve dinamicamente as interfaces por IP (docker stop/start pode trocar eth0/eth1)
        dev_isp = get_iface_by_ip("frr-isp-a", r"10\.1\.1\.1")
        dev_edge = get_iface_by_ip("frr-edge-a", r"10\.1\.1\.2")
        run(["docker", "exec", "frr-isp-a", "tc", "qdisc", "replace", "dev", dev_isp, "root", "netem", "loss", "100%"])
        run(["docker", "exec", "frr-edge-a", "tc", "qdisc", "replace", "dev", dev_edge, "root", "netem", "loss", "100%"])

    def silent_restore():
        dev_isp = get_iface_by_ip("frr-isp-a", r"10\.1\.1\.1")
        dev_edge = get_iface_by_ip("frr-edge-a", r"10\.1\.1\.2")
        run(["docker", "exec", "frr-isp-a", "tc", "qdisc", "del", "dev", dev_isp, "root"], check=False)
        run(["docker", "exec", "frr-edge-a", "tc", "qdisc", "del", "dev", dev_edge, "root"], check=False)
        time.sleep(3.0)

    def withdraw_inject():
        vtysh("frr-edge-a", "configure terminal", "router bgp 65101", "address-family ipv4 unicast", "no network 192.168.100.0/24")

    def withdraw_restore():
        vtysh("frr-edge-a", "configure terminal", "router bgp 65101", "address-family ipv4 unicast", "network 192.168.100.0/24")
        time.sleep(1.5)

    def stop_inject():
        run(["docker", "stop", "-t", "1", "frr-edge-a"])

    def stop_restore():
        run(["docker", "start", "frr-edge-a"])
        time.sleep(4.0)

    # 1) Retirada controlada (N=3) com timers omissao 60/180s
    set_bgp_timers(60, 180, False)
    for n in range(1, 4):
        r = measure_failover("retirada_controlada", withdraw_inject, withdraw_restore, max_wait=20.0)
        r.update({"rep": n, "config": "timers_60_180"})
        results.append(r)
        print(f"[retirada_controlada #{n}] conv={r['convergencia_s']}s lost={r['pacotes_perdidos']}")

    # 2) Paragem do no (N=3) com timers omissao 60/180s
    for n in range(1, 4):
        r = measure_failover("paragem_no", stop_inject, stop_restore, max_wait=20.0)
        r.update({"rep": n, "config": "timers_60_180"})
        results.append(r)
        print(f"[paragem_no #{n}] conv={r['convergencia_s']}s lost={r['pacotes_perdidos']}")

    # 3) Falha silenciosa com timers por omissao (60/180s, N=1 devido a duracao ~120-180s)
    set_bgp_timers(60, 180, False)
    r = measure_failover("falha_silenciosa_default", silent_inject, silent_restore, max_wait=210.0)
    r.update({"rep": 1, "config": "timers_60_180"})
    results.append(r)
    print(f"[falha_silenciosa_default #1] conv={r['convergencia_s']}s lost={r['pacotes_perdidos']}")

    # 4) Falha silenciosa com timers reduzidos (3/9s, N=3)
    set_bgp_timers(3, 9, False)
    for n in range(1, 4):
        r = measure_failover("falha_silenciosa_reduzidos", silent_inject, silent_restore, max_wait=25.0)
        r.update({"rep": n, "config": "timers_3_9"})
        results.append(r)
        print(f"[falha_silenciosa_reduzidos #{n}] conv={r['convergencia_s']}s lost={r['pacotes_perdidos']}")

    # 5) Falha silenciosa com BGP + BFD (300ms x 3, N=3) + CAPTURA Cap03-02.pcapng na rep #1
    set_bgp_timers(60, 180, True)
    cap_name = "cap-exp32"
    subprocess.run(["docker", "rm", "-f", cap_name], capture_output=True)
    cap_proc = subprocess.Popen(
        [
            "docker", "run", "--rm", "--name", cap_name,
            "--net=container:frr-isp-a",
            "-v", f"{CAPTURAS}:/capturas",
            "--entrypoint", "tcpdump",
            "gns3-client-a",
            "-i", "any", "-U", "-w", "/capturas/_cap03_02_raw.pcap",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.5)
    try:
        for n in range(1, 4):
            r = measure_failover("falha_silenciosa_bfd", silent_inject, silent_restore, max_wait=15.0, require_bfd=True)
            r.update({"rep": n, "config": "bfd_300ms_x3"})
            results.append(r)
            print(f"[falha_silenciosa_bfd #{n}] ts={r['timestamp_utc']} conv={r['convergencia_s']}s lost={r['pacotes_perdidos']}")
            if n == 1:
                # Para a captura logo apos a rep #1 (BFD + UPDATE + ICMP) para ficar compacta
                subprocess.run(["docker", "stop", "-t", "2", cap_name], capture_output=True)
                cap_proc.wait(timeout=10)
    finally:
        subprocess.run(["docker", "stop", "-t", "2", cap_name], capture_output=True)
        # Repoe timers default sem BFD no fim
        set_bgp_timers(60, 180, False)

    subprocess.run([EDITCAP, "-F", "pcapng", str(RAW_PCAP), str(OUT_PCAPNG)], check=True)
    RAW_PCAP.unlink(missing_ok=True)

    RESULTS_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")

    bfd_cnt = len(run([TSHARK, "-r", str(OUT_PCAPNG), "-Y", "bfd"], check=False).splitlines())
    bgp_cnt = len(run([TSHARK, "-r", str(OUT_PCAPNG), "-Y", "bgp"], check=False).splitlines())
    print(f"Captura gravada: {OUT_PCAPNG.name} ({OUT_PCAPNG.stat().st_size} bytes) | BFD pkts={bfd_cnt}, BGP pkts={bgp_cnt}")


if __name__ == "__main__":
    main()
