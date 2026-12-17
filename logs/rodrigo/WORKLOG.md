# Worklog — Rodrigo Andrade (branch `rodrigo`)

> **Regra:** Adicionar sempre uma nova entrada **no topo** (abaixo do separador) antes de fazer `git commit`.
> Formato: ver [`../README.md`](../README.md).

---

### 2026-12-17 10:15 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** Preparação da apresentação oral e alinhamento do guião com a `v5` (24 diapositivos)
- **Objetivo:** Alinhar o guião da apresentação (`v4`, 28 slides) com a versão final do PowerPoint (`DD-2627-Grp04-Apresentacao-v5.pptx`, 24 slides), corrigindo numeração, passagens de palavra, enquadramento da Integração (Slide 19 esq.), abertura da Demo 1 (Slide 20), detalhes dos Slides 3, 14, 15 e 22, e exportar a versão final em PDF (`DD-2627-Grp04-Guiao-Apresentacao-v5.pdf`), publicando o pacote de estudo e apresentação na branch `rodrigo`.
- **Ficheiros alterados:** `logs/rodrigo/estudo_apresentacao/DD-2627-Grp04-Guiao-Apresentacao-v5.md` (novo), `logs/rodrigo/estudo_apresentacao/DD-2627-Grp04-Guiao-Apresentacao-v5.pdf` (novo), restantes materiais em `logs/rodrigo/estudo_apresentacao/` e `logs/rodrigo/GUIA_DEFESA_RODRIGO.pdf` (sem incluir ficheiros temporários de bloqueio `~$*`), `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:** Todos os 24 slides de `DD-2627-Grp04-Apresentacao-v5.pptx` (texto e notas de orador) verificados contra `DD-2627-Grp04-Guiao-Apresentacao-v5.md`; PDF gerado com 426 KB e revisto pelo aluno.
- **Próximo passo:** Ensaio da apresentação oral com o Guilherme e o Gonçalo.

### 2026-12-16 22:26 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** Proposta visual unificada do relatório final (`Relaório/` + `Relatorio_DD_Grp04.zip`)
- **Objetivo:** Preparar na branch `rodrigo` uma versão completa e unificada do relatório DD-2627 Grupo 04 (incluindo o trabalho integral das 3 camadas — Guilherme, Rodrigo e Gonçalo) usando o template visual oficial do ISEC (capa com barra vermelha e logótipos ISEC, fonte `TeX Gyre Pagella`, contracapa vermelha, 0 `\textbf` no corpo do texto), escrita em português de Portugal claro, enriquecida com 10 capturas reais (Proxmox VE, painel web *anycast*, HAProxy `/stats`, Wireshark `Cap04-01..03`) e 2 gráficos vetoriais `pgfplots` das Exp. 3.2 e 5.2, sem alterar a pasta partilhada `relatorio/`.
- **Ficheiros alterados:** `Relaório/` (novo, 31 ficheiros LaTeX + figuras + `DD-2627-Proj-Grp04-Relatorio.pdf` compilado de 54 páginas), `Relatorio_DD_Grp04.zip` (novo, pronto a importar no Overleaf), `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:** Compilação validada no Overleaf (`pdfLaTeX`, 54 páginas); inspeção visual página a página confirmou capa limpa, `Lista de abreviaturas` paginada com `longtable` sem cortes, gráfico da Fig. 3.2 dentro dos limites, 37 referências bibliográficas únicas sem duplicados, `Tabela A.1` / `Listagens A.1–A.2` no Anexo A, 0 `\textbf` no corpo do texto e 0 erros na auditoria automática.
- **Próximo passo:** Revisão conjunta do PDF final pelo Guilherme e pelo Gonçalo para decisão de entrega.

