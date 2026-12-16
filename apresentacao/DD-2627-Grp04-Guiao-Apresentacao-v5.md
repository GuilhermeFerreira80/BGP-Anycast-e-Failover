# Guião da Apresentação v5 — Global CDN (Grupo 04)

DD 2026/27 · ISEC/DEIS · Gonçalo Fresco, Guilherme Ferreira, Rodrigo Andrade · baseado em DD-2627-Grp04-Apresentacao-v5.pptx (24 diapositivos)

Este guião foi feito a partir do conteúdo visível de cada diapositivo da v5, sem usar as notas do orador que estavam no PPTX. Para cada diapositivo tens o orador, o discurso a dizer (com tempo aproximado) e, logo a seguir, a teoria essencial para estudar e para responder a perguntas.

## 0. Como usar este guião

| Pessoa | Camada | Diapositivos | Total |
|---|---|---|---|
| Rodrigo Andrade | Abertura + Camada 2 · Edge | 1, 2, 3, 13, 14, 15, 19 (esq.), 20 | 7,5 |
| Gonçalo Fresco | Conceitos de estado + Camada 3 · App e BD + Conclusões | 4, 5, 16, 17, 18, 19 (dir.), 21, 23 | 7,5 |
| Guilherme Ferreira | Problema + Camada 1 · Rede | 6, 7, 8, 9, 10, 11, 12, 22 | 8 |
| Todos | Perguntas | 24 | 1 |

Introdução (1 a 8) dividida pelos três: o Rodrigo abre e conta a história (1–3), o Gonçalo explica o estado e a sessão (4–5, que são conceitos da Camada 3) e o Guilherme leva a história até à zona que cai e ao problema (6–8, que desembocam na rede). As demonstrações ficam uma para cada um, como pedido: 20 Rodrigo, 21 Gonçalo, 22 Guilherme.

> [atencao] Ainda há quatro coisas na v5 para corrigir antes de apresentar: (1) diapositivo 6 diz «Zona A - Europa» e «Zona B - América», mas o trabalho assume duas zonas europeias (validadas com Madrid e Varsóvia, 42 ms; os 60 ms da integração não correspondem a Europa–América, que anda acima de 80–100 ms) — tirem «Europa/América» ou ponham «Zona A» e «Zona B»; (2) diapositivo 23 diz «para que perder qualquer zona deixe maioria ou empate» — empate não serve ao Raft, que precisa de maioria; deve ficar «para que perder qualquer zona deixe sempre maioria (2 de 3)»; (3) diapositivo 10 ainda diz «convergência do eBGP após o arranque» — o teste reinicia as sessões, o correto é «após reiniciar as sessões»; (4) diapositivo 21 diz «Failover em 0,65 s», abaixo da deteção do BFD (~0,9 s) — é mais seguro «Failover em menos de 1 s».

> [atencao] A v5 já não tem o diapositivo com o quadro da Exp. 6.1 (1,64 s / 8,69 s / 11,41 s). Esses números passam a ser ditos oralmente no diapositivo 19, como está no discurso abaixo.

### Ordem de passagens

| Depois do diap. | Frase de passagem | Entra |
|---|---|---|
| 3 | «O Gonçalo começa pela primeira pergunta.» | Gonçalo |
| 5 | «E se cair a zona inteira? O Guilherme continua.» | Guilherme |
| 12 | «É aqui que a rede se liga à edge; o Rodrigo explica.» | Rodrigo |
| 15 | «Falta saber onde vive o carrinho; o Gonçalo explica.» | Gonçalo |
| 18 | «Juntámos as três camadas; o Rodrigo explica o primeiro tempo.» | Rodrigo |
| 19 (esq.) | «O Gonçalo explica o segundo tempo.» | Gonçalo |
| 19 (dir.) | «Vamos ver isto a funcionar. Rodrigo.» | Rodrigo |
| 20 | «Agora provocamos uma falha de rede. Gonçalo.» | Gonçalo |
| 21 | «E se a falha for da aplicação? Guilherme.» | Guilherme |
| 22 | «O Gonçalo fecha com as conclusões.» | Gonçalo |

## 1. Diapositivo 1 · Capa — Rodrigo {edge}

### Discurso (≈ 30 s)

Bom dia. Somos o Grupo 04 — o Gonçalo, o Guilherme e eu, o Rodrigo. O nosso trabalho é uma CDN global com três camadas: a rede, com BGP anycast; a edge, com um proxy que faz cache; e uma aplicação com estado, sobre uma base de dados distribuída. Montámos tudo em duas zonas e medimos o que acontece quando uma delas falha. Cada um de nós ficou responsável por uma camada.

### Teoria essencial

- **CDN (Content Delivery Network):** rede de servidores espalhados geograficamente que serve o conteúdo a partir do ponto mais próximo do utilizador, para reduzir latência e aliviar o servidor de origem.
- **Zona:** um local (um datacenter, uma região) com o seu próprio conjunto de servidores. No nosso trabalho há duas: Zona A e Zona B.
- **Três camadas do trabalho:** Camada 1 · Rede (Guilherme): como o cliente chega a uma zona. Camada 2 · Edge (Rodrigo): quem o atende e como se aceleram os pedidos. Camada 3 · App e BD (Gonçalo): onde ficam os dados do utilizador.
- **Disponibilidade:** percentagem do tempo em que o serviço responde. **Desempenho:** quão rápido responde (latência) e quantos pedidos aguenta (débito). São os dois eixos da cadeira e do trabalho.

## 2. Diapositivo 2 · Ponto de partida — Rodrigo {edge}

### Discurso (≈ 40 s)

Começamos com uma situação que todos conhecemos. Estamos numa loja online e juntamos três artigos ao carrinho: uns auscultadores, um teclado e um livro. A meio, perdemos a ligação — o browser fecha, ou os serviços ficam em baixo. Quando voltamos, aparece tudo outra vez: os três artigos continuam no carrinho. Parece trivial, mas por trás disto há várias decisões de engenharia.

### Teoria essencial

- O exemplo do carrinho serve para introduzir a ideia de **estado**: informação que tem de sobreviver entre pedidos e entre falhas.
- O protocolo HTTP é **sem estado** (stateless): cada pedido é independente e o servidor não se lembra do anterior. Para «lembrar» um utilizador é preciso um mecanismo extra (cookies + armazenamento no servidor), que é o tema do diapositivo 4.
- «Serviços em baixo» antecipa o tema do trabalho: tolerância a falhas. O objetivo é que, mesmo com falhas, o utilizador encontre o carrinho intacto.

## 3. Diapositivo 3 · A pergunta — Rodrigo {edge}

### Discurso (≈ 35 s)

Então, onde ficou o carrinho? Isto levanta três perguntas. Primeira: como se recupera o estado do carrinho? Segunda: o que acontece aos dados quando um serviço deixa de funcionar? E terceira, a mais difícil: e se falhar não um servidor, mas uma zona inteira? Foi destas três perguntas que partiu o nosso trabalho. O Gonçalo começa pela primeira.

