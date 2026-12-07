# Worklog — Gonçalo Fresco (branch `goncalo`)

> **Regra:** Adicionar sempre uma nova entrada **no topo** (abaixo do separador) antes de fazer `git commit`.
> Formato: ver [`../README.md`](../README.md).

---

### 2026-12-07 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** G0-1
- **Objetivo:** Organizar o trabalho para que os 3 elementos trabalhem de forma independente: uma camada por pessoa, contrato de interfaces fixo (IPs, portas, API, *stubs*) e integração só no fim.
- **Ficheiros alterados:** `docs/PLANO_TRABALHO.md` e `docs/CONTRATO_INTERFACES.md` (novos); pastas `edge/`, `app/`, `scripts/{rede,edge,app}/`; `logs/{guilherme,rodrigo,goncalo,integracao}/`; `relatorio/Capitulos/capitulo3-6.tex`, `relatorio/bib/*.bib`, `relatorio/main.tex`, `relatorio/extras.sty` (macro `\captura`); `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `README.md`, `logs/README.md`, `capturas/README.md`, `gns3/README.md`, `scripts/README.md`; cabeçalhos de `logs/WORKLOG.md` e `logs/REGISTO_IA.md` (arquivados).
- **Validação / Resultado:** Estrutura criada localmente. O LaTeX não foi compilado (sem TeX local); validar no Overleaf que os capítulos 3–6 vazios e as 4 `.bib` compilam.
- **Próximo passo:** Abrir Pull Request `goncalo` → `main` para o Guilherme e o Rodrigo aprovarem o plano e o contrato (G0-2); depois começar GN1-1 (estudo CAP/PACELC e escolha da base de dados).
