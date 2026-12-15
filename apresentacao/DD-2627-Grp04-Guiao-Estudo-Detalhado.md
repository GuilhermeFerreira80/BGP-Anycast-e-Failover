# Guião de Estudo — Global CDN (Grupo 04)

DD 2026/27 · ISEC/DEIS · Guilherme Ferreira, Rodrigo Andrade, Gonçalo Fresco · versão de 13/12/2026

Este guião junta num só sítio tudo o que é preciso para explicar o projeto do zero: os conceitos, a arquitetura, cada experiência com os números e o porquê de cada número, as contas que convém saber fazer, as perguntas prováveis da defesa e onde está cada coisa no repositório. Todos os valores vêm do relatório (capítulos 2 a 6 e Conclusão) e dos ficheiros `logs/*/MEDICOES.csv`.

## 0. Como estudar com este guião

1. Lê a secção 1 até conseguires contar a história do projeto em dois minutos, sem olhar.
2. Estuda a arquitetura (secção 2) até saberes desenhar no quadro as duas zonas, os cinco routers, os ASN e os IPs principais.
3. Para cada camada (secções 3, 4 e 5) lê primeiro os conceitos e depois as experiências. Em cada experiência pergunta-te: o que se mediu, qual foi o número e porque deu aquele número.
4. A secção 6 (integração) liga tudo: é onde o docente mais vai puxar.
5. Faz as contas da secção 9 à mão. Saber justificar um número com uma conta simples impressiona mais do que decorá-lo.
6. Treina as perguntas da secção 10 em voz alta, primeiro com o guião e depois sem ele.
7. No dia anterior, revê só o cartão de números (secção 8) e a lista de verificação (secção 13).

> [defesa] Regra de ouro: nunca digas só o número. Diz o que se mediu, o valor e porque deu aquele valor.

Complementos: o vídeo de estudo (`DD-2627-Grp04-Video-Estudo.mp4`, 14,5 min), o podcast do Guilherme (`docs/Podcast_Estudo_Global_CDN_Grp04.mp3`) e a apresentação final (`apresentacao/DD-2627-Grp04-Apresentacao-Final.pptx`).

## 1. O projeto em duas páginas

### A pergunta

Como se mantém um serviço web com estado (um carrinho de compras) disponível e rápido quando está replicado em dois locais e um deles falha? E quanto custa, em tempo e em dados, cada decisão tomada para isso?

### A resposta curta

> [chave] A disponibilidade de ponta a ponta não é uma propriedade de nenhuma camada isolada. É a soma dos tempos de deteção de cada camada e depende de decisões de colocação que não se veem enquanto tudo funciona, como a localização do leaseholder da base de dados.

### As três camadas

| Camada | Dono | O que faz | Tecnologia |
|---|---|---|---|
| 1 · Rede | Guilherme | Leva o cliente à zona certa e desvia-o quando a zona falha | FRRouting 10.3.1, BGP-4, anycast, BFD, tc netem |
| 2 · Edge (CDN) | Rodrigo | Cache do estático, balanceamento com stickiness, /health para a rede | HAProxy 3.0 LTS, Azure IaaS |
| 3 · Aplicação e estado | Gonçalo | Carrinho sem estado local, estado numa BD distribuída por duas zonas | FastAPI, Redis + Sentinel, CockroachDB (Raft) |

### O cenário final (Experiência 6.1)

1. O `client-a` cria um carrinho com dois artigos na Zona A (via `edge-a`).
2. Provoca-se a falha da Zona A: um enlace que morre em silêncio, ou a paragem de todas as aplicações da zona.
3. O BGP (com BFD ou com o health check) deixa de anunciar o prefixo na Zona A e o cliente passa a chegar à Zona B pelo mesmo endereço.
4. O `edge-b` ignora o cookie `SERVERID` da Zona A e escolhe um nó local.
5. A aplicação da Zona B lê o carrinho do CockroachDB pelo mesmo `SESSIONID`: o carrinho está intacto.

Resultado: carrinho preservado em 4 de 4 ensaios. Interrupção de 1,64 s (falha de enlace com BFD, regime estável), 8,69 s (primeira repetição, por causa do leaseholder) e 11,41 s (falha das aplicações, cadeia HAProxy → health check → BGP).

### As três lições

1. O que domina o failover não é o protocolo, é a forma como a falha é detetada: com sinalização demora 0,14 s, em silêncio 193 s, com BFD 0,99 s.
2. A consistência forte não elimina a distância, só decide quem paga por ela: 0 a 5 RTT por escrita, conforme a origem e o leaseholder.
3. Numa partição há que escolher entre disponibilidade e dados: o Redis ficou disponível e perdeu 821–829 escritas confirmadas, o CockroachDB recusou escritas 32 s e não perdeu nenhuma.

## 2. Arquitetura, endereços e contrato

### Topologia

Duas zonas (A, "Europa", e B, "América") ligadas por uma hierarquia de cinco routers FRR. No ensaio integrado correm 21 contentores, em Docker Desktop e também, sem alterações, na VM 106100 do Proxmox VE do DEIS (12 PASS, 0 FAIL).

```
                    frr-tier1 (AS 65000, tc netem 60 ms RTT)
                   /                                       \
   client-a — frr-isp-a (AS 65001)               frr-isp-b (AS 65002) — client-b
   10.10.1.100        |  eBGP + BFD                     |  eBGP + BFD   10.10.2.100
               frr-edge-a (AS 65101)             frr-edge-b (AS 65102)
                 172.16.1.1                         172.16.2.1
                      |  LAN A 172.16.1.0/24            |  LAN B 172.16.2.0/24
               edge-a (HAProxy) .10              edge-b (HAProxy) .10
               VIP 192.168.100.1/32 na lo        VIP 192.168.100.1/32 na lo
               app-a1 .21  app-a2 .22            app-b1 .21  app-b2 .22
               db-a1 .31                         db-b1 .31  db-b2 .32 (maioria)
```

### Sistemas autónomos (ASN privados, RFC 6996)

| Router | ASN | Papel |
|---|---|---|
| frr-tier1 | 65000 | Trânsito entre ISPs; é aqui que está o tc netem |
| frr-isp-a / frr-isp-b | 65001 / 65002 | ISP regional de cada zona; liga o cliente |
| frr-edge-a / frr-edge-b | 65101 / 65102 | Fronteira da zona; anuncia o anycast e a LAN |

### Endereços que tens de saber de cor

| O quê | Endereço |
|---|---|
| Prefixo anycast | 192.168.100.0/24 (anunciado pelas duas zonas) |
| VIP do serviço | 192.168.100.1/32, na interface lo de edge-a e edge-b |
| LANs das zonas | 172.16.1.0/24 (A) e 172.16.2.0/24 (B), anunciadas em unicast |
| Dentro de cada LAN | .1 router, .10 HAProxy, .21/.22 aplicações, .30–.39 BD, .100+ clientes de teste |
| Clientes | 10.10.1.100 (A, ligado ao ISP-A) e 10.10.2.100 (B, ligado ao ISP-B) |
| Enlaces de trânsito | /29: 10.0.1.0 e 10.0.2.0 (tier-1–ISP), 10.1.1.0 e 10.2.1.0 (ISP–edge) |

### Portas

| Serviço | Porta |
|---|---|
| HAProxy (VIP e IP da LAN) | 80/tcp |
| Aplicação FastAPI | 8000/tcp |
| CockroachDB | 26257/tcp (SQL e Raft), 8080 UI |
| Redis / Sentinel | 6379 / 26379 |
| BGP | 179/tcp |
| BFD | 3784/udp |

### Porque é que o VIP está na loopback e as LANs são anunciadas em unicast

- O VIP /32 fica na lo do HAProxy para o kernel aceitar pacotes para esse endereço sem conflito com o IP da LAN (172.16.z.10). O router da zona tem uma rota estática `192.168.100.1/32 via 172.16.z.10` e anuncia o /24 por BGP (o /24 é o bloco mínimo que a Internet aceita em IPv4).
- As LANs são anunciadas em unicast para que a replicação da base de dados entre zonas atravesse os routers e o tc netem do tier-1. Assim, a latência emulada afeta tanto os clientes como a base de dados. No ensaio integrado, `app-a1 → db-b1` faz 6 saltos e mede 60,366 ms de RTT.

### Os dois cookies (pergunta clássica)