### Teoria essencial

- As três perguntas sobem de escala: (1) estado de uma sessão → (2) falha de um servidor → (3) falha de uma zona inteira.
- Cada pergunta é respondida mais à frente: (1) SESSIONID + base de dados, diapositivo 4; (2) aplicação sem estado local, diapositivo 5; (3) as três camadas, diapositivos 6 e 7.
- **Ponto único de falha (SPOF):** componente cuja falha derruba o sistema todo. A pergunta 3 é, no fundo, «como evitar que uma zona seja um ponto único de falha».

## 4. Diapositivo 4 · O browser não guarda o carrinho — Gonçalo {app}

### Discurso (≈ 50 s)

Primeira resposta: o browser, na verdade, não guarda o carrinho. Guarda só um cookie com um identificador da sessão, o SESSIONID. Em cada pedido, o browser envia esse SESSIONID; o servidor recebe-o, vai à base de dados procurar a sessão e devolve o carrinho associado. É como o número de uma encomenda: nós ficamos só com o número, a encomenda está guardada na loja, e qualquer funcionário a encontra com esse número.

### Teoria essencial

- **Cookie:** pequeno valor que o servidor pede ao browser para guardar (cabeçalho `Set-Cookie`) e que o browser reenvia automaticamente em todos os pedidos seguintes ao mesmo site (cabeçalho `Cookie`).
- **SESSIONID:** cookie da nossa aplicação com um identificador aleatório (um UUID). Não contém o carrinho, só o identifica.
- **Porque não guardar o carrinho no browser?** Porque se perde ao mudar de dispositivo ou limpar o browser, tem limite de tamanho e pode ser alterado pelo utilizador. Guardar no servidor dá controlo e permite sobreviver a falhas.
- **No nosso projeto:** a API do carrinho é `GET/POST /api/cart`; a aplicação lê o SESSIONID do cookie e faz a consulta na base de dados (CockroachDB na integração).
- **Analogia:** número da encomenda = SESSIONID; encomenda = carrinho; loja/armazém = base de dados; funcionário = servidor de aplicação.

## 5. Diapositivo 5 · Se um servidor falha, outro continua — Gonçalo {app}

### Discurso (≈ 50 s)

E como o carrinho está guardado na base de dados e não no servidor, qualquer servidor o encontra. Em funcionamento normal, tanto o app-1 como o app-2 leem o mesmo carrinho. Se o app-1 falha, o pedido seguinte vai para o app-2, e o carrinho está lá, intacto. A isto chama-se uma aplicação sem estado local: o estado — a informação que tem de sobreviver entre pedidos, no nosso caso o carrinho — fica na base de dados, não no servidor. Mas e se cair a zona inteira? O Guilherme continua.

### Teoria essencial

- **Estado:** informação que tem de sobreviver entre pedidos (carrinho, sessão iniciada, preferências).
- **Aplicação sem estado local (stateless):** os servidores de aplicação não guardam nada em memória que não possa ser perdido; todo o estado está numa camada partilhada (base de dados). Vantagens: qualquer réplica atende qualquer pedido; podemos acrescentar, retirar ou perder servidores sem perder dados (escalabilidade horizontal e tolerância a falhas).
- **Redundância:** ter mais do que uma cópia de cada componente (dois servidores de aplicação por zona) para que a falha de um não pare o serviço.
- **Quem decide para onde vai o pedido?** O balanceador de carga (HAProxy, Camada 2). Ele percebe que o app-1 caiu (verificações de saúde) e envia para o app-2.
- **Atenção:** passar o estado para a base de dados não resolve tudo — a base de dados passa a ser o ponto crítico, e por isso também tem de ser replicada (diapositivos 16 a 18).

## 6. Diapositivo 6 · E se falhar a zona inteira? — Guilherme {rede}

### Discurso (≈ 45 s)

Agora subimos a escala. Até aqui falhava um servidor; e se falhar a zona inteira — todos os servidores e a base de dados de um local? O cliente continua a pedir o mesmo carrinho, e surgem três perguntas. Como chega o cliente a uma zona que ainda funciona? Quem o atende quando lá chega? E o carrinho está guardado fora da zona que caiu?

### Teoria essencial

- **Falha de zona:** perda simultânea de tudo o que está num local (corte de energia, corte de fibra, desastre). É o cenário que justifica ter várias zonas geográficas.
- **Duas zonas é o mínimo para tolerar a perda de uma** — mas, para bases de dados por consenso, duas zonas têm uma limitação (ver diapositivos 16 e 23): a zona com mais nós é a única que pode continuar a escrever.
- As três perguntas mapeiam diretamente nas três camadas (diapositivo 7): chegar = rede, ser atendido = edge, lembrar = base de dados.
- **Nota para a v5:** o diapositivo diz «Europa» e «América». No trabalho as zonas são abstratas, com 60 ms de RTT emulado, e o realismo foi validado com duas regiões europeias (Madrid–Varsóvia, ~42 ms). Se perguntarem, dizer que são duas zonas genéricas.

## 7. Diapositivo 7 · Três perguntas, três camadas — Guilherme {rede}

### Discurso (≈ 45 s)

Cada pergunta corresponde a uma camada do nosso trabalho. Chegar é a Camada 1, a rede: usamos BGP anycast, ou seja, o mesmo endereço IP anunciado pelas duas zonas. Ser atendido é a Camada 2, a edge: um HAProxy em cada zona, com cache, sessões fixas por cookie e verificação de saúde. Lembrar é a Camada 3: uma aplicação com estado sobre uma base de dados distribuída entre as zonas.

### Teoria essencial

- **BGP (Border Gateway Protocol):** protocolo de encaminhamento entre sistemas autónomos (AS) da Internet. Cada AS anuncia aos vizinhos os prefixos IP que consegue alcançar.
- **Anycast:** o mesmo endereço IP é anunciado a partir de vários locais; a rede entrega cada pacote ao local «mais próximo» segundo o BGP. Se um local deixa de anunciar, o tráfego vai sozinho para o outro. É assim que funcionam DNS raiz e CDNs como a Cloudflare.
- **Edge / reverse proxy:** servidor à frente das aplicações que recebe os pedidos dos clientes e os reencaminha. O nosso é o HAProxy 3.0.
- **Base de dados distribuída:** a mesma base de dados com réplicas em vários nós e zonas, para sobreviver à perda de algumas delas.
- Cada camada trata uma falha diferente: a rede trata a falha de zona/ligação, a edge trata a falha de um servidor, a base de dados garante que o estado não se perde.

## 8. Diapositivo 8 · O problema — Guilherme {rede}

### Discurso (≈ 70 s)

