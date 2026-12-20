# Worklog — Gonçalo Fresco (branch `goncalo`)

> **Regra:** Adicionar sempre uma nova entrada **no topo** (abaixo do separador) antes de fazer `git commit`.
> Formato: ver [`../README.md`](../README.md).

---

### 2026-12-20 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa:** revisão do relatório final, por partes (Resumo, Abstract, Introdução e Proposta), a pedido do grupo.
- **Ficheiros alterados em `Relaório/`:** `Inicio/capa.tex`, `main.tex`, `extras.sty`, `Inicio/resumo.tex`, `Inicio/abstract.tex`, `Capitulos/introducao.tex`, `Capitulos/proposta.tex` e o PDF recompilado (54 páginas, sem erros).
- **Alterações:**
  - nomes dos autores por ordem alfabética (capa, cabeçalho e metadados do PDF);
  - Resumo e Abstract: registo formal e correções de rigor (só os routers de fronteira anunciam o prefixo; `/health` consultado pelo script de health check; Azure valida os atrasos emulados; 2 ms do Redis só na zona do primário; Proxmox só como validação funcional);
  - Introdução: mesmas correções, Tabela 1.1 corrigida (Fase 0, siglas AD e I3-x, a minha linha com Resumo/Abstract, Cap. 6 e Conclusão) e removida a frase sobre a responsabilidade dos autores;
  - Proposta: título passa a «Proposta» (enunciado), BGP não escolhe o mais próximo, linha do NGINX coerente com o Cap. 4, nova secção 2.3 «Recursos e Validação de Viabilidade» (baseada na proposta M01).
- **Ainda por rever:** Caps. 3 a 7, anexo, Conteúdo, Lista de tabelas, Lista de figuras e Lista de abreviaturas (ficam para o fim, quando o texto estiver alinhado).
- **Atenção:** a pasta `Relaório/` é do Rodrigo e as linhas da Tabela 1.1 sobre o Guilherme e o Rodrigo devem ser confirmadas por eles.

### 2026-12-16 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa:** guião da apresentação v5, diapositivo a diapositivo.
- **Ficheiros adicionados:** `apresentacao/DD-2627-Grp04-Guiao-Apresentacao-v5.md` e `.pdf` (30 páginas).
- **Conteúdo:**
  - feito a partir do conteúdo visível dos 24 diapositivos (sem as notas antigas do PPTX);
  - orador de cada diapositivo: introdução 1–3 Rodrigo, 4–5 Gonçalo, 6–8 Guilherme; demonstrações 20 Rodrigo, 21 Gonçalo, 22 Guilherme;
  - discurso fluido com tempo aproximado e teoria essencial para estudo;
  - títulos sugeridos para os diapositivos 20–22.
- **Pendentes na v5:** «Europa/América» no diapositivo 6; «maioria ou empate» no 23; «após o arranque» no 10; «0,65 s» no 21.

### 2026-12-16 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa:** publicar a versão final da apresentação.
- **Ficheiros adicionados:** `apresentacao/DD-2627-Grp04-Apresentacao-v5.pptx` (24 diapositivos, editada em conjunto com o Guilherme) e `apresentacao/DD-2627-Grp04-Apresentacao-v5.pdf`.
- **Verificação rápida:** já indica 4 sessões eBGP e a analogia do número de encomenda no diapositivo do SESSIONID. Ainda têm «Orador: (por atribuir)» nas notas dos primeiros diapositivos, a nota do SESSIONID ainda fala do bengaleiro, e os títulos das demonstrações mantêm «EXP. 1/2/3».

### 2026-12-15 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa:** juntar ao repositório os materiais de estudo e o guião da apresentação v4.
- **Ficheiros adicionados em `apresentacao/`:**
  - `DD-2627-Grp04-Guiao-Apresentacao-v4.md` e `.pdf`: guião da v4 por pessoa e por camada, com revisão dos números face ao relatório, ordem recomendada, passagens de palavra e perguntas prováveis;
  - `DD-2627-Grp04-Guiao-Estudo.md` e `.pdf` (versão para quem parte do zero) e `DD-2627-Grp04-Guiao-Estudo-Detalhado.md` e `.pdf`;
  - `DD-2627-Grp04-Video-Estudo.mp4` e `.srt`: vídeo de estudo com legendas;
  - `DD-2627-Grp04-Guiao-Apresentacao-10dez.md` e `.pdf`: guião antigo de 10/12, com outro nome para não substituir o guião existente.
- **Revisão da v4:** diapositivo 13 indica 6 sessões eBGP, mas a topologia tem 4 (o 6 são mensagens OPEN); diapositivos 2 a 9 sem orador; números dos vídeos diferentes do relatório (0,65 s está abaixo da deteção do BFD).
- **Sincronização:** merge de `origin/main` (`e0ba825`, v3 e v4 da apresentação); conflito em `Apresentacao-v0.pptx` resolvido a manter a versão do `main`.

### 2026-12-13 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa:** limpeza da pasta `apresentacao/`.
- **Alteração:** removido `apresentacao/DD-2627-Grp04-Apresentacao.pptx`, a versão de 20 slides sem vídeos. Passa a existir só `DD-2627-Grp04-Apresentacao-Final.pptx` (22 slides, com as Demos 1 e 2 do Guilherme), mais o guião em MD e PDF, que já corresponde à versão final.
- **Sincronização:** branch `goncalo` atualizada com `origin/main` (`de4e309`).