### 2026-12-10 11:20 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** I3-5, F4-1, F4-4 + aplicação de `REVISAO_CAP4.md` (A1–A3)
- **Objetivo:** Fechar a parte do Rodrigo nas Fases 3 e 4: (i) aplicar os pontos A1–A3 da revisão do Guilherme (`tempo_recuperacao_ms` em `MEDICOES.csv`, compactação das Tabelas 4.2/4.3 + `\allowbreak` e filtros Wireshark em `capitulo4.tex`); (ii) redigir a secção Rodrigo em `capitulo6.tex` (`I3-5`) com análise ao pacote de `Cap06-02.pcapng` e resultados de `logs/integracao/MEDICOES.csv`; (iii) atualizar o Cap. 1 (`relatorio/Inicio/abstract.tex`, enquadramento Global CDN + tabela consolidada "Utilização de IA" dos 3 elementos) e o Cap. 2 (`relatorio/Capitulos/capitulo2.tex`, proposta alinhada a 3 camadas + Docker Compose, sem `\textbf` nem `\preencher`); (iv) fazer a revisão cruzada do Cap. 5 do Gonçalo em `logs/rodrigo/REVISAO_CAP5.md` (`F4-4`).
- **Ficheiros alterados:** `logs/rodrigo/MEDICOES.csv`, `logs/rodrigo/REVISAO_CAP5.md` (novo), `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`, `relatorio/Capitulos/capitulo4.tex`, `relatorio/Capitulos/capitulo6.tex` (apenas secção Rodrigo), `relatorio/Inicio/abstract.tex`, `relatorio/Capitulos/capitulo2.tex`.
- **Validação / Resultado:**
  - Inspeção `tshark` de `Cap06-02.pcapng` (`51,9 KB`, `348` tramas, `70` HTTP) validou remoção de `SERVERID=app-a2` por `indirect` na trama 38, reemissão de `SERVERID=app-b1` na trama 250 (`t=10,59 s`, `app;dur=9,10 ms`) e afinidade mantida em `app-b1` nas tramas 258 e 282.
  - Auditoria automática LaTeX **PASS 100%** nos 4 ficheiros alterados (`abstract.tex`, `capitulo2.tex`, `capitulo4.tex`, `capitulo6.tex`): `0` `\textbf`/`\bfseries`/`\bf`, `0` macros `amsmath`, `0` `PREENCHER`/TODO, todas as citações, referências `\ref` e capturas `\captura` válidas, todas as 11 legendas por cima das tabelas e `0` não-ASCII em `lstlisting`.
  - Revisão cruzada do Cap. 5 (`REVISAO_CAP5.md`) validou medianas contra `logs/goncalo/MEDICOES.csv` e contagens de `Cap05-01..03.pcapng` sem editar `capitulo5.tex`.
- **Próximo passo:** Abrir Pull Request `rodrigo` → `main` para integrar `I3-5`, `F4-1`, `F4-4` e os polimentos do Cap. 4 com o `I3-5`/`F4-2` do Gonçalo e o `F4-3` (Anexos + compilação Overleaf final) do Guilherme.