Mas manter isto a funcionar não é trivial. Há três dificuldades. Primeira: a falha pode passar despercebida. Por omissão, o BGP só percebe que uma ligação morreu quando expira um temporizador, o que pode demorar minutos — e entretanto o cliente fica sem resposta. Segunda: copiar não é o mesmo que guardar. Se a cópia entre zonas for assíncrona, uma escrita que já foi confirmada ao cliente pode ainda não ter chegado à outra zona; numa falha, esse artigo perde-se. Terceira: a consistência custa tempo. Para as duas zonas concordarem é preciso esperar confirmações entre elas, e quanto mais longe estão, mais lento é escrever. Ou seja, disponibilidade, consistência e desempenho puxam em sentidos diferentes: temos de escolher e de medir quanto custa cada escolha.

### Teoria essencial

- **Hold timer do BGP:** se um router não recebe nenhuma mensagem do vizinho durante o hold time, declara a sessão em baixo. Por omissão no FRR: keepalive 60 s, hold 180 s. Numa falha silenciosa (a ligação morre sem avisar), só se deteta ao fim do hold time.
- **Falha sinalizada vs silenciosa:** sinalizada = o router avisa (retira o anúncio, fecha a sessão) e a rede converge logo; silenciosa = ninguém avisa e é preciso esperar pela deteção.
- **Replicação assíncrona:** o primário confirma a escrita ao cliente antes de a copiar para as réplicas. Rápida, mas há uma janela em que a escrita existe só num sítio. **Replicação síncrona/consenso:** só confirma depois de uma maioria ter a escrita. Segura, mas mais lenta.
- **RTT (Round-Trip Time):** tempo de ida e volta de um pacote entre dois pontos. Cada confirmação entre zonas custa pelo menos um RTT.
- **Teorema CAP:** com uma partição de rede (P), um sistema distribuído tem de escolher entre consistência (C: todos veem o mesmo valor) e disponibilidade (A: todos os pedidos têm resposta). **PACELC:** com partição escolhe-se A ou C; sem partição (Else) escolhe-se Latência ou Consistência.
- As três dificuldades correspondem às experiências principais: deteção → Exp. 3.2 (BFD); perda de escritas → Exp. 5.3 (partição); custo da consistência → Exp. 5.2 (latência de escrita).

## 9. Diapositivo 9 · Topologia — Guilherme {rede}

### Discurso (≈ 80 s)

Esta é a arquitetura que montámos. Em cima está a rede: cinco routers FRR que imitam a hierarquia da Internet — um tier-1, o AS 65000; dois ISPs regionais, os AS 65001 e 65002; e um router de borda por zona, os AS 65101 e 65102. Os clientes, client-a e client-b, ligam-se cada um ao seu ISP. Os dois routers de borda anunciam o mesmo prefixo anycast, 192.168.100.0/24, e por isso os clientes usam sempre o mesmo endereço, 192.168.100.1. No tier-1 aplicamos tc netem com 30 ms por sentido, o que dá 60 ms de RTT entre zonas. Em cada zona há um HAProxy com esse endereço, dois nós de aplicação em FastAPI e nós de CockroachDB: um na Zona A e dois na Zona B. A base de dados replica com Raft, e por isso a maioria — dois de três — e o leaseholder ficam na Zona B.

### Teoria essencial

- **Sistema autónomo (AS):** rede sob uma única administração, identificada por um número (ASN). Usámos ASN privados (64512–65534).
- **Hierarquia de ISPs:** tier-1 = operador de trânsito global (não paga trânsito a ninguém); ISPs regionais compram trânsito ao tier-1; os routers de borda são a ligação das zonas da CDN à Internet.
- **eBGP:** BGP entre AS diferentes (todas as nossas sessões são eBGP). Há 4 sessões: tier-1↔ISP-A, tier-1↔ISP-B, ISP-A↔edge-A, ISP-B↔edge-B.
- **Prefixo /24 e VIP:** 192.168.100.0/24 é o bloco anunciado; 192.168.100.1 é o endereço virtual (VIP) que os dois HAProxy usam ao mesmo tempo.
- **tc netem:** ferramenta do Linux (traffic control, network emulator) que acrescenta atraso, variação (jitter) e perda a uma interface. 30 ms em cada sentido = 60 ms de RTT.
- **Redes por zona:** Zona A 172.16.1.0/24, Zona B 172.16.2.0/24; clientes em 10.10.1.0/24 e 10.10.2.0/24.
- **Porquê 3 nós de BD e 2 em B:** o Raft precisa de maioria (2 de 3) para escrever. Com 2 nós em B, a Zona B continua a escrever se a Zona A cair. O contrário não acontece (limitação das duas zonas).
- **21 contentores** no total (routers, clientes, HAProxy, aplicações, base de dados, auxiliares), validados em Docker Desktop e na VM 106100 do Proxmox VE do DEIS.

## 10. Diapositivo 10 · Exp. 3.1 · Anycast com BGP — Guilherme {rede}

### Discurso (≈ 70 s)

Na minha camada o objetivo é que o mesmo prefixo seja anunciado pelas duas zonas e que o tráfego mude de zona quando uma falha. Funciona em três passos. Um, o anúncio: o frr-edge-a e o frr-edge-b anunciam o mesmo 192.168.100.0/24 por eBGP. Dois, o catchment: cada cliente segue o melhor caminho BGP e chega à zona mais próxima, sem saber que existem duas. Três, o failover: se uma zona deixa de anunciar, o BGP reconverge e o tráfego passa para a outra. Na Experiência 3.1, depois de reiniciar as sessões, a rede convergiu em 3,54 segundos, com as 4 sessões eBGP em Established. O client-a foi servido pela Zona A, a 0,306 ms, e o client-b pela Zona B, a 0,273 ms. Estes valores são baixos porque neste teste ainda não havia atraso emulado; o que interessa é que cada cliente foi para a sua zona.

### Teoria essencial

- **Convergência:** tempo até todos os routers terem trocado as rotas e chegado a uma visão estável. Aqui: 3,54 s desde o reinício das sessões no frr-isp-a (`clear bgp *`) até este conhecer os dois caminhos — o direto (AS 65101) e o de reserva (AS 65000→65002→65102).
- **Estados de uma sessão BGP:** Idle → Connect → Active → OpenSent → OpenConfirm → **Established**. Só em Established se trocam rotas (mensagens UPDATE).
- **Mensagens BGP:** OPEN (abre a sessão), UPDATE (anuncia/retira rotas), KEEPALIVE (mantém viva), NOTIFICATION (erro/fecho). Na captura Cap03-01 houve 6 OPEN, 20 UPDATE, 4 NOTIFICATION, 6 KEEPALIVE.
- **Catchment:** conjunto de clientes que cada local anycast «apanha». client-a → Zona A; client-b → Zona B.
- **Processo de decisão BGP (simplificado):** maior local-preference → menor comprimento de AS-path → origem → MED → eBGP antes de iBGP → … Não entra a latência.
- **Porquê 0,3 ms?** Sem netem e com tudo na mesma máquina; o valor só prova qual zona respondeu (o ping teve 0 % de perda em 10 pacotes).
- **RFC 8212:** no FRR recente, as sessões eBGP exigem políticas explícitas (route-maps) para importar/exportar; tivemos de as configurar.

