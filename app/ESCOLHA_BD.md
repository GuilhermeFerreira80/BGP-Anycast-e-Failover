# GN1-1 — Estudo e Escolha da Base de Dados Distribuída (Camada 3)

Responsável: Gonçalo Fresco (branch `goncalo`). Referências em [`relatorio/bib/app.bib`](../relatorio/bib/app.bib) (chaves `app:`).

> Estado: **proposta para validação pelo Gonçalo.** Nenhum valor de desempenho neste documento é medido; os números só entram no relatório depois das experiências 5.1–5.3 (registados em `logs/goncalo/MEDICOES.csv`).

---

## 1. O problema que a Camada 3 tem de resolver

A aplicação é um carrinho de compras com sessão (`SESSIONID`). O contrato obriga a que:
- qualquer nó de **qualquer zona** reconheça a sessão (o estado não pode ficar em memória do nó);
- na integração (Exp. 6.1), quando a **Zona A cai**, o cliente é desviado pelo BGP para a **Zona B** e o carrinho tem de **continuar lá**.

Isto obriga a replicar o estado entre duas zonas separadas por uma ligação WAN com latência (simulada com `tc netem`). A pergunta central do capítulo 5 é: **que preço se paga, em latência e em disponibilidade, para que o carrinho sobreviva à queda de uma zona?**

---

## 2. Conceitos de base

### 2.1 Teorema CAP
Formulado por Brewer em 2000 [`app:brewer2000`] e demonstrado por Gilbert e Lynch [`app:gilbert2002`]: perante uma **partição de rede** (P), um sistema replicado tem de escolher entre **consistência linearizável** (C) e **disponibilidade** (A): todas as réplicas respondem a todos os pedidos.
- **CP:** durante a partição, o lado sem maioria recusa pedidos (fica indisponível), mas nunca devolve dados desatualizados.
- **AP:** os dois lados continuam a responder, mas podem divergir; a reconciliação é feita depois.

Brewer [`app:brewer2012`] esclarece que a escolha só se impõe **durante** a partição; fora dela, um sistema pode ser C e A.

### 2.2 PACELC
Abadi [`app:abadi2012`] completa o CAP: **se** há partição (P), escolhe-se entre A e C; **senão** (E, *else*), escolhe-se entre **latência (L)** e **consistência (C)**. É este segundo termo que a Exp. 5.2 mede: um sistema que espera pela confirmação de réplicas noutra zona paga, em cada escrita, pelo menos um RTT inter-zona.

### 2.3 Replicação síncrona vs assíncrona
| | Síncrona / por consenso | Assíncrona |
|---|---|---|
| Quando confirma a escrita | Depois de uma maioria (ou todas) as réplicas a persistirem | Logo que o primário a aplica |
| Latência de escrita | Cresce com o RTT inter-zona | Praticamente independente do RTT |
| Perda de dados se o primário/zona cai | Nenhuma escrita confirmada é perdida | Escritas ainda não replicadas perdem-se (janela de replicação) |
| Leitura noutra zona | Consistente | Pode ser antiga (*replication lag*) |

Ver Kleppmann [`app:kleppmann2017`], cap. 5 e 9, e o conceito de consistência eventual [`app:vogels2009`, `app:decandia2007`].

### 2.4 Consenso Raft
Raft [`app:ongaro2014`] mantém um registo replicado: um **líder** recebe as escritas e só as dá como confirmadas quando a **maioria** (quórum ⌊N/2⌋+1) das réplicas as gravou. Com 3 réplicas tolera 1 falha; com 2 réplicas **não tolera nenhuma** (o quórum de 2 é 2). Se o líder falha, os restantes elegem outro, desde que formem maioria.

---

## 3. Candidatos

| Critério | Redis (primário + réplica, Sentinel) | CockroachDB | MariaDB Galera Cluster |
|---|---|---|---|
| Modelo de replicação | Assíncrona [`app:redisrepl`] | Consenso Raft por *range* [`app:taft2020`, `app:crdbrepl`] | Síncrona "virtual" por certificação [`app:galera`] |
| Lado CAP | AP-ish (com Sentinel; pode perder escritas) | CP | CP (componente primário com quórum) |
| Latência de escrita vs RTT | Quase constante | Cresce com o RTT (quórum) | Cresce com o RTT (certificação em todos os nós) |
| Failover | Sentinel promove a réplica (quórum de *sentinels*) [`app:redissentinel`] | Automático (nova eleição Raft) | Automático se a maioria sobreviver |
| Docker | Imagem oficial `redis`, trivial | Imagem oficial `cockroachdb/cockroach`, cluster com `cockroach init` | Imagem `mariadb` + configuração `wsrep`, *bootstrap* manual mais frágil |
| Interface para a app | Chave-valor (ideal para sessões) | SQL (PostgreSQL wire) | SQL (MySQL) |
| Valor didático | Mostra a janela de perda de dados | Mostra o custo do quórum e o CAP na prática | Semelhante ao CockroachDB |

---

## 4. Decisão proposta

**Usar dois *backends* comparáveis, escolhidos por variável de ambiente na app (`STATE_BACKEND=redis|cockroach`):**

1. **CockroachDB (CP, consenso Raft)** — *backend* principal, usado na integração (Exp. 6.1), porque garante que um carrinho confirmado nunca se perde na queda de uma zona.
2. **Redis com replicação assíncrona + Sentinel (AP)** — *backend* de comparação, para a Exp. 5.2 (latência de escrita vs RTT) e Exp. 5.3 (perda de dados na queda do primário).

**Galera é descartado:** do ponto de vista CAP/PACELC comporta-se como o CockroachDB (CP, escrita paga RTT), pelo que não acrescenta uma terceira conclusão, e o *bootstrap* em Docker é mais frágil. Fica referido no capítulo 5 como alternativa equivalente.