### 2026-12-09 23:58 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** I3-2 + RA2-4 (alinhamento de redes com `I3-1` e correção LaTeX)
- **Objetivo:** Alinhar `edge/docker-compose.integrado.yml` (`name: grp04-edge`) com as redes externas fixas criadas pelo Guilherme em `I3-1` (`grp04-zona-a` e `grp04-zona-b`, evitando erro `Pool overlaps`), corrigir `\text{RTT}` → `\mathrm{RTT}` na linha 331 de `relatorio/Capitulos/capitulo4.tex` (sinalizado pelo Gonçalo) e corrigir três ocorrências de `(~...)` para `($\approx ...$)`.
- **Ficheiros alterados:** `edge/docker-compose.integrado.yml`, `edge/README.md`, `relatorio/Capitulos/capitulo4.tex`, `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:** `docker compose -f edge/docker-compose.integrado.yml config` válido; `0` macros `amsmath` e `0` `\textbf` em `capitulo4.tex`.
- **Próximo passo:** Merge de `I3-1` e `I3-2` na `main`, aguardar `I3-3` do Gonçalo ligado a `grp04-zona-a`/`grp04-zona-b` e executar a Exp. 6.1 (`I3-4`).

### 2026-12-09 23:45 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** I3-2 (Fase 3 — Preparação da Camada 2 para Integração)
- **Objetivo:** Preparar o arranque integrado de `edge-a` (`172.16.1.10`) e `edge-b` (`172.16.2.10`) com `haproxy:3.0-alpine` e `edge/haproxy/haproxy.cfg` (sem *stubs*), configurando `cap_add: [NET_ADMIN]`, VIP *anycast* `192.168.100.1/32` na `lo`, rota por omissão via `172.16.1.1` / `172.16.2.1`, apontando para os nós `app-a1/a2` e `app-b1/b2` reais e evitando colisão com a porta `8080` da UI do CockroachDB (`db-b1`).
- **Ficheiros alterados:** `edge/haproxy/Dockerfile`, `edge/haproxy/entrypoint.sh`, `edge/haproxy/haproxy.cfg` (`timeout check 3s`), `edge/docker-compose.integrado.yml`, `edge/README.md`, `scripts/edge/test_integracao_edge.sh`, `scripts/edge/README.md`, `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:** Construção e arranque de `edge/docker-compose.integrado.yml` validados ao vivo em Docker Desktop: imagem `grp04-edge:latest` compilada sem erros; confirmados em `edge-a` e `edge-b` o VIP `192.168.100.1/32` em `lo`, as rotas `default via 172.16.1.1` e `default via 172.16.2.1`, respostas `GET http://192.168.100.1/health` com `503` e `X-Edge-Node: edge-a|edge-b` (sem *backends* ativos) e painéis de estatísticas `200 OK` em `127.0.0.1:8404/stats` e `8405/stats`.
- **Próximo passo:** Abrir Pull Request `rodrigo` → `main` com `I3-2`, integrar com `I3-1` (Guilherme) e `I3-3` (Gonçalo) e executar em conjunto a **Exp. 6.1 (`I3-4`)** com captura `Cap06-02.pcapng` e redação da secção Rodrigo em `capitulo6.tex` (`I3-5`).

### 2026-12-09 22:45 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** RA2-4 (Capítulo 4 completo + bibliografia — Fase 2 concluída!)
- **Objetivo:** Redigir o Capítulo 4 completo (`relatorio/Capitulos/capitulo4.tex`) e preencher as referências bibliográficas em `relatorio/bib/edge.bib` com chaves `edge:*`, cobrindo contextualização histórica das CDNs, teoria HTTP/RFC 9111/RFC 6265, comparação técnica NGINX OSS vs HAProxy 3.0 LTS vs ATS, guião laboratorial com diagrama TikZ e listagens, análise das 25 medições reais das Experiências 4.1, 4.2 e 4.3 (`\captura{04}{01..03}`) e ligação dos resultados IaaS Azure (`42,39 ms`) aos perfis `tc netem` dos Capítulos 3 e 5.
- **Ficheiros alterados:** `relatorio/Capitulos/capitulo4.tex`, `relatorio/bib/edge.bib`, `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:** Auditoria automática concluída com sucesso: `0` ocorrências de `\textbf`/`\bfseries`/`\bf` no corpo do texto; `0` marcadores `PREENCHER`/TODO; todas as 9 chaves citadas (`edge:*`) existem em `relatorio/bib/edge.bib` (100% ASCII seguro para BibTeX); zero caracteres não-ASCII dentro dos corpos `lstlisting`; ambientes e referências cruzadas (`\ref{cap:rede}`, `\ref{cap:app}`) verificados contra os Capítulos 3 e 5; todas as 3 capturas `DD-2627-Proj-Grp04-Cap04-01..03.pcapng` presentes em `capturas/`. Compilação final a confirmar no Overleaf após integração das branches.
- **Próximo passo:** Fases 1 e 2 da Camada 2 100% concluídas! Abrir Pull Request `rodrigo` → `main` em coordenação com o Guilherme e o Gonçalo e avançar para a **Fase 3 (Integração, `I3-2`, `I3-4`, `I3-5`)**.

### 2026-12-07 17:48 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** RA2-3 (Exp. 4.3 — IaaS Azure for Students)
- **Objetivo:** Provisionar 2 VMs Ubuntu 24.04 (`Standard_B2ats_v2`) em regiões distintas autorizadas pela política do Azure for Students (`spaincentral` — Madrid e `polandcentral` — Varsóvia, ~2 290 km), medir o RTT real (ICMP `ping` e TCP/HTTP `curl`), capturar `DD-2627-Proj-Grp04-Cap04-03.pcapng` e eliminar de imediato os recursos para preservar créditos.
- **Ficheiros alterados:** `capturas/DD-2627-Proj-Grp04-Cap04-03.pcapng`, `logs/rodrigo/MEDICOES.csv`, `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:**
  - **ICMP `ping` (3×30 pacotes, `0%` perda):** RTT médio **`42,39 ms`** (`42,29` / `42,33` / `42,54 ms`; *jitter* médio `0,77 ms`, mín `42,03 ms`, máx `46,67 ms`).
  - **TCP/HTTP `curl` (3×20 pedidos GET):** `tcp_connect` médio **`41,99 ms`** (~1 RTT) e `TTFB`/`total` médio **`84,05 ms`** (~2 RTTs: handshake TCP + HTTP GET/200).
  - **Captura `Cap04-03.pcapng` (`103,7 KB`):** validada com `tshark` (`780` frames: `180` ICMP + `600` TCP / `120` HTTP).
  - **Limpeza Azure:** `az group delete --name rg-dd2627-grp04-iaas --yes` iniciado imediatamente (`ProvisioningState: Deleting`) e chave SSH temporária apagada.
