# Plano de Trabalho e Divisão de Tarefas — DD-2627 Grp04

> Objetivo desta divisão: **cada elemento trabalha de forma independente** até à fase de integração.
> A independência é garantida por três regras:
> 1. **Uma camada por pessoa**, com pastas, capítulo do relatório, capturas e logs próprios (ninguém edita ficheiros de outro).
> 2. **Contrato de interfaces fixo** ([`CONTRATO_INTERFACES.md`](CONTRATO_INTERFACES.md)): IPs, portas, nomes e endpoints HTTP definidos à partida. Cada um desenvolve e testa contra o contrato usando *stubs*, sem esperar pelos colegas.
> 3. **Integração só no fim** (Fase 3), quando as três camadas já funcionam isoladamente.
>
> Qualquer alteração ao contrato tem de ser combinada pelos três e feita por Pull Request à `main`.

---

## Resumo da Divisão

| Elemento | Branch | Camada | Pastas de trabalho | Capítulo do relatório | Capturas | Logs |
|---|---|---|---|---|---|---|
| **Guilherme** | `guilherme` | 1 — Network & Routing (FRR, BGP Anycast, BFD, `tc netem`) | `gns3/`, `scripts/rede/` | Cap. 3 (`capitulo3.tex`) | `Grp04-Cap03-NN` | `logs/guilherme/` |
| **Rodrigo** | `rodrigo` | 2 — CDN Edge (proxy, cache, *stickiness*) + IaaS cloud | `edge/`, `scripts/edge/` | Cap. 4 (`capitulo4.tex`) | `Grp04-Cap04-NN` | `logs/rodrigo/` |
| **Gonçalo** | `goncalo` | 3 — Stateful App & Base de Dados Distribuída | `app/`, `scripts/app/` | Cap. 5 (`capitulo5.tex`) | `Grp04-Cap05-NN` | `logs/goncalo/` |

Equilíbrio de carga: a Camada 1 e a Camada 3 são as mais pesadas tecnicamente; a Camada 2 é mais leve, pelo que o Rodrigo assume também a experiência IaaS na cloud (enunciado, alínea 3e) e a atualização dos capítulos 1 e 2 do relatório. O Gonçalo assume a Fase 0 (organização) e o Resumo/Abstract e Conclusão no fecho.

> Nota para a defesa oral: as defesas são **individuais**. Cada elemento é responsável pela sua camada, mas **todos têm de perceber o sistema completo** (ler os capítulos dos colegas na revisão cruzada da Fase 4).

---

## Fase 0 — Organização (antes de qualquer trabalho técnico)

| ID | Responsável | Tarefa | Entregável |
|---|---|---|---|
| G0-1 | **Gonçalo** | Criar este plano, o contrato de interfaces, as pastas por camada, os logs por elemento e o esqueleto dos capítulos 3–6 no LaTeX | Pull Request `goncalo` → `main` |
| G0-2 | **Guilherme, Rodrigo, Gonçalo** | Ler e aprovar o plano e o contrato (comentários no PR) | PR aprovado e integrado na `main` |
| G0-3 | **Guilherme, Rodrigo, Gonçalo** | Atualizar a própria branch com a `main` (`git fetch origin` + `git merge origin/main`) | Branches sincronizadas |

**Esta é a única dependência antes das fases paralelas:** todos têm de partir da mesma `main` com o contrato aprovado.

---

## Fase 1 — Estudo e Desenvolvimento Isolado (em paralelo)

Cada elemento monta a sua camada **sozinho**, no seu PC (Docker / GNS3), usando *stubs* para as camadas vizinhas.

### Guilherme — Camada 1 (Network & Routing)
| ID | Tarefa |
|---|---|
| GF1-1 | Estudo: BGP-4 (RFC 4271), *anycast* (RFC 4786, RFC 7094), BFD (RFC 5880/5881), `tc-netem(8)` |
| GF1-2 | Montar a hierarquia FRR em containers (Tier-1, ISP-A, ISP-B, Edge Router A, Edge Router B) com o plano de endereços do contrato |
| GF1-3 | Anunciar o prefixo *anycast* `192.168.100.0/24` a partir das 2 zonas e os prefixos *unicast* das LANs das zonas (`172.16.1.0/24`, `172.16.2.0/24`) |
| GF1-4 | Clientes de teste (Cliente A atrás do ISP-A, Cliente B atrás do ISP-B) |
| GF1-5 | **Stub:** em vez do proxy do Rodrigo, um servidor HTTP mínimo em `172.16.x.10` com o VIP que responde `zona A` / `zona B` e `GET /health` |
| GF1-6 | Script de *health check* (`scripts/rede/`) que retira o anúncio *anycast* quando `GET http://172.16.x.10/health` falha (testado contra o *stub*) |
| GF1-7 | Script(s) `tc netem` para os *links* de trânsito (`scripts/rede/`) |

