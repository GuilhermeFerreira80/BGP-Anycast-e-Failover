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
3. **Consultar o plano e o contexto recente:**
   - Ler [`docs/PLANO_TRABALHO.md`](docs/PLANO_TRABALHO.md) para saber que tarefas (IDs) pertencem ao membro da branch atual, e [`docs/CONTRATO_INTERFACES.md`](docs/CONTRATO_INTERFACES.md) para os IPs, portas e API acordados.
   - Ler o topo de `logs/<membro>/WORKLOG.md` dos três elementos para saber o que já foi feito e evitar trabalho duplicado.

### Regra de Propriedade (independência entre elementos)
Cada membro **só edita os ficheiros da sua camada**. Um agente a trabalhar na branch de um membro não altera ficheiros de outro:

| Membro | Ficheiros que pode editar |
|---|---|
| `guilherme` | `gns3/`, `scripts/rede/`, `relatorio/Capitulos/capitulo3.tex`, `relatorio/bib/rede.bib`, `logs/guilherme/`, secção Guilherme de `capitulo6.tex` |
| `rodrigo` | `edge/`, `scripts/edge/`, `relatorio/Capitulos/capitulo4.tex`, `relatorio/bib/edge.bib`, `logs/rodrigo/`, secção Rodrigo de `capitulo6.tex` (e, na Fase 4, `Inicio/abstract.tex` e `capitulo2.tex`) |
| `goncalo` | `app/`, `scripts/app/`, `relatorio/Capitulos/capitulo5.tex`, `relatorio/bib/app.bib`, `logs/goncalo/`, secção Gonçalo de `capitulo6.tex` (e, na Fase 4, `Inicio/resumo.tex` e `conclusao.tex`) |

Ficheiros partilhados (`docs/CONTRATO_INTERFACES.md`, `docs/PLANO_TRABALHO.md`, `relatorio/main.tex`, `relatorio/extras.sty`, este ficheiro) só mudam com acordo dos três, por Pull Request à `main`.

---

## Fase 2 — Regras de Estrutura, Relatório e Convenções (DURANTE o trabalho)

Respeitar sempre a organização do repositório:
- **`relatorio/`** — Relatório LaTeX ativo (`main.tex`, `Capitulos/`, `Inicio/`, `Setup/`). **Não editar `arquivo/`**.
- **`gns3/`** (Camada 1) — Topologias (`.gns3`), *appliances* (`.gns3a`) e configurações FRR (`gns3/configs/frr/`). **Nunca** commitar imagens de disco pesadas (`.qcow2`, `.vmdk`, `.ova`, `.img`).
- **`edge/`** (Camada 2) — `docker-compose.yml` e configurações do proxy CDN (NGINX/HAProxy/ATS).
- **`app/`** (Camada 3) — Código da aplicação *stateful*, `Dockerfile`, `docker-compose.yml` e configuração da base de dados distribuída.
- **`capturas/`** — Capturas Wireshark em formato `.pcapng` usando **obrigatoriamente** o padrão do Grupo 04:
  `DD-2627-Proj-Grp04-CapXX-NN.pcapng`, onde `XX` é o capítulo do relatório: `Cap03` (rede), `Cap04` (edge), `Cap05` (app), `Cap06` (integração). No LaTeX usar `\captura{XX}{NN}`.
- **`scripts/`** — Uma subpasta por camada: `scripts/rede/`, `scripts/edge/`, `scripts/app/`.
- **`docs/`** — Guião laboratorial ([`docs/GUIAO_LABORATORIAL.md`](docs/GUIAO_LABORATORIAL.md)) e enunciados PDF.

### Regras Críticas do Docente para o Relatório (`relatorio/`)
1. **Identificação correta:** **Grupo 04** (`Grp04`), Departamento de Engenharia Informática e de Sistemas (**DEIS**).
2. **Sem negrito (`\textbf{...}`) no corpo do texto:** Nunca usar negrito no corpo do relatório; o LaTeX aplica negrito apenas aos títulos de capítulo, secção e subsecção.
3. **Preservar Resumo / Abstract** e manter **`bookmarksnumbered=true`** no `hyperref` (numeração visível nos bookmarks do Adobe Reader).
4. Seguir as regras de `ComoUsarEstesRecursos.txt` e `ElencoErrosComuns.txt` (pacote de recursos ISEC/DEIS).

### Regra Académica Crítica (Enunciado Alínea 3f/3g)
- **Não inventar medições, resultados de experiências, nem saídas de comandos.** Todas as tabelas e valores no relatório têm de vir de medições reais registadas em `logs/<membro>/MEDICOES.csv` (ou `logs/integracao/MEDICOES.csv` na Fase 3).
- **Explicar sempre ao aluno** o que foi alterado ou gerado para que o aluno possa validar e defender a autoria do trabalho.

---

## Fase 3 — Registo Obrigatório nos Logs (ANTES do commit)

Nenhuma alteração pode ser dada como concluída sem atualizar os logs **do próprio membro** (uma pasta por membro, para que os commits dos três nunca entrem em conflito):

1. **`logs/<membro>/WORKLOG.md`:** Adicionar uma entrada **no topo** (por baixo do separador) com data/hora, `[branch]`, autor + agente IA, ID da tarefa do plano, objetivo, ficheiros alterados, validação e próximo passo.
2. **`logs/<membro>/REGISTO_IA.md`:** Adicionar uma linha na tabela indicando a data, o agente usado, a tarefa assistida e o que foi validado pelo aluno.
3. **`logs/<membro>/MEDICOES.csv`:** Se a tarefa envolveu experiências/testes no GNS3, PVE ou Docker, registar cada medição nesta tabela CSV (colunas próprias de cada camada). Medições do ensaio integrado (Fase 3) vão para `logs/integracao/MEDICOES.csv`.

`logs/WORKLOG.md` e `logs/REGISTO_IA.md` (na raiz de `logs/`) são o histórico da Fase 0 e já não recebem entradas novas.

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
