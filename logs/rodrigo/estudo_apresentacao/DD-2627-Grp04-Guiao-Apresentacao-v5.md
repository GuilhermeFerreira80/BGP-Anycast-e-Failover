# Guião da Apresentação v5 — Global CDN (Grupo 04)

DD 2026/27 · ISEC/DEIS · Guilherme Ferreira, Rodrigo Andrade, Gonçalo Fresco · alinhado 100 % com `DD-2627-Grp04-Apresentacao-v5.pptx` (24 diapositivos)

---

## 0. Resumo da divisão (numeração `v5` · 24 diapositivos)

| Orador | Papel / Camada | Diapositivos (`v5`) | Total 100 KiB |
|---|---|---|---|
| **Rodrigo Andrade** | Abertura + Camada 2 (Edge & Azure) + Integração (app) + Demos 1 e 3 | **1, 2, 3, 13, 14, 15, 19 (esq.), 20, 22** | 8,5 + 2 vídeos |
| **Gonçalo Fresco** | Bastidores (estado) + Camada 3 (App & BD) + Integração (`leaseholder`) + Conclusões | **4, 5, 16, 17, 18, 19 (dir.), 23** | 6,5 |
| **Guilherme Ferreira** | Bastidores (zona/problema) + Topologia + Camada 1 (Rede) + Demo 2 | **6, 7, 8, 9, 10, 11, 12, 21** | 8 + 1 vídeo |
| **Todos** | Perguntas e defesa | **24** | 1 |

### O que mudou da `v4` (28 slides) para a `v5` (24 slides)
- **Removidos 4 slides** da `v4`: *O que queremos saber* (antigo 9), *Do enunciado ao laboratório* (antigo 10), *Método* (antigo 12) e a tabela isolada *Exp. 6.1 · Os quatro ensaios* (antigo 22).
- **Corrigido no PowerPoint `v5`:** o Slide 10 (antigo 13) já mostra corretamente **4 sessões eBGP em Established** (em vez de 6).
- **Ordem real dos slides finais na `v5`:** Slide 18 (Exp. 5.3) → **Slide 19** (Exp. 6.1: esq. Rodrigo `11,41 s` / dir. Gonçalo `leaseholder`) → **Slide 20** (Demo 1 · Rodrigo) → **Slide 21** (Demo 2 · Guilherme) → **Slide 22** (Demo 3 · Rodrigo) → **Slide 23** (Conclusões · Gonçalo) → **Slide 24** (Perguntas).
- **Ajustes feitos especificamente para a parte do Rodrigo:**
  1. **Slide 3:** texto alinhado exatamente com as 3 perguntas escritas no slide.
  2. **Slide 14:** retirada a referência a um «gráfico» (o slide `v5` tem cartões com os valores de Exp. 4.1 e 4.2).
  3. **Slide 15:** incluída a 3.ª conclusão do slide (`≈ 2 × RTT` no HTTP, igual às escritas distribuídas) como ponte direta para o Gonçalo.
  4. **Slide 19 (lado esquerdo):** acrescentada uma frase curta de enquadramento da **Integração (Exp. 6.1)**, porque o antigo Slide 22 deixou de existir na `v5`.
  5. **Slide 20 (Demo 1):** corrigida a abertura (na `v5` a Demo 1 aparece *depois* do Slide 19 e não antes) e ajustada a passagem para o Guilherme (Demo 2, Slide 21).
  6. **Slide 22 (Demo 3):** ajustada a sequência logo a seguir à Demo 2 (Guilherme), enquadrando os `7,19 s` mostrados no vídeo face aos `11,41 s` do Slide 19.

---

## 1. Mapa rápido da ordem de apresentação (`v5`)

