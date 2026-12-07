# Worklog — Histórico Comum do Grupo 04 (Fase 0)

> **Arquivado:** este ficheiro já não recebe entradas novas. Cada elemento regista o seu trabalho em `logs/<nome>/WORKLOG.md` (ver [`README.md`](README.md)).

## Formato de Entrada
```markdown
### YYYY-MM-DD HH:MM — [branch] — Autor (Humano / Agente IA)
- **Objetivo:** O que foi feito e porquê.
- **Ficheiros alterados:** lista de ficheiros/pastas.
- **Validação / Resultado:** o que foi testado ou observado.
- **Próximo passo:** o que falta fazer a seguir.
```

---

### 2026-12-06 23:10 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Objetivo:** Gerar PDF de estudo inicial (`docs/Guia_Estudo_Global_CDN_Grp04.pdf`) cobrindo a arquitetura em 3 camadas (Network/FRR/Anycast, CDN Edge NGINX/HAProxy, Stateful App & Redis/CockroachDB/Galera), diagrama, experiências e perguntas de defesa oral.
- **Ficheiros alterados:** `docs/Guia_Estudo_Global_CDN_Grp04.pdf`, `logs/WORKLOG.md`, `logs/REGISTO_IA.md`.
- **Validação / Resultado:** PDF gerado (222 KB) e verificado visualmente.
- **Próximo passo:** Estudar o guia e iniciar a configuração da Camada 1 no GNS3/PVE.

### 2026-12-06 22:40 — [main] — Guilherme Ferreira (com Antigravity)
- **Objetivo:** Atualizar projeto para **Grupo 04 (`Grp04`)** e foco reformulado pelo docente (**Global CDN PoC** em 3 camadas: BGP Anycast em containers FRR multi-router + CDN Edge NGINX/HAProxy + Stateful Web App & Redis/CockroachDB/Galera), além de corrigir falhas apontadas no relatório (`DEIS`, `Resumo`, `bookmarksnumbered=true`, regra de ausência de negrito no corpo).
- **Ficheiros alterados:** `README.md`, `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `capturas/README.md`, `docs/GUIAO_LABORATORIAL.md`, `relatorio/main.tex`, `relatorio/extras.sty`, `logs/WORKLOG.md`, `logs/REGISTO_IA.md`.
- **Validação / Resultado:** Metadados de grupo/DEIS, `Resumo` e `bookmarksnumbered=true` corrigidos no LaTeX; guião e pipeline alinhados com o feedback do docente.
- **Próximo passo:** Remover `\textbf{...}` do corpo do texto em `relatorio/` (conforme feedback do docente) e iniciar montagem da Camada 1 (FRR em containers) na branch de cada membro.

### 2026-12-06 22:20 — [main] — Guilherme Ferreira (com Antigravity)
- **Objetivo:** Estruturação completa do repositório (pastas `relatorio/`, `gns3/`, `capturas/`, `scripts/`, `logs/`, `docs/`, `arquivo/`), criação do guião laboratorial, sistema de logs e pipeline para agentes de IA.
- **Ficheiros alterados:** `README.md`, `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `docs/GUIAO_LABORATORIAL.md`, `logs/*`.
- **Validação / Resultado:** Estrutura validada localmente e sincronizada com o GitHub (`main`, `guilherme`, `rodrigo`, `goncalo`).
- **Próximo passo:** Montar topologia base no GNS3 e executar Experiência 1 (Sessões eBGP).
