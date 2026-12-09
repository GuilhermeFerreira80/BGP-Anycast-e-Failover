# To-Do List de Coordenação — Fases 3 e 4 (Para os 3 Elementos e respetivas IAs)

> **Estado da `main`:** Fases 1 e 2 das **3 camadas** já estão integradas na `main` com 0 conflitos.  
> **Primeiro passo obrigatório para qualquer IA (Guilherme, Rodrigo ou Gonçalo):**
> ```powershell
> git fetch origin
> git merge origin/main
> ```
> Depois desta sincronização, **todos têm acesso local a todo o código, configs, scripts, logs, capturas e capítulos (Caps. 3, 4 e 5) dos três colegas**.

---

## 1. Mapa de Acesso ao Trabalho uns dos Outros (já na `main`)

| Camada / Dono | Código & Configs | Scripts | Capturas | Logs & Medições | Capítulo |
|---|---|---|---|---|---|
| **1 — Guilherme** (`guilherme`) | `gns3/docker-compose.yml`, `gns3/configs/frr/` | `scripts/rede/` (`netem.sh`, `healthcheck_bgp.sh`, `exp31..34`) | `Cap03-01..04.pcapng` | `logs/guilherme/` | `capitulo3.tex` + `rede.bib` |
| **2 — Rodrigo** (`rodrigo`) | `edge/docker-compose.yml`, `edge/haproxy/haproxy.cfg`, `edge/IAAS_GUIA.md` | `scripts/edge/` (`exp41`, `exp42`, `captura_tshark.ps1`) | `Cap04-01..03.pcapng` | `logs/rodrigo/` | `capitulo4.tex` + `edge.bib` |
| **3 — Gonçalo** (`goncalo`) | `app/docker-compose.yml`, `app/service/`, `app/ESCOLHA_BD.md` | `scripts/app/` (`zonas.sh`, `netem.sh`, `exp51..53`) | `Cap05-01..03.pcapng` | `logs/goncalo/` | `capitulo5.tex` + `app.bib` |

> **Regra de propriedade mantém-se ativa:** cada IA lê livremente o trabalho dos colegas, mas **só edita ficheiros da sua camada** (ou a sua secção marcada em `relatorio/Capitulos/capitulo6.tex`).

---

## 2. To-Do List — Fase 3: Integração Ponta a Ponta (`I3-1` a `I3-5`)

### Arquitetura Integrada (sem *stubs*, sem router `wan` temporário)
As três camadas encaixam num único stack Docker Compose respeitando [`docs/CONTRATO_INTERFACES.md`](CONTRATO_INTERFACES.md):
- **Rede (`gns3/`):** 5 routers FRR (`frr-tier1` AS 65000, `frr-isp-a` AS 65001, `frr-isp-b` AS 65002, `frr-edge-a` AS 65101 em `172.16.1.1`, `frr-edge-b` AS 65102 em `172.16.2.1`) + `client-a` (`10.10.1.100`) + `client-b` (`10.10.2.100`).
- **Edge (`edge/`):** `edge-a` (`172.16.1.10`) e `edge-b` (`172.16.2.10`) com `haproxy:3.0-alpine` e `edge/haproxy/haproxy.cfg`, **substituindo** `stub-edge-a` e `stub-edge-b`.
- **App & BD (`app/`):** `app-a1/a2` (`172.16.1.21/.22`), `app-b1/b2` (`172.16.2.21/.22`), CockroachDB (`db-a1` `.1.31`, `db-b1` `.2.31`, `db-b2` `.2.32`) e/ou Redis + Sentinels nas LANs `net-zona-a` e `net-zona-b`, **sem o contentor `wan` temporário** (o encaminhamento inter-zona passa pelos 5 routers FRR + `tc netem` do `frr-tier1`).

### Checklist por Elemento — Fase 3