| Ordem | Slide `v5` | Título / Tema | Orador |
|---:|---|---|---|
| 1 | **1 – 3** | Capa · Compras online · *Mas onde ficou o carrinho?* | **Rodrigo** |
| 2 | **4 – 5** | `SESSIONID` (n.º de encomenda) · Aplicação sem estado local | Gonçalo |
| 3 | **6 – 8** | E se falhar a zona inteira? · 3 camadas · Porque não é trivial | Guilherme |
| 4 | **9** | Topologia (2 zonas, 5 routers FRR, HAProxy, FastAPI, CockroachDB) | Guilherme |
| 5 | **10 – 12** | Camada 1 · Rede (Exp. 3.1 BGP · Exp. 3.2 BFD · Exp. 3.3–3.4 `tc netem` e `healthcheck`) | Guilherme |
| 6 | **13 – 15** | Camada 2 · CDN Edge (HAProxy · Exp. 4.1–4.2 · Exp. 4.3 Azure) | **Rodrigo** |
| 7 | **16 – 18** | Camada 3 · App e BD (FastAPI + CAP · Exp. 5.2 RTT · Exp. 5.3 Partição) | Gonçalo |
| 8 | **19 (esq.)** | Integração · Exp. 6.1 · Falha da aplicação (`11,41 s`) | **Rodrigo** |
| 9 | **19 (dir.)** | Integração · Exp. 6.1 · Corte de ligação e `leaseholder` (`8,69 s`) | Gonçalo |
| 10 | **20** | Demonstração 1 (vídeo) · Cache (`MISS`/`HIT`) vs escrita distribuída | **Rodrigo** |
| 11 | **21** | Demonstração 2 (vídeo) · Corte de ligação com BGP + BFD | Guilherme |
| 12 | **22** | Demonstração 3 (vídeo) · Falha da aplicação (`503` → `healthcheck` → Zona B) | **Rodrigo** |
| 13 | **23** | Conclusões, limitações e trabalho futuro | Gonçalo |
| 14 | **24** | Obrigado · Perguntas | **Todos** |

> **Dica prática para o Slide 19:** No `v5`, o Slide 19 tem a parte do Rodrigo à esquerda e a do Gonçalo à direita. Se preferirem **evitar duas trocas de palavra** entre os Slides 18, 19 e 20, o Gonçalo pode continuar do Slide 18 logo para o lado direito do Slide 19 (`leaseholder`) e depois passar ao Rodrigo, que faz o lado esquerdo (`11,41 s`) e segue direto para o Slide 20 (Demo 1). Abaixo está escrita a ordem esquerda → direita (igual às notas do PowerPoint), mas basta inverter as duas frases de passagem no Slide 19 se preferirem a versão com menos trocas.

---

## 2. Rodrigo Andrade — Abertura, Camada 2 (Edge & Azure), Integração e Demos 1 e 3

### Slide 1 · Capa — *Global CDN: BGP anycast, edge e aplicação com estado*
> Bom dia. Somos o Grupo 04 e vamos apresentar uma CDN global em duas zonas, dividida em três camadas: a rede, com BGP anycast; a edge, com HAProxy; e uma aplicação com estado sobre uma base de dados distribuída. Cada um de nós ficou responsável por uma camada e, no fim, mostramos as três a funcionar juntas quando uma zona inteira falha.

### Slide 2 · Ponto de partida — *Imagina que estás a fazer compras online*
> Começamos por uma situação que todos conhecemos. Estamos a fazer compras online e juntamos três artigos ao carrinho: auscultadores, um teclado e um livro. A meio, perdemos a ligação ou os serviços ficam em baixo. Quando voltamos a entrar, o carrinho aparece exatamente como o deixámos. Parece simples, mas não é.

### Slide 3 · A pergunta — *Mas onde ficou o carrinho?*
> A partir daqui surgem três perguntas que guiaram o nosso trabalho: primeiro, como se recupera o estado do carrinho? Segundo, o que acontece aos dados quando um serviço deixa de funcionar? E terceiro, e se falhar não apenas um servidor, mas uma zona inteira? **O Gonçalo começa pela primeira pergunta.**

---

