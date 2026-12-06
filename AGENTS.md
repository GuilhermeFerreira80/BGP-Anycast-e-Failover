# Pipeline Obrigatória para Agentes de IA (DD-2627 Grp04)

Qualquer agente de IA (Antigravity, Claude Code, GitHub Copilot, Cursor, Codex, etc.) que trabalhe neste repositório **TEM DE SEGUIR** rigorosamente esta pipeline antes, durante e após qualquer alteração.

---

## Fase 1 — Preparação e Verificação de Branch (ANTES de editar)

1. **Identificar o utilizador e a branch atual:**
   ```powershell
   git branch --show-current
   git status
   ```
2. **Regra das Branches:**
   - **NUNCA** fazer alterações ou commits diretamente na branch `main` (exceto se o utilizador pedir explicitamente para integrar/configurar algo na `main`).
   - Cada membro tem a sua branch dedicada: `guilherme`, `rodrigo`, `goncalo`.
   - Se o agente estiver na `main`, deve perguntar ou mudar primeiro para a branch do respetivo membro (`git checkout <membro>`), garantindo que está atualizada com `main` (`git fetch origin` / `git merge origin/main`).
3. **Consultar o contexto recente:**
   - Ler o topo de [`logs/WORKLOG.md`](logs/WORKLOG.md) para saber o que os colegas já fizeram e evitar trabalho duplicado ou conflitos.

---

## Fase 2 — Regras de Estrutura, Relatório e Convenções (DURANTE o trabalho)

Respeitar sempre a organização do repositório:
- **`relatorio/`** — Relatório LaTeX ativo (`main.tex`, `Capitulos/`, `Inicio/`, `Setup/`). **Não editar `arquivo/`**.
- **`gns3/`** — Topologias (`.gns3` em `gns3/topologia/`), *appliances* (`.gns3a`) e configurações FRR/NGINX/HAProxy/Docker (em `gns3/configs/`). **Nunca** commitar imagens de disco pesadas (`.qcow2`, `.vmdk`, `.ova`, `.img`).
- **`capturas/`** — Capturas Wireshark em formato `.pcapng` usando **obrigatoriamente** o padrão do Grupo 04:
  `DD-2627-Proj-Grp04-CapXX-NN.pcapng` (ex.: `DD-2627-Proj-Grp04-Cap02-01.pcapng`).
- **`scripts/`** — Scripts de medição (`medicoes/`), injeção de falhas (`falhas/`) e verificação de saúde (`healthcheck/`).
- **`docs/`** — Guião laboratorial ([`docs/GUIAO_LABORATORIAL.md`](docs/GUIAO_LABORATORIAL.md)) e enunciados PDF.

### Regras Críticas do Docente para o Relatório (`relatorio/`)
1. **Identificação correta:** **Grupo 04** (`Grp04`), Departamento de Engenharia Informática e de Sistemas (**DEIS**).
2. **Sem negrito (`\textbf{...}`) no corpo do texto:** Nunca usar negrito no corpo do relatório; o LaTeX aplica negrito apenas aos títulos de capítulo, secção e subsecção.
3. **Preservar Resumo / Abstract** e manter **`bookmarksnumbered=true`** no `hyperref` (numeração visível nos bookmarks do Adobe Reader).
4. Seguir as regras de `ComoUsarEstesRecursos.txt` e `ElencoErrosComuns.txt` (pacote de recursos ISEC/DEIS).

### Regra Académica Crítica (Enunciado Alínea 3f/3g)
- **Não inventar medições, resultados de experiências, nem saídas de comandos.** Todas as tabelas e valores no relatório têm de vir de medições reais registadas em `logs/MEDICOES.csv`.
- **Explicar sempre ao aluno** o que foi alterado ou gerado para que o aluno possa validar e defender a autoria do trabalho.

---

## Fase 3 — Registo Obrigatório nos Logs (ANTES do commit)

Nenhuma alteração pode ser dada como concluída sem atualizar os logs:

1. **`logs/WORKLOG.md`:** Adicionar uma entrada **no topo** (por baixo do cabeçalho) com data/hora, `[branch]`, autor + agente IA, objetivo, ficheiros alterados, validação e próximo passo.
2. **`logs/REGISTO_IA.md`:** Adicionar uma linha na tabela indicando a data, o elemento do grupo, o agente usado, a tarefa assistida e o que foi validado pelo aluno.
3. **`logs/MEDICOES.csv`:** Se a tarefa envolveu experiências/testes no GNS3, PVE ou Docker, registar cada medição nesta tabela CSV.

---

## Fase 4 — Validação, Commit e Push

1. **Verificar alterações:**
   ```powershell
   git status
   git diff --stat
   ```
   Confirmar que não há ficheiros temporários de LaTeX (`.aux`, `.log`) nem imagens pesadas do GNS3.
2. **Commit com formato padrão:**
   ```powershell
   git add <ficheiros>
   git commit -m "[<branch>/<area>] <descrição curta e clara>"
   ```
   Exemplos:
   - `[guilherme/gns3] configura hierarquia de transit providers FRR em containers`
   - `[rodrigo/edge] configura NGINX caching e sticky cookies no HAProxy`
   - `[goncalo/state] testa replicacao CockroachDB entre zonas com tc netem`
3. **Push para a branch do membro:**
   ```powershell
   git push origin <branch>
   ```
   - **Nunca** fazer `git push --force` na `main`.
   - Para juntar trabalho à `main`, criar um **Pull Request** no GitHub para revisão pelos colegas.