| Cookie | Quem cria | Para quê |
|---|---|---|
| SESSIONID | Aplicação (camada 3) | Identifica a sessão e o carrinho, guardados na BD. Qualquer nó de qualquer zona o reconhece |
| SERVERID | HAProxy (camada 2) | Prende o cliente a um nó de aplicação dentro da zona (stickiness). Modo indirect: a app nunca o vê |

### O contrato de interfaces

Definido na Fase 0 (`docs/CONTRATO_INTERFACES.md`): ASN, IPs, portas, API HTTP (`/health`, `/api/whoami`, `/api/cart`, `POST /api/cart/items`, `DELETE /api/cart`, `/static/*`) e cabeçalhos obrigatórios (`X-App-Node`, `X-Zone`, `X-Edge-Node`, `X-Cache-Status`, `X-Forwarded-For`, `Cache-Control`). Cada um desenvolveu na sua branch com stubs no lugar das camadas vizinhas, e na Fase 3 tudo encaixou sem mudar a lógica de nenhuma camada.

## 3. Camada 1 · Rede (Guilherme)

### Conceitos

**BGP-4 (RFC 4271).** Protocolo de encaminhamento entre sistemas autónomos, do tipo path-vector e orientado a políticas. Usa TCP na porta 179 porque troca tabelas grandes e precisa de entrega fiável e ordenada, sem reinventar retransmissões. O preço disso é que, se um cabo morrer em silêncio, o TCP não avisa logo e o BGP espera pelo Hold Timer.

**Mensagens BGP.** OPEN (tipo 1: ASN, router-ID, Hold Time, capacidades), UPDATE (tipo 2: anuncia prefixos ou retira-os com withdrawn routes), NOTIFICATION (tipo 3: erro e fecho da sessão), KEEPALIVE (tipo 4) e ROUTE-REFRESH (tipo 5: reaplica políticas sem derrubar a sessão, gerado por `clear bgp ... soft`).

**Processo de decisão (simplificado).** Weight (FRR) → LOCAL_PREF maior → AS_PATH mais curto → ORIGIN → MED menor → eBGP antes de iBGP → menor métrica IGP até ao next-hop → menor router-ID. A latência não entra: a proximidade é inferida pelo número de AS ou imposta por política.

**Anycast (RFC 4786).** O mesmo prefixo é anunciado de vários sítios e cada cliente vai para o anúncio "mais próximo" segundo o BGP. Isso cria áreas de captação (catchments). No ISP-A há dois caminhos para 192.168.100.0/24: direto via AS 65101 (AS_PATH com comprimento 1) e via 65000–65002–65102 (comprimento 3). Ganha o direto, logo o client-a vai para A e o client-b vai para B.

**Anycast e TCP (RFC 7094).** Se a rota mudar a meio de uma ligação TCP, os pacotes chegam a um edge que não conhece o socket e a ligação leva RST. Por isso o estado não pode viver na memória de um nó: o cliente abre uma ligação nova à outra zona e a sessão continua porque está na base de dados.

**Hold Timer e BFD.** No perfil tradicional do FRR, o KEEPALIVE é de 60 s e o Hold Time de 180 s. Uma falha silenciosa (perda total sem queda da interface) só é detetada ao fim do Hold Time. O BFD (RFC 5880/5881, UDP 3784) envia pacotes leves a cada 300 ms e declara a falha ao fim de 3 perdidos, ou seja, em cerca de 0,9 s, e avisa o BGP.

**tc netem e a convenção de RTT.** O netem atrasa a fila de saída das interfaces. O grupo combinou especificar sempre o RTT alvo entre zonas (0, 30, 60 e 100 ms) e aplicar metade em cada sentido, para que os números dos três capítulos sejam comparáveis. A medição real na Azure (42,39 ms entre Madrid e Varsóvia) cai entre os patamares 30 e 60.

**RFC 8212.** O FRR recente exige políticas explícitas em sessões eBGP. No laboratório usou-se `no bgp ebgp-requires-policy` na base e route-maps nas experiências de política.

**O problema da distância administrativa.** Com a rota blackhole do /24 com AD 250 (pior do que os 20 do eBGP), ao retirar o anúncio local o router instalava a rota remota e depois marcava o prefixo local como inaccessible ao repor o `network`. A correção foi usar a AD por omissão da rota estática (1).

**Health check → BGP.** O script `healthcheck_bgp.sh` consulta `GET http://172.16.z.10/health` a cada ~1 s. Ao fim de 3 falhas seguidas retira o anúncio do prefixo, e ao fim de 2 sucessos repõe-no. Resolve a falha que o BGP não vê: o router está vivo, mas a aplicação morreu.

### Experiência 3.1 · Arranque e catchments

- Convergência após `clear bgp` em 3,54 s, com Hold Time de 180 s e Keepalive de 60 s negociados.
- Catchments corretos: client-a → zona A (0,306 ms), client-b → zona B (0,273 ms), sem perda.
- A captura Cap03-01 tem 6 OPEN, 20 UPDATE, 4 NOTIFICATION (do `clear bgp *`) e 6 KEEPALIVE.

### Experiência 3.2 · Failover, timers e BFD (a mais importante da camada)

O client-a faz ping a 10 pacotes/s para o VIP e injeta-se a falha.

| Falha | Configuração | Convergência | Pacotes perdidos |
|---|---|---|---|
| Retirada controlada (no network) | 60/180 s | 0,14 s | 0 |
| docker stop do router | 60/180 s | 0,14 s | 0 |
| Perda 100% (silenciosa) | 60/180 s | cerca de 193 s (N=1) | 1933 |
| Perda 100% (silenciosa) | 3/9 s | 11,17 s | 106,7 |
| Perda 100% (silenciosa) | BFD 300 ms × 3 | 0,99 s | 9 |

Porquê: com sinalização (UPDATE de retirada, ou fecho TCP com FIN/RST e NOTIFICATION) a convergência é imediata. Em silêncio é preciso esperar que o Hold Timer expire (180 s) e que a rota alternativa seja instalada. O BFD deteta em cerca de 0,9 s: é 11 vezes melhor do que os timers reduzidos e mais de 180 vezes melhor do que os timers por omissão. A revisão cruzada descobriu que, num ensaio, a falha tinha sido unidirecional por causa da renumeração das interfaces depois do docker stop/start. Como os timers são simétricos, o tempo é o mesmo, e o script passou a resolver os nomes das interfaces antes de injetar a falha.

> [chave] O que domina o failover é a forma como a falha é detetada, não o BGP: com sinalização 0,14 s, em silêncio cerca de 193 s, com BFD 0,99 s.

### Experiência 3.3 · netem e política BGP

- Calibração do netem entre zonas: 0,428 / 30,884 / 60,676 / 100,658 ms para os alvos 0/30/60/100 (erro abaixo de 1 ms).
- Com 100 ms no enlace ISP-A–Edge-A, o client-a continua na zona A, a 100,484 ms, apesar de a zona B estar a cerca de 0,2 ms. É a prova de que o BGP não otimiza latência.
- Para desviar o tráfego foi precisa política: `local-preference 200` no ISP-A (para a entrada do tier-1) leva a 0,227 ms, e `as-path prepending` 3× no Edge-A (AS_PATH com comprimento 4 contra 3) leva a 0,211 ms. Os ROUTE-REFRESH (tipo 5) aparecem na Cap03-03.

> [defesa] «O BGP escolhe a zona mais rápida?» Não. A latência não entra no processo de decisão, e a 3.3 prova-o: 100,484 ms em A com a zona B a 0,2 ms.

### Experiência 3.4 · Falha da aplicação e health check

- Sem health check, a aplicação devolve 503 e o router continua a anunciar: blackhole aplicacional, o cliente recebe 503 para sempre.
- Com `healthcheck_bgp.sh`, o failover A→B demora 4,72 s em média (4,70 / 4,42 / 5,03) e a recuperação 2,50 s.
- Porquê 4,72 s: cada ciclo dura 1 s de sleep mais cerca de 0,5 s de sondagem (docker exec e HTTP). Três ciclos dão cerca de 4,5 s, mais o vtysh e os 0,14 s de convergência. A recuperação são 2 ciclos mais o re-anúncio.

## 4. Camada 2 · Edge da CDN (Rodrigo)

### Conceitos

**CDN e reverse proxy.** Pontos de presença perto do utilizador, que terminam o TCP/TLS, servem o estático da memória e passam só o dinâmico à origem. O edge tem três papéis: reduzir a latência e descarregar a origem (offload), balancear com afinidade de sessão e vigiar a saúde dos nós, sinalizando-a à rede.

