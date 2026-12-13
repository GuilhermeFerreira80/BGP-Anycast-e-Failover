# Guião da apresentação — DD 2026/27, Grupo 04 (Grp04)

Global CDN: BGP Anycast, CDN Edge e Aplicação com Estado. ISEC/DEIS.

## Divisão por orador

| Orador | Slides | Tempo aproximado |
|---|---|---|
| Guilherme | 4, 5, 6, 7, 8 (Demo 1), 16, 17, 20 (Demo 2) (8) | 12,5 min |
| Rodrigo | 1, 2, 9, 10, 11, 12, 18 (7) | 10,0 min |
| Gonçalo | 3, 13, 14, 15, 19, 21 (6) | 11,0 min |
| Todos | 22 | perguntas |

Duração total prevista: cerca de 33,5 minutos (incluindo os 2 vídeos curtos de ~30 s gravados na VM 106100 do Proxmox VE do DEIS), mais perguntas.

Ordem: o Rodrigo abre, o Gonçalo apresenta a organização, o Guilherme a arquitetura e a Camada 1, o Rodrigo a Camada 2, o Gonçalo a Camada 3; na integração cada um fala da sua camada e o Gonçalo fecha.

O mesmo texto está nas notas do orador de cada slide no PowerPoint.

## Abertura

### Slide 1 — Capa

Orador: Rodrigo · cerca de 0,5 min

Bom dia. Somos o Grupo 04 e o nosso projeto é uma CDN global com três camadas: rede com BGP anycast, edge com HAProxy e uma aplicação com estado sobre uma base de dados distribuída. Cada um de nós ficou responsável por uma camada e vai apresentar a sua parte: o Guilherme a rede, eu (Rodrigo) a edge e a cloud, e o Gonçalo a aplicação e a base de dados. No fim mostramos o ensaio integrado, em que as três camadas trabalham juntas numa falha real de uma zona.

### Slide 2 — A pergunta do projeto

Orador: Rodrigo · cerca de 1,5 min

A pergunta que orientou todo o trabalho foi: como se mantém um serviço web com estado disponível e rápido quando está replicado em dois locais e um deles falha? Para responder, decompusemos o problema em três camadas. Primeiro, a rede tem de desviar os clientes para a zona que sobrevive. Depois, a edge tem de continuar a servir e a manter as sessões. Por fim, o estado do utilizador, neste caso um carrinho de compras, não se pode perder. O objetivo não foi só construir, foi medir: quanto tempo demora cada mecanismo, quantos pedidos falham e quanto custa em latência.

### Slide 3 — Como nos organizámos: cinco fases

Orador: Gonçalo · cerca de 1,5 min

Antes de qualquer trabalho técnico, na Fase 0, definimos o plano e um contrato de interfaces: endereços IP, portas, a API da aplicação e os cabeçalhos HTTP. Foi isso que nos permitiu trabalhar em paralelo. Cada um teve a sua branch no GitHub e só editava os ficheiros da sua camada. Nas Fases 1 e 2, cada um construiu e mediu a sua camada isoladamente, com stubs no lugar das outras. Na Fase 3 juntámos tudo num único laboratório e corremos a Experiência 6.1 em conjunto. Na Fase 4 fizemos revisão cruzada dos capítulos e fechámos o relatório. Todas as medições foram registadas em ficheiros CSV e todas as experiências têm captura Wireshark.

### Slide 4 — Arquitetura: duas zonas, três camadas

Orador: Guilherme · cerca de 1,5 min

Esta é a arquitetura final. Há duas zonas, A e B, como dois centros de dados. Os clientes usam sempre o mesmo endereço, o VIP 192.168.100.1, que é anunciado por BGP nas duas zonas: isto é o anycast. A rede tem cinco routers FRR: um tier-1, dois ISPs e um router de edge em cada zona. Em cada zona há um HAProxy, que é a edge da CDN, dois nós de aplicação e nós CockroachDB. A base de dados tem três nós: um na Zona A e dois na Zona B, por isso a maioria está em B. O atraso entre zonas é emulado com tc netem no tier-1; na integração usámos 60 ms de RTT.

## Camada 1 · Rede

### Slide 5 — Camada 1: BGP anycast e deteção de falhas

Orador: Guilherme · cerca de 1,5 min

Na minha camada, o objetivo foi que o mesmo prefixo fosse anunciado por duas zonas e que o tráfego mudasse de zona quando uma falha. Com anycast, cada cliente vai para a zona que o BGP considera melhor, sem saber que há duas. O ponto crítico é a deteção: se a falha é sinalizada, por exemplo a sessão TCP fecha ou o anúncio é retirado, o BGP reage logo. Mas se o enlace morre em silêncio, o BGP só percebe quando o hold timer expira, que por omissão é 180 segundos. Por isso estudámos o BFD, um protocolo leve que troca pacotes a cada 300 ms e declara o vizinho em baixo após três perdas. Usámos FRRouting 10.3.1 em contentores Docker.