*(Entram Gonçalo nos Slides 4–5 e Guilherme nos Slides 6–12. O Guilherme passa-te a palavra no fim do Slide 12 com: «Este é o elo que liga a minha camada à do Rodrigo.»)*

---

### Slide 13 · Camada 2 · CDN Edge — *HAProxy: cache, sessões fixas e estado de saúde da zona*
> A minha camada é a edge da CDN. Em cada zona temos um HAProxy 3.0 que recebe o tráfego dirigido ao endereço anycast e assegura três funções.
> Primeiro, faz cache em RAM, com 64 MB, para o conteúdo estático em `/static/*`: o primeiro pedido devolve o cabeçalho `X-Cache-Status: MISS`, vindo da aplicação, e os seguintes devolvem `HIT`, diretamente da memória do proxy, sem voltar a chamar os servidores.
> Segundo, garante sessões fixas nas chamadas à API (`/api/*`) através do cookie `SERVERID`, que prende cada cliente ao mesmo nó aplicacional. É importante não confundir com o `SESSIONID` do Gonçalo: o `SERVERID` é do HAProxy e serve para escolher o nó; o `SESSIONID` é da aplicação e identifica o carrinho na base de dados.
> Terceiro, sonda o endpoint `/health` de cada servidor de 2 em 2 segundos e expõe um `/health` próprio da zona: responde `200` enquanto existir pelo menos um nó vivo e `503` quando a zona fica sem nós. É exatamente esse `503` que o script de healthcheck do Guilherme usa para retirar o anúncio BGP.

> **Atenção (defesa):** A diferença entre `SERVERID` e `SESSIONID` é a pergunta mais provável para a Camada 2. Frase curta: *`SERVERID` é do HAProxy (desempenho / escolha de nó); `SESSIONID` é da aplicação (estado / carrinho na BD).*

### Slide 14 · Camada 2 · Exp. 4.1 e 4.2 — *A cache alivia a aplicação e as sessões sobrevivem à queda de um nó*
> Na Experiência 4.1 medimos 200 pedidos a ficheiros estáticos de 100 KiB, comparando pedidos sem cache com acertos na cache. Com a cache ativa, a latência média desceu de 7,06 para 5,11 ms — menos 27,6 % — e o débito subiu de 551 para 762 pedidos por segundo, mais 38,4 %. Mas o resultado mais importante é que 100 % dos acertos foram servidos sem tocar na aplicação, algo que confirmámos nas capturas Wireshark. Em laboratório a aplicação está ao lado do proxy; numa CDN real, com a origem longe, o ganho em latência seria ainda maior.
>
> Na Experiência 4.2 testámos a afinidade de sessão e a falha de nós. Em funcionamento normal, 100 % dos pedidos de cada sessão — 60 em 60 — foram para o mesmo servidor. Quando parámos esse nó a meio do teste, o HAProxy redirecionou o tráfego para o segundo nó com zero erros HTTP; o único custo foi a latência média subir para 59,11 ms, devido aos pedidos que ficaram momentaneamente à espera do nó caído. Por fim, quando parámos os dois nós da zona, o `/health` do HAProxy passou a responder `503` em 4,58 segundos.

### Slide 15 · Camada 2 · Exp. 4.3 — *Contacto com Azure (IaaS): o RTT real valida o atraso emulado*
> Para cumprir o contacto com IaaS pedido no enunciado, na Experiência 4.3 criámos duas máquinas virtuais Ubuntu 24.04 na Microsoft Azure, uma em Madrid e outra em Varsóvia, separadas por cerca de 2290 km.
> Medimos um RTT real de 42,39 ms por ICMP, sem perdas, e de 41,99 ms no handshake TCP. Já o tempo até ao primeiro byte HTTP foi de 84,01 ms — cerca de dois RTT: um para estabelecer a ligação TCP e outro para o pedido HTTP.
> Isto valida o nosso laboratório: mostra que os atrasos entre 30 e 100 ms que emulámos com `tc netem` estão na mesma ordem de grandeza da Internet real entre regiões europeias, e que os 60 ms usados na integração são um cenário realista. Além disso, este efeito de múltiplos RTT no HTTP é o mesmo que vamos ver agora nas escritas distribuídas. **Passo ao Gonçalo, que explica onde vive o carrinho.**

