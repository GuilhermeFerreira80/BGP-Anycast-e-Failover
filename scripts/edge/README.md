# scripts/edge — Automação, Validação e Medições (Camada 2 — Rodrigo)

Scripts de validação do contrato de interfaces (Fase 1) e execução automatizada das experiências do Capítulo 4 (Fase 2), gravando medições reais em [`logs/rodrigo/MEDICOES.csv`](../../logs/rodrigo/MEDICOES.csv).

## Scripts Disponíveis

### 1. Validação funcional do contrato (`test_contrato.sh`)
Valida com `curl`:
- `GET /health` → `200 OK` + `X-Edge-Node`
- `GET /static/teste.txt` → `X-Cache-Status: MISS` no 1.º pedido e `HIT` no 2.º pedido
- `GET /api/whoami` → sem cache (`BYPASS`), `Cache-Control: no-store`, `X-App-Node`, `X-Zone`, `X-Forwarded-For` e cookie `SERVERID`
- *Stickiness*: 10 pedidos consecutivos com o mesmo cookie `SERVERID` vão ao mesmo nó
- (Opcional `--test-failover`) Paragem do nó fixado → redirecionamento automático + novo `SERVERID`; paragem de ambos os nós → `GET /health` devolve `503`

```bash
# Validação rápida (não para contentores)
bash scripts/edge/test_contrato.sh http://127.0.0.1:8080

# Validação completa incluindo failover e /health -> 503
bash scripts/edge/test_contrato.sh http://127.0.0.1:8080 --test-failover
```

### 2. Experiência 4.1 — Cache HIT vs MISS (`exp41_cache_benchmark.py`)
Mede latência média e p95 (ms), débito (req/s), taxa de HIT (%) e carga real nos *backends* (`/_stub/stats`).

```powershell
# Ensaio exploratório sem gravar no CSV
python scripts/edge/exp41_cache_benchmark.py --dry-run

# Medição oficial da Exp. 4.1 (grava em logs/rodrigo/MEDICOES.csv)
python scripts/edge/exp41_cache_benchmark.py `
  --path /static/payload-100k.txt `
  --requests 200 `
  --repetitions 5 `
  --concurrency 4 `
  --captura DD-2627-Proj-Grp04-Cap04-01.pcapng
```

### 3. Experiência 4.2 — Stickiness e Queda de Backend (`exp42_stickiness_failover.py`)
Valida *stickiness* estável, mede redirecionamento e atualização do cookie `SERVERID` quando o backend fixado cai, e mede o tempo de deteção até `GET /health` devolver `503` na queda total.

```powershell
# Ensaio exploratório sem gravar no CSV
python scripts/edge/exp42_stickiness_failover.py --with-failover --with-total-outage --dry-run

# Medição oficial da Exp. 4.2 (grava em logs/rodrigo/MEDICOES.csv)
python scripts/edge/exp42_stickiness_failover.py `
  --requests 20 `
  --repetitions 3 `
  --with-failover `
  --with-total-outage `
  --captura DD-2627-Proj-Grp04-Cap04-02.pcapng
```

### 4. Capturas Wireshark / `tshark` (`captura_tshark.ps1`)
Automatiza a gravação das capturas no padrão obrigatório do Grupo 04 (`capturas/DD-2627-Proj-Grp04-Cap04-01.pcapng` e `Cap04-02.pcapng`) com filtro BPF para o proxy (`8080`) e *stubs* (`8001`, `8002`):

```powershell
# Listar interfaces Npcap disponíveis
.\scripts\edge\captura_tshark.ps1 -ListInterfaces

# Iniciar captura para a Exp. 4.1 (noutro terminal corre exp41_cache_benchmark.py)
.\scripts\edge\captura_tshark.ps1 -Exp 4.1 -DurationSeconds 60

# Iniciar captura para a Exp. 4.2 (noutro terminal corre exp42_stickiness_failover.py)
.\scripts\edge\captura_tshark.ps1 -Exp 4.2 -DurationSeconds 60

# Inspecionar cabeçalhos HTTP (X-Edge-Node, X-Cache-Status, X-App-Node, Set-Cookie)
.\scripts\edge\captura_tshark.ps1 -Exp 4.1 -Inspect
.\scripts\edge\captura_tshark.ps1 -Exp 4.2 -Inspect
```

### 5. Validação da Fase 3 — Integração `I3-2` (`test_integracao_edge.sh`)
Valida em `edge-a` e `edge-b` (no stack integrado) o VIP `192.168.100.1/32` na `lo`, as rotas por omissão via `172.16.1.1`/`172.16.2.1`, `GET http://192.168.100.1/health`, `/static/teste.txt` (`MISS` → `HIT`), `/api/whoami` (*stickiness* 5/5 com `SERVERID` contra os nós `app-*` reais) e, se `client-a`/`client-b` estiverem ativos, o acesso ponta a ponta via BGP *anycast*:

```bash
# Validação completa no stack integrado
bash scripts/edge/test_integracao_edge.sh

# Apenas validação de rede (VIP na lo + rotas default, sem apps levantadas)
bash scripts/edge/test_integracao_edge.sh --only-network
```