**Caching HTTP (RFC 9111).** Uma cache partilhada só guarda respostas a métodos seguros (GET/HEAD), com estado elegível (200) e quando o `Cache-Control` o permite. No contrato:
- `/static/*` leva `Cache-Control: public, max-age=3600` e ETag, e é guardado 1 hora (`X-Cache-Status: HIT`, com cabeçalho `Age`);
- `/api/*` leva `Cache-Control: no-store`: nunca é guardado (`X-Cache-Status: BYPASS`).

**Cookies (RFC 6265) e stickiness.** O HTTP não tem estado; os cookies dão-lhe estado. O HAProxy insere `SERVERID` (`cookie SERVERID insert indirect nocache httponly`). O modo indirect remove-o antes de entregar o pedido ao backend, por isso a app nem sabe que existe.

**Redispatch e health checks.** `option httpchk` com `GET /health` a cada 2 s (`inter 2s fall 2 rise 2`). Se o nó do SERVERID morrer, `option redispatch 1` reencaminha logo o pedido para outro nó e reemite `Set-Cookie: SERVERID=<novo>`. O SESSIONID não muda.

**/health do edge.** O próprio HAProxy responde: 200 se houver pelo menos um nó saudável (`nbsrv(bk_app) ge 1`), 503 se não houver nenhum. É este o sinal que o health check BGP da camada 1 lê.

**Porquê HAProxy e não NGINX nem ATS.** Na versão open-source, só o HAProxy tem nativamente as três coisas do contrato: cache com X-Cache-Status, sticky cookie com redispatch e health checks ativos com resposta condicional. No NGINX, o sticky cookie e os health checks ativos só existem no NGINX Plus (pago); o ATS precisaria de plugins. A limitação do HAProxy é que a cache é só em RAM.

**Três pormenores da configuração.**
1. `cache-store` corre antes de `http-after-response set-header X-Cache-Status`, para não guardar "MISS" dentro do objeto. HIT é quando nenhum servidor foi contactado (`srv_id` nulo) e o estado é 200; a condição do 200 evita um falso HIT nas respostas 503.
2. `http-after-response` aplica-se também às respostas geradas pelo próprio proxy (/health, HIT, 503). Por isso `X-Edge-Node` aparece em todas.
3. `timeout connect 1s` com `redispatch 1`: com 3 s e `retries 2` esperava-se cerca de 6 s quando um contentor desaparecia sem enviar RST. Com 1 s, o tempo baixou para cerca de 1 s.

### Experiência 4.1 · Cache HIT contra MISS

Ficheiro de 100 KiB, 200 pedidos × 5 repetições, concorrência 4.

| Métrica | MISS | HIT |
|---|---|---|
| Latência média | 7,06 ms | 5,11 ms (−27,6%) |
| p95 | 17,06 ms | 14,22 ms |
| Débito | 550,90 req/s | 762,34 req/s (+38,4%) |
| Pedidos aos backends | 200 (100/100, round-robin) | 0 (offload de 100%) |

Mesmo sem atraso entre o proxy e a origem há ganho. Numa CDN real, com a origem a dezenas de ms, o ganho é muito maior: compara com os 84 ms de um pedido HTTP na Azure.

> [chave] Em HIT a origem recebe zero pedidos: o valor da cache não é só a latência, é o offload.

### Experiência 4.2 · Stickiness, failover de um nó e queda total

- Fase estável: 60/60 pedidos no mesmo nó (app-a2), 8,65 ms, BYPASS e no-store.
- `docker stop app-a2`: 0 erros em 60 pedidos, SERVERID passou para app-a1, latência média de 59,11 ms (explicação na secção 9).
- Queda dos dois nós: `/health` passa a 503 em 4,58 s (2 falhas × 2 s mais a margem) e recupera em 2,39 s.

### Experiência 4.3 · Azure IaaS

- Duas VMs Ubuntu 24.04 (Standard_B2ats_v2): Madrid (spaincentral) e Varsóvia (polandcentral), a cerca de 2290 km. A conta de estudante só permitia 5 regiões europeias.
- RTT ICMP de 42,39 ms (jitter 0,77 ms, 0% de perda); handshake TCP de 41,99 ms; TTFB HTTP de 84,01 ms, ou seja, 2 × RTT (um RTT para o handshake e outro para o GET e a resposta).
- O NSG só permitia ICMP e 80/tcp vindos da outra VM, e o grupo de recursos foi apagado no fim (`az group delete`).
- Conclusão: os patamares do netem (30–60 ms intra-Europa, 100 ms intercontinental) são realistas.

## 5. Camada 3 · Aplicação e estado distribuído (Gonçalo)

Esta é a tua camada: aqui tens de dominar tudo, incluindo as escolhas e as limitações.

### Conceitos

**Replicação síncrona e assíncrona.** Na síncrona, o primário só confirma depois de a réplica ter recebido a escrita: é durável, mas paga a latência. Na assíncrona, confirma logo e propaga depois: é rápida, mas pode perder escritas e a réplica fica atrasada.

**CAP (Brewer 2000, Gilbert e Lynch 2002).** Consistência (linearizabilidade: as leituras veem a última escrita), disponibilidade (todo o pedido a um nó vivo recebe resposta) e tolerância a partições. Como as partições acontecem, a escolha real é: durante uma partição, ou o lado minoritário deixa de escrever (CP), ou continua e arrisca divergência (AP).

**PACELC (Abadi 2012).** Se houver Partição, escolhe-se entre A e C; Else (sem partição), escolhe-se entre Latência e Consistência. A segunda metade é a que pesa no dia a dia, porque toda a escrita que precisa de confirmação de outra zona paga pelo menos um RTT. CockroachDB é PC/EC; Redis com replicação assíncrona é PA/EL.

**Redis e Sentinel.** O primário aplica, responde e só depois propaga. O Sentinel vigia o primário e, se um número de sentinelas igual ou superior ao quórum o considerar em baixo durante `down-after-milliseconds`, uma sentinela eleita promove uma réplica. Numa partição, o primário antigo continua a aceitar escritas do seu lado; quando a rede volta, é despromovido e descarta essas escritas (split-brain). `min-replicas-to-write` e `min-replicas-max-lag` reduziriam isto, mas não foram ativados de propósito, para observar o comportamento por omissão.

**Raft.** Um líder recebe a escrita, acrescenta-a ao seu registo e envia-a aos seguidores. A escrita fica confirmada quando está numa maioria. Com 3 réplicas a maioria é 2: tolera-se a falha de 1 nó e, com apenas 1 nó vivo, as escritas são recusadas.

**CockroachDB e leaseholder.** Os dados estão divididos em ranges e cada range é um grupo Raft. O leaseholder é o nó que detém a concessão do range e coordena as suas leituras e escritas (normalmente coincide com o líder Raft). Uma escrita feita numa zona sem o leaseholder tem de atravessar a rede até ao coordenador, e este tem depois de obter a maioria. A localização controla-se com `lease_preferences`.

**Galera.** Também foi considerado (replicação síncrona por certificação), mas com dois locais comporta-se numa partição como o CockroachDB e não acrescentava um terceiro ponto de comparação. Está justificado em `app/ESCOLHA_BD.md`.

### A aplicação

- FastAPI servida pelo uvicorn na porta 8000, em `app/service/`. Não tem estado em memória: a sessão é o cookie `SESSIONID` (HttpOnly, SameSite=Lax) e o carrinho está na BD. Por isso qualquer nó de qualquer zona serve qualquer cliente.
- Cabeçalhos em todas as respostas: `X-App-Node`, `X-Zone` e `Server-Timing: app;dur=...`. As respostas `/api` levam `no-store` e as `/static` levam `public, max-age=3600`.
- `GET /health` responde 200 se a BD responde e 503 se não. Se a BD falhar a meio de um pedido, a app responde 503 `{"error":"state_backend_unavailable"}` em vez de ficar pendurada.
- Interface `Store` com duas implementações, escolhidas pela variável `STATE_BACKEND`:
  - `RedisStore` guarda cada carrinho num hash com TTL e descobre o primário pelas sentinelas;
  - `CockroachStore` usa as tabelas `sessions` e `cart_items` (chave primária sessão+artigo), `INSERT ... ON CONFLICT DO UPDATE` e repete a transação em caso de conflito de serialização.
- `statement_timeout` de 2 s em cada ligação ao CockroachDB: sem ele, um pedido num nó sem quórum ficava à espera para sempre; com ele, a app responde 503 em cerca de 2 s.