### Rodrigo — Camada 2 (CDN Edge)
| ID | Tarefa |
|---|---|
| RA1-1 | Estudo: *reverse proxy*, cache HTTP (RFC 9111), cookies (RFC 6265), NGINX vs HAProxy vs Apache Traffic Server; escolher e justificar |
| RA1-2 | `docker compose` em `edge/` com o proxy de uma zona e 2 *backends* |
| RA1-3 | Cache de `/static/*` com cabeçalho `X-Cache-Status`; `/api/*` sem cache |
| RA1-4 | *Session stickiness* por cookie `SERVERID` entre `app-x1` e `app-x2` |
| RA1-5 | `GET /health` local no proxy e cabeçalho `X-Edge-Node` |
| RA1-6 | **Stub:** em vez da app do Gonçalo, 2 *backends* mínimos (ex.: `traefik/whoami` ou `http-echo`) que respeitem o contrato (`/health`, `/static/...`, `/api/whoami`, cabeçalho `X-App-Node`) |
| RA1-7 | Estudo e preparação da experiência IaaS (Azure for Students / Oracle Free Tier) |

### Gonçalo — Camada 3 (Stateful App & Base de Dados Distribuída)
| ID | Tarefa |
|---|---|
| GN1-1 | Estudo: teorema CAP / PACELC, replicação síncrona vs assíncrona, Raft (CockroachDB), Galera, Redis Cluster/replicação; escolher e justificar a(s) base(s) de dados |
| GN1-2 | App *stateful* (carrinho de compras) em Python (Flask/FastAPI) com a API do contrato |
| GN1-3 | `docker compose` em `app/` com 2 "zonas" (redes Docker separadas), 2 nós de app por zona e a base de dados distribuída entre as zonas |
| GN1-4 | Script `tc netem` entre os contentores das zonas para simular a latência WAN (`scripts/app/`) |
| GN1-5 | **Sem dependências de stub:** a app é testada diretamente com `curl` aos nós (`:8000`), sem proxy nem BGP |

---

## Fase 2 — Experiências Isoladas, Medições e Capítulo (em paralelo)

Cada elemento faz as experiências da sua camada, grava as capturas com o seu número de capítulo e regista **medições reais** no seu `MEDICOES.csv`. Nada de valores inventados.

### Guilherme — Cap. 3
| ID | Experiência / Tarefa | Captura |
|---|---|---|
| GF2-1 | Exp. 3.1 — Arranque eBGP na hierarquia e anúncio *anycast*; *catchments* (Cliente A → Zona A, Cliente B → Zona B) | `Cap03-01` |
| GF2-2 | Exp. 3.2 — *Failover*: paragem de nó vs falha silenciosa vs retirada controlada; *timers* por omissão vs reduzidos vs BFD (N repetições) | `Cap03-02` |
| GF2-3 | Exp. 3.3 — Efeito do `tc netem` e da política (*local-pref*, *AS path prepending*) na escolha de caminho | `Cap03-03` |
| GF2-4 | Exp. 3.4 — *Health check*: falha do serviço com o router vivo e retirada automática do prefixo | `Cap03-04` |
| GF2-5 | Escrever o Cap. 3: contextualização histórica (BGP, *anycast*), descrição aprofundada, guião laboratorial e resultados | — |

### Rodrigo — Cap. 4
| ID | Experiência / Tarefa | Captura |
|---|---|---|
| RA2-1 | Exp. 4.1 — Cache HIT vs MISS: latência e débito, carga nos *backends* | `Cap04-01` |
| RA2-2 | Exp. 4.2 — *Stickiness*: pedidos do mesmo cliente vão sempre para o mesmo nó; o que acontece quando esse nó cai | `Cap04-02` |
| RA2-3 | Exp. 4.3 — IaaS: 2 VMs em regiões distintas, medição de RTT real entre regiões (comparar com os valores `netem` usados pelos colegas) | `Cap04-03` (se aplicável) |
| RA2-4 | Escrever o Cap. 4: contextualização (história das CDN, proxies), descrição aprofundada, guião e resultados | — |

