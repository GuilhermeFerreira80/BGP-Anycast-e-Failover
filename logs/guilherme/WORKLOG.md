# Worklog — Guilherme Ferreira (branch `guilherme`)

> **Regra:** Adicionar sempre uma nova entrada **no topo** (abaixo do separador) antes de fazer `git commit`.
> Formato: ver [`../README.md`](../README.md).

---

### 2026-12-14 00:25 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** Endpoint `/static/cache-demo.txt` (`max-age=1, s-maxage=3600`) para demonstração visual `MISS → HIT` no browser
- **Objetivo:** Permitir demonstrar `MISS` no 1.º clique e `HIT` (com `Age` crescente) nos cliques seguintes diretamente no browser (`app/service/static/index.html`) sem interferência da cache local do Chrome (`max-age=1` para browser, `s-maxage=3600` para HAProxy RAM), mantendo `/static/teste.txt` intacto conforme o contrato.
- **Ficheiros alterados:** `app/service/main.py`, `app/service/static/index.html`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Validado ao vivo: 1.º pedido `MISS` (`edge-a`), 2.º pedido após 2 s `HIT` (`age: 2`, `edge-a`); botão `Nova Chave (forçar MISS)` adicionado para repetir a demonstração em direto.
- **Próximo passo:** Gravar ou apresentar a Exp. 1 com `MISS → HIT` visíveis lado a lado na tabela do browser.

### 2026-12-13 20:56 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** Script guiado `scripts/rede/demo_visual.sh` (`reset|1|2|3`) + correção `cache: default` em `/static/index.html`
- **Objetivo:** Criar script interativo `scripts/rede/demo_visual.sh` com opção `reset` (limpa tudo e sobe os 21 contentores de raiz) e 3 demonstrações visuais guiadas no browser (Exp. 1 Cache `MISS->HIT` vs Estado Global a 60 ms; Exp. 2 Failover silencioso BGP+BFD ~1,6 s + CockroachDB; Exp. 3 Failover aplicacional `HAProxy 503` + `hc-on` ~11 s + recuperação automática B→A).
- **Ficheiros alterados:** `scripts/rede/demo_visual.sh`, `app/service/static/index.html`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Sintaxe bash validada (`bash -n`); fluxo `MISS->HIT` confirmado no HAProxy após `cache: default`.
- **Próximo passo:** Executar `./scripts/rede/demo_visual.sh reset` seguido de `1`, `2` e `3` para gravar/demonstrar na apresentação.

### 2026-12-13 19:15 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** Interface visual estática do cliente Anycast + túnel `socat` + `hc-on`/`hc-off` + atualização do relatório
- **Objetivo:** Criar uma interface web estática (`app/service/static/index.html`) que apresenta em tempo real os cabeçalhos HTTP reais (`X-Zone`, `X-Edge-Node`, `X-App-Node`, `X-Cache-Status`, `Server-Timing`), RTT medido no cliente, carrinho *stateful* (`SESSIONID`) e auto-poll de 1 s para observar *failover* no browser; configurar túnel TCP `socat` em `client-a` (`127.0.0.1:18081`) e `client-b` (`127.0.0.1:18082`) para `192.168.100.1:80` (atravessando BGP Anycast real); adicionar `hc-on`/`hc-off` ao `scripts/rede/integracao_rede.sh`; documentar no Capítulo 6 e atualizar `DD-2627-Proj-Grp04-Overleaf.zip`.
- **Ficheiros alterados:** `app/service/static/index.html`, `gns3/client/Dockerfile`, `gns3/client/entrypoint.sh`, `gns3/docker-compose.integrado.yml`, `scripts/rede/integracao_rede.sh`, `relatorio/Capitulos/capitulo6.tex`, `DD-2627-Proj-Grp04-Overleaf.zip`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Reconstrução Docker concluída; `127.0.0.1:18081` serviu `/static/index.html` (`200 OK`, `edge-a`, `zone: A`), `/static/teste.txt` confirmou `MISS -> HIT` (`age: 0`), `127.0.0.1:18082` respondeu `edge-b`/`app-b2` (`zone: B`), `./scripts/edge/test_integracao_edge.sh` devolveu `12 PASS | 0 FAIL` e `hc-on`/`hc-off` validados em ambas as zonas.
- **Próximo passo:** Demonstração ao vivo no browser (`18081`/`18082` + painéis HAProxy `18404`/`18405` + CockroachDB `8080`) e compilação final no Overleaf.