### Topologia da camada (fase isolada)

| Função | Zona A | Zona B |
|---|---|---|
| Aplicação | app-a1, app-a2 | app-b1, app-b2 |
| CockroachDB v24.3.5 | db-a1 | db-b1, db-b2 (maioria) |
| Redis 7.4 | redis-a1 (primário) | redis-b1 (réplica) |
| Sentinel (quórum 2, down-after 5000 ms) | sentinel-a1 | sentinel-b1, sentinel-b2 |
| Ligação entre zonas | contentor wan com tc netem (só na fase isolada) | |

**Porquê a assimetria.** Com dois locais não há forma de pôr três réplicas que tolere a perda de qualquer um: uma zona tem de ficar com a maioria. Escolheu-se a zona B, tanto para o CockroachDB como para as sentinelas. Consequência: a perda da zona A é tolerada, a perda da zona B não é (no CockroachDB). A solução real seria um terceiro local (ou um árbitro).

**Porquê fixar o leaseholder em B (`lease_preferences='[[+region=zona-b]]'`).** Por três razões:
1. Na primeira série da 5.1, sem preferência, o CockroachDB moveu o leaseholder para perto da origem das escritas a meio da série (a 100 ms, as repetições 1–6 comportavam-se como lease em B e a partir da 8 como lease em A), o que torna a medição irreprodutível.
2. Com o lease em B, a coordenação e o quórum ficam no mesmo sítio e a zona B escreve sem atravessar a rede.
3. Na integração, poupa cerca de 5 s de interrupção quando a zona A fica isolada (secção 6).

### Hipóteses formuladas antes das experiências

- H1: no Redis, a zona B vê a escrita cerca de meio RTT depois e a latência de escrita não muda; no CockroachDB, a escrita é visível logo, mas a latência de escrita cresce com o RTT. Confirmada, com uma nuance.
- H2: matar o primário Redis perde escritas; o CockroachDB não perde. Refutada tal como estava formulada: a perda veio da partição, não da queda.
- H3: numa partição, o lado minoritário do CockroachDB fica sem escritas e o Redis continua nos dois lados, com divergência. Confirmada.

### Calibração do netem (camada 3)

0,087 / 30,178 / 60,282 / 100,168 ms para 0/30/60/100 (erro abaixo de 0,3 ms). Com jitter de 5 ms e 1% de perda a média mantém-se (59,301 ms), mas o desvio sobe para 7,714 ms; essas condições não foram usadas, para isolar o efeito do RTT.

### Experiência 5.1 · Atraso de replicação (escrita em A, leitura em B)

POST em app-a1 e, logo após a confirmação, leituras repetidas em app-b1 até a escrita aparecer. Mediana de 30 repetições; valores em ms, no formato visibilidade em B / latência de escrita.

| Variante | RTT 0 | RTT 30 | RTT 60 | RTT 100 |
|---|---|---|---|---|
| Redis | 1,4 / 2,2 | 15,2 / 2,0 | 30,264 / 1,9 | 50,3 / 1,9 |
| CRDB lease em B | 2,7 / 9,1 | 2,9 / 130,4 | 2,8 / 250,4 | 3,0 / 411,1 |
| CRDB lease em A | 2,9 / 7,5 | 33,9 / 68,4 | 63,9 / 128,1 | 104,0 / 208,0 |

Como ler:
- Redis: a escrita custa cerca de 2 ms em qualquer RTT, porque o primário está em A e responde antes de replicar. A zona B vê a escrita cerca de meio RTT depois (o tempo de ida). Durante essa janela as leituras em B devolvem um carrinho desatualizado: a 60 ms foram precisas 22 a 37 leituras até ver a escrita. É a consistência eventual na prática. Na Cap05-01, o HINCRBY chega a redis-a1 a +2874,7 ms e a réplica recebe-o a +2904,9 ms (30 ms depois).
- CockroachDB: visível na zona B logo à primeira leitura em todas as 360 medições. Mas o custo passa para a escrita: com o lease em B, escrever em A custa cerca de 4 RTT; com o lease em A, a escrita em A custa cerca de 2 RTT, mas a leitura em B paga 1 RTT para ir buscar o valor ao leaseholder.

> [defesa] A consistência forte não elimina a distância, só decide quem paga por ela.

### Experiência 5.2 · Latência de escrita em função do RTT

Medida de cada zona, através da aplicação (POST) e diretamente na BD. Mediana em ms, no formato aplicação / BD direta.

| Variante | RTT 0 | RTT 60 | RTT 100 | Idas e voltas (app / BD) |
|---|---|---|---|---|
| Redis, origem A | 2,1 / 0,4 | 2,3 / 0,3 | 2,7 / 0,3 | 0 / 0 |
| Redis, origem B | 2,6 / 0,4 | 63,3 / 60,6 | 103,2 / 100,6 | 1 / 1 |
| CRDB lease B, origem A | 9,9 / 5,6 | 252,736 / 126,2 | 412,2 / 205,4 | 4 / 2 |
| CRDB lease B, origem B | 9,9 / 4,5 | 9,9 / 3,9 | 7,2 / 3,6 | 0 / 0 |
| CRDB lease A, origem A | 7,7 / 4,2 | 129,7 / 64,0 | 209,7 / 104,0 | 2 / 1 |
| CRDB lease A, origem B | 9,3 / 4,6 | 314,4 / 187,0 | 512,891 / 305,7 | 5 / 3 |

Dividindo o acréscimo de latência pelo RTT obtêm-se números inteiros quase exatos: o RTT domina completamente e o processamento local fica abaixo de 10 ms.

Há duas fontes de idas e voltas entre zonas:
- os pedidos do nó de entrada (o nó CRDB da zona de origem) ao leaseholder, quando este está na outra zona;
- o consenso Raft, quando a maioria não está na zona do leaseholder (a maioria está sempre em B).

| Combinação | Pedidos ao leaseholder cruzam a rede? | Consenso cruza a rede? | BD direta |
|---|---|---|---|
| lease B, origem B | não | não | 0 RTT |
| lease A, origem A | não | sim (maioria em B) | 1 RTT |
| lease B, origem A | sim | não | 2 RTT |
| lease A, origem B | sim | sim | 3 RTT |

Através da aplicação os valores são maiores porque cada POST é uma transação explícita (inserção, leitura do carrinho atualizado e commit), e cada passo é um pedido separado ao leaseholder. A soma nem sempre é exata (no último caso dá 5 e não mais) porque o CockroachDB sobrepõe a replicação com os pedidos seguintes da transação. A Cap05-02 confirma 4, 0, 2 e 5 trocas por escrita: com lease B e origem A, as trocas começam a +32,2, +93,4, +155,3 e +217,3 ms, separadas de um RTT. Com lease B e origem B só aparece depois uma mensagem assíncrona de cerca de 887 B (replicação Raft para o seguidor em A), que não atrasa a resposta.

> [chave] Conclusão PACELC: esta tabela é o "E". Sem falhas, a consistência forte custa entre 2 e 5 RTT por escrita feita fora da zona favorecida; o Redis custa no máximo 1 RTT. O edge deveria mandar as escritas para a zona do leaseholder.

### Experiência 5.3 · Queda de zona e partição (CAP na prática)

RTT de 60 ms, com dois escritores (um por zona) a fazer um POST a cada 50 ms durante 60 s (timeout de 3 s por pedido). A falha é injetada aos 10 s e reposta cerca de 30 s depois. Partição = desligar a interface do wan virada para a zona A. Três corridas válidas por combinação.

| BD | Falha | Escritor A | Escritor B | Escritas perdidas |
|---|---|---|---|---|
| Redis | queda zona A | 33,0–33,5 s | 6,1–7,3 s | 0 |
| Redis | queda zona B | 0 | 35,5–36,6 s | 0 |
| Redis | partição | 0 | 7,0–7,1 s | 821–829 (escritor A) |
| CRDB lease B | queda zona A | 38,6–38,8 s | 0 | 0 |
| CRDB lease B | queda zona B | 38,0–40,3 s | 36,0–40,0 s | 0 |
| CRDB lease B | partição | 32,3–32,5 s | 0 | 0 |

