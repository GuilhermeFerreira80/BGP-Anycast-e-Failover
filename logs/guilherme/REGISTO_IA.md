# Registo de Utilização de IA — Guilherme Ferreira

> Enunciado, alínea 3g: tudo o que for escrito está sujeito a validação de autoria. Registar aqui todas as interações relevantes com ferramentas de IA.

| Data | Ferramenta / Agente | Tarefa Assistida | Validação Humana Feita |
|---|---|---|---|
| 2026-12-07 | Antigravity | Criação dos ficheiros da Fase 1 (GF1-1 a GF1-7): `rede.bib`, `ESTUDO_CAMADA1.md`, configs FRR, `docker-compose.yml`, *stubs* HTTP, clientes e scripts `healthcheck_bgp.sh` / `netem.sh` | Estrutura, IPs e alinhamento com o contrato de interfaces revistos pelo aluno; aguarda execução em Docker/VM |
| 2026-12-07 | Antigravity | Validação ao vivo em Docker Desktop (GF1-2 a GF1-7) e correção da distância administrativa (`blackhole` AD 1 vs eBGP AD 20) para recuperação do `healthcheck_bgp.sh` | Sessões BGP, *catchments*, `netem.sh` e *failover*/recuperação automática validados ao vivo pelo aluno |
| 2026-12-07 | Antigravity | Criação e execução dos scripts reprodutíveis das Exp. 3.1 a 3.4 (`GF2-1` a `GF2-4`), capturas `Cap03-01..04.pcapng` e preenchimento de `MEDICOES.csv` | Todas as medições executadas ao vivo em Docker Desktop e capturas validadas com `tshark` pelo aluno |
| 2026-12-07 | Antigravity | Redação em LaTeX do Capítulo 3 (`relatorio/Capitulos/capitulo3.tex`, tarefa `GF2-5`) com diagrama TikZ, tabelas de `MEDICOES.csv`, citações `rede:*` e sem `\textbf` no corpo | Texto, valores numéricos e cumprimento das regras do docente revistos pelo aluno |
| 2026-12-09 | Antigravity | Merge das 3 camadas na `main`, criação de `docs/TODO_FASE3_FASE4.md` e implementação de `I3-1` (`gns3/docker-compose.integrado.yml` e `scripts/rede/integracao_rede.sh`) | Merge sem conflitos, sintaxe do Compose/script e contratos de rede revistos pelo aluno |
| 2026-12-09 | Antigravity | Aplicação dos pontos da revisão cruzada do Gonçalo (`REVISAO_CAP3.md`: `A1`, `A2`, `A4`, `B1`–`B5`, `C1`, `C4`) em `capitulo3.tex` e `exp32_failover_bfd.py` | Correções técnicas (período de sondagem, renumeração de interfaces após `docker stop/start`, tabelas sem overfull) revistas pelo aluno |
| 2026-12-10 | Antigravity | Revisão cruzada do Capítulo 4 (`F4-4`): cruzamento com `logs/rodrigo/MEDICOES.csv`, verificação `tshark` de `Cap04-01..03.pcapng` e redação de `logs/guilherme/REVISAO_CAP4.md` | Pontos de revisão e contagens de pacotes validados pelo aluno |
| 2026-12-10 | Antigravity | Arranque integrado das 3 camadas (`I3-1`+`I3-2`+`I3-3`), execução da Exp. 6.1 (`exp61_integracao.py`), gravação de `Cap06-01..03.pcapng` + `logs/integracao/MEDICOES.csv` e redação da secção Guilherme em `capitulo6.tex` (`I3-5`) | Ensaio ponta a ponta validado ao vivo em Docker Desktop (preservação do carrinho 4/4) e secção LaTeX revista pelo aluno |