## 11. Diapositivo 11 · Exp. 3.2 · A deteção domina o failover — Guilherme {rede}

### Discurso (≈ 80 s)

Este é o resultado mais importante da rede, num gráfico em escala logarítmica. Quando a falha é sinalizada — o anúncio é retirado — a rede converge em 0,14 segundos. O problema é a falha silenciosa, quando a ligação morre sem avisar. Com os timers por omissão do BGP, 60 e 180 segundos, o cliente ficou cerca de 193 segundos sem serviço e perderam-se 1933 pacotes. Com timers de 3 e 9 segundos, desceu para 11,17 s. Com BFD a 300 milissegundos vezes 3, desceu para 0,99 segundos, com apenas 9 pacotes perdidos. Porquê? O BGP só percebe uma ligação cortada quando o hold timer expira; o BFD troca pacotes a cada 300 ms e declara a falha ao fim de três perdas. A lição é que o que domina o tempo de failover não é o BGP — é a deteção da falha.

### Teoria essencial

- **BFD (Bidirectional Forwarding Detection, RFC 5880):** protocolo leve que troca pacotes muito frequentes entre dois routers só para verificar se o caminho está vivo. Configuração usada: intervalo 300 ms, multiplicador 3 → deteção em ≈ 0,9 s. Quando o BFD declara a falha, avisa o BGP, que derruba a sessão de imediato.
- **Porque não baixar só os timers do BGP?** Timers BGP muito curtos sobrecarregam o plano de controlo (o processo BGP) e o mínimo prático é de segundos; o BFD é feito para isto, é barato e funciona abaixo de 1 s.
- **Escala logarítmica:** cada divisão é 10 vezes a anterior (0,1 / 1 / 10 / 100 s); permite ver 0,14 s e 193 s no mesmo gráfico.
- **Os quatro cenários:** sinalizada 0,14 s; silenciosa por omissão ~193 s (1933 pacotes); timers 3/9 s 11,17 s; BFD 0,99 s (9 pacotes). Redução de 193 s para 0,99 s ≈ 195 vezes.
- **Como se simula a falha silenciosa:** perda de 100 % na ligação com tc netem (os pacotes desaparecem, mas as interfaces continuam «up»), em vez de desligar a interface (que seria sinalizada).

## 12. Diapositivo 12 · Exp. 3.3 e 3.4 — Guilherme {rede}

### Discurso (≈ 80 s)

Para dar realismo ao laboratório usámos tc netem: aplicamos no tier-1 RTT entre zonas de 0, 30, 60 ou 100 ms, e também jitter e perda de pacotes. Validámos isto com a Azure: entre Madrid e Varsóvia medimos 42,39 ms reais. Na Experiência 3.3 pusemos 100 ms na Zona A e o cliente continuou na Zona A, a 100,484 ms. Porque o BGP não escolhe pela latência, escolhe pelas políticas e pelo comprimento do caminho. Só com local-preference 200 ou AS-path prepending é que passou para a Zona B, a 0,2 ms. A latência só conta se for traduzida em política. Na 3.4 a falha é da aplicação: os routers continuam vivos e o BGP não deteta nada. Por isso criámos um healthcheck que consulta o /health da edge e, se falhar, retira o anúncio: comutou em 4,72 s e recuperou sozinho em 2,50 s. É aqui que a rede se liga à edge; o Rodrigo explica.

### Teoria essencial

- **Jitter:** variação do atraso entre pacotes. **Perda:** percentagem de pacotes descartados.
- **local-preference:** atributo BGP dentro de um AS; maior valor ganha. Ao pôr 200 no caminho para a Zona B, o ISP-A prefere B (0,227 ms).
- **AS-path prepending:** repetir o próprio ASN no anúncio para tornar o caminho artificialmente mais longo e menos preferido. O edge-A repetiu 3 vezes (comprimento 4 contra 3) e o tráfego foi para B (0,211 ms).
- **Porque 100,484 ms e não 100 ms?** 100 ms de atraso emulado mais o tempo real de processamento e transmissão.
- **Healthcheck BGP (`scripts/rede/healthcheck_bgp.sh`):** a cada 1 s faz GET ao /health do HAProxy da zona; ao fim de 3 falhas seguidas faz `no network 192.168.100.0/24` no router de borda (retira o anúncio); ao fim de 2 sucessos volta a anunciar. A retirada é uma falha sinalizada, por isso converge depressa.
- **4,72 s** = tempo do HAProxy perceber que os nós caíram e passar o /health a 503 + 3 verificações falhadas do healthcheck + convergência BGP.
- Este é o elo entre camadas: o HAProxy (Camada 2) transforma a falha da aplicação num 503 e o healthcheck (Camada 1) transforma esse 503 numa retirada BGP.

## 13. Diapositivo 13 · HAProxy: cache, sessões fixas e saúde — Rodrigo {edge}

### Discurso (≈ 75 s)

A minha camada é a edge da CDN. Em cada zona há um HAProxy 3.0, o edge-a e o edge-b, que recebe o tráfego do VIP anycast e faz três coisas. Primeiro, cache em RAM: 64 MB para o conteúdo de /static. A primeira resposta vem com X-Cache-Status MISS, as seguintes com HIT, e os servidores deixam de ser chamados. Segundo, stickiness por cookie: para /api, o cookie SERVERID prende cada cliente ao mesmo nó. É diferente do SESSIONID do Gonçalo: o SERVERID diz qual servidor atende, o SESSIONID diz qual é o carrinho. Terceiro, estado de saúde: o HAProxy sonda o /health dos nós a cada 2 segundos, e expõe um /health próprio que dá 200 se houver pelo menos um nó vivo e 503 quando a zona fica sem nós. Esse 503 é o sinal que o healthcheck do Guilherme usa.

### Teoria essencial