Como ler (o que interessa é o escritor da zona que sobrevive):
- O escritor da zona que caiu fica 33–40 s parado: é a duração da falha (cerca de 30 s) mais o arranque dos contentores. Isto acontece sem o failover das outras camadas; na integração, o anycast resolve esse caso.
- Redis, queda da zona A: o escritor B espera 6–7 s, o tempo do Sentinel (5 s de down-after, mais a eleição e a promoção de redis-b1).
- Redis, queda da zona B: o escritor A nunca falha, porque o primário está em A.
- CRDB, queda da zona A: o escritor B nunca falha, porque B tem a maioria e o leaseholder.
- CRDB, queda da zona B: o db-a1 sozinho não tem quórum e recusa escritas até B voltar. É o custo de concentrar a maioria em B.
- Partição, CRDB: o lado A (minoritário) recebe 503 ao fim dos 2 s do statement_timeout e fica 32,3–32,5 s sem escrever. Não se perde nada. É o comportamento CP.
- Partição, Redis: o lado A nunca deixa de escrever. As sentinelas de B (2 de 3, o quórum) promovem redis-b1 em cerca de 7 s e passa a haver dois primários (split-brain). Quando a rede volta, redis-a1 é reconfigurado como réplica e descarta tudo: 827, 829 e 821 escritas confirmadas perdidas (97,9% a 99,0% das confirmadas ao escritor A na partição). Dessas, 216 a 225 foram confirmadas já depois de a rede voltar, porque o primário antigo só foi despromovido 10,8–11,2 s após a reposição.
- A sequência na Cap05-03 (instantes desde o início da captura):
  - +12,2 s: começa a partição;
  - +18,4 s: sentinel-b1 envia a redis-b1 `MULTI`, `SLAVEOF NO ONE`, `CONFIG REWRITE` e `CLIENT KILL` (promoção);
  - +42,8 s: a rede é reposta;
  - +53,9 s: sentinel-a1 envia `SLAVEOF 172.16.2.35 6379` a redis-a1;
  - +54,1 s: redis-a1 tenta `PSYNC`, recebe `FULLRESYNC` e perde o histórico.
- Porque é que a H2 foi refutada: matar o primário não perdeu nada, porque a 60 ms o atraso de replicação (cerca de 30 ms) é menor do que o intervalo entre escritas (50 ms). A perda veio do split-brain e foi três ordens de grandeza maior do que a janela de replicação faria esperar.
- Débito: com o CRDB, o escritor A fez só cerca de 100 escritas em 60 s (cerca de 250 ms cada, 4 RTT) contra cerca de 1200 do escritor B. O lado sem o leaseholder fica disponível, mas lento.

> [atencao] A H2 foi refutada: matar o primário Redis não perdeu escritas. A perda veio da partição (split-brain). Não troques os dois casos na defesa.

> [chave] Decisão: para um carrinho de compras, perder escritas confirmadas é inaceitável. A integração usa o CockroachDB, com a maioria e o leaseholder em B.

### Validade e limitações da camada 3

- Em 5 de 23 corridas da 5.3, o Docker Desktop bloqueou (num caso, a reposição só aconteceu a +909,7 s). Essas corridas ficaram marcadas como `5.3-invalida`, foram repetidas e os dados brutos foram mantidos em `logs/goncalo/exp53/`. Uma corrida só é válida se a reposição ocorrer entre +29 e +35 s e cada escritor cobrir pelo menos 58 s.
- Algumas escritas foram aplicadas sem o cliente receber confirmação (o pedido expirou). Não contam como perdidas, mas mostram que repetir pedidos exige operações idempotentes.
- As duas zonas estão no mesmo anfitrião (não há falhas de hardware independentes); o atraso é fixo e sem perda; há 3 corridas por combinação (chega para mostrar o comportamento, não para estimar distribuições); as configurações são as por omissão, exceto a preferência de lease.

### Reprodução (comandos principais)

```
scripts/app/zonas.sh up          # 13 contentores, rotas, init do cluster, lease em B
scripts/app/zonas.sh estado
python scripts/app/smoke_test.py http://localhost:8011 http://localhost:8021
scripts/app/netem.sh set 60      # RTT 60 ms (30 ms por sentido)
sh scripts/app/exp51.sh medir | lease zona-b | captura | resumo
sh scripts/app/exp52.sh medir | captura | analisar -v | resumo
sh scripts/app/exp53.sh medir 3
STATE_BACKEND=redis scripts/app/zonas.sh up   # trocar para Redis
```

Para ver HTTP na porta 8000 no Wireshark: Decode As… HTTP. As "retransmissões" que aparecem são cópias do mesmo segmento capturado nas duas bridges; filtra por `frame.interface_id`.

## 6. Integração · Experiência 6.1

### Montagem

- Ficheiros `docker-compose.integrado.yml` de `gns3/`, `edge/` e `app/`, sobre as LANs partilhadas `grp04-zona-a` e `grp04-zona-b`. Os stubs e o router wan desapareceram.
- A replicação Raft atravessa os cinco routers e o netem de 60 ms no tier-1 (6 saltos e 60,366 ms de app-a1 a db-b1).
- O HAProxy ficou com `timeout check 3s`, acima do statement_timeout de 2 s.
- O mesmo conjunto correu na VM 106100 do Proxmox VE do DEIS (4 vCPU, 6 GiB): 12 PASS, 0 FAIL.

### Resultados

| Falha | Rep. | Interrupção | Pedidos falhados | Estado | Destino |
|---|---|---|---|---|---|
| Enlace silencioso + BFD | 1 | 8,69 s | 9 | Preservado | edge-b / app-b1 |
| Enlace silencioso + BFD | 2 | 1,64 s | 1 | Preservado | edge-b / app-b2 |
| Enlace silencioso + BFD | 3 | 1,64 s | 1 | Preservado | edge-b / app-b1 |
| Paragem app-a1/a2 + health check | 1 | 11,41 s | 14 | Preservado | edge-b / app-b2 |

### Como explicar cada número

> [chave] A interrupção vista pelo utilizador é a soma dos tempos de deteção de cada camada, mais o tempo que a base de dados demora a servir o range do carrinho.

**1,64 s:** o BFD deteta em cerca de 0,9 s; soma-se o RTT de 60 ms, a nova ligação TCP à zona B e o intervalo de sondagem do cliente. Falha 1 pedido.

**11,41 s:** é a cadeia em cascata. O HAProxy precisa de cerca de 4,6 s para marcar os dois nós em baixo (inter 2s, fall 2) e pôr o /health a 503; o healthcheck_bgp.sh precisa de cerca de 4,7 s (3 falhas) para retirar o prefixo; o resto é margem de ciclo. A BD não é afetada (os 3 nós continuam vivos), logo a camada de estado não acrescenta nada.

**8,69 s (repetição 1):** a rede desviou o cliente para B em cerca de 1,9 s. O resto, cerca de 6,5 s, foi tempo à espera da base de dados. Sequência na Cap06-03, no app-b1:
1. 2,318 s: chega o primeiro GET /api/cart desviado, com o SESSIONID original;
2. 2,322 s: SELECT ao db-b1, sem resposta. Mais dois pedidos (3,97 e 5,75 s) também ficam sem resposta, embora um `SELECT 1` noutra ligação ao mesmo db-b1 responda em cerca de 1 ms: o nó está vivo, mas o range do carrinho está bloqueado;
3. 8,872 s: chegam três erros de statement timeout ao mesmo tempo (às consultas de 2,32, 3,97 e 5,75 s); a app responde 503 com Server-Timing de 6583, 4944 e 3151 ms;
4. 9,042 s: o quarto SELECT devolve as duas linhas; a app responde 200 com o carrinho intacto;
5. 9,54 s: o pedido seguinte já demora cerca de 4 ms.

Explicação: o leaseholder do range do carrinho estava no db-a1, que tinha ficado isolado. Os nós de B só podem assumir a concessão depois de ela expirar, e até lá esse range não serve leituras nem escritas.

**Verificação do leaseholder** (`exp=6.1-diag`, no ambiente do Gonçalo, 2 repetições por caso):

| Leaseholder do carrinho | Interrupção | Falhados | Server-Timing da 1.ª resposta 200 |
|---|---|---|---|
| Zona B | 2,16 s / 2,12 s | 1 | cerca de 8 ms |
| Zona A (db-a1) | 7,08 s / 6,83 s | 6 | 247 / 98 ms |

Com o leaseholder em B, a interrupção é só a da rede. Com o leaseholder em A, sobe cerca de 5 s, a mesma ordem de grandeza da repetição 1. Depois da falha, a concessão passou para db-b2 e lá ficou, o que explica que as repetições 2 e 3 já não mostrassem o atraso. Não ficou registado se a preferência de lease estava aplicada no ensaio integrado; mesmo com ela aplicada, o CRDB pode demorar a cumpri-la.