### Slide 6 — Exp. 3.2: o BFD reduziu a interrupção de 193 s para 0,99 s

Orador: Guilherme · cerca de 2 min

Este gráfico resume a Experiência 3.2, a mais importante da minha camada. Provocámos falhas no enlace da Zona A e medimos quanto tempo o cliente ficou sem resposta. A escala é logarítmica. Quando a falha é sinalizada, a convergência foi de 0,14 s sem perder pacotes. Numa falha silenciosa com os timers por omissão, a interrupção foi de cerca de 193 s, com 1933 pacotes perdidos. Reduzindo os timers para 3 e 9 s, desceu para 11,17 s. Com BFD a 300 ms vezes 3, desceu para 0,99 s, com apenas 9 pacotes perdidos. A lição é que o que domina o failover não é o BGP em si, é a deteção da falha.

### Slide 7 — Exp. 3.3 e 3.4: o BGP não escolhe pela latência

Orador: Guilherme · cerca de 2 min

Na Experiência 3.3 pusemos 100 ms de atraso no caminho da Zona A com tc netem. O cliente continuou a ser servido pela Zona A, com 100,484 ms de RTT, porque o BGP escolhe pelo comprimento do AS-path e por políticas, não pela latência. Só quando aplicámos uma política explícita, local-preference ou AS-path prepending, o tráfego foi para a Zona B e o RTT desceu para cerca de 0,2 ms. Na Experiência 3.4 testámos uma falha da aplicação, que o BGP não vê, porque os routers continuam vivos. O health check consulta o /health da edge e, quando recebe 503, retira o anúncio. Comutou o tráfego em 4,72 s em média. Este é o elo que liga a minha camada à do Rodrigo.

### Slide 8 — Demo 1 (PVE): BGP anycast e failover BFD ao vivo

Orador: Guilherme · cerca de 1 min (vídeo de 33 s)

Neste vídeo curto, gravado na nossa VM 106100 (DD-Grp04-GlobalCDN) no Proxmox VE do DEIS, vemos a Camada 1 em ação. Primeiro confirmamos as sessões eBGP no tier-1 e os dois caminhos anycast para 192.168.100.0/24 no ISP-A. Depois vemos os catchments normais: o client-a é servido pela Zona A e o client-b pela Zona B. Por fim, injetamos perda total nos dois sentidos do enlace ISP-A para Edge-A: com BFD a 300 ms vezes 3, o client-a comuta automaticamente para a Zona B (edge-b / app-b2) em cerca de um segundo.

## Camada 2 · CDN Edge

### Slide 9 — Camada 2: o HAProxy como edge da CDN

Orador: Rodrigo · cerca de 1,5 min

A minha camada é a edge da CDN. Em cada zona há um HAProxy que recebe o tráfego do VIP anycast e faz três coisas. Primeiro, guarda em cache o conteúdo estático, para não ir à aplicação em cada pedido. Segundo, faz session stickiness: põe um cookie SERVERID na primeira resposta e, a partir daí, envia o mesmo utilizador sempre para o mesmo nó de aplicação. Terceiro, verifica a saúde dos nós de aplicação a cada 2 segundos e expõe um /health que responde 200 se houver nós vivos e 503 se não houver nenhum. Esse 503 é o sinal que o health check BGP do Guilherme usa. Escolhemos o HAProxy depois de o comparar com o Nginx e o Varnish.

### Slide 10 — Exp. 4.1: a cache aliviou a aplicação

Orador: Rodrigo · cerca de 1,5 min

Na Experiência 4.1 medimos o efeito da cache sobre o conteúdo estático. Com acerto na cache, o tempo médio de resposta desceu de 7,06 ms para 5,11 ms e o débito subiu de 550,90 para 762,34 pedidos por segundo, cerca de mais 38 por cento. O resultado mais importante é o terceiro: nos acertos, os servidores de aplicação deixaram de receber pedidos, o que confirmámos nas capturas. Num laboratório local a diferença de latência é pequena, porque a aplicação está a poucos microssegundos; numa CDN real, com a origem a dezenas de milissegundos, o ganho seria muito maior.

### Slide 11 — Exp. 4.2: sessões fixas e failover sem erros

Orador: Rodrigo · cerca de 1,5 min

Na Experiência 4.2 testámos a session stickiness. Em funcionamento normal, 100 por cento dos pedidos de cada sessão foram para o mesmo nó. Depois parámos esse nó a meio do teste: o HAProxy redistribuiu os pedidos pelo outro nó sem nenhum erro HTTP. O preço foi um aumento pontual da latência média para 59,11 ms, por causa dos pedidos que ficaram à espera de ligação ao nó que desapareceu até o health check o marcar em baixo. Quando caem todos os nós de uma zona, o /health da edge passa a 503 em 4,58 s. Isto só funciona porque a aplicação não guarda estado: o carrinho vive na base de dados do Gonçalo.