- **Reverse proxy:** recebe os pedidos em nome dos servidores. Pode fazer cache, balanceamento, terminação TLS e verificações de saúde.
- **Cache HTTP:** guarda respostas para as servir sem contactar a origem. Configuração: `cache static_cache`, `total-max-size 64` (MB), `max-age 3600` (respeita `Cache-Control` até 1 hora). Só /static/* é guardado; /api/* nunca (é dinâmico e pessoal).
- **MISS / HIT:** MISS = não estava em cache, foi à origem e guardou; HIT = servido da cache. Mostramos no cabeçalho `X-Cache-Status`.
- **Balanceamento:** round-robin entre app-1 e app-2 para pedidos sem cookie.
- **Stickiness (afinidade de sessão):** `cookie SERVERID insert indirect nocache httponly`. O HAProxy insere o cookie na primeira resposta; nos pedidos seguintes lê-o e envia para o mesmo servidor. Vantagem: aproveita caches locais e ligações do servidor. Com `option redispatch`, se esse servidor estiver em baixo, o pedido vai para outro e o cookie é atualizado.
- **SERVERID vs SESSIONID:** SERVERID é do HAProxy (qual nó, desempenho); SESSIONID é da aplicação (qual carrinho, estado). Perder o SERVERID não perde nada; o carrinho continua acessível por SESSIONID.
- **Health checks ativos:** `check inter 2s fall 2 rise 2` — sonda GET /health a cada 2 s; 2 falhas seguidas = nó em baixo; 2 sucessos = de volta.
- **/health do proxy:** 200 se `nbsrv(bk_app) > 0` (há nós vivos), 503 caso contrário.

## 14. Diapositivo 14 · Exp. 4.1 e 4.2 — Rodrigo {edge}

### Discurso (≈ 90 s)

Na Experiência 4.1 pedimos 200 vezes um ficheiro estático de 100 KiB, primeiro sem cache e depois com cache, e repetimos cinco vezes. O gráfico mostra o mais importante: sem cache, os 200 pedidos chegaram à aplicação; com cache, chegaram zero. Cem por cento dos acertos foram servidos sem tocar na aplicação. A latência desceu 27,6 %, de 7,06 para 5,11 ms, e o débito subiu 38,4 %, de 551 para 762 pedidos por segundo. Aqui a origem está perto; numa CDN real, com a origem longe, o ganho seria muito maior. Na Experiência 4.2 testámos as sessões fixas: 100 % dos pedidos de cada sessão foram para o mesmo nó, 60 em 60. Depois parámos esse nó a meio do teste: zero erros, o HAProxy passou os pedidos para o outro nó. O preço foi a latência média subir para 59,11 ms, por causa do pedido que ficou à espera do nó caído. E quando caem todos os nós da zona, o /health da edge passa a 503 em 4,58 segundos.

### Teoria essencial

- **Latência:** tempo de resposta de um pedido. **Débito (throughput):** pedidos por segundo que o sistema aguenta.
- **Protocolo 4.1:** `/static/payload-100k.txt`, 200 pedidos com concorrência 4, 5 repetições; em modo MISS usam-se parâmetros únicos para forçar a ida à origem. Sem cache: 100 pedidos ao app-a1 e 100 ao app-a2 (round-robin). Com cache: 0 e 0.
- **Offload:** percentagem de pedidos que a cache tira à origem. Aqui 100 % nos acertos — é a função principal de uma CDN.
- **Porque o ganho em ms é pequeno?** Proxy e aplicação estão na mesma máquina, sem atraso entre eles. Numa CDN real, o MISS paga o RTT até à origem (dezenas a centenas de ms) e o HIT não.
- **Protocolo 4.2:** 20 pedidos seguidos a `/api/whoami` com os cookies, 3 repetições → 60/60 no app-a2 (8,65 ms). Depois `docker stop app-a2` → 20 pedidos, 0 erros, SERVERID passa a app-a1.
- **Porque 59,11 ms?** O primeiro pedido depois da paragem espera o `timeout connect 1s` ao IP desaparecido e só depois é redistribuído; ~1000 ms num pedido + ~8 ms nos outros 19 → média ≈ 59 ms.
- **4,58 s:** com os dois nós parados, são precisas 2 sondas falhadas a cada 2 s (≈ 4 s) até o HAProxy os marcar em baixo e o /health dar 503. Recuperação para 200 em ≈ 2,4 s.

## 15. Diapositivo 15 · Exp. 4.3 · Azure — Rodrigo {edge}

### Discurso (≈ 60 s)

O enunciado pedia contacto com IaaS. Criámos duas máquinas virtuais Ubuntu 24.04 na Azure, uma em Madrid e outra em Varsóvia, a cerca de 2290 km. Medimos 42,39 ms de RTT por ICMP, sem perdas, e 41,99 ms no handshake TCP. O primeiro byte de uma resposta HTTP chegou aos 84,01 ms, cerca de dois RTT: um para abrir a ligação e outro para o pedido. Concluímos que a Internet real entre duas regiões europeias tem RTT na ordem dos 40 ms, que o atraso que emulámos com tc netem, de 30 a 100 ms, está na mesma ordem de grandeza, e que os 60 ms da integração são um cenário realista. Falta saber onde vive o carrinho; o Gonçalo explica.

### Teoria essencial

- **IaaS (Infrastructure as a Service):** aluguer de máquinas virtuais, redes e discos na cloud (Azure, AWS, GCP). O enunciado pedia contacto com IaaS.
- **ICMP (ping):** mede o RTT ao nível de rede. **Handshake TCP (3-way):** SYN → SYN-ACK → ACK; custa 1 RTT antes de se poder enviar dados.
- **TTFB (Time To First Byte):** tempo até chegar o primeiro byte da resposta. Sem TLS: 1 RTT de handshake + 1 RTT de pedido/resposta ≈ 2 RTT → 84 ms ≈ 2 × 42 ms.
- **Distância e RTT:** a luz na fibra anda a ~200 000 km/s; 2290 km em linha reta dão um mínimo teórico de ~23 ms de RTT. O valor real (42 ms) é maior porque a fibra não vai em linha reta e há routers pelo caminho.
- **Ligação às escritas distribuídas:** cada confirmação entre zonas paga RTTs, tal como o HTTP paga 2 RTT; é o mesmo efeito que explica a Exp. 5.2.

## 16. Diapositivo 16 · O carrinho vive na base de dados distribuída — Gonçalo {app}

### Discurso (≈ 90 s)

A minha camada é a aplicação e o estado. A aplicação é uma API de carrinho em FastAPI, em Python, sem estado local: o cliente é identificado pelo cookie SESSIONID e qualquer nó de qualquer zona reconhece a sessão. Por isso, quando uma zona falha, o carrinho pode ser lido na outra. A pergunta é: que base de dados torna isto possível, e a que preço? Comparei duas. O Redis com Sentinel é AP, privilegia a disponibilidade: replica de forma assíncrona e confirma a escrita logo no primário; numa partição os dois lados aceitam escritas, e o custo é poder perder dados. O CockroachDB é CP, privilegia a consistência: usa consenso Raft e só confirma depois de a maioria ter a escrita; numa partição a minoria recusa, e o custo é pagar RTTs entre zonas. Um conceito central é o leaseholder: em cada intervalo de dados, um nó coordena as leituras e escritas. Fixámo-lo na Zona B, onde estão dois dos três nós, para que essa zona mantenha sempre a maioria.

### Teoria essencial