**Observação sobre o statement_timeout.** Na 5.3 fazia a app responder 503 em cerca de 2 s. Aqui não limitou a espera: as consultas só foram canceladas aos 8,87 s. Um timeout ao nível do pedido HTTP daria 503 mais cedo ao edge (o carrinho continuaria indisponível até à transferência da concessão, mas o sinal chegaria mais depressa).

### O que se vê na edge (Cap06-02, no edge-b)

- Antes do desvio, o edge-b só faz health checks a app-b1 e app-b2 (200 OK, 3,7–6,6 ms).
- Aos 3,36 s chega o pedido desviado com `Cookie: SESSIONID=47c88f67...; SERVERID=app-a2`. Como app-a2 não existe na zona B, o HAProxy ignora-o, remove o SERVERID (modo indirect) e entrega só o SESSIONID a app-b1.
- Quando a BD estabiliza (10,59 s), responde 200 com `X-Edge-Node: edge-b`, `X-App-Node: app-b1`, `X-Zone: B` e `BYPASS`, e reemite `Set-Cookie: SERVERID=app-b1`. Os pedidos seguintes ficam em app-b1, sem novo Set-Cookie.

### O carrinho preservado (Cap06-03)

```
{"session_id":"47c88f67404a4952aa219c36ea5d0728",
 "items":[{"item":"router-frr","qty":1},{"item":"switch-l3","qty":2}]}
```

O app-b1 nunca tinha visto aquela sessão: limitou-se a lê-la do CockroachDB, falando só com o db-b1 local (238 tramas na porta 26257). Quem garante que o valor é o mais recente é o Raft e o leaseholder, não a aplicação. A falha do enlace é, para a BD, uma partição; como a maioria está em B, o lado que fica com o tráfego é o lado com quórum, e nenhuma escrita confirmada se perde.

### Limitações da integração

- A Cap06-03 cobre só a repetição 1.
- O diagnóstico do leaseholder foi feito noutro computador, com o mesmo código, e com 2 repetições por caso.
- As três linhas por repetição em `logs/integracao/MEDICOES.csv` (rede, edge, app) são a mesma medição feita do lado do cliente, não três medições independentes.
- A perda da zona B deixaria a zona A sem quórum.

## 7. Metodologia, organização e ferramentas

### Fases

| Fase | O que se fez |
|---|---|
| 0 · Organização | Plano de trabalho, contrato de interfaces, branches (guilherme, rodrigo, goncalo), regras de commit e de logs |
| 1 · Desenvolvimento isolado | Cada um constrói a sua camada com stubs no lugar das outras; o Gonçalo testou a app diretamente com curl, sem proxy nem BGP |
| 2 · Experiências isoladas | Exp. 3.x, 4.x e 5.x com capturas e MEDICOES.csv; escrita dos capítulos 3, 4 e 5 |
| 3 · Integração | Ficheiros integrados, Exp. 6.1 em conjunto (Cap06-01 rede, Cap06-02 edge, Cap06-03 app), capítulo 6 por secções |
| 4 · Fecho | Introdução e Proposta (Rodrigo), Resumo, Abstract e Conclusão (Gonçalo), Anexos e entrega (Guilherme), revisão cruzada |

Revisão cruzada: o Guilherme reviu o capítulo 4, o Rodrigo o capítulo 5 e o Gonçalo o capítulo 3. Foi esta revisão que encontrou a falha unidirecional da 3.2.

### Rastreabilidade

- Todas as medições estão em `logs/<membro>/MEDICOES.csv`, com data, variante e observações. As corridas inválidas ficam marcadas, não se apagam.
- Todas as experiências têm captura com o nome `DD-2627-Proj-Grp04-CapXX-NN.pcapng` (Cap03 rede, Cap04 edge, Cap05 app, Cap06 integração).
- `WORKLOG.md` e `REGISTO_IA.md` por membro. O uso de IA está declarado na Introdução do relatório, com tabela por elemento.
- Problemas de ambiente encontrados na integração: fins de linha CRLF que impediam o arranque dos routers num dos computadores.

### Porquê Docker Compose e não GNS3

Mais de 20 nós num portátil, arranque leve, reprodutibilidade total em Git, capturas tcpdump nos namespaces de rede e integração direta com as camadas 2 e 3, que já eram contentores. Usou-se a mesma imagem FRR 10.3.1 prevista para o GNS3. A portabilidade foi provada no Proxmox VE do DEIS.

## 8. Cartão de números

| Tema | Número |
|---|---|
| Convergência com sinalização (no network / docker stop) | 0,14 s, 0 pacotes |
| Falha silenciosa, timers 60/180 | cerca de 193 s, 1933 pacotes |
| Falha silenciosa, timers 3/9 | 11,17 s, 106,7 pacotes |
| Falha silenciosa, BFD 300 ms × 3 | 0,99 s, 9 pacotes |
| BGP ignora latência | 100,484 ms em A; com política, cerca de 0,2 ms em B |
| Health check BGP | failover 4,72 s, recuperação 2,50 s |
| Cache MISS → HIT | 7,06 → 5,11 ms; 550,90 → 762,34 req/s; 0 pedidos à origem |
| Stickiness | 100% no mesmo nó; failover sem erros; 59,11 ms de média |
| /health do edge | 503 em 4,58 s; recuperação em 2,39 s |
| Azure Madrid–Varsóvia | RTT 42,39 ms; TTFB 84,01 ms = 2 × RTT |
| Redis a 60 ms | escrita cerca de 2 ms; visível em B 30,264 ms depois |
| CRDB lease B, escrita em A, 60 ms | 252,736 ms (4 RTT) |
| CRDB lease B, escrita em B | abaixo de 10 ms em qualquer RTT |
| Pior caso CRDB (lease A, escrita B, 100 ms) | 512,891 ms (5 RTT) |
| Redis, partição | 821–829 escritas confirmadas perdidas (97,9–99,0%) |
| CRDB, partição | 32,3–32,5 s sem escritas no lado A, 0 perdidas |
| Sentinel promove réplica | cerca de 6–7 s (down-after de 5 s) |
| 6.1 enlace + BFD | 1,64 s, 1 pedido falhado (repetições 2 e 3) |
| 6.1 repetição 1 | 8,69 s (cerca de 1,9 s rede + cerca de 6,5 s BD) |
| 6.1 falha das apps | 11,41 s, 14 falhados |
| Leaseholder em B / em A | 2,1 s / 6,8–7,1 s de interrupção |
| Carrinho preservado | 4 de 4 |
| PVE | VM 106100, 21 contentores, 12 PASS / 0 FAIL |

## 9. Contas que convém saber fazer

**Porque é que 193 s dão 1933 pacotes?** O ping corre a 10 pacotes/s (`-i 0.1`): cerca de 193,3 s × 10 ≈ 1933. A conta funciona ao contrário para todas as linhas da 3.2: pacotes perdidos ÷ 10 ≈ segundos de interrupção (106,7 pacotes ↔ cerca de 11 s; 9 pacotes ↔ cerca de 0,9 s).

**Porque é que o BFD deteta em cerca de 0,9 s?** Intervalo de 300 ms × multiplicador 3 = 900 ms sem pacotes até declarar a sessão em baixo. A 10 pacotes/s isso dá cerca de 9 pacotes perdidos.

**Porque é que o health check BGP demora 4,72 s?** Cada ciclo dura 1 s + cerca de 0,5 s de sondagem, ou seja, cerca de 1,5 s. Três falhas seguidas são cerca de 4,5 s, a que se somam o vtysh e os 0,14 s de convergência. A recuperação, com 2 sucessos, dá cerca de 2,5 s.

**Porque é que o failover de um nó deu 59,11 ms de média?** O primeiro pedido espera o `timeout connect` de 1 s até ao redispatch, e os outros 19 demoram o normal: (1000 + 19 × 8,65) / 20 ≈ 58,2 ms. Bate com os 59,11 ms medidos.

**Porque é que o /health do edge vai a 503 em 4,58 s?** `inter 2s` com `fall 2` exige duas sondas falhadas, cerca de 4 s, mais o tempo até à primeira sonda depois da paragem.

**Porque é que o TTFB na Azure é 2 × RTT?** Um RTT para o handshake TCP (SYN, SYN-ACK) e outro para o GET e a primeira linha da resposta: 2 × 42 ≈ 84 ms.