### 2026-12-12 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa:** apresentação oral do projeto (PowerPoint) e guião slide a slide, para os três elementos.
- **Ficheiros adicionados (pasta nova `apresentacao/`):**
  - `DD-2627-Grp04-Apresentacao.pptx`: 20 slides, com o orador de cada slide indicado na cor da camada e o guião nas notas do orador;
  - `DD-2627-Grp04-Guiao-Apresentacao.md` e `.pdf`: o mesmo guião, para ler ou imprimir.
- **Divisão (por fases e camadas, como no GitHub):**
  - Rodrigo: slides 1, 2, 8–11 e 17 (~10 min);
  - Guilherme: slides 4–7, 15 e 16 (~10,5 min);
  - Gonçalo: slides 3, 12–14, 18 e 19 (~11 min);
  - todos: slide 20 (perguntas).
- **Fontes:** todos os números vêm dos Cap. 3–6 e de `logs/*/MEDICOES.csv`.
- **Validação:** o ficheiro passou na verificação de estrutura do `.pptx`; os 20 slides foram revistos em imagem (LibreOffice em Docker). O PDF do guião foi compilado em TeX Live (Docker).
- **Notas para os colegas:**
  1. O guião explica os 8,69 s da repetição 1 com o leaseholder na Zona A (slides 16 e 18), e não com o arranque das capturas. Convém o Guilherme alinhar a frase do Cap. 6.
  2. A duração total é de ~32 min. Se for preciso cortar, os primeiros candidatos são os slides 9, 11, 7 e 14.
- **Próximo passo:** os colegas reveem os seus slides e o guião; ensaio em conjunto.

### 2026-12-10 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** I3-5 (Cap. 6, secção Gonçalo) e F4-2 (Resumo, Abstract e Conclusão)
- **Sincronização:** `git fetch origin` + `git merge origin/main` (`bf1c5fd`, Exp. 6.1 do Guilherme).
- **Ficheiros alterados:**
  - `relatorio/Capitulos/capitulo6.tex`: só o bloco `INÍCIO/FIM secção Gonçalo` (`\section{Preservação do Estado da Aplicação}`, tabelas `tab:int:cap0603` e `tab:int:diag`);
  - `relatorio/Inicio/resumo.tex`: Resumo (PT) + Abstract (EN), palavras-chave sem negrito; a entrada do Abstract no índice foi feita com `ddcontentsline` no próprio `resumo.tex`, para não mexer no `main.tex` (partilhado);
  - `relatorio/Capitulos/conclusao.tex`: síntese quantitativa dos Cap. 3–6, reflexão crítica, limitações e trabalho futuro;
  - `logs/goncalo/MEDICOES.csv`: 4 linhas `6.1-diag` (ensaio de diagnóstico do leaseholder).
- **Análise da captura `Cap06-03` (tshark, `-d tcp.port==26257,pgsql`):**
  - a resposta 200 de `app-b1` contém o carrinho escrito na Zona A (`router-frr` ×1, `switch-l3` ×2), com o mesmo `SESSIONID`; o `app-b1` só falou com o `db-b1`;
  - na rep. 1 (8,69 s, 9 pedidos falhados), o primeiro `SELECT` no `db-b1` ficou sem resposta ~6,5 s, enquanto `SELECT 1` em ligações novas respondia em ~1 ms; três erros `statement timeout` chegaram juntos aos 8,872 s e o 4.º `SELECT` devolveu 2 linhas aos 9,042 s. A rede já tinha convergido ~1,9 s após a falha.
- **Ensaio de diagnóstico (neste PC, stack integrado, BFD ligado, `netem` 60):**
  - leaseholder do carrinho em B: 2,16 s / 1 falhado e 2,12 s / 1 falhado;
  - leaseholder forçado em A (`db-a1`): 7,08 s / 6 falhados e 6,83 s / 6 falhados;
  - conclusão: os 8,69 s da rep. 1 vêm do leaseholder do carrinho estar no `db-a1` isolado (espera pela transferência do lease), não do arranque das capturas. O `lease_preferences` foi reposto em `zona-b` no fim.
- **Validação:** compilado em TeX Live (Docker), 0 erros, 0 citações indefinidas; sem overfull na minha secção; 0 `\textbf`, 0 `\bfseries`, 0 `\text{` no `capitulo6.tex` e no `conclusao.tex`. No `resumo.tex` ficaram só os títulos do modelo (`{\Large \textbf{\scshape{Resumo}}}` e o mesmo para Abstract).
- **Notas para os colegas:**
  1. Guilherme: a secção dele no Cap. 6 atribui os 8,69 s da rep. 1 ao arranque simultâneo das capturas e da primeira consulta SQL. A captura e o ensaio de diagnóstico mostram que a causa é o leaseholder na Zona A; sugiro rever essa frase (não a alterei).
  2. O overfull de 33,8 pt atribuído a `conclusao.tex` (linhas 34–38) vem do URL Cloudflare da bibliografia, não do texto.
- **Estado deixado:** stack integrado a correr, BFD ligado, `netem` 60 no `frr-tier1`, lease em B.
- **Próximo passo:** PR `goncalo` → `main` e revisão dos colegas.

### 2026-12-10 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** I3-3: Camada 3 no ambiente integrado (Fase 3)
- **Objetivo:** pôr a app e as bases de dados nas LANs das zonas da Camada 1, sem o contentor `wan`, com a replicação e as respostas aos clientes a passarem pelos routers FRR e pelo `netem` do `frr-tier1`; manter o `cockroach init` e o lease em B; `/health` 200 e visto pelos `edge-*`.
- **Ficheiros alterados:**
  - `app/docker-compose.integrado.yml` (novo): redes externas `grp04-zona-a/b`, sem `wan`, portas só em `127.0.0.1`;
  - `scripts/app/integracao_app.sh` (novo): `up|rotas|vigiar|verificar|estado|down`;
  - `app/README.md`, `scripts/app/README.md`.
  - Nenhum ficheiro do Guilherme ou do Rodrigo foi alterado.