- **Próximo passo:** Redigir o Capítulo 4 (`relatorio/Capitulos/capitulo4.tex`) e preencher `relatorio/bib/edge.bib` (`RA2-4`) com todos os resultados reais das Experiências 4.1, 4.2 e 4.3.

### 2026-12-07 17:20 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** RA2-1, RA2-2
- **Objetivo:** Executar e registar as medições oficiais das Experiências 4.1 (Cache HIT vs MISS) e 4.2 (*Stickiness* por `SERVERID` e queda de backends) com capturas Wireshark (`tshark`) no padrão do Grupo 04.
- **Ficheiros alterados:** `logs/rodrigo/MEDICOES.csv`, `capturas/DD-2627-Proj-Grp04-Cap04-01.pcapng`, `capturas/DD-2627-Proj-Grp04-Cap04-02.pcapng`, `scripts/edge/captura_tshark.ps1`, `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:**
  - **Exp. 4.1 (`/static/payload-100k.txt`, 5 repetições × 200 pedidos, concorrência 4):** `MISS` média `7,06 ms` / `550,9 req/s` / `200` pedidos por repetição nos backends (`100` em `app-a1` + `100` em `app-a2`, round-robin 50/50) vs `HIT` média `5,11 ms` (−27,5%) / `762,4 req/s` (+38,4%) / `0` pedidos nos backends (100% *offload*). Captura `Cap04-01.pcapng` recortada sem truncatura com `editcap -r` na janela de transição `MISS` → `HIT` (`4,89 MB`, 18 `MISS` + 30 `HIT` intactos) para cumprir o limite de ficheiros do GitHub.
  - **Exp. 4.2 (`/api/whoami`, 3 repetições × 20 pedidos):** *stickiness* `60/60 (100,0%)` em `app-a2` (`8,65 ms`); failover `app-a2` → `app-a1` com `0` erros e atualização automática do `SERVERID`; queda total detetada com `GET /health` → `503` em `4,58 s` (média) e recuperação para `200` em `2,39 s`. Captura `Cap04-02.pcapng` (`0,26 MB`, 175 respostas `200` + 30 respostas `503`).
- **Próximo passo:** Executar a Experiência 4.3 (IaaS: 2 VMs em regiões distintas, seguindo `edge/IAAS_GUIA.md`, e registar o RTT real em `logs/rodrigo/MEDICOES.csv`), redigir o Capítulo 4 (`relatorio/Capitulos/capitulo4.tex`) e adicionar referências em `relatorio/bib/edge.bib` (`RA2-3`, `RA2-4`).

### 2026-12-07 16:45 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** RA1-1 a RA1-7 (validação em Docker + preparação `tshark` e IaaS)
- **Objetivo:** Validar em Docker Desktop todo o ambiente da Fase 1 (HAProxy 3.0 + *stubs* `app-a1`/`app-a2`), afinar `timeout connect 1s` e `option redispatch 1` após teste real de queda de backend, adicionar script auxiliar de captura Wireshark (`captura_tshark.ps1`) e criar o guia passo-a-passo para a experiência IaaS (`edge/IAAS_GUIA.md`).
- **Ficheiros alterados:** `edge/haproxy/haproxy.cfg`, `edge/stub/app.py`, `edge/IAAS_GUIA.md`, `edge/README.md`, `scripts/edge/captura_tshark.ps1`, `scripts/edge/exp42_stickiness_failover.py`, `scripts/edge/README.md`, `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:** Ambiente `edge/docker-compose.yml` validado ao vivo em Docker Desktop: `GET /health` devolve `200` com `X-Edge-Node: edge-a`; `/static/teste.txt` transita `MISS` → `HIT` (`age: 0`); `/api/whoami` devolve `Cache-Control: no-store`, `X-Cache-Status: BYPASS`, `X-Forwarded-For` e `Set-Cookie: SERVERID=...`. Ensaios `--dry-run`: Exp. 4.1 (`MISS` 10,87 ms / 329,2 req/s / 20 reqs nos backends vs `HIT` 3,58 ms / 994,5 req/s / 0 reqs nos backends) e Exp. 4.2 (10/10 *stickiness* em `app-a2`; failover para `app-a1` com 0 erros e novo `SERVERID=app-a1`; queda total detetada com `/health` → `503` em 4,47 s e recuperação em 2,58 s). `captura_tshark.ps1 -ListInterfaces` validado com `tshark 4.6.7` / Npcap Loopback (interface 16).
- **Próximo passo:** Executar as medições oficiais da Fase 2 (Exp. 4.1 e Exp. 4.2 com gravação em `logs/rodrigo/MEDICOES.csv` e capturas `DD-2627-Proj-Grp04-Cap04-01.pcapng` / `Cap04-02.pcapng`) e criar as 2 VMs IaaS para a Exp. 4.3 seguindo `edge/IAAS_GUIA.md`.