---

*(Entra Gonçalo nos Slides 16–18. No fim do Slide 18, o Gonçalo passa-te a palavra para a Integração no Slide 19.)*

---

### Slide 19 (lado esquerdo) · Integração · Exp. 6.1 — *O que explica cada tempo: falha da aplicação (`11,41 s`)*
> Passamos agora à integração, onde juntámos as três camadas num único laboratório com 21 contentores e 60 ms de RTT entre zonas. Na Experiência 6.1 provocámos falhas na Zona A — primeiro parando os servidores aplicacionais e depois cortando a ligação de rede — e em todos os ensaios o cliente continuou a ser servido na Zona B com o carrinho intacto.
>
> Olhando aqui para o lado esquerdo, quando são os dois nós de aplicação que param, os routers continuam vivos e o BGP sozinho não deteta nada. A recuperação acontece numa cadeia em três passos: primeiro, o HAProxy tem de falhar duas sondas de 2 em 2 segundos para marcar os nós em baixo, o que leva cerca de 4,6 segundos; depois, o script de healthcheck precisa de observar três respostas `503` consecutivas no `/health` para retirar o anúncio BGP, mais cerca de 4,7 segundos; o tempo restante é a retransmissão TCP e a reconexão do cliente à Zona B. Tudo somado dá os 11,41 segundos medidos. A conclusão é clara: para encurtar este tempo, tem de se encurtar os intervalos das sondas, não o BGP. **O Gonçalo explica agora o lado direito, sobre o corte de ligação e o `leaseholder`.**

---

*(O Gonçalo explica o lado direito do Slide 19 — `leaseholder` / `8,69 s` — e devolve-te a palavra para abrir as demonstrações no Slide 20.)*

---

### Slide 20 · Demonstração 1 · Exp. 1 (vídeo) — *Cache na edge contra custo do estado distribuído*
> Vamos agora ver estes comportamentos em vídeo, gravados diretamente na VM 106100 do Proxmox do DEIS, com os 21 contentores e 60 ms de RTT entre zonas.
> Nesta primeira demonstração vemos o sistema integrado em funcionamento normal. No primeiro clique em «Testar Cache», o pedido devolve `MISS` em 9 ms, porque vem da aplicação. No segundo clique devolve `HIT` em 4 ms, servido diretamente da RAM do HAProxy. Em contraste, ao adicionar um artigo ao carrinho, o `POST` demora 268 ms, porque o consenso do CockroachDB tem de atravessar as duas zonas. Isto resume bem a arquitetura: a CDN acelera o conteúdo estático na edge, enquanto o estado distribuído paga o custo da distância. **Agora o Guilherme mostra na Demonstração 2 o que acontece quando cortamos a ligação da Zona A.**

---

*(O Guilherme apresenta o Slide 21 — Demonstração 2 · corte de ligação — e passa-te a palavra para a Demonstração 3 no Slide 22.)*

---

### Slide 22 · Demonstração 3 · Exp. 3 (vídeo) — *Falha da aplicação: cascata do HAProxy ao healthcheck BGP*
> Na terceira demonstração paramos os dois servidores aplicacionais da Zona A, `app-a1` e `app-a2`, mantendo os routers completamente operacionais.
> Vemos logo o HAProxy da Zona A a marcar os nós em baixo e a começar a devolver erros `503`. Em seguida, o healthcheck deteta esses `503`, retira o anúncio BGP e o cliente passa automaticamente para a Zona B — nesta gravação ao fim de 7,19 segundos — mantendo exatamente o mesmo carrinho. Por fim, quando voltamos a ligar as aplicações, o HAProxy volta a ficar saudável e o tráfego regressa sozinho à Zona A, sem intervenção manual. **O Gonçalo fecha agora com as conclusões.**