**Porque é que a réplica Redis vê a escrita meio RTT depois?** O primário responde ao cliente localmente e envia o comando à réplica; o comando só tem de fazer o caminho de ida (RTT / 2): a 60 ms, cerca de 30 ms.

**Como se tira o número de RTT de uma escrita?** (latência ao RTT X − latência ao RTT 0) / X. Exemplo, CRDB lease B e origem A pela aplicação: (252,7 − 9,9) / 60 ≈ 4,05, ou seja, 4 RTT.

**Porque é que 1,64 s na integração e 0,99 s na 3.2?** Na 3.2 mede-se o ICMP a 10 pacotes/s. Na 6.1 mede-se HTTP: além do BFD, é preciso abrir uma nova ligação TCP à zona B através de um caminho com 60 ms de RTT, e o cliente sonda com intervalo e timeout próprios.

**Porque é que 11,41 s?** Cerca de 4,6 s (HAProxy) + cerca de 4,7 s (health check BGP) + margem de ciclo e convergência.

**Quantas escritas faz o escritor A do CRDB na partição?** Cada escrita a partir de A custa cerca de 250 ms (4 RTT) e o escritor espera pela resposta, logo faz cerca de 4 escritas/s. Dos 60 s, cerca de 32 s ficam sem escritas, restam cerca de 28 s × 4 ≈ 112 escritas, exatamente os 111–112 medidos. O escritor B escreve a cada 50 ms: 60 s × 20 = 1200.

## 10. Perguntas prováveis da defesa (com resposta)

### Gerais e arquitetura

P: Qual é o objetivo do projeto, numa frase?

Mostrar e medir como um serviço web com estado continua disponível e rápido quando está replicado em duas zonas e uma falha, atribuindo cada parcela da interrupção à camada responsável.

P: Porque é que dividiram em três camadas e como garantiram que encaixavam?

Porque cada camada resolve um problema diferente (chegar à zona, escolher o servidor e servir o estático, guardar o estado) e porque nos permitiu trabalhar em paralelo. O contrato de interfaces fixou IPs, portas, API e cabeçalhos na Fase 0; cada um usou stubs. Na integração só foram precisos ficheiros de arranque integrados, sem alterar a lógica.

P: Porque é que as LANs também são anunciadas em unicast?

Para a replicação da base de dados entre zonas passar pelos routers e pelo netem do tier-1. Assim a latência emulada afeta a BD como afetaria num cenário real.

P: Qual é a diferença entre SESSIONID e SERVERID?

O SESSIONID é da aplicação: identifica a sessão, cujo carrinho está na BD. O SERVERID é do HAProxy: prende o cliente a um nó dentro da zona. No failover, o SERVERID da zona A é ignorado pelo edge-b e substituído; o SESSIONID mantém-se e é ele que recupera o carrinho.

### Rede

P: Porque é que o BGP usa TCP?

Precisa de entrega fiável e ordenada de tabelas grandes; o TCP dá isso sem retransmissão própria. A contrapartida é que uma falha silenciosa só é detetada pelo Hold Timer.

P: O BGP muda sozinho para a zona mais rápida?

Não. O processo de decisão não inclui latência. Na 3.3, com 100 ms em A, o cliente ficou em A (100,484 ms) até aplicarmos local-preference 200 ou as-path prepending.

P: Qual é a diferença entre local-preference e AS-path prepending?

Local-preference é um atributo local ao AS, que influencia a saída: o ISP-A prefere o caminho via tier-1. Prepending repete o próprio ASN no anúncio, tornando o caminho mais longo para quem o recebe; influencia a entrada a partir de fora. Ambos desviaram o tráfego para B.

P: Porque é que o BFD é necessário se já há timers BGP?

Os timers baixos (3/9 s) ainda dão 11 s e pesam no plano de controlo. O BFD é leve, corre no plano de dados e deteta em cerca de 0,9 s: 0,99 s e 9 pacotes contra 193 s e 1933 pacotes.

P: E se a aplicação morrer mas o router continuar vivo?

O BGP não vê nada e continua a anunciar: os clientes recebem 503 (blackhole aplicacional). Daí o health check, que lê o /health do edge e retira o prefixo (4,72 s na 3.4).

P: O que acontece a uma ligação TCP quando a rota anycast muda?

Os pacotes chegam a um edge que não conhece o socket e a ligação leva RST (RFC 7094). O cliente abre uma nova ligação; como a app não tem estado local, a sessão continua.

### Edge

P: Porquê HAProxy?

É o único open-source com cache (X-Cache-Status), sticky cookie com redispatch e health checks ativos com /health condicional nativos. No NGINX, sticky e health checks ativos são do NGINX Plus. Limitação: cache só em RAM.

P: Como sabe o HAProxy se foi HIT ou MISS?

Se nenhum servidor foi contactado (`srv_id` nulo) e o estado é 200, foi HIT; se houve servidor, foi MISS. O cabeçalho é posto depois do cache-store, para não ficar gravado no objeto.

P: Porque é que a latência média subiu para 59 ms no failover de nó, se não houve erros?

Só o primeiro pedido esperou o timeout connect de 1 s antes do redispatch; os 19 seguintes foram normais. A média dá cerca de 58 ms.

P: Para que serviu a Azure?

Para medir um RTT real entre regiões (42,39 ms Madrid–Varsóvia) e validar que os patamares emulados (30–60 ms) são realistas. Também mostrou que o TTFB é 2 × RTT.

### Aplicação e estado (a tua parte: espera mais perguntas aqui)

P: O que quer dizer a aplicação ser stateless?

Não guarda nada em memória entre pedidos. A sessão é identificada pelo SESSIONID e o carrinho está na BD distribuída. Por isso qualquer nó de qualquer zona serve qualquer cliente, e o failover não precisa de transferir estado entre aplicações.

P: Explica o CAP e o PACELC com os vossos resultados.

CAP: numa partição escolhe-se entre C e A. Na 5.3, o CockroachDB escolheu C (o lado A ficou 32 s sem escrever e não perdeu nada) e o Redis escolheu A (os dois lados escreveram e perderam-se 821–829 escritas). PACELC acrescenta o caso sem partição: escolhe-se entre latência e consistência. Na 5.2, o Redis escreve em cerca de 2 ms mas a outra zona vê a escrita meio RTT depois; o CockroachDB é imediatamente consistente, mas paga 0 a 5 RTT por escrita.

P: O que é o leaseholder e porque é tão importante?

É o nó que detém a concessão de um range e coordena as suas leituras e escritas. Uma escrita de outra zona tem de lhe chegar pela WAN, e ele precisa da maioria. Decide a latência de escrita (2 a 5 RTT fora da zona favorecida, Exp. 5.2) e a interrupção no failover: cerca de 5 s a mais quando está na zona isolada (6.1-diag).

P: Porque puseste a maioria e o leaseholder na zona B?

Com dois locais, uma zona tem de ficar com a maioria. Com o leaseholder no mesmo sítio da maioria, as escritas em B não cruzam a WAN (abaixo de 10 ms) e a perda de A é transparente. Fixá-lo também evitou que o CRDB o mudasse a meio das medições, como aconteceu na primeira série da 5.1.

P: Então o que acontece se cair a zona B?

O db-a1 sozinho não tem quórum: a zona A fica sem escritas até B voltar (38–40 s na 5.3). É uma limitação assumida: só um terceiro local (zona ou árbitro) permite tolerar a perda de qualquer zona.

P: Porque é que o Redis perdeu escritas na partição e não quando matei o primário?

Quando o primário morre, a réplica já tinha tudo: o atraso de replicação (cerca de 30 ms) é menor do que o intervalo entre escritas (50 ms). Na partição houve split-brain: o lado A continuou a aceitar escritas no primário antigo, B promoveu outro primário e, na reconciliação, o antigo fez FULLRESYNC e descartou tudo. Por isso a H2 foi refutada tal como estava escrita.

P: Como evitarias a perda no Redis?

Com `min-replicas-to-write` e `min-replicas-max-lag`: o primário recusa escritas quando não vê réplicas atualizadas. O lado A ficaria indisponível, o que aproxima o Redis do comportamento CP. Ficou como trabalho futuro.

P: Para que serve o statement_timeout de 2 s?

Para a aplicação não ficar pendurada quando a BD perde o quórum: responde 503 em cerca de 2 s e o edge e o cliente podem reagir. Na integração vimos que não chega quando o range espera pela transferência da concessão (as consultas só foram canceladas aos 8,87 s); um timeout ao nível do pedido HTTP resolveria isso.