- **Como foi testado:**
  - Stack integrado completo neste PC, com o `I3-1` do Guilherme (`origin/guilherme` `a04c1e6`) e o `I3-2` do Rodrigo (`origin/rodrigo` `07b506c`), em cópias temporárias (`git worktree`) fora do repositório e sem commits.
  - Ordem de arranque: `integracao_rede.sh up` → `integracao_app.sh up` → `edge/docker-compose.integrado.yml up`.
- **Resultados (`integracao_app.sh verificar` → TUDO OK):**
  - 12 contentores com rotas `172.16.<outra>.0/24` e `10.10.0.0/16` via `172.16.<z>.1`.
  - `traceroute app-a1 → db-b1`: `172.16.1.1 → 10.1.1.1 → 10.0.1.1 → 10.0.2.2 → 10.2.1.2 → 172.16.2.31` (5 routers FRR).
  - RTT `app-a1 → db-b1`: 0,155 ms sem `netem`; 60,366 ms (10 pings) e 60,336 ms (5 pings) com `scripts/rede/netem.sh set 60` do Guilherme no `frr-tier1`. A replicação atravessa o `netem` dele.
  - `cockroach init` OK; 3 nós vivos; `lease_preferences` em `zona-b`; `/health` 200 nos 4 nós.
  - `smoke_test` TUDO OK.
  - `client-a` e `client-b` chegam diretamente a `app-*:8000`, também entre zonas.
  - `edge-a` e `edge-b`: `/health` com `healthy_backends: 2`.
  - Ponta a ponta: `client-a` → VIP `192.168.100.1` → `edge-a` → `app-a1` (POST 201, `SESSIONID` + `SERVERID=app-a1`); `client-b` → VIP → `edge-b` → `app-b1` lê o mesmo carrinho com o mesmo `SESSIONID`. Não foi injetada nenhuma falha: isso é a Exp. 6.1.
  - `vigiar`: depois de `docker restart db-a1 app-a2`, as rotas foram repostas automaticamente e o db-a1 voltou ao cluster (3 nós vivos).
- **Notas para os colegas (não alterei nada deles):**
  1. Num checkout em Windows com `core.autocrlf=true`, os ficheiros `gns3/configs/frr/*` e `edge/haproxy/entrypoint.sh` ficam com CRLF e o FRR não arranca (`frr.conf processing failure`, `bgpd is not running`). Nas cópias de teste converti para LF. Sugestão ao Guilherme e ao Rodrigo: um `.gitattributes` com `eol=lf` nas pastas deles, como o de `scripts/app/`.
  2. `integracao_rede.sh up` espera 2 caminhos para `192.168.100.0/24` no `frr-isp-a`, mas no teste o `frr-isp-a` só tinha 1 (o `frr-tier1` tinha 2 e escolheu `65001 65101`, por isso não anuncia o caminho de B de volta ao ISP-A). Parece comportamento normal do BGP (só se anuncia o melhor caminho), mas o Guilherme deve confirmar, porque afeta o aviso do script e talvez o tempo de failover na Exp. 6.1.
- **Estado deixado:** stack integrado a correr, `netem` limpo, backend `cockroach`.
- **Próximo passo:** PR `goncalo` → `main`. Depois, Exp. 6.1 em conjunto (I3-4, captura `Cap06-03`) e secção do Cap. 6 (I3-5).

### 2026-12-09 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** PR #4 (`goncalo` → `main`) e F4-4, revisão cruzada do Capítulo 3 (Guilherme)
- **PR:** criado com o `gh` (login feito pelo Gonçalo); o Guilherme fez merge das 3 branches na `main` (`d2e18c9`). A branch `goncalo` foi atualizada com `--ff-only`.
- **Objetivo:** rever o `capitulo3.tex` da `main` quanto a dados, capturas, referências, regras do docente e compilação.
- **Ficheiros alterados:** `logs/goncalo/REVISAO_CAP3.md` (novo). O `capitulo3.tex` não foi alterado, porque só o Guilherme o edita.
- **Validação / Resultado:**
  - Números das Tabelas 3.2–3.4 recalculados a partir de `logs/guilherme/MEDICOES.csv`: todos certos.
  - Capturas `Cap03-01..04` analisadas com `tshark`: as contagens de pacotes citadas estão certas.
  - Na `Cap03-02` a "falha silenciosa" é unidirecional: o Edge-A envia BFD Down e NOTIFICATION e o ISP-A recebe-os. A hora da captura não coincide com as linhas BFD do CSV.
  - Exp. 3.4: o "exatamente" não bate certo (esperado ~3,1 s, medido 4,7 s); explicado pelo ciclo `docker exec curl` + `sleep 1` do `healthcheck_bgp.sh`.
  - Compilação TeX Live da `main`: as Tabelas 3.2–3.4 saem 2,7–4,8 cm fora da margem. Há ainda um erro `\text` sem `amsmath` no Cap. 4, linha 331 (comunicado ao Rodrigo e ao Guilherme).
- **Próximo passo:** enviar a revisão ao Guilherme. Fase 3: I3-3, quando a topologia integrada estiver pronta.

