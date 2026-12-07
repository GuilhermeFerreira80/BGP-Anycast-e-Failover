# Worklog — Guilherme Ferreira (branch `guilherme`)

> **Regra:** Adicionar sempre uma nova entrada **no topo** (abaixo do separador) antes de fazer `git commit`.
> Formato: ver [`../README.md`](../README.md).

---

### 2026-12-07 18:10 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** GF1-2 a GF1-7 (validação ao vivo em Docker Desktop — Fase 1 concluída)
- **Objetivo:** Validar toda a Camada 1 ao vivo em Docker Desktop (29.10.1 / Compose v5.8.1): sessões eBGP, *catchments* *anycast*, encaminhamento *unicast* inter-zona, calibração `netem.sh` e *failover*/recuperação automática via `healthcheck_bgp.sh`.
- **Ficheiros alterados:** `gns3/configs/frr/frr-edge-a/frr.conf`, `gns3/configs/frr/frr-edge-b/frr.conf`, `scripts/rede/healthcheck_bgp.sh`, `scripts/rede/netem.sh`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:**
  - **BGP e *catchments* (`GF1-2` a `GF1-5`):** 9 contentores `Up`; `frr-tier1` com 2 vizinhos `Established` (`ISP-A` AS 65001 e `ISP-B` AS 65002); `client-a` → `http://192.168.100.1/` devolve `200 OK` (`X-Zone: A`, `zona A`); `client-b` devolve `200 OK` (`X-Zone: B`, `zona B`); `stub-edge-a` → `http://172.16.2.10/health` devolve `200 OK` (unicast entre LANs das zonas operacional).
  - **Calibração `netem.sh` (`GF1-7`):** `netem.sh set 60` (`30 ms` por sentido em `frr-tier1`) → `ping` `stub-edge-a` → `172.16.2.10` = `61,076 ms` médio (`min 60,658 / max 61,436 ms`); `netem.sh clear` → `0,478 ms`.
  - **Health check BGP (`GF1-6`):** Detetado e corrigido detalhe real de FRR: `ip route 192.168.100.0/24 blackhole 250` tinha AD 250 > eBGP AD 20, fazendo o FRR instalar a rota remota na RIB e bloquear o re-anúncio (`inaccessible, import-check enabled`). Corrigido para AD 1 (`blackhole` por omissão) + `MSYS_NO_PATHCONV=1` nos scripts. Revalidado: `ANTES: zona A` → falha `/health` (`HTTP 503`) → retirada automática → `DURANTE_FALHA: zona B` → recuperação `/health` (`HTTP 200`) → reposição automática → `APOS_RECUPERACAO: zona A`.
- **Próximo passo:** Fase 1 concluída! Avançar para a **Fase 2** (`GF2-1` a `GF2-4`: medições oficiais em `logs/guilherme/MEDICOES.csv` e capturas Wireshark `DD-2627-Proj-Grp04-Cap03-01..04.pcapng`).

### 2026-12-07 17:45 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** GF1-1 a GF1-7 (preparação da Fase 1)
- **Objetivo:** Montar toda a base da Camada 1 (Network & Routing) segundo o `CONTRATO_INTERFACES.md`: estudo teórico e referências `rede:*`, hierarquia de 5 routers FRR em contentores (`frr-tier1`, `frr-isp-a`, `frr-isp-b`, `frr-edge-a`, `frr-edge-b`), clientes (`client-a`, `client-b`), *stubs* HTTP (`stub-edge-a`, `stub-edge-b` com VIP `192.168.100.1/32` na `lo`), script `healthcheck_bgp.sh` e script `netem.sh` (alinhado com a convenção RTT do Gonçalo).
- **Ficheiros alterados:** `relatorio/bib/rede.bib`, `gns3/ESTUDO_CAMADA1.md`, `gns3/README.md`, `gns3/docker-compose.yml`, `gns3/configs/frr/daemons`, `gns3/configs/frr/frr-{tier1,isp-a,isp-b,edge-a,edge-b}/frr.conf`, `gns3/stub/{Dockerfile,server.py,entrypoint.sh}`, `gns3/client/{Dockerfile,entrypoint.sh}`, `scripts/rede/{healthcheck_bgp.sh,netem.sh,README.md}`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Ficheiros criados e revistos; ainda não executados em tempo real porque Docker/WSL ainda não estão ativos neste Windows.
- **Próximo passo:** Subir `gns3/docker-compose.yml` num ambiente com Docker (Docker Desktop/WSL2 ou VM Linux no PVE/GNS3) para validar `GF1-2` a `GF1-7` ao vivo e iniciar a Fase 2 (`GF2-1` a `GF2-4`).
