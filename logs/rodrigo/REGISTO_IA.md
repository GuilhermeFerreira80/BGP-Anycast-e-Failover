# Registo de Utilização de IA — Rodrigo Andrade

> Enunciado, alínea 3g: tudo o que for escrito está sujeito a validação de autoria. Registar aqui todas as interações relevantes com ferramentas de IA.

| Data | Ferramenta / Agente | Tarefa Assistida | Validação Humana Feita |
|---|---|---|---|
| 2026-12-07 | Antigravity | RA1-1 a RA1-6: comparação técnica de proxies (HAProxy 3.0 vs NGINX OSS vs ATS), criação da configuração `edge/haproxy/haproxy.cfg`, `edge/docker-compose.yml`, *stubs* Python (`edge/stub/`) e scripts de validação/medição (`scripts/edge/`) | Escolha do HAProxy 3.0 e estrutura aprovadas pelo aluno; validado ao vivo em Docker Desktop (`GET /health` 200/503, cache `MISS`→`HIT`, *stickiness* `SERVERID` e failover com 0 erros) |
| 2026-12-07 | Antigravity | RA1-7 e preparação Fase 2: criação de `scripts/edge/captura_tshark.ps1` (integração `tshark` 4.6.7 / Npcap) e `edge/IAAS_GUIA.md` (guia das 2 VMs IaaS e medição RTT da Exp. 4.3), mais ajuste de `timeout connect 1s` / `option redispatch 1` | Listagem de interfaces Npcap testada com `tshark`; guia IaaS pronto para revisão e execução pelo aluno |
| 2026-12-07 | Antigravity | RA2-1 e RA2-2: análise das 19 medições reais executadas pelo aluno em `logs/rodrigo/MEDICOES.csv`, recorte sem truncatura da captura `Cap04-01.pcapng` com `editcap -r` (199,64 MB → 4,89 MB) e verificação dos cabeçalhos HTTP em `Cap04-01` e `Cap04-02` | Experiências 4.1 e 4.2 executadas diretamente pelo aluno em Docker + `tshark`; resultados, médias e capturas verificados pelo aluno |
| 2026-12-07 | Antigravity | RA2-3 (Exp. 4.3 IaaS): provisionamento via Azure CLI de 2 VMs Ubuntu 24.04 (`spaincentral` e `polandcentral`), execução das medições reais de RTT (`ping` 3×30 + `curl` HTTP 3×20), recolha de `Cap04-03.pcapng` (780 frames), registo em `MEDICOES.csv` e eliminação do Resource Group | Autenticação Azure for Students feita pelo aluno; medições reais, captura `Cap04-03.pcapng` e eliminação do Resource Group confirmadas |