Justificação curta (para a defesa): a comparação **Redis vs CockroachDB** é exatamente a oposição **assíncrono vs consenso** e **EL vs EC** do PACELC, e cada um ilustra um dos lados do CAP com a mesma aplicação e a mesma rede.

---

## 5. Problema das duas zonas e colocação dos nós

Com só 2 zonas, uma maioria não pode ficar "ao meio": **a zona que tiver a maioria dos nós é a que sobrevive**. Proposta (dentro da gama `.30–.39` do contrato):

| Container | IP | Zona | Papel |
|---|---|---|---|
| `db-a1` | `172.16.1.31` | A | CockroachDB (1 de 3) |
| `db-b1` | `172.16.2.31` | B | CockroachDB (2 de 3) |
| `db-b2` | `172.16.2.32` | B | CockroachDB (3 de 3) |
| `redis-a1` | `172.16.1.35` | A | Redis primário |
| `redis-b1` | `172.16.2.35` | B | Redis réplica |
| `sentinel-a1` | `172.16.1.36` | A | Redis Sentinel |
| `sentinel-b1` | `172.16.2.36` | B | Redis Sentinel |
| `sentinel-b2` | `172.16.2.37` | B | Redis Sentinel (quórum 2) |

- A maioria fica na **Zona B** de propósito: na Exp. 6.1 é a Zona A que cai, e a Zona B continua a ter quórum (2 de 3), portanto o carrinho continua legível e editável.
- Consequência a demonstrar na Exp. 5.3: se cair a **Zona B**, a Zona A fica **sem quórum** e recusa escritas (CockroachDB) — é o CAP na prática, não um defeito da montagem.
- Alternativa a discutir no relatório: uma terceira zona só com um nó "árbitro" resolveria a assimetria, mas sai do contrato de 2 zonas.

### 5.1 Posição do *leaseholder* (decisão do grupo, 2026-12-08)

O *leaseholder* de cada *range* serve as leituras consistentes e coordena as escritas. Medido nas Exp. 5.1 e 5.2 (RTT 60 ms, escrita pela app):

| Lease em | Escrita a partir de A | Escrita a partir de B | Leitura em B |
|---|---|---|---|
| Zona B | ≈ 4 RTT (252,7 ms) | ≈ 0 RTT (9,9 ms) | local (~3 ms) |
| Zona A | ≈ 2 RTT (129,7 ms) | ≈ 5 RTT (314,4 ms) | ≈ 1 RTT |

**Decisão: lease na Zona B** (`lease_preferences = '[[+region=zona-b]]'`), coerente com a maioria dos nós na Zona B: quando a Zona A cai (Exp. 6.1), o lease e o quórum já estão na Zona B, sem esperar pela transferência do lease. Custo assumido: em funcionamento normal, as escritas feitas a partir da Zona A pagam ~4 RTT. Sem preferência fixada, o CockroachDB pode mover o lease sozinho (observado na Exp. 5.1, RTT 100 ms).

---

## 6. Ligação às experiências (Fase 2)

| Experiência | O que mede | Coluna(s) em `MEDICOES.csv` |
|---|---|---|
| 5.1 | Escrita na Zona A → leitura na Zona B: atraso de replicação | `atraso_replicacao_ms` |
| 5.2 | Latência de escrita com RTT inter-zona (`netem`) de 0 / 30 / 60 / 100 ms, Redis vs CockroachDB | `latencia_escrita_ms`, `netem_inter_zona_ms`, `base_dados` |
| 5.3 | Queda de uma zona: escritas aceites, dados perdidos, comportamento do quórum | `dados_perdidos`, `observacoes` |

Hipóteses a confirmar ou refutar pelas medições (não são resultados):
- H1: no CockroachDB, a latência de escrita cresce aproximadamente com o RTT inter-zona; no Redis fica quase constante.
- H2: no Redis, matar o primário logo após uma rajada de escritas pode perder as escritas ainda não replicadas; no CockroachDB nenhuma escrita confirmada se perde.
- H3: no CockroachDB, a zona minoritária fica indisponível para escrita durante a partição.

### 6.1 Estado das hipóteses depois das medições (2026-12-08)
Valores em `logs/goncalo/MEDICOES.csv`; resumo em `logs/goncalo/WORKLOG.md`.
- **H1 — confirmada, com uma precisão.** CockroachDB: a escrita cresce em múltiplos inteiros do RTT (0 a 5 RTT, conforme a zona de origem e a posição do *leaseholder*; Exp. 5.2 e captura `Cap05-02`). Redis: a escrita é quase constante **só quando parte da zona do primário**; a partir da outra zona paga 1 RTT (o pedido tem de ir ao primário).
- **H2 — refutada na forma enunciada.** Matar a zona do primário Redis (`queda-A`) não perdeu escritas confirmadas (0 nas 3 corridas): a replicação já tinha saído antes do `kill`. A perda aconteceu na **partição** (*split-brain*): o primário antigo, isolado, continuou a confirmar escritas, e 97,9–99,0 % das que confirmou durante a partição perderam-se, mais 216–225 confirmadas nos ~11 s depois de a rede voltar. CockroachDB: 0 escritas confirmadas perdidas em todos os cenários (confirmada).
- **H3 — confirmada.** Na partição, a Zona A (1 de 3 nós) ficou 32,3–32,5 s sem escrever (a app respondeu `503`), enquanto a Zona B (maioria) não teve nenhuma falha.

---

## 7. Próximo passo
GN1-2: app FastAPI com a API do contrato e uma camada de armazenamento com duas implementações (`RedisStore`, `CockroachStore`).
