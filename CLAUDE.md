# Instruções para Claude Code

Lê e segue **obrigatoriamente** a pipeline completa definida em [`AGENTS.md`](AGENTS.md).

Resumo rápido antes de qualquer edição:
1. Verifica a branch atual (`git branch --show-current`) — nunca trabalhes diretamente na `main`; usa `guilherme`, `rodrigo` ou `goncalo`.
2. Somos o **Grupo 04 (`Grp04`)** — tema **Global CDN (BGP Anycast + CDN Edge + Stateful Web App)**.
3. Lê [`docs/PLANO_TRABALHO.md`](docs/PLANO_TRABALHO.md) (tarefas de cada membro) e [`docs/CONTRATO_INTERFACES.md`](docs/CONTRATO_INTERFACES.md) (IPs, portas, API). Edita **só os ficheiros do membro da branch atual** (tabela de propriedade em `AGENTS.md`).
4. No relatório (`relatorio/`): **nunca uses negrito (`\textbf`) no corpo do texto**, mantém o Resumo/Abstract e `bookmarksnumbered=true`, e usa DEIS.
5. Capturas Wireshark em `capturas/` com nome `DD-2627-Proj-Grp04-CapXX-NN.pcapng` (`Cap03` rede, `Cap04` edge, `Cap05` app, `Cap06` integração).
6. Antes de fazer commit, atualiza **sempre** `logs/<membro>/WORKLOG.md` e `logs/<membro>/REGISTO_IA.md` (e `logs/<membro>/MEDICOES.csv` se houver medições).
7. Faz commit no formato `[<branch>/<area>] <descrição>` e push para `origin <branch>`.
