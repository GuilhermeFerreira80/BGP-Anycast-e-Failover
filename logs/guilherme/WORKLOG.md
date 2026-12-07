# Worklog — Guilherme Ferreira (branch `guilherme`)

> **Regra:** Adicionar sempre uma nova entrada **no topo** (abaixo do separador) antes de fazer `git commit`.
> Formato: ver [`../README.md`](../README.md).

---

### 2026-12-07 17:45 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** GF1-1 a GF1-7 (preparação da Fase 1)
- **Objetivo:** Montar toda a base da Camada 1 (Network & Routing) segundo o `CONTRATO_INTERFACES.md`: estudo teórico e referências `rede:*`, hierarquia de 5 routers FRR em contentores (`frr-tier1`, `frr-isp-a`, `frr-isp-b`, `frr-edge-a`, `frr-edge-b`), clientes (`client-a`, `client-b`), *stubs* HTTP (`stub-edge-a`, `stub-edge-b` com VIP `192.168.100.1/32` na `lo`), script `healthcheck_bgp.sh` e script `netem.sh` (alinhado com a convenção RTT do Gonçalo).
- **Ficheiros alterados:** `relatorio/bib/rede.bib`, `gns3/ESTUDO_CAMADA1.md`, `gns3/README.md`, `gns3/docker-compose.yml`, `gns3/configs/frr/daemons`, `gns3/configs/frr/frr-{tier1,isp-a,isp-b,edge-a,edge-b}/frr.conf`, `gns3/stub/{Dockerfile,server.py,entrypoint.sh}`, `gns3/client/{Dockerfile,entrypoint.sh}`, `scripts/rede/{healthcheck_bgp.sh,netem.sh,README.md}`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Ficheiros criados e revistos; ainda não executados em tempo real porque Docker/WSL ainda não estão ativos neste Windows.
- **Próximo passo:** Subir `gns3/docker-compose.yml` num ambiente com Docker (Docker Desktop/WSL2 ou VM Linux no PVE/GNS3) para validar `GF1-2` a `GF1-7` ao vivo e iniciar a Fase 2 (`GF2-1` a `GF2-4`).