### 2026-12-08 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN2-4 — Capítulo 5 do relatório
- **Objetivo:** Escrever `relatorio/Capitulos/capitulo5.tex` com contextualização histórica, teoria (CAP, PACELC, replicação assíncrona/Sentinel, Raft/leaseholder, hipóteses), arquitetura (API, stores, topologia com figura TikZ, colocação dos nós, convenção RTT, lease em B), guião laboratorial reprodutível (comandos reais dos scripts, filtros Wireshark das capturas Cap05-01/02/03) e resultados (calibração, Exp. 5.1, 5.2, 5.3, validade e limitações, implicações para a integração).
- **Ficheiros alterados:** `relatorio/Capitulos/capitulo5.tex`, `relatorio/Inicio/lista_abreviaturas.tex` (+ API, CAP, CPU, CRDB, HTTP, JSON, PACELC, SQL, inseridas por ordem alfabética, sem mexer nas linhas existentes).
- **Validação / Resultado:**
  - Todos os números vêm de `MEDICOES.csv` (sem estimativas). Recontados a partir do CSV durante a escrita: 360/360 leituras CockroachDB viram a escrita à 1.ª leitura; Redis precisou de 8–18 / 22–37 / 47–60 leituras a RTT 30 / 60 / 100.
  - `Cap05-01` reanalisada: o `HINCRBY` chega a redis-a1 a +2874,7 ms e a réplica recebe-o a +2904,9 ms (~30 ms = meio RTT). As "retransmissões" que o Wireshark mostra são o mesmo segmento visto nas duas bridges (documentado no guião).
  - `Cap05-03` reanalisada: partição a +12,2 s; `SLAVEOF NO ONE` de sentinel-b1 a redis-b1 a +18,4 s (6,2 s depois); reposição a +42,8 s; `SLAVEOF 172.16.2.35` a redis-a1 a +53,9 s (11,1 s depois, coerente com a última escrita perdida ~10,8–11,2 s após a reposição); `PSYNC` → `FULLRESYNC` (histórico de redis-a1 descartado).
  - Regras do relatório: sem `\textbf` no corpo; capturas com `\captura{05}{NN}`; citações só de `app.bib` e `tc:netem`.
  - Compilação: `main.tex` compilado em TeX Live 2026 (imagem Docker `texlive/texlive:latest-medium`, numa cópia na pasta temporária) com pdflatex + bibtex (IEEEtran), sem erros, sem citações indefinidas. Tabelas largas do capítulo compactadas (`\footnotesize`, colunas `p{}`); restam 2 avisos *overfull* pequenos (4–13 pt) em parágrafos com citações. Páginas do capítulo inspecionadas visualmente (figura TikZ e tabelas corretas).
- **Próximo passo:** o Gonçalo deve ler o capítulo e validar a interpretação (especialmente o modelo das idas e voltas da Exp. 5.2 e a discussão de H2). Depois: Fase 3 (integração, I3-3 / Exp. 6.1).

### 2026-12-08 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** Verificação das Fases 1 e 2 antes do GN2-4 (pedida pelo Gonçalo)
- **Objetivo:** Confirmar que tudo o que foi feito está correto e é reproduzível antes de escrever o Capítulo 5.
- **Validação / Resultado:**
  - Git: branch `goncalo` igual a `origin/goncalo`, sem alterações por enviar; nenhum ficheiro fora da camada do Gonçalo alterado face à `main`; `.sh` guardados com LF.
  - `MEDICOES.csv`: 14 colunas em todas as linhas, sem duplicados, latências numéricas; contagens coerentes (5.1: 125 Redis = 120 + 5 captura, 360 CockroachDB; 5.2: 480 Redis = 16 × 30, 972 CockroachDB = 32 × 30 + 12 captura; 5.3: 36 válidas + 10 inválidas marcadas; 5 calibração).
  - Capturas `Cap05-01/02/03`: pcapng válidos (1746 / 12 k / 31 k pacotes), referenciados no CSV.
  - Reprodutibilidade: `zonas.sh down` + `zonas.sh up` do zero → 13 contentores, 3 nós CockroachDB vivos, primário Redis em A, lease por omissão em `zona-b` (tabelas novas criadas pela app foram para B em ~2 s).
  - Contrato: `smoke_test.py` "TUDO OK" nos 4 nós com `cockroach` e com `redis`, com RTT 0 e 60 ms; GN1-5 (curl direto a `:8000` de dentro da Zona A) "TUDO OK"; `netem.sh set 60` → RTT médio 60,368 ms; Zona A isolada → `POST` devolve `503` em 2,04 s.
  - Ambiente: Python 3.12 no PATH; Docker com 16 GB e 24 CPUs, contentores < 1,1 GB no total (os bloqueios da Exp. 5.3 não foram falta de memória).
- **Correções feitas:** `app/ESCOLHA_BD.md` — estado das hipóteses H1–H3 depois das medições (H2 refutada na forma enunciada: a perda no Redis veio da partição, não da queda do primário); `app/README.md` — documentada `COCKROACH_STATEMENT_TIMEOUT_S`.
- **Próximo passo:** GN2-4 — Capítulo 5.