### Slide 12 — Exp. 4.3: contacto com IaaS na Microsoft Azure

Orador: Rodrigo · cerca de 1,5 min

Na Experiência 4.3 fizemos o contacto com IaaS pedido no enunciado. Provisionámos máquinas virtuais em duas regiões da Microsoft Azure, Madrid e Varsóvia, e medimos o RTT real entre elas: 42,39 ms. Isto serviu para validar o laboratório: os atrasos que emulámos com tc netem, entre 30 e 100 ms, estão na mesma ordem de grandeza de ligações reais entre regiões europeias. Os 60 ms usados na integração são, portanto, um cenário realista e até um pouco pessimista.

## Camada 3 · App e BD

### Slide 13 — Camada 3: onde vive o carrinho?

Orador: Gonçalo · cerca de 2 min

A minha camada é a aplicação e o estado. A aplicação é uma API de carrinho de compras sem estado local: o utilizador é identificado pelo cookie SESSIONID e o carrinho fica numa base de dados partilhada pelas duas zonas. A pergunta é que base de dados usar. O teorema CAP diz que, numa partição, temos de escolher entre consistência e disponibilidade; o PACELC acrescenta que, sem partição, escolhemos entre latência e consistência. Comparei duas opções reais. O Redis com replicação assíncrona e Sentinel é rápido mas pode perder escritas. O CockroachDB usa consenso Raft: cada escrita só é confirmada quando a maioria dos nós a tem, o que é mais lento mas não perde dados. Um conceito central é o leaseholder, o nó que coordena as leituras e escritas de cada intervalo de dados.

### Slide 14 — Exp. 5.2: a consistência custa RTTs

Orador: Gonçalo · cerca de 2 min

Este gráfico é da Experiência 5.2: latência de escrita, medida através da aplicação, em função do RTT entre zonas, de 0 a 100 ms. O Redis, a escrever na zona do primário, fica sempre à volta de 2 ms, mas na Experiência 5.1 vimos que a outra zona só vê a escrita cerca de meio RTT depois, 30,264 ms a 60 ms de RTT. No CockroachDB depende de onde se escreve e de onde está o leaseholder. A escrever na zona do leaseholder, com a maioria, fica abaixo de 10 ms. A escrever da outra zona, custa vários RTTs: 252,7 ms a 60 ms de RTT. O pior caso, leaseholder em A e escrita em B, chega a 512,9 ms a 100 ms de RTT. Por isso fixei o leaseholder na Zona B, onde está a maioria.

### Slide 15 — Exp. 5.3: numa partição, o Redis perde dados

Orador: Gonçalo · cerca de 1,5 min

A Experiência 5.3 é o teste decisivo. Isolei a Zona A da Zona B e continuei a escrever nas duas. O Redis aceitou escritas nas duas zonas, porque cada lado achava que tinha o primário. Quando a partição terminou e o Sentinel reconciliou, deitou fora entre 821 e 829 escritas que já tinham sido confirmadas ao cliente: entre 97,9 e 99 por cento das escritas da zona minoritária. O CockroachDB fez a escolha oposta: recusou escritas na zona sem maioria durante 32,3 a 32,5 segundos, mas não perdeu nenhuma escrita. Para um carrinho de compras, perder o que o cliente já viu confirmado é inaceitável, por isso a integração usa o CockroachDB.

## Fase 3 · Integração

### Slide 16 — Exp. 6.1: o failover de ponta a ponta

Orador: Guilherme · cerca de 1,5 min

Na Fase 3 juntámos as três camadas num único laboratório — validado em Docker Desktop e também na nossa cloud privada Proxmox VE do DEIS (VM 106100, 21 contentores em Linux nativo com 12 PASS e 0 FAIL): as duas LANs das zonas são partilhadas pelos routers, pelos HAProxy, pelos nós de aplicação e pelos nós CockroachDB, e a replicação entre zonas atravessa os cinco routers e o netem a 60 ms. O cenário da Experiência 6.1 foi este: o client-a cria um carrinho com dois artigos na Zona A, depois provocamos a falha da Zona A e verificamos se o cliente continua a ser servido pela Zona B com o mesmo carrinho. Testámos duas falhas: um enlace que morre em silêncio, com BFD ativo, repetido três vezes, e a paragem de todos os nós de aplicação da Zona A. Cada um capturou a sua camada no mesmo ensaio: Cap06-01 a rede, Cap06-02 a edge e Cap06-03 a aplicação.

### Slide 17 — Resultados: o carrinho sobreviveu às quatro falhas

Orador: Guilherme · cerca de 2 min