#### Guilherme (`guilherme`) — `I3-1`, `I3-4`, `I3-5`
- [ ] **`I3-1`:** Criar o ficheiro de orquestração integrado (ex.: `gns3/docker-compose.integrado.yml` ou na raiz combinado) com os 5 routers FRR, `client-a`, `client-b`, redes `net-zona-a` (`172.16.1.0/24`, GW Docker `.254`) e `net-zona-b` (`172.16.2.0/24`, GW Docker `.254`), pronto para receber `edge-a/b`, `app-*` e `db-*`/`redis-*` (sem `stub-edge-*`).
- [ ] Garantir que `scripts/rede/netem.sh` (no `frr-tier1`, RTT `60 ms` alvo) e `scripts/rede/healthcheck_bgp.sh` (`GET http://172.16.1.10/health` no HAProxy real) funcionam com o stack integrado.
- [ ] **`I3-4` (Exp. 6.1 — Rede):** Durante o ensaio de *failover* ponta a ponta, capturar **`capturas/DD-2627-Proj-Grp04-Cap06-01.pcapng`** (BGP/BFD + `healthcheck_bgp.sh` + desvio de `client-a` da Zona A para a Zona B) e registar a linha da Camada 1 em `logs/integracao/MEDICOES.csv`.
- [ ] **`I3-5` (Cap. 6 — Secção Guilherme):** Preencher apenas o bloco `=== INÍCIO secção Guilherme ===` em `relatorio/Capitulos/capitulo6.tex`.

#### Rodrigo (`rodrigo`) — `I3-2`, `I3-4`, `I3-5`
- [ ] **`I3-2`:** Preparar o arranque de `edge-a` (`172.16.1.10`, `EDGE_NODE=edge-a`, `APP1_HOST=172.16.1.21`, `APP2_HOST=172.16.1.22`) e `edge-b` (`172.16.2.10`, `EDGE_NODE=edge-b`, `APP1_HOST=172.16.2.21`, `APP2_HOST=172.16.2.22`) no stack integrado:
  - Adicionar `cap_add: [NET_ADMIN]` e *entrypoint* ligeiro que faz:
    - `ip addr add 192.168.100.1/32 dev lo` (VIP *anycast* do contrato)
    - `ip route replace default via 172.16.<z>.1` (gateway = `frr-edge-a` / `frr-edge-b`)
  - Validar `GET http://192.168.100.1/health`, `/static/teste.txt` (`X-Cache-Status: MISS -> HIT`) e `/api/whoami` (`X-Edge-Node`, `SERVERID`, `X-App-Node` reais do Gonçalo).
- [ ] **`I3-4` (Exp. 6.1 — Edge):** Durante o ensaio ponta a ponta, capturar **`capturas/DD-2627-Proj-Grp04-Cap06-02.pcapng`** (transição `X-Edge-Node: edge-a` -> `edge-b`, comportamento do cookie `SERVERID` e `GET /health` -> `503` quando a Zona A cai) e registar a linha da Camada 2 em `logs/integracao/MEDICOES.csv`.
- [ ] **`I3-5` (Cap. 6 — Secção Rodrigo):** Preencher apenas o bloco `=== INÍCIO secção Rodrigo ===` em `relatorio/Capitulos/capitulo6.tex`.

#### Gonçalo (`goncalo`) — `I3-3`, `I3-4`, `I3-5`
- [ ] **`I3-3`:** Validar o encaixe de `app-a1/a2`, `app-b1/b2`, CockroachDB (`db-a1`, `db-b1`, `db-b2`) e/ou Redis + Sentinels nas redes `net-zona-a` e `net-zona-b` do stack integrado:
  - Sem contentor `wan` temporário: cada contentor usa `ip route replace default via 172.16.<z>.1` (ou rotas para `172.16.<outro>.0/24` e `10.10.0.0/16` via `172.16.<z>.1`) para que tanto a replicação inter-zona como as respostas aos clientes atravessem os routers FRR + `tc netem` do Guilherme.
  - Inicializar CockroachDB (`cockroach init`) e confirmar que `GET /health` devolve `200` nos 4 nós `app-*` e que `edge-a`/`edge-b` os veem saudáveis.