### 2026-12-08 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN2-3 (Exp. 5.3) + decisão do lease
- **Decisão do Gonçalo:** *leaseholder* do CockroachDB na **Zona B** para a integração (registado em `app/ESCOLHA_BD.md`, secção 5.1; `zonas.sh up` passa a aplicar `lease_preferences = '[[+region=zona-b]]'` à base de dados `cdn`).
- **Objetivo:** Queda de uma zona com escritores contínuos nas duas zonas (POST a cada 50 ms, 60 s, sessão própria; falha aos 10 s, recuperação aos ~40 s), RTT 60 ms. Falhas: `queda-A` / `queda-B` (`docker kill` a todos os contentores da zona) e `particao` (interface da Zona A do `wan` em baixo: as duas zonas vivas e isoladas). Redis (lê do primário) e CockroachDB (lease em B). 3 repetições. No fim compara-se o carrinho de cada sessão com as escritas confirmadas (HTTP 201).
- **Ficheiros alterados:** `scripts/app/{exp53.sh,exp53_escritor.py,exp53_analisar.py}` (novos), `scripts/app/lib_exp.sh` (backend redis "primario"), `app/service/stores.py` (`statement_timeout` 2 s no CockroachDB: sem quórum a app responde 503 em vez de ficar pendurada), `app/wan/Dockerfile` (+ `coreutils`, para `date +%s.%N`), `scripts/app/zonas.sh` (lease em B por omissão), `app/ESCOLHA_BD.md`, `scripts/app/README.md`, `logs/goncalo/MEDICOES.csv` (+46 linhas: 36 válidas + 10 inválidas marcadas), `logs/goncalo/exp53/` (dados brutos), `capturas/DD-2627-Proj-Grp04-Cap05-03.pcapng`.
- **Problemas do ambiente (não do sistema medido):**
  1. Em 5 de 23 corridas o Docker Desktop bloqueou a meio: escritores pararam antes dos 60 s e/ou a recuperação foi injetada tarde (até +909,7 s). Corridas marcadas `exp=5.3-invalida` com o motivo (dados brutos mantidos) e repetidas (`r2b`, `r3b`, `r3bb`). A análise passou a validar cada corrida automaticamente.
  2. Depois das quedas/partições das corridas Redis, o `db-a1` ficou ~25 min fora do cluster CockroachDB apesar de a rede estar reposta; voltou com `docker restart`. A preparação de cada corrida CockroachDB passou a verificar os 3 nós vivos e a reiniciá-los se preciso (antes da corrida, nunca durante).
  3. As corridas CockroachDB também derrubam o Redis (o Sentinel corre sempre): a reposição do primário Redis em `redis-a1` passou a esperar até 240 s.
- **Validação / Resultado (18 corridas válidas; indisponibilidade = maior intervalo entre escritas confirmadas com falhas pelo meio):**

  | Base | Falha | Escritor A | Escritor B | Escritas confirmadas perdidas |
  |---|---|---|---|---|
  | Redis | queda-A | 33,0–33,5 s (zona em baixo) | 6,1–7,3 s (failover Sentinel) | 0 |
  | Redis | queda-B | 0 s | 35,5–36,6 s (zona em baixo) | 0 |
  | Redis | particao | **0 s (nunca falhou)** | 7,0–7,1 s | **A: 827 / 829 / 821** (97,9–99,0 % das confirmadas durante a partição; 216–225 delas **depois** de a rede voltar, até ~11 s, enquanto o primário antigo ainda não tinha sido rebaixado) |
  | CRDB lease B | queda-A | 38,6–38,8 s (zona em baixo) | **0 s** | 0 |
  | CRDB lease B | queda-B | 38,0–40,3 s (sem quórum) | 36,0–40,0 s (zona em baixo) | 0 |
  | CRDB lease B | particao | 32,3–32,5 s (minoria sem quórum: 503) | **0 s** | 0 |

  Nota: no CockroachDB o escritor A só faz ~100 escritas em 60 s porque cada escrita a partir de A custa ~4 RTT com o lease em B (Exp. 5.2). Observadas 1 escrita "aplicada sem confirmação" em algumas corridas (timeout no cliente, mas a escrita ficou na base de dados): resultado ambíguo, sem perda.
- **Captura `Cap05-03`:** Redis, partição, r1 (a corrida com *split-brain*), duas *bridges*, portas 8000/6379/26379, `-s 200` (5,2 MB).
- **Próximo passo:** GN2-4 — escrever o Capítulo 5 com os resultados das Exp. 5.1–5.3.

### 2026-12-07 19:00 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN2-2 (Exp. 5.2)
- **Objetivo:** Latência de escrita em função do RTT entre zonas (0/30/60/100 ms), para Redis (assíncrono) e CockroachDB (consenso) com o *leaseholder* fixado em B e em A, escrevendo a partir da Zona A e da Zona B, a dois níveis: pela app (`POST /api/cart/items`) e diretamente na base de dados (Redis `HINCRBY` no primário; CockroachDB um `INSERT ... ON CONFLICT` em autocommit no nó da zona de origem). 30 repetições por combinação (48 combinações).
- **Ficheiros alterados:** `scripts/app/{lib_exp.sh,exp52.sh,exp52_cliente.py,analisar_cap52.py}` (novos), `scripts/app/README.md`, `logs/goncalo/MEDICOES.csv` (+1440 linhas + 12 da captura), `logs/goncalo/exp52_janelas_captura.txt` (novo), `capturas/DD-2627-Proj-Grp04-Cap05-02.pcapng` (novo).
- **Problemas encontrados no ensaio (corrigidos antes da medição real):** (1) com o cliente ligado às duas zonas, a escrita Redis "a partir de B" não atravessava a WAN (deu ~0,2 ms): o cliente passou a correr só na rede da zona de origem, com rota via `wan`; verificado depois que a escrita direta B → primário em A custa 1 RTT. (2) Um teste rápido manual correu sem netem (caminho do projeto mal calculado com `sh -c`); esses números foram descartados (CSV de ensaio, não o oficial).
- **Validação / Resultado (mediana da escrita, ms; RTT 0 / 30 / 60 / 100):**

  | Variante | Pela app | BD direta |
  |---|---|---|
  | Redis, origem A | 2,10 / 2,15 / 2,34 / 2,67 | 0,42 / 0,28 / 0,31 / 0,30 |
  | Redis, origem B | 2,63 / 32,91 / 63,27 / 103,25 | 0,38 / 30,61 / 60,56 / 100,60 |
  | CRDB lease B, origem A | 9,94 / 132,92 / 252,74 / 412,21 | 5,64 / 65,84 / 126,19 / 205,38 |
  | CRDB lease B, origem B | 9,86 / 8,19 / 9,89 / 7,17 | 4,51 / 4,44 / 3,87 / 3,59 |
  | CRDB lease A, origem A | 7,73 / 68,55 / 129,67 / 209,72 | 4,19 / 33,65 / 64,01 / 103,96 |
  | CRDB lease A, origem B | 9,28 / 163,26 / 314,45 / 512,89 | 4,59 / 95,98 / 187,05 / 305,75 |

  Em RTTs: Redis 0 (origem A) ou 1 RTT (origem B, pedido ao primário em A). CockroachDB pela app: lease B/origem A ≈ 4, lease B/origem B ≈ 0, lease A/origem A ≈ 2, lease A/origem B ≈ 5. BD direta (uma instrução em autocommit): ≈ 2 / 0 / 1 / 3. A transação da app (INSERT + SELECT + COMMIT) custa mais 1–2 RTT do que uma escrita única.
  Leaseholder verificado no fim de cada série: nunca saiu da zona fixada. Sem escritas com erro.