### 2026-12-13 14:25 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** Validação Proxmox VE + Apresentação final com vídeos + atualização do relatório
- **Objetivo:** Provisionar VM `106100 (DD-Grp04-GlobalCDN)` no Proxmox VE (`pve-laceds3`, `PoolTeam06`, *Linked Clone* de `200010`, 4 vCPU, 6 GB RAM, `vmbr61`, disco 28,5 GiB), correr os 21 contentores das 3 camadas (`12 PASS | 0 FAIL`), gravar e cortar 2 vídeos curtos H.264 `+faststart` (Demo 1 BGP+BFD 33 s e Demo 2 Exp. 6.1 30 s), embuti-los no PowerPoint (`DD-2627-Grp04-Apresentacao-Final.pptx`, 22 slides), atualizar o guião de apresentação (`.md` + `.pdf`), atualizar Caps. 2, 6 e Anexo A com a validação PVE e regenerar `DD-2627-Proj-Grp04-Overleaf.zip`.
- **Ficheiros alterados:** `apresentacao/DD-2627-Grp04-Apresentacao-Final.pptx`, `apresentacao/DD-2627-Grp04-Guiao-Apresentacao.{md,pdf}`, `relatorio/Capitulos/capitulo2.tex`, `relatorio/Capitulos/capitulo6.tex`, `relatorio/Anexos/anexoA.tex`, `DD-2627-Proj-Grp04-Overleaf.zip`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** PVE `12 PASS | 0 FAIL`; vídeos Demo 1 e Demo 2 gravados ao vivo na VM `106100` e embutidos no PowerPoint (11,58 MB, 22 slides); relatório auditado (`0` `\textbf`/`\text{`/`\preencher`) e `.zip` Overleaf regenerado.
- **Próximo passo:** Fechar o ficheiro antigo no PowerPoint se quiser substituir `DD-2627-Grp04-Apresentacao.pptx` por `DD-2627-Grp04-Apresentacao-Final.pptx`, suspender a VM `106100` no Proxmox (boa vizinhança) e recompilar o PDF final no Overleaf.

### 2026-12-10 14:50 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** I3-5 (alinhamento da secção Guilherme do Cap. 6 com diagnóstico do *leaseholder* do Gonçalo)
- **Objetivo:** Corrigir a explicação dos 8,69 s na repetição 1 da Exp. 6.1 em `relatorio/Capitulos/capitulo6.tex`, alinhando-a com o diagnóstico comprovado em `Cap06-03.pcapng` (transferência do *leaseholder* CockroachDB da Zona A para a Zona B, e não arranque das capturas).
- **Ficheiros alterados:** `relatorio/Capitulos/capitulo6.tex`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** `0` `\textbf`/`\bfseries`/`\text{`; coerência total entre as secções de Rede e Aplicação do Capítulo 6.
- **Próximo passo:** Integrar as 3 branches finais (`guilherme`, `rodrigo`, `goncalo`) na `main`, corrigir a quebra do URL longo da Cloudflare na bibliografia (`xurl`) e gerar o pacote final Overleaf + PDF (`F4-3`).

### 2026-12-10 10:53 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** F4-3 (Anexo A completo — estrutura, inventário das 13 capturas, configs FRR e instruções de reprodução)
- **Objetivo:** Substituir o placeholder `\preencher` de `relatorio/Anexos/anexoA.tex` pelo Anexo A completo, documentando a estrutura do repositório, o inventário das 13 capturas `Cap03..Cap06`, os excertos FRR e a sequência de reprodução do ambiente integrado.
- **Ficheiros alterados:** `relatorio/Anexos/anexoA.tex`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Validado: `0` ocorrências de `\textbf`/`\bfseries`/`\text{`/`\preencher`; todas as 13 capturas referenciadas existem em `capturas/`.
- **Próximo passo:** Aguardar o fecho de `I3-5` + `F4-1` (Rodrigo) e `I3-5` + `F4-2` (Gonçalo), integrar tudo na `main` e gerar o pacote final Overleaf + PDF (`F4-3` fecho).