- **FastAPI:** framework web em Python. A nossa API: `/api/cart` (ler/escrever carrinho), `/api/whoami`, `/health`. Os nós são idênticos e trocáveis.
- **Redis:** base de dados chave-valor em memória, muito rápida. **Replicação assíncrona:** o primário escreve, confirma ao cliente e só depois envia às réplicas.
- **Redis Sentinel:** processos que vigiam o primário; se uma maioria de sentinelas (quórum 2 de 3) deixar de o ver, promovem uma réplica a novo primário (failover automático).
- **CockroachDB:** base de dados SQL distribuída, compatível com PostgreSQL. Divide os dados em intervalos (ranges), cada um replicado em 3 nós.
- **Raft:** algoritmo de consenso. Um líder recebe a escrita, envia-a aos seguidores e só a confirma quando a maioria (2 de 3) a guardou. Garante que uma escrita confirmada nunca se perde enquanto houver maioria.
- **Leaseholder:** nó com a «concessão» (lease) de um range; serve as leituras e coordena as escritas desse range. Normalmente coincide com o líder Raft.
- **CAP aplicado:** Redis+Sentinel = AP (responde sempre, pode divergir); CockroachDB = CP (recusa na minoria, não diverge). **PACELC:** sem partição, Redis escolhe latência (EL) e CockroachDB escolhe consistência (EC).
- **Quórum:** número mínimo de nós que têm de concordar (maioria). Com 3 nós, quórum = 2.

## 17. Diapositivo 17 · Exp. 5.2 · A consistência custa RTTs — Gonçalo {app}

### Discurso (≈ 80 s)

Este gráfico mostra a latência de uma escrita no carrinho, medida através da aplicação, em função do RTT entre zonas. O Redis, a escrever na zona do primário, fica sempre perto de 2 ms. Mas há um senão: a outra zona só vê essa escrita cerca de meio RTT depois — 30,3 ms com 60 ms de RTT, como medimos na Experiência 5.1. No CockroachDB tudo depende de onde se escreve. Na zona do leaseholder, onde está a maioria, fica abaixo de 10 ms, qualquer que seja o RTT. Da outra zona, custa vários RTTs: 252,7 ms com 60 ms de RTT. E no pior caso, com o leaseholder na zona errada, chega a 512,9 ms com 100 ms de RTT. Ou seja, a consistência paga-se em RTTs, e a posição do leaseholder é uma decisão de desempenho.

### Teoria essencial

- **Porque na zona do leaseholder é < 10 ms?** O leaseholder e a maioria (2 de 3 nós) estão na mesma zona; o consenso Raft fica todo local, sem atravessar o atraso entre zonas.
- **Porque da outra zona custa ~4 RTT?** A aplicação na Zona A fala com o nó local, que tem de ir ao leaseholder na Zona B; a transação envolve várias idas e voltas (início, escrita, confirmação). 252,7 ms ≈ 4 × 60 ms.
- **Pior caso (leaseholder em A, escrita a partir de B):** o leaseholder está na minoria; para confirmar, tem de esperar pela maioria na outra zona, e o pedido ainda atravessa a rede → ~5 RTT (512,9 ms a 100 ms).
- **Exp. 5.1 · janela de inconsistência do Redis:** tempo até a réplica da outra zona ver a escrita ≈ RTT/2 (30,3 ms a 60 ms). Durante essa janela, uma leitura na outra zona vê o valor antigo (leitura desatualizada).
- **Valores do gráfico:** Redis 2,1–2,7 ms; CRDB na zona do leaseholder 7,2–9,9 ms; outra zona 132,9 / 252,7 / 412,2 ms (30 / 60 / 100 ms); pior caso 163,3 / 314,4 / 512,9 ms.
- **Mensagem:** sem partição, o Redis escolhe latência (EL) e o CockroachDB escolhe consistência (EC) — é o «ELC» do PACELC medido.

## 18. Diapositivo 18 · Exp. 5.3 · A partição — Gonçalo {app}

### Discurso (≈ 80 s)

Este foi o teste decisivo. Isolámos a Zona A da Zona B e continuámos a escrever nas duas. O Redis aceitou novos dados dos dois lados ao mesmo tempo, porque cada lado achava que tinha o primário: é o chamado split-brain. Quando a partição terminou, o Redis reconciliou e apagou quase tudo o que tinha sido escrito do lado isolado: entre 821 e 829 escritas, 98 a 99 %. E atenção: o cliente tinha recebido «200 OK» para essas escritas, mas os dados desapareceram. O CockroachDB fez a escolha oposta: a zona sem maioria de nós recusou escritas durante cerca de 32 segundos e retomou quando a partição terminou. Preferiu ficar indisponível a aceitar escritas que pudesse vir a perder. Zero perdas. Num carrinho de compras, perder o que o cliente já viu confirmado é inaceitável, por isso a integração usa o CockroachDB, com Raft e a maioria na Zona B.

### Teoria essencial

- **Partição de rede:** as zonas ficam vivas mas sem comunicar entre si. É o «P» do CAP.
- **Split-brain:** durante a partição, cada lado elege o seu primário e há dois primários a aceitar escritas. Ao juntar, um deles é despromovido e as suas escritas são descartadas (o Redis réplica sincroniza a partir do novo primário e apaga o que tinha).
- **O que aconteceu no Redis:** as sentinelas da Zona B (2 de 3, quórum) deixam de ver o redis-a1 e promovem o redis-b1 ao fim de ~7 s; o lado A nunca deixou de escrever. Ao reconciliar, o lado A perdeu 821–829 escritas confirmadas (97,9 %–99,0 %).
- **O que aconteceu no CockroachDB:** o nó da Zona A ficou sozinho (1 de 3, sem quórum); as escritas lá não conseguiam maioria e eram canceladas pelo `statement_timeout` de 2 s → a aplicação devolvia 503. A Zona B (2 de 3) continuou a funcionar. Indisponível na minoria ~32,3–32,5 s.
- **AP vs CP na prática:** AP = responde sempre mas pode perder/divergir; CP = recusa na minoria mas nunca perde uma escrita confirmada.
- **Porque é a escolha certa para um carrinho:** um erro 503 temporário é visível e o cliente tenta outra vez; uma escrita confirmada que desaparece é um erro silencioso e quebra a confiança.

## 19. Diapositivo 19 · Integração · Exp. 6.1 — Rodrigo (esq.) e Gonçalo (dir.) {integ}

### Discurso — Rodrigo, lado esquerdo (≈ 60 s)

Na integração juntámos as três camadas num único laboratório, com 60 ms entre zonas, validado em Docker e na VM do Proxmox do DEIS. O client-a cria um carrinho na Zona A e provocamos a falha da Zona A. Testámos dois tipos de falha: o corte silencioso de uma ligação com BFD, três vezes, e a paragem dos dois nós de aplicação. Nos quatro casos o carrinho foi preservado. No corte de ligação, a interrupção típica foi de 1,64 s, com um só pedido falhado. Na falha da aplicação, a interrupção foi de 11,41 s, e o gráfico da esquerda explica porquê: os routers estão vivos, por isso o BGP sozinho não vê nada. O HAProxy tem de falhar duas sondas a cada 2 segundos para marcar os nós em baixo, cerca de 4,6 s; depois o healthcheck precisa de três falhas seguidas do /health para retirar o anúncio, cerca de 4,7 s; o resto é o cliente a reconectar à Zona B. Para encurtar este tempo, encurtam-se os intervalos de sondagem, não o BGP. O Gonçalo explica o outro tempo.