- **Captura `Cap05-02`:** CockroachDB, RTT 60, bridge da Zona B, porta 26257, 3 escritas pela app por cenário (lease B/A × origem A/B), 7,7 MB. `exp52.sh analisar` (trocas comuns às 3 escritas, agrupadas em rondas): **4 / 0 / 2 / 5 idas e voltas pela WAN**, o que coincide com as latências medidas (ex.: lease B/origem A: trocas a +32, +93, +155, +217 ms, espaçadas de ~1 RTT). Com lease B/origem B, nenhuma troca na WAN: o quórum (db-b1 + db-b2) é local; só passa uma replicação para A (~887 B) que a escrita não espera.
- **Próximo passo:** decidir a posição do lease para a integração (Exp. 6.1); GN2-3 (Exp. 5.3, queda de uma zona).

### 2026-12-07 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN2-1 (Exp. 5.1) — variantes com *leaseholder* fixado
- **Objetivo:** Decisão do Gonçalo: controlar a posição do *leaseholder* do CockroachDB (`lease_preferences`) para que não mude a meio de uma série, e medir as duas posições como variantes (lease em B e lease em A), 30 repetições × RTT 0/30/60/100.
- **Ficheiros alterados:** `scripts/app/exp51.sh` (comando `lease <zona-a|zona-b> [n]`; `resumo` agrupa por variante e calcula a mediana corretamente), `scripts/app/README.md`, `logs/goncalo/MEDICOES.csv` (+240 linhas, variante `lease fixado em zona-b` / `lease fixado em zona-a`).
- **Nota técnica:** o CockroachDB só aceita `lease_preferences` com `constraints` explícitas; usou-se `constraints = '[]'` (sem restrições à colocação das réplicas). O lease mudou em 2–12 s e foi verificado no fim de cada série (`SHOW RANGES FROM DATABASE cdn WITH DETAILS`): nunca saiu da zona fixada.
- **Correção:** a mediana do `resumo` anterior usava o elemento inferior quando n é par; as medianas da entrada das 17:50 são esse elemento (ex.: Redis RTT 30: 15,169 → mediana correta 15,194 ms). Os dados brutos não mudaram.
- **Validação / Resultado (mediana atraso até B ver / mediana escrita, ms):**

  | RTT | Redis | CRDB lease em B | CRDB lease em A |
  |---|---|---|---|
  | 0 | 1,423 / 2,219 | 2,671 / 9,084 | 2,925 / 7,496 |
  | 30 | 15,194 / 2,006 | 2,866 / 130,394 | 33,941 / 68,445 |
  | 60 | 30,264 / 1,893 | 2,842 / 250,434 | 63,853 / 128,094 |
  | 100 | 50,272 / 1,879 | 2,991 / 411,072 | 104,011 / 207,961 |

  No CockroachDB a leitura em B viu sempre o item à 1.ª leitura (o "atraso" é a duração dessa leitura). Lease em B: leitura em B local, escrita a partir de A ≈ 4 × RTT. Lease em A: escrita ≈ 2 × RTT, leitura em B ≈ RTT + ~3 ms. Os valores da série "lease livre" a RTT 100 (reps 8–30) coincidem com o regime "lease em A", o que suporta a explicação da mudança de *leaseholder*.
- **Próximo passo:** GN2-2 (Exp. 5.2): decompor a latência de escrita (quantas idas e voltas WAN por transação) e decidir a posição do lease para a integração (Exp. 6.1).