---

### Slide 24 · *Obrigado. Perguntas?* (Todos)
> Respondes às perguntas sobre **Edge, HAProxy, caching, stickiness (`SERVERID` vs `SESSIONID`), healthchecks `/health`, Azure (Exp. 4.3)** e à parte da **falha aplicacional na integração / Demos 1 e 3**.

---

## 3. Guilherme Ferreira — Bastidores (zona/problema), Topologia, Camada 1 e Demo 2

### Slide 6 · Nos bastidores · 3 — *E se falhar a zona inteira?*
> Agora subimos a escala: e se falhar uma zona inteira, como toda a Zona A na Europa? Surgem três perguntas: como chega o cliente a uma zona que ainda funciona, quem o atende quando lá chega e se o carrinho está guardado fora da zona que caiu.

### Slide 7 · Nos bastidores · 4 — *Três perguntas, três camadas do nosso trabalho*
> Cada pergunta corresponde a uma camada do nosso trabalho. «Chegar» é a Camada 1, a rede, com BGP anycast: o mesmo endereço IP anunciado pelas duas zonas. «Ser atendido» é a Camada 2, a edge, com HAProxy: cache, sessões fixas por cookie e verificação de saúde. «Lembrar» é a Camada 3, a aplicação e a base de dados distribuída entre as zonas.

### Slide 8 · O problema — *Mas manter isto a funcionar não é trivial*
> Manter tudo isto a funcionar não é trivial por três razões. Primeiro, uma falha pode passar despercebida: por omissão, o BGP só percebe que uma ligação caiu quando expira um temporizador, o que pode demorar minutos. Segundo, copiar não é o mesmo que guardar: com replicação assíncrona, uma escrita já confirmada ao cliente pode perder-se numa falha. Terceiro, a consistência custa tempo, porque as zonas têm de esperar por confirmações entre si. Disponibilidade, consistência e desempenho puxam em sentidos diferentes — por isso construímos o laboratório para medir o custo de cada escolha.

### Slide 9 · Topologia — *Duas zonas, três camadas, um endereço anycast*
> Esta é a arquitetura final. Os clientes usam sempre o mesmo endereço anycast, `192.168.100.1`, anunciado por BGP pelas duas zonas. A rede tem cinco routers FRR a representar a hierarquia de ISPs: um tier-1 (`AS 65000`), dois ISPs regionais (`AS 65001` e `65002`) e um router de borda por zona (`AS 65101` e `65102`). Em cada zona existe um HAProxy, dois nós FastAPI e nós CockroachDB: um nó na Zona A e dois na Zona B, garantindo a maioria em B. O atraso entre zonas é emulado com `tc netem` no tier-1 — 30 ms por sentido, 60 ms de RTT na integração.

### Slide 10 · Camada 1 · Rede e Routing — *Anycast com BGP*
> Na minha camada, o `frr-edge-a` e o `frr-edge-b` anunciam o mesmo prefixo `192.168.100.0/24` por eBGP. Cada cliente segue o melhor caminho BGP e chega à zona mais próxima sem saber que existem duas. Na Experiência 3.1, o eBGP convergiu em 3,54 segundos, com as 4 sessões eBGP em estado *Established*, e cada cliente foi servido pela sua zona em cerca de 0,3 ms (`0,306 ms` na Zona A e `0,273 ms` na Zona B).

### Slide 11 · Camada 1 · Exp. 3.2 — *A deteção da falha domina o tempo de failover*
> Este gráfico em escala logarítmica resume o resultado mais importante da Camada 1. Quando a falha é sinalizada pela retirada do anúncio, a convergência foi de 0,14 s. Já numa falha silenciosa com os temporizadores por omissão (60 s / 180 s), a interrupção chegou aos 193 segundos, com 1933 pacotes perdidos. Baixando os timers BGP para 3 s / 9 s desceu para 11,17 s. Com BFD a 300 ms × 3 desceu para apenas 0,99 s, com 9 pacotes perdidos. A lição é que o que domina o failover não é o BGP em si, mas sim a deteção da falha.