P: Como mediste o atraso de replicação e que viés tem a medida?

Faço o POST em A e, logo após a confirmação, leio em B repetidamente até a escrita aparecer. O atraso vai da confirmação até ao fim da primeira leitura que a contém, por isso é um limite superior (inclui a duração da leitura). Os clientes correm dentro das zonas (contentor .100), para a medida incluir o caminho real pela WAN e não pelo anfitrião.

P: Porque é que as idas e voltas na 5.2 são números inteiros?

Porque o RTT domina totalmente o custo e o processamento local fica abaixo de 10 ms. Cada pedido ao leaseholder noutra zona e cada ronda de consenso que precise de B custam um RTT. A Cap05-02 confirma as trocas espaçadas de um RTT.

P: Porque é que a escrita pela aplicação custa mais RTT do que a escrita direta na BD?

Cada POST é uma transação explícita com inserção, leitura do carrinho atualizado e commit, e cada passo é um pedido ao leaseholder. A escrita direta é um único INSERT em autocommit.

P: Porque não usaram Galera?

Com dois locais comporta-se numa partição como o CockroachDB (CP) e não acrescentava um terceiro ponto de comparação; o Redis dá o contraste AP.

P: Que corridas invalidaste e porquê?

Em 5 de 23 corridas da 5.3, o Docker Desktop bloqueou (escritores pararam antes dos 58 s, reposição muito atrasada). Ficaram marcadas como `5.3-invalida`, foram repetidas e os dados brutos foram mantidos; acrescentei também uma validação automática.

### Integração

P: Porque é que a primeira repetição demorou 8,69 s e as outras 1,64 s?

A rede desviou em cerca de 1,9 s; os restantes cerca de 6,5 s foram a BD à espera da transferência da concessão do range do carrinho, cujo leaseholder estava no db-a1 isolado. Confirmei-o repetindo a falha com o leaseholder em cada zona: 2,1 s com ele em B, 6,8–7,1 s com ele em A. Depois da primeira falha a concessão ficou em db-b2, por isso as repetições 2 e 3 já não mostraram o atraso.

P: Como sabes que o carrinho foi mesmo preservado?

O script compara o session_id e os artigos antes e depois (`estado_preservado=True` nos 4 ensaios). Na Cap06-03, a primeira resposta 200 do app-b1 traz os dois artigos criados em A (router-frr ×1, switch-l3 ×2) com o mesmo SESSIONID.

P: Porque é que a falha das aplicações demora mais (11,41 s) do que a falha do enlace?

Porque a deteção passa por duas camadas em série: o HAProxy precisa de cerca de 4,6 s para pôr o /health a 503 e o health check BGP precisa de cerca de 4,7 s para retirar o prefixo. Na falha do enlace basta o BFD (cerca de 0,9 s).

P: O que mudarias para baixar os 11,41 s?

Reduzir os intervalos de sondagem do HAProxy e do health check BGP, ou ligá-los diretamente (por exemplo, o HAProxy a sinalizar o router sem passar por sondagem periódica), sabendo que intervalos mais curtos aumentam o risco de falsos positivos.

### Crítica e limitações

P: Quais são as principais limitações?

Tudo corre no mesmo anfitrião (não há falhas independentes), o atraso é emulado, fixo e sem perdas, há poucas repetições em alguns ensaios (N=1 nos timers por omissão e na falha aplicacional integrada) e, com duas zonas, a perda da zona B deixa o estado sem escritas.

P: O que fariam a seguir?

Um terceiro local para a maioria; fixar também os leases dos ranges de sistema e um timeout por pedido HTTP; testar o Redis com min-replicas; encurtar a cadeia de deteção; medir a mudança de rota a meio de TCP e ECMP; repetir a integração em IaaS com zonas em regiões reais.

P: Qual foi a coisa mais importante que aprenderam?

Que a integração revela efeitos invisíveis nos testes isolados: o leaseholder decidiu cinco segundos de interrupção, algo que nenhuma camada sozinha mostrava. E que guardar capturas e dados brutos de tudo foi o que permitiu explicar esses casos.

## 11. Glossário

| Termo | Significado |
|---|---|
| AS / ASN | Sistema autónomo (rede sob uma administração) e o seu número; 64512–65534 são privados |
| Anycast | O mesmo prefixo anunciado de vários locais; o BGP leva cada cliente ao mais próximo |
| Catchment | Conjunto de clientes que o BGP envia para uma dada instância anycast |
| Hold Timer | Tempo sem mensagens ao fim do qual a sessão BGP é dada como morta (180 s por omissão) |
| BFD | Protocolo leve de deteção de falhas do plano de dados (UDP 3784) |
| tc netem | Disciplina de fila do Linux que emula atraso, jitter e perda |
| RTT | Tempo de ida e volta |
| Reverse proxy | Servidor que recebe os pedidos em nome dos backends |
| HIT / MISS / BYPASS | Servido da cache / ido à origem / não elegível para cache |
| Stickiness | Manter o cliente no mesmo backend (via cookie SERVERID) |
| Redispatch | Reencaminhar um pedido para outro backend quando o escolhido falha |
| Offload | Carga retirada da origem pela cache |
| CAP / PACELC | Compromissos de sistemas distribuídos com e sem partição |
| Partição | Perda de comunicação entre grupos de nós que continuam vivos |
| Split-brain | Dois nós a agir como primário ao mesmo tempo |
| Quórum / maioria | Número mínimo de nós para decidir (2 de 3) |
| Raft | Algoritmo de consenso com líder e registo replicado |
| Range | Intervalo de chaves no CockroachDB; cada um é um grupo Raft |
| Leaseholder | Nó com a concessão de um range; coordena leituras e escritas |
| Sentinel | Processo que vigia o primário Redis e promove réplicas |
| Consistência eventual | As réplicas convergem, mas uma leitura pode ver um valor antigo |
| Idempotente | Operação que pode ser repetida sem mudar o resultado |
| p95 | Valor abaixo do qual estão 95% das medições |

## 12. Onde está cada coisa no repositório

| Caminho | Conteúdo |
|---|---|
| `docs/CONTRATO_INTERFACES.md` | IPs, portas, API e cabeçalhos |
| `docs/PLANO_TRABALHO.md` | Tarefas por fase e por membro |
| `gns3/` | Topologia FRR (docker-compose.yml e integrado) |
| `edge/haproxy/haproxy.cfg` | Configuração do HAProxy |
| `app/service/` | Aplicação FastAPI e Stores |
| `app/ESCOLHA_BD.md` | Justificação da escolha das BD e hipóteses |
| `scripts/rede/` | `exp31–exp34`, `exp61_integracao.py`, `netem.sh`, `healthcheck_bgp.sh`, `demo_apresentacao.sh` |
| `scripts/edge/` | `test_contrato.sh`, `exp41`, `exp42`, `captura_tshark.ps1` |
| `scripts/app/` | `zonas.sh`, `netem.sh`, `smoke_test.py`, `exp51–exp53`, `analisar_cap52.py`, `integracao_app.sh` |
| `capturas/` | DD-2627-Proj-Grp04-CapXX-NN.pcapng |
| `logs/<membro>/MEDICOES.csv` | Dados brutos de todas as medições |
| `logs/integracao/MEDICOES.csv` | Medições da Exp. 6.1 |
| `relatorio/` | Relatório em LaTeX (Capítulos, Anexos, bibliografia) |
| `apresentacao/` | Apresentação final e guião slide a slide |

## 13. Lista de verificação para o dia da defesa

- Consigo contar a história do projeto em dois minutos (pergunta, três camadas, cenário final, três lições).
- Desenho a topologia com os ASN, o VIP, as LANs e a colocação dos nós da BD.
- Explico SESSIONID contra SERVERID e o que acontece a cada um no failover.
- Explico porque é que o BGP não escolhe por latência e como a 3.3 o prova.
- Justifico 0,14 s, 193 s, 11,17 s e 0,99 s.
- Justifico 4,72 s, 4,58 s, 59,11 ms e 84 ms com contas.
- Explico CAP e PACELC usando as Exp. 5.2 e 5.3.
- Explico o leaseholder e conto as idas e voltas das quatro combinações.
- Conto a sequência do split-brain do Redis na Cap05-03.
- Decomponho 1,64 s, 8,69 s e 11,41 s.
- Sei as limitações e o trabalho futuro sem hesitar.
- Sei a minha parte da apresentação (slides 3, 13, 14, 15, 19 e 21) e quem responde a que perguntas.