### 2026-12-07 17:50 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN2-1 (Exp. 5.1)
- **Objetivo:** Medir o atraso entre a confirmação de uma escrita na Zona A (`POST` em `app-a1`) e a primeira leitura na Zona B (`GET` em `app-b1`) que a vê, para Redis (B lê da réplica local `redis-b1`) e CockroachDB, com RTT inter-zona 0/30/60/100 ms, 30 repetições cada. Cliente num contentor ligado às duas zonas (`172.16.1.100` + `172.16.2.100`): só a replicação atravessa a WAN; mesmo relógio para escrita e leitura.
- **Ficheiros alterados:** `scripts/app/exp51.sh`, `scripts/app/exp51_cliente.py` (novos); `app/wan/Dockerfile` (+ `tshark`/`dumpcap`); `scripts/app/README.md`; `logs/goncalo/MEDICOES.csv` (+240 linhas de medição + 5 da captura); `capturas/DD-2627-Proj-Grp04-Cap05-01.pcapng` (novo).
- **Validação / Resultado (mediana do atraso; escrita média):**
  - Redis: RTT 0 → 1,408 ms; 30 → 15,169; 60 → 30,229; 100 → 50,251 ms. Escrita ~2,2–2,4 ms em todos os RTT. O atraso acompanha metade do RTT (tempo de ida da replicação assíncrona); a escrita não depende do RTT.
  - CockroachDB: a leitura na Zona B viu o item **sempre à 1.ª leitura** (120/120). RTT 0/30/60: "atraso" (= duração da leitura) 2,8–3,2 ms, escrita 11,4 / 130,9 / 251,7 ms (o custo do consenso fica na escrita).
  - CockroachDB, RTT 100: **mudança de regime a meio da série.** Reps 1–6: escrita ~409–422 ms, leitura B ~3 ms; reps 8–30: escrita ~209–215 ms, leitura B ~103–105 ms (rep 7 transitória: 511,6 / 104,0; rep 18: leitura 271,9 ms). Verificado após a série com `SHOW RANGES ... WITH DETAILS`: o *leaseholder* do range de `cart_items`/`sessions` está em `region=zona-a` (réplicas: 2 em B, 1 em A). Interpretação (a confirmar): o CockroachDB moveu o *lease* para a zona de onde vinham as escritas. A mediana desta combinação mistura os dois regimes e não deve ser usada sozinha.
  - Captura `Cap05-01`: Redis, RTT 60 ms, 5 repetições (atraso 29,8–30,7 ms), 1746 pacotes, 5,49 s, nas duas *bridges* (portas 8000 e 6379). Os pacotes que atravessam o router aparecem nas duas interfaces, por isso o Wireshark marca "retransmissões espúrias" que não são reais.
- **Próximo passo:** Decidir com o Gonçalo se se fixa o *leaseholder* (`lease_preferences`) e se repete o CockroachDB com o *lease* controlado (em B e em A) como variantes; depois GN2-2 (Exp. 5.2).

### 2026-12-07 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN1-5 + decisão sobre o GN1-4
- **Objetivo:** (1) Decisão do Gonçalo: os níveis 0 / 30 / 60 / 100 ms do plano são o **RTT** entre zonas. (2) GN1-5: testar a app diretamente nos nós (`:8000`, IPs do contrato), sem proxy nem BGP.
- **Ficheiros alterados:** `scripts/app/netem.sh` (`set` passa a receber o RTT e aplica metade em cada sentido), `logs/goncalo/MEDICOES.csv` (coluna `netem_inter_zona_ms` das 5 linhas `calib-netem` convertida para RTT alvo: 0/30/60/100/60; medições e observações inalteradas), `app/README.md`, `scripts/app/README.md`, `app/ESCOLHA_BD.md`.
- **Validação / Resultado:** `netem.sh set 30` → RTT médio 30,317 ms; `set 60` → RTT médio 63,281 ms (máx. 90,327 ms num pacote isolado; verificação, não registada como medição). GN1-5: cliente em `172.16.1.100` (Zona A) → `curl -i http://172.16.2.21:8000/api/whoami` 200 com `X-App-Node: app-b1`, `X-Zone: B`, `Cache-Control: no-store`, `Set-Cookie: SESSIONID`; `smoke_test.py` aos 4 nós em `:8000` "TUDO OK", incluindo sessão partilhada entre zonas (backend CockroachDB).
- **Próximo passo:** Fase 1 concluída. Comunicar a convenção RTT ao Guilherme e ao Rodrigo. Fase 2 — GN2-1 (Exp. 5.1).

### 2026-12-07 17:25 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN1-4
- **Objetivo:** Simular a latência WAN entre zonas com `tc netem` no router `wan` (saída das duas interfaces, por isso o valor é por sentido e o RTT ≈ 2×) e verificar que o atraso é efetivamente aplicado.
- **Ficheiros alterados:** `scripts/app/netem.sh` (novo), `scripts/app/README.md`, `app/README.md`, `logs/goncalo/MEDICOES.csv` (5 linhas de calibração).
- **Validação / Resultado:** Ping `app-a1` → `db-b1` (20 pacotes): 0 / 15 / 30 / 50 ms por sentido → RTT médio 0,087 / 30,178 / 60,282 / 100,168 ms (mdev ≤ 0,145 ms). Com 30 ms ± 5 ms + 1% de perda: RTT médio 59,301 ms, mdev 7,714 ms, 2% de perda (50 pacotes). `smoke_test.py` "TUDO OK" com RTT 100 ms nos dois *backends*. Ambiente deixado com `STATE_BACKEND=cockroach` e sem netem.
- **Decisão a confirmar:** o plano fala em "netem 0 / 30 / 60 / 100 ms"; proposta: interpretar como **RTT** entre zonas (`set 0/15/30/50`), por ser comparável com o RTT real entre regiões da experiência IaaS do Rodrigo (RA2-3).
- **Próximo passo:** Fase 1 concluída. Fase 2 — GN2-1 (Exp. 5.1, atraso de replicação A → B), com captura `Cap05-01`.