### 2026-12-07 15:25 — [rodrigo] — Rodrigo Andrade (com Antigravity)
- **Tarefa (ID do plano):** RA1-1, RA1-2, RA1-3, RA1-4, RA1-5, RA1-6
- **Objetivo:** Escolher e justificar o proxy da Camada 2 (HAProxy 3.0 LTS vs NGINX OSS vs ATS), implementar o ambiente isolado Docker da Zona A conforme `CONTRATO_INTERFACES.md` (proxy `edge-a` + 2 *stubs* `app-a1` e `app-a2`) e criar os scripts de validação funcional e preparação de medições das Experiências 4.1 e 4.2.
- **Ficheiros alterados:** `edge/docker-compose.yml`, `edge/haproxy/haproxy.cfg`, `edge/stub/Dockerfile`, `edge/stub/app.py`, `edge/README.md`, `scripts/edge/test_contrato.sh`, `scripts/edge/exp41_cache_benchmark.py`, `scripts/edge/exp42_stickiness_failover.py`, `scripts/edge/README.md`, `logs/rodrigo/WORKLOG.md`, `logs/rodrigo/REGISTO_IA.md`.
- **Validação / Resultado:** Sintaxe Python validada com `py_compile` nos 3 ficheiros `.py`; *smoke test* HTTP ao `edge/stub/app.py` validou `/health` (200), `/api/whoami` (`Cache-Control: no-store`, `SESSIONID`), `/static/teste.txt` e `/static/payload-100k.txt` (`Cache-Control: public, max-age=3600`, `X-App-Node`, `X-Zone`) e `/_stub/stats`. O arranque de `docker compose up` ainda não foi executado porque este PC não tem Docker Desktop nem WSL instalados de momento.
- **Próximo passo:** Instalar/ativar Docker (Desktop ou ambiente Linux/VM), subir `edge/docker-compose.yml`, correr `scripts/edge/test_contrato.sh --test-failover` para validar o HAProxy em execução e, de seguida, avançar para RA1-7 (IaaS) e Fase 2 (Experiências 4.1 e 4.2 com capturas Wireshark `Cap04-01` e `Cap04-02` e registo real em `logs/rodrigo/MEDICOES.csv`).