Estes são os resultados das quatro falhas. Na falha silenciosa do enlace com BFD, as repetições 2 e 3 tiveram uma interrupção de 1,64 s com um único pedido falhado. Isto bate certo com o limiar do BFD, cerca de 0,9 s, somado ao RTT e a uma nova ligação TCP à Zona B. A captura Cap06-01 mostra a queda da sessão BFD na porta UDP 3784, a retirada da rota e o cliente a passar pelo tier-1 para a Zona B. A repetição 1 demorou 8,69 s; o Gonçalo vai explicar porquê. A paragem das aplicações demorou 11,41 s, e o Rodrigo explica essa cadeia a seguir. O ponto principal: o estado foi preservado nos quatro casos.

### Slide 18 — A cadeia de deteção explica os 11,41 s

Orador: Rodrigo · cerca de 2 min

Na paragem dos nós de aplicação da Zona A, os routers continuam vivos, por isso o BGP sozinho não vê nada. A deteção depende de uma cadeia. Primeiro, o HAProxy da Zona A tem de falhar dois checks seguidos, a cada 2 segundos, para marcar os dois nós em baixo. Só então o /health da edge passa a 503; nos testes isolados isso demorou 4,58 s. Depois, o script de health check do Guilherme tem de reparar no 503 e retirar o anúncio BGP, o que nos testes isolados demorou 4,72 s em média. Por fim, a rota é retirada e o cliente reconecta à Zona B. A soma destas etapas dá os 11,41 s medidos, com 14 pedidos falhados. A conclusão é que, para encurtar este tempo, temos de encurtar os intervalos de sondagem, não o BGP.

### Slide 19 — O carrinho foi preservado; o leaseholder decidiu o tempo

Orador: Gonçalo · cerca de 2 min

Na minha camada, o resultado principal é que o carrinho chegou intacto à Zona B nos quatro ensaios. Na captura Cap06-03, a primeira resposta 200 da app-b1 traz exatamente os dois artigos criados na Zona A, router-frr e switch-l3, com o mesmo SESSIONID. Analisei também porque é que a repetição 1 demorou 8,69 s. A rede convergiu em cerca de 1,9 s, mas o primeiro SELECT ficou cerca de 6,5 s sem resposta: o leaseholder do carrinho estava no db-a1, que tinha ficado isolado, e a base de dados teve de esperar pela transferência da concessão. Para o confirmar, repeti a falha com o leaseholder em cada zona. Com o leaseholder em B, a interrupção foi de 2,1 s; com o leaseholder em A, de 6,8 a 7,1 s. Fixar o leaseholder na zona com maioria poupa cerca de 5 segundos.

### Slide 20 — Demo 2 (PVE): Exp. 6.1 — failover ponta a ponta com estado preservado

Orador: Guilherme · cerca de 1 min (vídeo de 30 s)

Para fechar a integração, este segundo vídeo mostra o ensaio ponta a ponta a correr na VM 106100 do Proxmox VE do DEIS, com os 21 contentores das três camadas e 60 ms de RTT entre zonas. O client-a cria um carrinho na Zona A (edge-a / app-a1) com o artigo router-frr e recebe o cookie SESSIONID. De seguida cortamos o enlace da Zona A nos dois sentidos. Quando o client-a volta a consultar o carrinho com o mesmo SESSIONID, já é servido pela Zona B (edge-b / app-b2) com HTTP 200 OK e exatamente o mesmo carrinho intacto.

## Fecho

### Slide 21 — Conclusões e trabalho futuro

Orador: Gonçalo · cerca de 2 min

Para concluir: a disponibilidade de ponta a ponta não é uma propriedade de nenhuma camada isolada. É a soma dos tempos de deteção de cada camada e depende de decisões de colocação que não se veem enquanto tudo funciona, como a localização do leaseholder. O contrato de interfaces foi o que nos permitiu integrar sem alterar a lógica de nenhuma camada, e a portabilidade do Docker Compose permitiu-nos correr os mesmos 21 contentores sem alterações tanto localmente como na cloud privada Proxmox VE do DEIS. As principais limitações são que o atraso é emulado e que vários ensaios têm poucas repetições. Como trabalho futuro, propomos um terceiro local para que a perda de qualquer zona deixe uma maioria viva, um limite de tempo por pedido HTTP na aplicação, encurtar a cadeia de deteção das falhas aplicacionais e repetir a integração em IaaS, com as zonas em regiões reais.

### Slide 22 — Obrigado. Perguntas?

Orador: Todos

Agradecemos a atenção. Cada um responde às perguntas sobre a sua camada: o Guilherme sobre a rede e o BGP, o Rodrigo sobre a edge e a Azure, e o Gonçalo sobre a aplicação e a base de dados. As perguntas sobre a integração podem ser respondidas por qualquer um, porque todos acompanhámos o ensaio.