### Slide 12 · Camada 1 · Exp. 3.3 e 3.4 — *Latência emulada e falhas que o BGP não vê*
> Com `tc netem` emulámos RTT de 0 a 100 ms, validado depois pela Azure (42,39 ms reais). Na Experiência 3.3 injetámos 100 ms na Zona A e o cliente manteve-se lá (`100,484 ms`), porque o BGP escolhe pelo `AS-path` e políticas, nunca pela latência; só passou para a Zona B (`0,2 ms`) quando aplicámos `local-preference 200` ou `AS-path prepending`.
> Na Experiência 3.4, quando a aplicação falha mas os routers continuam vivos, o BGP não deteta nada: o nosso script de healthcheck consulta o `/health` da edge, retira o anúncio em 4,72 s em média e repõe-no automaticamente em 2,50 s quando a aplicação recupera. **É exatamente aqui que a minha camada se liga à do Rodrigo.**

### Slide 21 · Demonstração 2 · Exp. 2 (vídeo) — *Corte de ligação com BGP, BFD e carrinho preservado*
> Neste vídeo injetamos perda total nos dois sentidos da ligação entre o ISP-A e a Zona A. O BFD deteta o corte e a interface mostra o cliente a comutar da Zona A para a Zona B em menos de um segundo (`0,65 s` nesta gravação), mantendo o mesmo `SESSIONID` e o carrinho com o artigo `router-frr`. Na consola do CockroachDB vê-se um nó suspeito, mas zero intervalos indisponíveis porque a Zona B mantém a maioria. Ao repor a ligação, o tráfego regressa sozinho à Zona A. **O Rodrigo mostra agora a Demonstração 3, quando a falha é na aplicação.**

---

## 4. Gonçalo Fresco — Bastidores (estado), Camada 3, Integração (`leaseholder`) e Conclusões

### Slide 4 · Nos bastidores · 1 — *O browser na verdade não guarda o carrinho*
> Primeira resposta: o browser não guarda o carrinho; guarda apenas um cookie com o identificador da sessão, o `SESSIONID`. É como o número de uma encomenda: o número não é a encomenda, apenas a identifica. O servidor recebe o pedido com o `SESSIONID`, vai buscar o carrinho à base de dados e devolve-o ao cliente.

### Slide 5 · Nos bastidores · 2 — *Se um servidor falha, outro continua ativo*
> Como o carrinho está na base de dados e não na memória do servidor, qualquer servidor pode continuar a atender o cliente. Se o `app-1` falhar, o pedido seguinte vai para o `app-2`, que lê exatamente o mesmo carrinho. A isto chama-se uma aplicação sem estado local: o estado fica na base de dados. **Mas e se falhar a zona inteira? O Guilherme continua.**

### Slide 16 · Camada 3 · Aplicação e Base de Dados — *O carrinho vive na base de dados distribuída*
> A minha camada é a aplicação e o estado: uma API de carrinho em FastAPI sem estado local, onde qualquer nó de qualquer zona reconhece a sessão pelo cookie `SESSIONID`. Pelo teorema CAP, numa partição temos de escolher entre disponibilidade (AP) e consistência (CP). Comparei duas soluções: o Redis com Sentinel (AP, replicação assíncrona, rápido mas pode perder escritas) e o CockroachDB (CP, consenso Raft por maioria, sem perdas mas paga RTTs entre zonas). Um conceito-chave no CockroachDB é o `leaseholder` — o nó que coordena leituras e escritas de cada intervalo de dados — que fixámos na Zona B, onde estão 2 dos 3 nós.