### 2026-12-10 10:45 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** I3-4, I3-5 (Exp. 6.1 integrada concluída + Secção Guilherme do Capítulo 6)
- **Objetivo:** Arrancar as 3 camadas integradas (`I3-1` + `I3-2` + `I3-3`), validar ponta a ponta (`test_integracao_edge.sh` 10 PASS | 0 FAIL), executar a Experiência 6.1 (`scripts/rede/exp61_integracao.py`) com `tc netem 60 ms`, gravar as 3 capturas simultâneas (`Cap06-01`, `Cap06-02`, `Cap06-03`), preencher `logs/integracao/MEDICOES.csv` e redigir a secção Guilherme em `relatorio/Capitulos/capitulo6.tex`.
- **Ficheiros alterados:** `gns3/.gitattributes`, `gns3/configs/frr/daemons`, `gns3/configs/frr/*/frr.conf`, `gns3/{client,stub}/entrypoint.sh` (normalização LF), `scripts/rede/exp61_integracao.py`, `scripts/rede/README.md`, `capturas/DD-2627-Proj-Grp04-Cap06-01.pcapng`, `capturas/DD-2627-Proj-Grp04-Cap06-02.pcapng`, `capturas/DD-2627-Proj-Grp04-Cap06-03.pcapng`, `logs/integracao/MEDICOES.csv`, `relatorio/Capitulos/capitulo6.tex`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:**
  - **Integração 3 camadas:** 21 contentores operacionais; `test_integracao_edge.sh` **10 PASS | 0 FAIL**; `client-a` → `edge-a/app-a2` (Zona A), `client-b` → `edge-b/app-b2` (Zona B).
  - **Exp. 6.1 — Falha silenciosa bidirecional + BFD (60 ms RTT, N=3):** interrupção `8,69 s` (9 falhados, rep #1), `1,64 s` (1 falhado, rep #2) e `1,64 s` (1 falhado, rep #3) — **estado do carrinho 100% preservado (3/3)** após comutação `A -> B`.
  - **Exp. 6.1 — Paragem total `app-a1/app-a2` + HAProxy `503` + `healthcheck_bgp.sh`:** interrupção `11,41 s` (14 falhados) — **estado do carrinho 100% preservado**.
  - **Capturas verificadas com `tshark`:** `Cap06-01` (3,42 MB: 47 BFD, 13 BGP, 26 HTTP), `Cap06-02` (51,9 KB: 70 HTTP, 348 TCP), `Cap06-03` (59,7 KB: 36 HTTP, 238 CockroachDB porta 26257).
  - **Secção Guilherme de `capitulo6.tex`:** `0` `\textbf`/`\bfseries`/`\text{`.
- **Próximo passo:** Sincronizar `main` com `Cap06-01..03`, `logs/integracao/MEDICOES.csv` e a secção do Guilherme para Rodrigo e Gonçalo preencherem as suas secções de `capitulo6.tex` (`I3-5`) e arrancarem a Fase 4 (`F4-1` a `F4-3`).

### 2026-12-10 00:18 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** F4-4 (Revisão cruzada do Capítulo 4 — Rodrigo)
- **Objetivo:** Rever `relatorio/Capitulos/capitulo4.tex` (`07b506c`), cruzar todos os valores com `logs/rodrigo/MEDICOES.csv`, validar `Cap04-01..03.pcapng` com `tshark` e verificar as regras do docente.
- **Ficheiros alterados:** `logs/guilherme/REVISAO_CAP4.md`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Cap. 4 sem `\textbf`/`\text{`, 9/9 citações válidas em `edge.bib`, todas as contagens de `Cap04-01..03` confirmadas com `tshark`. Assinalados 3 pontos construtivos (`A1`: acrescentar `tempo_recuperacao_ms` nas 3 linhas da Exp. 4.2 em `MEDICOES.csv`; `A2`: verificar largura das Tabelas 4.2/4.3 no PDF; `A3`: filtros Wireshark explícitos).
- **Próximo passo:** Enviar `logs/guilherme/REVISAO_CAP4.md` ao Rodrigo e aguardar o `I3-3` do Gonçalo para avançar para a integração completa (`I3-4`).

### 2026-12-09 23:55 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** F4-4 (incorporação da revisão cruzada do Gonçalo ao Capítulo 3 — `REVISAO_CAP3.md`)
- **Objetivo:** Corrigir todos os pontos da revisão do Gonçalo (`A1`, `A2`, `A4`, `B1`–`B5`, `C1`, `C4`): explicar `1 s + t_sondagem` na Exp. 3.4 (`A1`); corrigir `scripts/rede/exp32_failover_bfd.py` para resolver interfaces dinamicamente após `docker stop/start`, esperar `BFD Up` e gravar timestamps UTC exatos (`A2`/`A3`); documentar com transparência o comportamento unidirecional observado na `Cap03-02`; redimensionar Tabelas 3.2–3.4, figura TikZ e caminhos `\texttt` para eliminar *overfull* (`A4`); adicionar justificação Docker vs GNS3 (`B1`), mapeamento das perguntas (`B2`), explicação `ROUTE-REFRESH` (`B3`), `~193 s` e limitação `N=1` (`B4`), filtros Wireshark (`B5`), legendas por cima das tabelas (`C1`) e ressalva no processo de decisão BGP (`C4`).
- **Ficheiros alterados:** `relatorio/Capitulos/capitulo3.tex`, `scripts/rede/exp32_failover_bfd.py`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Validado: `0` ocorrências de `\textbf`/`\bfseries`, `0` ocorrências de `\text{` (compatível sem `amsmath`), sintaxe Python de `exp32_failover_bfd.py` validada com `py_compile`.
- **Próximo passo:** Opcionalmente re-executar `exp32_failover_bfd.py` quando o Docker Desktop estiver aberto para substituir `Cap03-02` e as horas no CSV por um ensaio bidirecional com timestamps exatos (`A2`/`A3`), ou avançar diretamente para `I3-4` assim que Rodrigo e Gonçalo terminem `I3-2`/`I3-3`.

### 2026-12-09 23:45 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** I3-1 (Preparação da Camada 1 para o ambiente integrado — Fase 3)
- **Objetivo:** Criar `gns3/docker-compose.integrado.yml` (sem `stub-edge-a/b`, com redes nomeadas `grp04-zona-a` em `172.16.1.0/24` e `grp04-zona-b` em `172.16.2.0/24` prontas a receber `edge/` e `app/`) e `scripts/rede/integracao_rede.sh` (`up`, `down`, `bfd-on`, `bfd-off`, `status`).
- **Ficheiros alterados:** `gns3/docker-compose.integrado.yml`, `gns3/README.md`, `scripts/rede/integracao_rede.sh`, `scripts/rede/README.md`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Sintaxe validada com `docker compose -f gns3/docker-compose.integrado.yml config --quiet` (exit 0) e `bash -n scripts/rede/integracao_rede.sh` (exit 0). Arranque ao vivo pendente de abrir o Docker Desktop quando formos correr a integração completa com `I3-2` e `I3-3`.
- **Próximo passo:** Aguardar commits de `I3-2` (Rodrigo) e `I3-3` (Gonçalo), abrir Docker Desktop e executar a Exp. 6.1 ponta a ponta (`I3-4`).

### 2026-12-07 20:56 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** GF2-5 (Capítulo 3 completo — Fase 2 concluída!)
- **Objetivo:** Redigir o Capítulo 3 completo (`relatorio/Capitulos/capitulo3.tex`): contextualização histórica/tecnológica, descrição aprofundada (BGP-4, Anycast, BFD, `tc netem` e detalhe real de AD/`import-check` no FRR), guião laboratorial com diagrama TikZ da topologia multi-router e tabela de endereçamento, e secção de resultados/discussão baseada integralmente em `logs/guilherme/MEDICOES.csv` e nas 4 capturas `\captura{03}{01..04}`.
- **Ficheiros alterados:** `relatorio/Capitulos/capitulo3.tex`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Validado automaticamente: `0` ocorrências de `\textbf`/`\bfseries` no corpo do texto; todas as 8 chaves `rede:*` existem em `relatorio/bib/rede.bib`; todas as 4 capturas `DD-2627-Proj-Grp04-Cap03-01..04.pcapng` existem em `capturas/`. Compilação final a confirmar no Overleaf.
- **Próximo passo:** Fases 1 e 2 da Camada 1 100% concluídas! Aguardar o fecho da Fase 2 dos colegas para avançar para a **Fase 3 (Integração, `I3-1` a `I3-5`)**.

### 2026-12-07 20:50 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** GF2-1, GF2-2, GF2-3, GF2-4 (Experiências oficiais 3.1 a 3.4 concluídas)
- **Objetivo:** Executar todas as experiências oficiais da Camada 1 com scripts reprodutíveis, gravar as 4 capturas Wireshark (`DD-2627-Proj-Grp04-Cap03-01..04.pcapng`) e registar todas as medições reais em `logs/guilherme/MEDICOES.csv`.
- **Ficheiros alterados:** `scripts/rede/exp31_ebgp_catchments.py`, `scripts/rede/exp32_failover_bfd.py`, `scripts/rede/exp33_netem_policy.py`, `scripts/rede/exp34_healthcheck.py`, `scripts/rede/README.md`, `capturas/DD-2627-Proj-Grp04-Cap03-01.pcapng`, `capturas/DD-2627-Proj-Grp04-Cap03-02.pcapng`, `capturas/DD-2627-Proj-Grp04-Cap03-03.pcapng`, `capturas/DD-2627-Proj-Grp04-Cap03-04.pcapng`, `logs/guilherme/MEDICOES.csv`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:**
  - **Exp. 3.1 (`Cap03-01.pcapng`, 17 KB):** convergência eBGP `3,54 s`; timers negociados `Hold=180 s / Keepalive=60 s`; `client-a` → `zona A` (`0,306 ms`), `client-b` → `zona B` (`0,273 ms`); `6 OPEN`, `20 UPDATE`, `4 NOTIFICATION`, `6 KEEPALIVE`.
  - **Exp. 3.2 (`Cap03-02.pcapng`, 390 KB, 40 BFD + 13 BGP pkts):** retirada controlada `0,13–0,15 s` (`0` perdidos); paragem de nó `0,13–0,15 s` (`0` perdidos); falha silenciosa timers `60/180 s` `>180 s` (`1933` perdidos); timers `3/9 s` média `11,17 s` (`106,7` perdidos); **BGP + BFD (`300 ms × 3`)** média `0,99 s` (`9,0` perdidos).
  - **Exp. 3.3 (`Cap03-03.pcapng`, 1,13 MB, 23 BGP pkts):** calibração `tc netem` `0 / 30 / 60 / 100 ms` → `0,428 / 30,884 / 60,676 / 100,658 ms`; com `100 ms` no link A e sem política, BGP mantém `zona A` (`100,484 ms`); com `local-preference 200` ou `as-path prepending 3x`, comuta para `zona B` (`0,227 ms` / `0,211 ms`).
  - **Exp. 3.4 (`Cap03-04.pcapng`, 468 KB, 38 HTTP + 4 BGP pkts):** sem *health check*, `/health` devolve `503` mas BGP mantém rota para `zona A`; com `healthcheck_bgp.sh` (`1 s`, 3 falhas / 2 OKs, N=3), *failover* médio `4,72 s` e recuperação média `2,50 s`.
- **Próximo passo:** Redigir o Capítulo 3 (`relatorio/Capitulos/capitulo3.tex`, tarefa `GF2-5`) com base nestas medições e capturas.

### 2026-12-07 18:10 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** GF1-2 a GF1-7 (validação ao vivo em Docker Desktop — Fase 1 concluída)
- **Objetivo:** Validar toda a Camada 1 ao vivo em Docker Desktop (29.10.1 / Compose v5.8.1): sessões eBGP, *catchments* *anycast*, encaminhamento *unicast* inter-zona, calibração `netem.sh` e *failover*/recuperação automática via `healthcheck_bgp.sh`.
- **Ficheiros alterados:** `gns3/configs/frr/frr-edge-a/frr.conf`, `gns3/configs/frr/frr-edge-b/frr.conf`, `scripts/rede/healthcheck_bgp.sh`, `scripts/rede/netem.sh`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:**
  - **BGP e *catchments* (`GF1-2` a `GF1-5`):** 9 contentores `Up`; `frr-tier1` com 2 vizinhos `Established` (`ISP-A` AS 65001 e `ISP-B` AS 65002); `client-a` → `http://192.168.100.1/` devolve `200 OK` (`X-Zone: A`, `zona A`); `client-b` devolve `200 OK` (`X-Zone: B`, `zona B`); `stub-edge-a` → `http://172.16.2.10/health` devolve `200 OK` (unicast entre LANs das zonas operacional).
  - **Calibração `netem.sh` (`GF1-7`):** `netem.sh set 60` (`30 ms` por sentido em `frr-tier1`) → `ping` `stub-edge-a` → `172.16.2.10` = `61,076 ms` médio (`min 60,658 / max 61,436 ms`); `netem.sh clear` → `0,478 ms`.
  - **Health check BGP (`GF1-6`):** Detetado e corrigido detalhe real de FRR: `ip route 192.168.100.0/24 blackhole 250` tinha AD 250 > eBGP AD 20, fazendo o FRR instalar a rota remota na RIB e bloquear o re-anúncio (`inaccessible, import-check enabled`). Corrigido para AD 1 (`blackhole` por omissão) + `MSYS_NO_PATHCONV=1` nos scripts. Revalidado: `ANTES: zona A` → falha `/health` (`HTTP 503`) → retirada automática → `DURANTE_FALHA: zona B` → recuperação `/health` (`HTTP 200`) → reposição automática → `APOS_RECUPERACAO: zona A`.
- **Próximo passo:** Fase 1 concluída! Avançar para a **Fase 2** (`GF2-1` a `GF2-4`: medições oficiais em `logs/guilherme/MEDICOES.csv` e capturas Wireshark `DD-2627-Proj-Grp04-Cap03-01..04.pcapng`).

### 2026-12-07 17:45 — [guilherme] — Guilherme Ferreira (com Antigravity)
- **Tarefa (ID do plano):** GF1-1 a GF1-7 (preparação da Fase 1)
- **Objetivo:** Montar toda a base da Camada 1 (Network & Routing) segundo o `CONTRATO_INTERFACES.md`: estudo teórico e referências `rede:*`, hierarquia de 5 routers FRR em contentores (`frr-tier1`, `frr-isp-a`, `frr-isp-b`, `frr-edge-a`, `frr-edge-b`), clientes (`client-a`, `client-b`), *stubs* HTTP (`stub-edge-a`, `stub-edge-b` com VIP `192.168.100.1/32` na `lo`), script `healthcheck_bgp.sh` e script `netem.sh` (alinhado com a convenção RTT do Gonçalo).
- **Ficheiros alterados:** `relatorio/bib/rede.bib`, `gns3/ESTUDO_CAMADA1.md`, `gns3/README.md`, `gns3/docker-compose.yml`, `gns3/configs/frr/daemons`, `gns3/configs/frr/frr-{tier1,isp-a,isp-b,edge-a,edge-b}/frr.conf`, `gns3/stub/{Dockerfile,server.py,entrypoint.sh}`, `gns3/client/{Dockerfile,entrypoint.sh}`, `scripts/rede/{healthcheck_bgp.sh,netem.sh,README.md}`, `logs/guilherme/WORKLOG.md`, `logs/guilherme/REGISTO_IA.md`.
- **Validação / Resultado:** Ficheiros criados e revistos; ainda não executados em tempo real porque Docker/WSL ainda não estão ativos neste Windows.
- **Próximo passo:** Subir `gns3/docker-compose.yml` num ambiente com Docker (Docker Desktop/WSL2 ou VM Linux no PVE/GNS3) para validar `GF1-2` a `GF1-7` ao vivo e iniciar a Fase 2 (`GF2-1` a `GF2-4`).