- [ ] **`I3-4` (Exp. 6.1 — App/Estado):** Durante o ensaio ponta a ponta (`client-a` cria carrinho na Zona A com `POST /api/cart/items` -> falha da Zona A -> BGP desvia para Zona B -> `GET /api/cart` com o mesmo `SESSIONID` confirma preservação do carrinho), capturar **`capturas/DD-2627-Proj-Grp04-Cap06-03.pcapng`** e registar a linha da Camada 3 em `logs/integracao/MEDICOES.csv`.
- [ ] **`I3-5` (Cap. 6 — Secção Gonçalo):** Preencher apenas o bloco `=== INÍCIO secção Gonçalo ===` em `relatorio/Capitulos/capitulo6.tex`.

---

## 3. To-Do List — Fase 4: Fecho do Relatório (`F4-1` a `F4-4`)

Só arranca depois da Fase 3 estar integrada na `main`:

- [ ] **`F4-1` (Rodrigo):**
  - Atualizar **Cap. 1 (`relatorio/Inicio/abstract.tex`)**: enquadramento final para Global CDN (3 camadas) + secção **"Utilização de Inteligência Artificial"** consolidada a partir de `logs/guilherme/REGISTO_IA.md`, `logs/rodrigo/REGISTO_IA.md` e `logs/goncalo/REGISTO_IA.md`.
  - Atualizar **Cap. 2 (`relatorio/Capitulos/capitulo2.tex`)**: alinhar a proposta com o tema reformulado Global CDN e remover qualquer `\textbf{...}` do corpo do texto.
- [ ] **`F4-2` (Gonçalo):**
  - Redigir **Resumo** (`relatorio/Inicio/resumo.tex`), **Abstract** (em inglês, preservando ambos conforme exigência do docente) e **Cap. 7 / Conclusão** (`relatorio/Capitulos/conclusao.tex`) sintetizando os resultados dos Caps. 3–6.
- [ ] **`F4-3` (Guilherme):**
  - Preencher **Anexos** (`relatorio/Anexos/anexoA.tex`: configurações principais, topologia, instruções de reprodução).
  - Compilar versão final no Overleaf, verificar numeração dos *bookmarks* no Adobe Reader (`bookmarksnumbered=true`) e preparar pacote de entrega `DD-2627-Proj-Grp04-...zip` + PDF.
- [ ] **`F4-4` (Revisão Cruzada — os 3):**
  - **Guilherme** revê `capitulo4.tex` (Rodrigo)
  - **Rodrigo** revê `capitulo5.tex` (Gonçalo)
  - **Gonçalo** revê `capitulo3.tex` (Guilherme)
  - **Checklist obrigatória do docente para todos os capítulos:**
    1. Grupo **04 (`Grp04`)** e **DEIS** (Departamento de Engenharia Informática e de Sistemas) corretos.
    2. **0 ocorrências de `\textbf` ou `\bfseries`** no corpo do texto.
    3. **Resumo e Abstract** preservados.
    4. **`bookmarksnumbered=true`** ativo no `hyperref`.
    5. Todas as capturas `\captura{XX}{NN}` existem em `capturas/` e todas as citações existem nos `.bib`.
    6. Zero valores inventados — todos os números vêm de `logs/*/MEDICOES.csv`.

---

## 4. Nota Prática de Coordenação para a Exp. 6.1 (`I3-4`)
Para evitar divergências, a Exp. 6.1 corre **num único PC com o stack integrado completo** (por exemplo, no Docker Desktop do Guilherme, onde `frr` + `tshark` + `editcap` já estão validados). Cada elemento prepara a sua peça (`I3-1`, `I3-2`, `I3-3`) na sua branch, faz PR/merge para a `main`, e corremos o ensaio integrado em conjunto gravando `Cap06-01`, `Cap06-02`, `Cap06-03` e `logs/integracao/MEDICOES.csv` de uma só vez.
