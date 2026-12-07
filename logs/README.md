# Sistema de Logs do Projeto (DD-2627 Grp04)

Cada elemento tem a **sua própria pasta de logs**, para que os commits dos três nunca entrem em conflito:

| Pasta | Elemento | Ficheiros |
|---|---|---|
| [`guilherme/`](guilherme/) | Guilherme | `WORKLOG.md`, `REGISTO_IA.md`, `MEDICOES.csv` (colunas da Camada 1) |
| [`rodrigo/`](rodrigo/) | Rodrigo | `WORKLOG.md`, `REGISTO_IA.md`, `MEDICOES.csv` (colunas da Camada 2) |
| [`goncalo/`](goncalo/) | Gonçalo | `WORKLOG.md`, `REGISTO_IA.md`, `MEDICOES.csv` (colunas da Camada 3) |
| [`integracao/`](integracao/) | Os três (Fase 3) | `MEDICOES.csv` do ensaio de *failover* ponta a ponta |

1. **`WORKLOG.md`** — Diário cronológico (entrada nova **no topo**) com as alterações, experiências, decisões técnicas e problemas resolvidos. **Obrigatório atualizar antes de cada commit.**
2. **`MEDICOES.csv`** — Registo estruturado de todas as medições experimentais, para gerar tabelas e gráficos no relatório. Só valores realmente medidos.
3. **`REGISTO_IA.md`** — Registo transparente do uso de IA (ferramenta, tarefa, validação humana), necessário para a secção obrigatória na Introdução do relatório (alínea 3g do enunciado).

`WORKLOG.md` e `REGISTO_IA.md` na raiz desta pasta são o **histórico da Fase 0** (antes da divisão do trabalho) e já não recebem entradas novas.

## Formato de entrada do WORKLOG
```markdown
### YYYY-MM-DD HH:MM — [branch] — Autor (Humano / Agente IA)
- **Tarefa (ID do plano):** ex.: GN1-2
- **Objetivo:** O que foi feito e porquê.
- **Ficheiros alterados:** lista de ficheiros/pastas.
- **Validação / Resultado:** o que foi testado ou observado.
- **Próximo passo:** o que falta fazer a seguir.
```