### 2026-12-07 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN1-3
- **Objetivo:** Ambiente `docker compose` com as 2 zonas nos IPs do contrato: 4 nós de app, CockroachDB com 3 nós (maioria na Zona B), Redis primário (A) + réplica (B) + 3 Sentinels (quórum 2), e um router `wan` em `172.16.1.1`/`172.16.2.1` por onde passa todo o tráfego entre zonas (ponto onde o GN1-4 aplica o `netem`).
- **Ficheiros alterados:** `app/docker-compose.yml`, `app/wan/Dockerfile`, `scripts/app/zonas.sh`, `scripts/app/.gitattributes` (novos); `app/README.md`, `scripts/app/README.md`.
- **Validação / Resultado:** `zonas.sh up` arranca 13 contentores; `traceroute` de `app-a1` para `db-b1` passa por `172.16.1.1`; CockroachDB com 3 nós vivos (`region=zona-a` / `zona-b`); Sentinel com `num-other-sentinels 2`, `quorum 2`. `smoke_test.py` nos 4 nós: "TUDO OK" com `cockroach` e com `redis`. Teste funcional de *failover* Redis: `docker stop redis-a1` → o Sentinel promoveu `redis-b1` (`172.16.2.35`) e a app aceitou escritas (`HTTP 201`) sem reiniciar; ao voltar, `redis-a1` regressou como réplica (após `zonas.sh rotas`). Teste funcional, não é medição (tempos não registados).
- **Próximo passo:** GN1-4 — script `tc netem` no router `wan` (0 / 30 / 60 / 100 ms) e verificação do RTT entre zonas.

### 2026-12-07 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN1-2
- **Objetivo:** App *stateful* (carrinho) em FastAPI com a API do contrato (4.1) e armazenamento do estado com dois *backends* intermutáveis (`STATE_BACKEND=redis|cockroach`).
- **Ficheiros alterados:** `app/service/{main.py,stores.py,requirements.txt,Dockerfile,static/teste.txt}` (novos), `scripts/app/smoke_test.py` (novo), `app/README.md`, `scripts/app/README.md`.
- **Validação / Resultado:** Imagem `grp04-app` construída. Teste com `redis:7.4` e `cockroachdb/cockroach:v24.3.5` (nó único, `--insecure`), 2 nós de app por *backend* (zonas A e B): `smoke_test.py` "TUDO OK" nos dois *backends* (endpoints, códigos, cabeçalhos `X-App-Node`/`X-Zone`/`Cache-Control`, cookie `SESSIONID`, sessão partilhada entre nós). Com a base de dados parada: `/health` → 503 e `/api/cart` → 503; com o CockroachDB reposto, `/health` volta a 200 sem reiniciar a app. Contentores de teste removidos. Redis com Sentinel ainda não testado (fica para GN1-3). Sem medições.
- **Próximo passo:** GN1-3 — `docker compose` com as 2 zonas (IPs do contrato), 3 nós CockroachDB e Redis primário/réplica + 3 Sentinels.

### 2026-12-07 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** GN1-1 (e preparação do ambiente)
- **Objetivo:** Instalar o ambiente local (Python 3.12.10, WSL2, Docker Desktop: Engine 29.10.1, Compose v5.8.1) e estudar CAP/PACELC, replicação síncrona vs assíncrona, Raft, Galera e Redis para escolher a base de dados distribuída.
- **Ficheiros alterados:** `app/ESCOLHA_BD.md` (novo: estudo, comparação, decisão e colocação dos nós), `relatorio/bib/app.bib` (13 referências `app:`), `app/README.md`.
- **Decisão proposta:** CockroachDB (CP, Raft) como *backend* principal + Redis assíncrono com Sentinel (AP) como *backend* de comparação, escolhidos por `STATE_BACKEND`; Galera descartado (equivalente ao CockroachDB em CAP/PACELC). 3 nós CockroachDB com maioria na Zona B (`db-a1`, `db-b1`, `db-b2`) para sobreviver à queda da Zona A na Exp. 6.1.
- **Validação / Resultado:** `docker run hello-world` OK. Sem medições (apenas estudo). Decisão a validar pelo Gonçalo e a comunicar ao grupo.
- **Próximo passo:** GN1-2 — app FastAPI com a API do contrato e camada de armazenamento `RedisStore` / `CockroachStore`.

### 2026-12-07 — [goncalo] — Gonçalo Fresco (com Claude Code)
- **Tarefa (ID do plano):** G0-1
- **Objetivo:** Organizar o trabalho para que os 3 elementos trabalhem de forma independente: uma camada por pessoa, contrato de interfaces fixo (IPs, portas, API, *stubs*) e integração só no fim.
- **Ficheiros alterados:** `docs/PLANO_TRABALHO.md` e `docs/CONTRATO_INTERFACES.md` (novos); pastas `edge/`, `app/`, `scripts/{rede,edge,app}/`; `logs/{guilherme,rodrigo,goncalo,integracao}/`; `relatorio/Capitulos/capitulo3-6.tex`, `relatorio/bib/*.bib`, `relatorio/main.tex`, `relatorio/extras.sty` (macro `\captura`); `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `README.md`, `logs/README.md`, `capturas/README.md`, `gns3/README.md`, `scripts/README.md`; cabeçalhos de `logs/WORKLOG.md` e `logs/REGISTO_IA.md` (arquivados).
- **Validação / Resultado:** Estrutura criada localmente. O LaTeX não foi compilado (sem TeX local); validar no Overleaf que os capítulos 3–6 vazios e as 4 `.bib` compilam.
- **Próximo passo:** Abrir Pull Request `goncalo` → `main` para o Guilherme e o Rodrigo aprovarem o plano e o contrato (G0-2); depois começar GN1-1 (estudo CAP/PACELC e escolha da base de dados).
