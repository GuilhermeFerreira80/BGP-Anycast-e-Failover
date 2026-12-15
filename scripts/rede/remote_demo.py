#!/usr/bin/env python3
"""Controlo Remoto Web (porta 9999) para as 3 Experiências Visuais — DD-2627 Grp04.

Permite controlar as experiências a partir do telemóvel ou 2.º PC na mesma rede Wi-Fi,
sem ter o Git Bash visível no ecrã durante a gravação.

Uso:
  python scripts/rede/remote_demo.py [porta]
"""
from __future__ import annotations

import json
import os
import pathlib
import socket
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

REPO_ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 9999

BASH_CANDIDATES = [
    r"C:\Program Files\Git\bin\bash.exe",
    r"C:\Program Files (x86)\Git\bin\bash.exe",
    "/bin/bash",
]
BASH_EXE = next((p for p in BASH_CANDIDATES if pathlib.Path(p).exists()), "bash")


def run_bash(script: str, timeout: int = 90) -> dict:
    env = os.environ.copy()
    env["MSYS_NO_PATHCONV"] = "1"
    try:
        r = subprocess.run(
            [BASH_EXE, "-c", script],
            cwd=str(REPO_ROOT),
            env=env,
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        out = (r.stdout or "") + ("\n" + r.stderr if r.stderr else "")
        return {"ok": r.returncode == 0, "code": r.returncode, "output": out.strip() or "(sem saída)"}
    except subprocess.TimeoutExpired:
        return {"ok": False, "code": -1, "output": f"Timeout após {timeout}s"}
    except Exception as exc:
        return {"ok": False, "code": -1, "output": str(exc)}


# Allowlist fixa de ações (sem comandos arbitrários)
ACTIONS: dict[str, tuple[str, str]] = {
    "status": (
        "Estado BGP / BFD / Healthcheck",
        "./scripts/rede/integracao_rede.sh status",
    ),
    "netem_60": (
        "Ativar tc netem 60 ms",
        "./scripts/rede/netem.sh set 60",
    ),
    "netem_clear": (
        "Limpar tc netem",
        "./scripts/rede/netem.sh clear",
    ),
    "ensure_a": (
        "Garantir anúncio 192.168.100.0/24 na Zona A",
        'docker exec frr-edge-a vtysh -c "configure terminal" -c "router bgp 65101" -c "address-family ipv4 unicast" -c "network 192.168.100.0/24" && echo "Prefixo 192.168.100.0/24 anunciado na Zona A."',
    ),
    # --- EXP 1 ---
    "exp1_prep": (
        "Exp. 1 — Reiniciar edge-a (limpar cache) + netem 60 ms",
        'docker exec frr-edge-a vtysh -c "configure terminal" -c "router bgp 65101" -c "address-family ipv4 unicast" -c "network 192.168.100.0/24" >/dev/null 2>&1 || true; '
        "docker restart edge-a >/dev/null && sleep 4 && ./scripts/rede/netem.sh set 60 && echo 'Exp. 1 pronta! Clica em Testar Cache (MISS -> HIT) no browser.'",
    ),
    "exp1_curl": (
        "Exp. 1 — Testar MISS -> HIT via curl",
        'TAG=$(date +%s); '
        'echo "=== 1.o pedido (MISS) ==="; '
        'curl -sSi "http://127.0.0.1:18081/static/cache-demo.txt?k=c$TAG" | tr -d "\\r" | grep -iE "^(HTTP/|x-edge-node|x-cache-status|age)" || true; '
        'sleep 2; '
        'echo "=== 2.o pedido (HIT) ==="; '
        'curl -sSi "http://127.0.0.1:18081/static/cache-demo.txt?k=c$TAG" | tr -d "\\r" | grep -iE "^(HTTP/|x-edge-node|x-cache-status|age)" || true',
    ),
    "exp1_end": (
        "Exp. 1 — Limpar netem",
        "./scripts/rede/netem.sh clear && echo 'Exp. 1 terminada.'",
    ),
    # --- EXP 2 ---
    "exp2_prep": (
        "Exp. 2 — Preparar (bfd-on + hc-off + netem 60 ms)",
        'docker exec frr-edge-a vtysh -c "configure terminal" -c "router bgp 65101" -c "address-family ipv4 unicast" -c "network 192.168.100.0/24" >/dev/null 2>&1 || true; '
        "./scripts/rede/integracao_rede.sh hc-off >/dev/null 2>&1 || true; "
        "./scripts/rede/integracao_rede.sh bfd-on && ./scripts/rede/netem.sh set 60 && echo 'Exp. 2 pronta! Inicia Auto-Poll (1s) no browser.'",
    ),
    "exp2_cut": (
        "Exp. 2 — CORTAR enlace ISP-A <-> Edge-A (loss 100%)",
        'DEV_ISP=$(docker exec frr-isp-a sh -c "ip -o -4 addr show | awk \'$4 ~ /^10\\.1\\.1\\.1\\// {print $2}\'"); '
        'DEV_EDG=$(docker exec frr-edge-a sh -c "ip -o -4 addr show | awk \'$4 ~ /^10\\.1\\.1\\.2\\// {print $2}\'"); '
        'docker exec frr-isp-a tc qdisc replace dev "$DEV_ISP" root netem loss 100% && '
        'docker exec frr-edge-a tc qdisc replace dev "$DEV_EDG" root netem loss 100% && '
        'echo "CORTE INJETADO em frr-isp-a ($DEV_ISP) e frr-edge-a ($DEV_EDG) — loss 100% bidirecional!"',
    ),
    "exp2_restore": (
        "Exp. 2 — RESTAURAR enlace ISP-A <-> Edge-A",
        'DEV_ISP=$(docker exec frr-isp-a sh -c "ip -o -4 addr show | awk \'$4 ~ /^10\\.1\\.1\\.1\\// {print $2}\'"); '
        'DEV_EDG=$(docker exec frr-edge-a sh -c "ip -o -4 addr show | awk \'$4 ~ /^10\\.1\\.1\\.2\\// {print $2}\'"); '
        'docker exec frr-isp-a tc qdisc del dev "$DEV_ISP" root 2>/dev/null || true; '
        'docker exec frr-edge-a tc qdisc del dev "$DEV_EDG" root 2>/dev/null || true; '
        'echo "ENLACE RESTAURADO! Aguarda ~4s para reconvergencia B -> A."',
    ),
    "bfd_off": (
        "Desligar BFD (modo BGP puro ~193 s)",
        "./scripts/rede/integracao_rede.sh bfd-off",
    ),
    "bfd_on": (
        "Ligar BFD (300 ms x 3)",
        "./scripts/rede/integracao_rede.sh bfd-on",
    ),
    # --- EXP 3 ---
    "exp3_prep": (
        "Exp. 3 — Preparar (hc-on + netem 60 ms)",
        'docker exec frr-edge-a vtysh -c "configure terminal" -c "router bgp 65101" -c "address-family ipv4 unicast" -c "network 192.168.100.0/24" >/dev/null 2>&1 || true; '
        "./scripts/rede/netem.sh set 60 && ./scripts/rede/integracao_rede.sh hc-on && echo 'Exp. 3 pronta! Inicia Auto-Poll (1s) no browser.'",
    ),
    "exp3_stop_apps": (
        "Exp. 3 — PARAR app-a1 e app-a2",
        "docker stop -t 1 app-a1 app-a2 && echo 'app-a1 e app-a2 PARADOS! Observa HAProxy DOWN -> 503 -> Failover Zona B (~11s).'",
    ),
    "exp3_start_apps": (
        "Exp. 3 — RELIGAR app-a1 e app-a2 + rotas FRR",
        "docker start app-a1 app-a2 && "
        'for c in app-a1 app-a2; do docker exec "$c" ip route replace 172.16.2.0/24 via 172.16.1.1; docker exec "$c" ip route replace 10.10.0.0/16 via 172.16.1.1; done && '
        "echo 'app-a1 e app-a2 RELIGADOS com rotas FRR! Aguarda ~10s (com hc-on ativo) para retorno automatico Zona B -> Zona A.'",
    ),
    "exp3_end": (
        "Exp. 3 — Terminar (hc-off + limpar netem)",
        "./scripts/rede/integracao_rede.sh hc-off && ./scripts/rede/netem.sh clear && echo 'Exp. 3 terminada.'",
    ),
}

HTML = r"""<!DOCTYPE html>
<html lang="pt">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
<title>Comando Remoto — DD-2627 Grp04</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: "Segoe UI", system-ui, sans-serif;
    background: #0b1120; color: #f1f5f9; padding: 14px;
  }
  .wrap { max-width: 780px; margin: 0 auto; }
  h1 { margin: 0 0 4px; font-size: 1.15rem; }
  .sub { color: #94a3b8; font-size: 0.82rem; margin-bottom: 14px; }
  .tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
  .tab {
    padding: 11px 8px; text-align: center; font-weight: 700; font-size: 0.9rem;
    border-radius: 10px; border: 1px solid #334155; background: #1e293b; color: #cbd5e1; cursor: pointer;
  }
  .tab.active { background: #2563eb; border-color: #60a5fa; color: #fff; }
  .panel { display: none; background: #111827; border: 1px solid #334155; border-radius: 12px; padding: 14px; margin-bottom: 14px; }
  .panel.active { display: block; }
  .panel h2 { margin: 0 0 6px; font-size: 1rem; color: #38bdf8; }
  .hint { font-size: 0.82rem; color: #94a3b8; margin: 0 0 12px; }
  .btn-stack { display: flex; flex-direction: column; gap: 10px; }
  .btn-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  button.act {
    width: 100%; padding: 14px 12px; border-radius: 10px; border: 1px solid #475569;
    background: #1e293b; color: #f8fafc; font-size: 0.95rem; font-weight: 700; cursor: pointer;
    text-align: left; transition: transform 0.08s, opacity 0.15s;
  }
  button.act:active { transform: scale(0.98); }
  button.act:disabled { opacity: 0.5; cursor: wait; }
  button.blue { background: #1d4ed8; border-color: #3b82f6; }
  button.red { background: #b91c1c; border-color: #f87171; }
  button.green { background: #047857; border-color: #34d399; }
  button.amber { background: #b45309; border-color: #fbbf24; }
  .util-bar { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 14px; }
  .util-bar button.act { padding: 10px; font-size: 0.82rem; text-align: center; }
  .console {
    background: #020617; border: 1px solid #334155; border-radius: 10px; padding: 10px 12px;
    font-family: Consolas, monospace; font-size: 0.78rem; color: #e2e8f0;
    min-height: 140px; max-height: 260px; overflow-y: auto; white-space: pre-wrap;
  }
  .con-hdr { display: flex; justify-content: space-between; font-size: 0.78rem; color: #94a3b8; margin-bottom: 6px; }
</style>
</head>
<body>
<div class="wrap">
  <h1>Comando Remoto — Global CDN (DD-2627 Grp04)</h1>
  <div class="sub">Controla as 3 experiências pelo telemóvel ou 2.º PC sem mostrar o terminal na gravação</div>

  <div class="tabs">
    <div class="tab active" onclick="showTab('exp1', this)">Exp. 1<br><small>Cache vs BD</small></div>
    <div class="tab" onclick="showTab('exp2', this)">Exp. 2<br><small>BFD + CRDB</small></div>
    <div class="tab" onclick="showTab('exp3', this)">Exp. 3<br><small>HAProxy + HC</small></div>
  </div>

  <!-- EXP 1 -->
  <div id="exp1" class="panel active">
    <h2>Experiência 1 — Cache CDN (MISS → HIT) vs Estado Global (60 ms)</h2>
    <p class="hint">Prepara <code>edge-a</code> limpo + <code>netem 60 ms</code>. Depois no browser clicas em <b>Testar Cache (MISS → HIT)</b>, <b>/api/whoami</b> e <b>+ router-frr</b>.</p>
    <div class="btn-stack">
      <button class="act blue" onclick="run('exp1_prep', this)">1. Preparar Exp. 1 (reiniciar edge-a + netem 60 ms)</button>
      <button class="act" onclick="run('exp1_curl', this)">2. (Opcional) Provar MISS → HIT aqui na consola</button>
      <button class="act green" onclick="run('exp1_end', this)">3. Terminar Exp. 1 (limpar netem)</button>
    </div>
  </div>

  <!-- EXP 2 -->
  <div id="exp2" class="panel">
    <h2>Experiência 2 — Failover Silencioso BGP+BFD (~1,8 s) + CockroachDB</h2>
    <p class="hint">Ativa BFD + <code>netem 60 ms</code>. Cria um item e inicia Auto-Poll (1s) no browser, depois carrega no botão vermelho para cortar o enlace.</p>
    <div class="btn-stack">
      <button class="act blue" onclick="run('exp2_prep', this)">1. Preparar Exp. 2 (bfd-on + hc-off + netem 60 ms)</button>
      <button class="act red" onclick="run('exp2_cut', this)">2. CORTAR Enlace ISP-A ↔ Edge-A (loss 100%)</button>
      <button class="act green" onclick="run('exp2_restore', this)">3. RESTAURAR Enlace (reconvergir B → A)</button>
      <div class="btn-row">
        <button class="act amber" onclick="run('bfd_off', this)">Desligar BFD (193s)</button>
        <button class="act" onclick="run('bfd_on', this)">Ligar BFD (300ms×3)</button>
      </div>
    </div>
  </div>

  <!-- EXP 3 -->
  <div id="exp3" class="panel">
    <h2>Experiência 3 — Falha Aplicacional (HAProxy 503 → HC BGP) + Retorno</h2>
    <p class="hint">Ativa <code>hc-on</code> + <code>netem 60 ms</code>. Para <code>app-a1/a2</code>, vê HAProxy DOWN e failover (~11 s), depois religa e espera ~10 s pelo retorno automático!</p>
    <div class="btn-stack">
      <button class="act blue" onclick="run('exp3_prep', this)">1. Preparar Exp. 3 (hc-on + netem 60 ms)</button>
      <button class="act red" onclick="run('exp3_stop_apps', this)">2. PARAR app-a1 e app-a2 (derrubar Zona A)</button>
      <button class="act green" onclick="run('exp3_start_apps', this)">3. RELIGAR app-a1 e app-a2 + Rotas (retorno B → A)</button>
      <button class="act amber" onclick="run('exp3_end', this)">4. Terminar Exp. 3 (hc-off + limpar netem)</button>
    </div>
  </div>

  <div class="util-bar">
    <button class="act" onclick="run('status', this)">Estado BGP / HC</button>
    <button class="act" onclick="run('ensure_a', this)">Repor Prefixo Zona A</button>
    <button class="act" onclick="run('netem_60', this)">netem 60 ms ON</button>
    <button class="act" onclick="run('netem_clear', this)">netem OFF</button>
  </div>

  <div class="con-hdr">
    <span id="conStatus">Pronto.</span>
    <span style="cursor:pointer; text-decoration:underline;" onclick="document.getElementById('con').textContent=''">Limpar consola</span>
  </div>
  <div id="con" class="console">A aguardar comando...</div>
</div>

<script>
function showTab(id, el) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  el.classList.add('active');
}

async function run(action, btn) {
  const con = document.getElementById('con');
  const st = document.getElementById('conStatus');
  const allBtns = document.querySelectorAll('button.act');
  allBtns.forEach(b => b.disabled = true);
  st.textContent = 'A executar: ' + action + '...';
  const ts = new Date().toTimeString().split(' ')[0];
  con.textContent = `[${ts}] >>> A executar ${action}...\n` + con.textContent;
  try {
    const resp = await fetch('/api/run', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({action})
    });
    const data = await resp.json();
    const mark = data.ok ? 'OK' : 'ERRO (' + data.code + ')';
    st.textContent = `${mark} — ${data.label || action}`;
    con.textContent = `[${ts}] [${mark}] ${data.label || action}\n${data.output}\n` + '-'.repeat(48) + '\n' + con.textContent;
  } catch (e) {
    st.textContent = 'Erro de ligação: ' + e;
    con.textContent = `[${ts}] [ERRO] ${e}\n` + con.textContent;
  } finally {
    allBtns.forEach(b => b.disabled = false);
  }
}
</script>
</body>
</html>
"""


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            body = HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        if self.path != "/api/run":
            self.send_response(404)
            self.end_headers()
            return
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode("utf-8"))
            act = payload.get("action", "")
        except Exception:
            act = ""
        if act not in ACTIONS:
            res = {"ok": False, "code": 400, "label": act, "output": "Ação desconhecida."}
        else:
            label, cmd = ACTIONS[act]
            res = run_bash(cmd)
            res["label"] = label
        body = json.dumps(res).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def local_ips():
    ips = []
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
    except Exception:
        pass
    return ips


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Comando Remoto Web ativo na porta {PORT}!")
    print(f"  Neste PC:         http://127.0.0.1:{PORT}")
    for ip in local_ips():
        print(f"  Telemovel / 2o PC: http://{ip}:{PORT}")
    sys.stdout.flush()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