### Discurso — Gonçalo, lado direito (≈ 50 s)

No corte de ligação houve uma repetição que demorou 8,69 s em vez de 1,64. A rede tinha desviado o cliente em cerca de 1,9 s, mas a primeira leitura do carrinho ficou cerca de 6,5 s à espera. O motivo foi o leaseholder: estava no nó da Zona A, que ficou isolado, e a base de dados teve de esperar que a concessão passasse para a Zona B. Repetimos a falha com o leaseholder em cada zona: 2,1 s com ele na Zona B, cerca de 7 s com ele na Zona A. Fixar o leaseholder na zona com maioria poupa cerca de 5 segundos. Vamos ver isto a funcionar.

### Teoria essencial

- **Exp. 6.1 (quatro ensaios):** corte de ligação com BFD — repetição 1: 8,69 s (9 pedidos falhados); repetições 2 e 3: 1,64 s (1 pedido falhado); paragem dos nós de aplicação: 11,41 s (14 pedidos falhados). Estado preservado nos quatro.
- **Porque 1,64 s?** ≈ 0,9 s de deteção BFD + convergência BGP + RTT + nova ligação TCP à Zona B.
- **Cadeia de deteção da falha da aplicação:** HAProxy (`inter 2s fall 2`) ≈ 4,6 s → /health 503 → healthcheck (3 falhas a 1 s) + retirada BGP ≈ 4,7 s → cliente reconecta (retransmissão TCP e novo caminho). Total 11,41 s. Cada etapa só começa quando a anterior acaba: os tempos somam-se.
- **Transferência da lease:** quando o leaseholder fica isolado, os outros nós têm de esperar que a lease expire e eleger um novo leaseholder na maioria; durante esse tempo o range não responde (≈ 5 s a mais).
- **Diagnóstico:** feito noutro computador, com o mesmo código, 2 repetições por caso: leaseholder em B 2,16 / 2,12 s; em A 7,08 / 6,83 s.
- **Lição:** a disponibilidade de ponta a ponta depende de decisões de colocação (onde está o leaseholder) que não se veem enquanto tudo funciona.

## 20. Diapositivo 20 · Demonstração 1 — Rodrigo {edge}

### Título sugerido

- Etiqueta: **DEMONSTRAÇÃO 1 · CACHE E ESTADO**
- Título: **A edge acelera o estático; o carrinho paga a distância entre zonas**
- Alternativa mais curta: **Cache MISS → HIT e o custo de escrever o carrinho**

### Discurso (≈ 30 s + vídeo)

Antes de provocarmos falhas, vejamos o sistema integrado a funcionar. Isto foi gravado na VM 106100 do Proxmox do DEIS, com os 21 contentores e 60 ms entre zonas. Reparem em três coisas. O primeiro pedido ao ficheiro de teste vem da aplicação, em 9 ms — é um MISS; o segundo vem da RAM do HAProxy, em 4 ms — é um HIT. Depois, ao adicionar um artigo ao carrinho, o POST demora 268 ms, porque o consenso tem de atravessar as duas zonas. São dois custos numa só CDN: o estático fica na edge, o estado paga a distância. Agora provocamos uma falha de rede; Gonçalo.

### Teoria essencial

- **Ficheiro de teste da demo:** `/static/cache-demo.txt`, elegível para cache; a interface mostra os cabeçalhos reais (`X-Cache-Status`, `X-Edge-Node`).
- **268 ms vs 252,7 ms (Exp. 5.2):** o vídeo é uma execução única no Proxmox; o 252,7 ms é a média medida. Ambos ≈ 4 RTT de 60 ms.
- **9 / 4 ms vs 7,06 / 5,11 ms (Exp. 4.1):** idem — valores da gravação, não médias.
- **Ligação com a teoria:** o estático é igual para todos e pode ser copiado para a edge (cache); o carrinho é pessoal e tem de ser consistente, por isso não pode vir de cache e paga o consenso.

## 21. Diapositivo 21 · Demonstração 2 — Gonçalo {app}

### Título sugerido

- Etiqueta: **DEMONSTRAÇÃO 2 · CORTE DE LIGAÇÃO**
- Título: **A Zona A perde a ligação: o BFD desvia o cliente e o carrinho continua lá**
- Alternativa mais curta: **Corte de ligação: failover com BFD e carrinho preservado**

### Discurso (≈ 30 s + vídeo)

Nesta demonstração cortamos a ligação entre o ISP-A e a Zona A, com perda total nos dois sentidos — uma falha silenciosa. O BFD deteta-a e o cliente passa da Zona A para a Zona B em menos de um segundo. O que mais me interessa está a seguir: o cliente mantém o mesmo SESSIONID, e na Zona B o carrinho aparece com o artigo router-frr, intacto. Na consola do CockroachDB vemos um nó suspeito — o da Zona A — mas nenhum intervalo de dados indisponível, porque a Zona B tem a maioria. Ao repor a ligação, o tráfego volta sozinho à Zona A. E se a falha for da aplicação? Guilherme.

### Teoria essencial

- **O que se vê na demo:** Camada 1 (BFD + BGP desviam o tráfego), Camada 3 (mesmo SESSIONID, mesmo carrinho lido a partir de outro nó e outra zona).
- **Nó suspeito (suspect) no CockroachDB:** nó que deixou de responder aos outros; ainda não foi dado como morto. **Ranges indisponíveis = 0:** todos os intervalos têm maioria (2 de 3 réplicas na Zona B), por isso continuam a aceitar leituras e escritas.
- **Porque não há perda do carrinho:** a escrita foi confirmada pelo Raft com maioria antes da falha; a Zona B tem uma cópia confirmada.
- **0,65 s no diapositivo:** é inferior à deteção do BFD (300 ms × 3 ≈ 0,9 s). Dizer «menos de um segundo» e, se perguntarem, que o valor medido de referência é 1,64 s (Exp. 6.1) e que o tempo do vídeo depende de como a interface amostra os pedidos.
- **Regresso automático:** quando a ligação volta, a sessão BGP e o BFD restabelecem-se, o anúncio da Zona A volta a ser o preferido e o client-a regressa à Zona A.

## 22. Diapositivo 22 · Demonstração 3 — Guilherme {rede}

### Título sugerido