### Slide 17 · Camada 3 · Exp. 5.2 — *A consistência custa RTTs*
> Este gráfico mostra a latência de escrita através da aplicação em função do RTT entre zonas. O Redis fica sempre perto de 2 ms, mas na Exp. 5.1 vimos que a outra zona só recebe a escrita cerca de meio RTT depois (`30,3 ms` a 60 ms de RTT). No CockroachDB, escrever na zona do `leaseholder` com maioria fica abaixo de 10 ms; escrever a partir da outra zona custa vários RTTs — `252,7 ms` a 60 ms de RTT, chegando a `512,9 ms` no pior caso a 100 ms.

### Slide 18 · Camada 3 · Exp. 5.3 — *Numa partição, o Redis perde escritas e o CockroachDB não*
> Na Experiência 5.3 isolámos a Zona A da Zona B mantendo escritas nos dois lados. No Redis com Sentinel houve *split-brain*: ambos os lados devolveram `200 OK`, mas na reconciliação foram descartadas entre 821 e 829 escritas já confirmadas (98 % a 99 % do lado isolado). O CockroachDB fez o oposto: recusou escritas na zona minoritária durante cerca de 32 segundos, mas teve **zero perdas**. Num carrinho de compras, perder o que já foi confirmado ao cliente é inaceitável, por isso escolhemos o CockroachDB para a integração. **O Rodrigo abre agora os resultados da integração.**

### Slide 19 (lado direito) · Integração · Exp. 6.1 — *Corte de ligação e posição do `leaseholder`*
> No lado direito vemos o corte de ligação de rede: na primeira repetição, a rede comutou em cerca de 1,9 s, mas o primeiro `SELECT` ficou cerca de 6,5 s sem resposta (total de 8,69 s), porque o `leaseholder` do carrinho estava no nó isolado `db-a1` e a base de dados teve de aguardar pela transferência da concessão para a Zona B. Repetindo o teste com o `leaseholder` em cada zona, obtivemos 2,1 s em B contra cerca de 7 s em A — fixar o `leaseholder` na zona com maioria poupa cerca de 5 segundos. **O Rodrigo mostra agora a primeira demonstração em vídeo.**

### Slide 23 · Conclusões — *A disponibilidade final soma a deteção de cada camada*
> Para concluir: a disponibilidade de ponta a ponta não pertence a nenhuma camada isolada — é a soma da deteção em cada camada (`0,99 s` do BFD, `≈ 4,6 s` do HAProxy, `≈ 4,7 s` do healthcheck e até `≈ 5 s` da posição do `leaseholder`). Provámos que o BFD reduz falhas silenciosas de 193 s para 0,99 s, que a cache elimina 100 % dos pedidos à app nos acertos e que o Raft preserva o carrinho sem perdas, ao contrário das até 829 escritas perdidas no Redis. Como limitações, o atraso foi emulado (exceto na Exp. 4.3 em Azure), alguns ensaios tiveram poucas repetições e, com duas zonas, perder a Zona B retira a maioria à base de dados. Como trabalho futuro propomos um terceiro local, *timeout* por pedido HTTP na app, deteção mais curta para falhas aplicacionais e repetir a integração em IaaS real. Obrigado — ficamos disponíveis para perguntas.

---

## 5. Tabela de passagens de palavra (`v5` exata)

