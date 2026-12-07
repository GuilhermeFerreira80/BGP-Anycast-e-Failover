# Registo de Utilização de IA — Gonçalo Fresco

> Enunciado, alínea 3g: tudo o que for escrito está sujeito a validação de autoria. Registar aqui todas as interações relevantes com ferramentas de IA.

| Data | Ferramenta / Agente | Tarefa Assistida | Validação Humana Feita |
|---|---|---|---|
| 2026-12-07 | Claude Code (Claude Opus 5.5) | Proposta de divisão do trabalho em 3 camadas independentes, contrato de interfaces, reorganização de pastas/logs e esqueleto dos capítulos 3–6 | Plano e contrato a rever pelo aluno e a aprovar pelos colegas no Pull Request |
| 2026-12-07 | Claude Code (Claude Opus 5.5) | Instalação do ambiente (Python, WSL2, Docker); GN1-1: resumo de CAP/PACELC/Raft, comparação Redis vs CockroachDB vs Galera, proposta de decisão e colocação dos nós (`app/ESCOLHA_BD.md`), referências em `app.bib` | Docker testado com `hello-world`; decisão e referências a rever pelo aluno (confirmar as referências nas fontes originais antes de as citar) |
| 2026-12-07 | Claude Code (Claude Opus 5.5) | GN1-2: código da app FastAPI (`main.py`, `stores.py`), `Dockerfile` e script de teste de contrato `smoke_test.py` | Testes automáticos executados em Docker (Redis e CockroachDB) com resultado "TUDO OK" e 503 com a base de dados em baixo; código a ler e compreender pelo aluno para a defesa |
| 2026-12-07 | Claude Code (Claude Opus 5.5) | GN1-3: `docker-compose.yml` das 2 zonas com router `wan`, script `zonas.sh` (arranque, rotas, init, estado) | Ambiente arrancado e verificado (traceroute, 3 nós CockroachDB, Sentinel quórum 2, testes de contrato OK nos 2 *backends*, *failover* Redis funcional); arquitetura a compreender pelo aluno para a defesa |
| 2026-12-07 | Claude Code (Claude Opus 5.5) | GN1-4: script `netem.sh` e calibração do atraso entre zonas | Valores de RTT obtidos por ping real e registados em `MEDICOES.csv` (não gerados pela IA); interpretação dos níveis do plano como RTT a confirmar pelo aluno |
| 2026-12-07 | Claude Code (Claude Opus 5.5) | Adaptação do `netem.sh` à convenção RTT e teste GN1-5 (curl direto aos nós em `:8000`) | Convenção RTT decidida pelo aluno; testes executados com resultado "TUDO OK" |
| 2026-12-07 | Claude Code (Claude Opus 5.5) | GN2-1: scripts da Exp. 5.1 (`exp51.sh`, `exp51_cliente.py`), execução das medições e da captura `Cap05-01`, verificação do *leaseholder* | Valores medidos pelos scripts e escritos diretamente no `MEDICOES.csv` (não gerados pela IA); interpretação da mudança de *leaseholder* a validar pelo aluno |
| 2026-12-07 | Claude Code (Claude Opus 5.5) | Exp. 5.1 com *leaseholder* fixado (`lease_preferences`), correção do cálculo da mediana no resumo | Decisão de fixar o lease tomada pelo aluno; valores medidos pelos scripts; leaseholder verificado no fim de cada série |