- Etiqueta: **DEMONSTRAÇÃO 3 · FALHA DA APLICAÇÃO**
- Título: **As aplicações da Zona A param: do 503 do HAProxy ao desvio BGP**
- Alternativa mais curta: **Falha da aplicação: o 503 da edge faz a rede mudar de zona**

### Discurso (≈ 30 s + vídeo)

Agora a falha é da aplicação. Paramos o app-a1 e o app-a2 e deixamos os routers vivos, por isso o BGP sozinho não vê nada. Primeiro, o HAProxy da Zona A marca os nós em baixo e começa a responder 503 — o cliente vê esses erros. Depois entra a cadeia: o healthcheck vê o 503, retira o anúncio BGP, e o cliente passa para a Zona B, com o carrinho intacto — neste vídeo ao fim de 7,19 s. Ao religar as aplicações, o HAProxy volta a verde, o anúncio é reposto e o tráfego regressa à Zona A sem intervenção. O Gonçalo fecha com as conclusões.

### Teoria essencial

- **Cadeia de falha aplicacional:** app em baixo → HAProxy (2 sondas falhadas a 2 s) → /health 503 → healthcheck (3 falhas a 1 s) → `no network` no frr-edge-a → BGP converge → cliente na Zona B.
- **7,19 s vs 11,41 s:** o vídeo é uma execução única; o tempo depende do ponto do ciclo de sondagem em que a falha acontece. 11,41 s é o valor medido na Exp. 6.1.
- **Erros 503 visíveis:** durante a deteção, o cliente ainda chega à Zona A e o HAProxy não tem a quem enviar; daí o período de 503 antes do desvio.
- **Regresso automático:** apps voltam → HAProxy precisa de 2 sondas OK (`rise 2`) → /health 200 → healthcheck precisa de 2 OK → volta a anunciar → tráfego regressa.
- **Porque é uma falha diferente da Demo 2:** na Demo 2 morre a ligação (o BFD vê); aqui os routers estão vivos e só o healthcheck aplicacional consegue ver.

## 23. Diapositivo 23 · Conclusões — Gonçalo {app}

### Discurso (≈ 80 s)

Para concluir, o que provámos. O BFD reduz a falha silenciosa de 193 segundos para 0,99. A cache elimina 100 % dos pedidos à aplicação nos acertos. Com Raft, o carrinho foi preservado nos quatro ensaios, enquanto o Redis perdeu até 829 escritas. E a posição do leaseholder muda cerca de 5 segundos ao failover. A grande conclusão é que a disponibilidade final é a soma da deteção de cada camada: 0,99 s do BFD, cerca de 4,6 s do HAProxy a marcar os nós em baixo, cerca de 4,7 s do healthcheck a retirar o anúncio, e até 5 s se o leaseholder estiver na zona errada. Temos limitações: o atraso é emulado, só a Experiência 4.3 usou IaaS real; há poucas repetições em vários ensaios; e com duas zonas, perder a Zona B deixa a base de dados sem maioria. Como trabalho futuro: um terceiro local, para que perder qualquer zona deixe sempre maioria; um limite de tempo por pedido HTTP na aplicação; encurtar a cadeia de deteção das falhas aplicacionais; e repetir a integração em IaaS, com as zonas em regiões reais. Obrigado.

### Teoria essencial

- **Soma das deteções:** como as camadas atuam em sequência, os tempos somam-se. Melhorar a disponibilidade = encurtar o elo mais lento (hoje, as sondagens do HAProxy e do healthcheck).
- **Terceiro local:** com nós em 3 zonas (1+1+1), perder qualquer zona deixa 2 de 3 = maioria. É a configuração recomendada para Raft. (Na v5 o diapositivo diz «ou empate»: empate não chega para o Raft; corrijam.)
- **Limite de tempo por pedido HTTP:** na Exp. 6.1, o `statement_timeout` de 2 s não limitou a espera (as consultas ficaram ~6,5 s); um timeout ao nível do pedido HTTP garantiria resposta rápida (erro ou sucesso).
- **Limitações honestas:** atraso emulado (netem) em vez de distância real; poucas repetições (ex.: diagnóstico com 2 por caso); duas zonas → assimetria (só B tem maioria).
- **Frase-resumo:** a disponibilidade de ponta a ponta não é propriedade de uma camada; é a soma das deteções de cada uma e depende de decisões de colocação invisíveis enquanto tudo funciona.

## 24. Diapositivo 24 · Obrigado. Perguntas? — Todos {integ}

### Discurso (≈ 10 s)

(Gonçalo) Obrigado pela atenção. Ficamos disponíveis para perguntas: o Guilherme responde sobre a rede e o BGP, o Rodrigo sobre a edge e a Azure, e eu sobre a aplicação e a base de dados.

### Perguntas mais prováveis e quem responde

P: Porque é que o BGP não escolhe a zona com menos latência? (Guilherme)

O processo de decisão do BGP usa local-preference, comprimento do AS-path e outros atributos, nunca a latência. Na Exp. 3.3 só mudou de zona com local-preference 200 ou AS-path prepending.

P: Porque é que usaram BFD e não só timers BGP mais curtos? (Guilherme)

Timers de 3/9 s já dão 11,17 s, e baixar mais sobrecarrega o processo BGP. O BFD é leve, independente do BGP e deteta em ≈ 0,9 s.

P: Qual é a diferença entre SERVERID e SESSIONID? (Rodrigo)

O SERVERID é do HAProxy e prende o cliente a um nó, por desempenho. O SESSIONID é da aplicação e identifica o carrinho na base de dados. Se o nó cair, o SERVERID muda, mas o SESSIONID continua a dar o mesmo carrinho.

P: Porque é que o ganho da cache é só 27 %? (Rodrigo)

Porque em laboratório a origem está a menos de 1 ms. O ganho principal é na carga: 200 pedidos à aplicação passam a 0. Com a origem longe, o ganho em latência seria muito maior.

P: Porque não ficaram com o Redis, que é muito mais rápido? (Gonçalo)

Porque numa partição perdeu entre 821 e 829 escritas já confirmadas ao cliente. Num carrinho, confirmar e depois perder é pior do que recusar durante alguns segundos.

P: O que acontece se cair a Zona B? (Gonçalo)

A base de dados fica só com 1 de 3 nós, sem maioria, e deixa de aceitar escritas. É a limitação das duas zonas; a solução é um terceiro local, no trabalho futuro.

P: Os tempos dos vídeos são diferentes dos do relatório. Porquê? (quem apresentou o vídeo)

Os vídeos são execuções únicas gravadas no Proxmox; os números do relatório são médias de várias repetições, com o protocolo de cada experiência. Estão na mesma ordem de grandeza.

P: O que é o leaseholder e porque o fixaram na Zona B? (Gonçalo)

É o nó que coordena leituras e escritas de um intervalo de dados. Na Zona B, que tem a maioria, as escritas locais ficam abaixo de 10 ms e uma falha da Zona A não obriga a transferir a concessão, o que poupa cerca de 5 s.