| Fim do slide `v5` | Quem termina | Frase de passagem | Quem entra (próximo slide) |
|---:|---|---|---|
| **3** | **Rodrigo** | «O Gonçalo começa pela primeira pergunta.» | Gonçalo (Slide 4) |
| **5** | Gonçalo | «Mas e se falhar a zona inteira? O Guilherme continua.» | Guilherme (Slide 6) |
| **12** | Guilherme | «É exatamente aqui que a minha camada se liga à do Rodrigo.» | **Rodrigo** (Slide 13) |
| **15** | **Rodrigo** | «Passo ao Gonçalo, que explica onde vive o carrinho.» | Gonçalo (Slide 16) |
| **18** | Gonçalo | «O Rodrigo abre agora os resultados da integração.» | **Rodrigo** (Slide 19 esq.) |
| **19 (esq.)** | **Rodrigo** | «O Gonçalo explica agora o lado direito, sobre o corte de ligação e o `leaseholder`.» | Gonçalo (Slide 19 dir.) |
| **19 (dir.)** | Gonçalo | «O Rodrigo mostra agora a primeira demonstração em vídeo.» | **Rodrigo** (Slide 20) |
| **20** | **Rodrigo** | «Agora o Guilherme mostra na Demonstração 2 o que acontece quando cortamos a ligação da Zona A.» | Guilherme (Slide 21) |
| **21** | Guilherme | «O Rodrigo mostra agora a Demonstração 3, quando a falha é na aplicação.» | **Rodrigo** (Slide 22) |
| **22** | **Rodrigo** | «O Gonçalo fecha agora com as conclusões.» | Gonçalo (Slide 23) |

---

## 6. Perguntas prováveis para a defesa (foco no Rodrigo)

### Rodrigo (Camada 2 · Edge, Azure e falha aplicacional)
1. **Qual é a diferença entre `SERVERID` e `SESSIONID`?**
   O `SERVERID` é um cookie inserido pelo HAProxy para manter o cliente no mesmo nó aplicacional (desempenho/afinidade). O `SESSIONID` é da aplicação e identifica o carrinho na base de dados. Se o nó do `SERVERID` cair, o HAProxy faz *redispatch* para outro nó sem erros e o `SESSIONID` continua a devolver exatamente o mesmo carrinho.
2. **Porque é que a Demonstração 3 mostra `7,19 s` e o Slide 19 (relatório) mostra `11,41 s`?**
   O vídeo da Demo 3 é uma execução única, cujo tempo exato depende do ponto do ciclo de sondagem de 2 segundos em que os contentores são parados. Os `11,41 s` correspondem à medição protocolada da Experiência 6.1 no relatório (`≈ 4,6 s` do HAProxy + `≈ 4,7 s` do healthcheck BGP + reconexão TCP).
3. **Porque é que a cache reduziu a latência apenas em `27,6 %` (`7,06 → 5,11 ms`)?**
   Porque em laboratório a aplicação está a menos de `1 ms` do HAProxy. O ganho principal é o descarregamento total da origem (`100 %` dos acertos sem chegar aos servidores FastAPI). Numa CDN real, com a origem a dezenas ou centenas de milissegundos, o ganho em latência seria muito maior.
4. **Porque é que o HTTP na Azure demorou `84,01 ms` quando o RTT ICMP era `42,39 ms`?**
   Porque uma nova ligação HTTP exige um RTT para o *three-way handshake* TCP (`41,99 ms`) e um segundo RTT para enviar o pedido `GET` e receber o primeiro byte da resposta (`≈ 2 × RTT`).
5. **Como poderiam reduzir os `11,41 s` na falha da aplicação?**
   Reduzindo os intervalos das sondas de saúde (por exemplo, `inter 1s fall 2` no HAProxy e intervalo mais curto no `healthcheck_bgp.sh`), assumindo o compromisso de maior sensibilidade a falsos positivos — mexer no BGP ou no BFD não acelera este caso porque os routers continuam ativos.

### Colegas (resumo rápido caso haja pergunta cruzada)
- **Guilherme (`0,65 s` no vídeo da Demo 2 vs BFD `0,9 s` / `1,64 s`):** o `0,65 s` é o intervalo medido na interface web daquela gravação específica entre o último sucesso e o primeiro pedido já servido pela Zona B; o valor protocolado de referência da Exp. 6.1 é `1,64 s`.
- **Gonçalo (e se cair a Zona B?):** a BD fica com apenas 1 de 3 nós (sem maioria) e recusa escritas para não perder dados; solução está no trabalho futuro (3.º local).