### Gonçalo — Cap. 5
| ID | Experiência / Tarefa | Captura |
|---|---|---|
| GN2-1 | Exp. 5.1 — Escrita na Zona A → leitura na Zona B: atraso de replicação | `Cap05-01` |
| GN2-2 | Exp. 5.2 — Latência de escrita vs latência inter-zona (`netem` 0 / 30 / 60 / 100 ms): replicação assíncrona (Redis) vs consenso/síncrona (CockroachDB ou Galera) | `Cap05-02` |
| GN2-3 | Exp. 5.3 — Queda de uma zona: disponibilidade de escrita, perda de dados, comportamento do quórum (CAP na prática) | `Cap05-03` |
| GN2-4 | Escrever o Cap. 5: contextualização (bases de dados distribuídas, CAP/PACELC), descrição aprofundada, guião e resultados | — |

---

## Fase 3 — Integração (em conjunto, cada um responsável pela sua parte)

| ID | Responsável | Tarefa |
|---|---|---|
| I3-1 | **Guilherme** | Preparar o ambiente integrado (GNS3 ou PVE) com a topologia da Camada 1 e as LANs das zonas prontas a receber os contentores |
| I3-2 | **Rodrigo** | Substituir o *stub* HTTP pelo proxy real em `172.16.x.10` nas 2 zonas e apontar para os nós de app reais |
| I3-3 | **Gonçalo** | Colocar os nós de app e de base de dados nas LANs das zonas (IPs do contrato), com a replicação a atravessar a rede simulada (e o `netem` do Guilherme) |
| I3-4 | **Guilherme, Rodrigo, Gonçalo** | Exp. 6.1 — *Failover* ponta a ponta: cliente da Zona A com carrinho, falha da Zona A, BGP desvia para a Zona B, carrinho preservado. Cada um mede e captura a sua camada durante o mesmo ensaio (`Cap06-01` rede, `Cap06-02` edge, `Cap06-03` app) |
| I3-5 | **Guilherme, Rodrigo, Gonçalo** | Escrever o Cap. 6 (Integração): cada um a sua secção (`capitulo6.tex`, secções identificadas por nome) |

---

## Fase 4 — Fecho do Relatório

| ID | Responsável | Tarefa |
|---|---|---|
| F4-1 | **Rodrigo** | Cap. 1 Introdução (enquadramento + secção "Utilização de IA" consolidada a partir dos 3 `REGISTO_IA.md`) e atualização do Cap. 2 Proposta para o tema Global CDN |
| F4-2 | **Gonçalo** | Resumo, Abstract e Conclusão (síntese dos resultados dos Caps. 3–6) |
| F4-3 | **Guilherme** | Anexos (configurações, topologia, instruções de reprodução) e pacote de entrega (`.zip` Overleaf + PDF) |
| F4-4 | Revisão cruzada | **Guilherme** revê o Cap. 4, **Rodrigo** revê o Cap. 5, **Gonçalo** revê o Cap. 3 (regras do docente: sem `\textbf` no corpo, DEIS, Grp04, capturas referenciadas pelo nome) |

---

## Regras de Independência (para evitar conflitos no Git)

- Cada elemento **só edita**: a sua pasta de camada, a sua pasta `scripts/<camada>/`, o seu capítulo, o seu ficheiro `.bib` e a sua pasta `logs/<nome>/`.
- Ficheiros partilhados (`main.tex`, `CONTRATO_INTERFACES.md`, este plano, `lista_abreviaturas.tex`) só mudam por PR combinado. A lista de abreviaturas pode ser editada por todos (acrescentar por ordem alfabética), resolvendo conflitos no PR.
- Bibliografia: cada um acrescenta referências no seu ficheiro (`relatorio/bib/rede.bib`, `edge.bib`, `app.bib`). As chaves levam o prefixo da camada (`rede:`, `edge:`, `app:`) para não colidirem.
- Capturas: o número do capítulo no nome (`Cap03`, `Cap04`, `Cap05`) garante que os nomes nunca colidem.
