# Guião da apresentação: DD 2026/27, Grupo 04

Global CDN: BGP anycast, edge e aplicação com estado. DEIS-ISEC.

Ficheiro: `apresentacao/DD-2627-Grp04-Apresentacao-v2.pptx` (o mesmo texto está nas notas do orador de cada slide).

## Divisão por orador

| Orador | Slides |
|---|---|
| Rodrigo | 1, 2, 8, 9, 10, 16, 18 |
| Guilherme | 3, 5, 6, 7, 14, 17 |
| Gonçalo | 4, 11, 12, 13, 19 |
| Rodrigo e Gonçalo | 15 |
| Todos | 20 |

### Slide 1: Capa

Orador: Rodrigo

Bom dia. Somos o Grupo 04 e apresentamos uma CDN global em duas zonas com três camadas: rede com BGP anycast, edge com HAProxy e uma aplicação com estado sobre uma base de dados distribuída. Cada um de nós ficou com uma camada; no fim mostramos o ensaio integrado, em que as três trabalham juntas perante a falha de uma zona.

### Slide 2: O que foi pedido e o que entregámos

Orador: Rodrigo

A proposta aprovada pelo docente tinha três camadas e uma exigência: duas zonas como prova de conceito, com vários routers FRR a mostrar a hierarquia de ISPs, e uma aplicação com estado, que era o verdadeiro desafio. Esta tabela liga cada pedido ao que construímos e à experiência que o mede. A parte que nos distingue é a aplicação com estado e a integração: não nos ficámos pelo BGP.

### Slide 3: Arquitetura

Orador: Guilherme

Esta é a arquitetura final. Os clientes usam sempre o mesmo endereço, 192.168.100.1, anunciado por BGP pelas duas zonas: isto é o anycast. A rede tem cinco routers FRR, que mostram a hierarquia de ISPs: um tier-1, dois ISPs e um router de borda por zona. Em cada zona há um HAProxy, dois nós de aplicação e nós CockroachDB. A base de dados tem três nós, um na Zona A e dois na Zona B, por isso a maioria está em B. O atraso entre zonas é emulado com tc netem no tier-1; na integração usámos 60 ms de RTT.

### Slide 4: Como garantimos que os resultados são fiáveis

Orador: Gonçalo

Antes de qualquer trabalho técnico, definimos um contrato de interfaces com endereços, portas, a API e os cabeçalhos HTTP, e cada um trabalhou na sua branch. Isso permitiu medir cada camada isoladamente e depois juntar tudo sem alterar a lógica de nenhuma. Os mesmos 21 contentores correm em Docker Desktop e na VM 106100 do Proxmox VE do DEIS, e a Azure serve para validar o realismo do atraso. Todas as medições estão em CSV e todas as experiências têm captura Wireshark.

### Slide 5: Camada 1: anycast com BGP

Orador: Guilherme

Na minha camada, o objetivo foi que o mesmo prefixo fosse anunciado por duas zonas e que o tráfego mudasse de zona quando uma falha. Com anycast, cada cliente vai para a zona que o BGP considera melhor. Na Experiência 3.1, o eBGP convergiu em 3,54 segundos e cada cliente foi servido pela sua zona, em cerca de 0,3 ms. A topologia tem cinco routers para mostrar a hierarquia de ISPs e transit providers que o docente pediu.

### Slide 6: Exp. 3.2: o BFD reduziu a interrupção

Orador: Guilherme

Este gráfico resume a Experiência 3.2, a mais importante da minha camada, em escala logarítmica. Quando a falha é sinalizada, a convergência foi de 0,14 s. Numa falha silenciosa com os timers por omissão, a interrupção foi de cerca de 193 segundos, com 1933 pacotes perdidos. Reduzindo os timers para 3 e 9 segundos desceu para 11,17 s. Com BFD a 300 ms vezes 3, desceu para 0,99 s, com apenas 9 pacotes perdidos. A lição é que o que domina o failover não é o BGP em si, é a deteção da falha.

### Slide 7: Exp. 3.3 e 3.4: latência e falhas aplicacionais

Orador: Guilherme

O tc netem dá realismo ao laboratório: latência, jitter e perda. Na Experiência 3.3 pusemos 100 ms de atraso na Zona A e o cliente continuou a ser servido por ela, porque o BGP escolhe pelo comprimento do AS-path e por políticas, não pela latência. Só com local-preference ou AS-path prepending o tráfego passou para a Zona B. Na Experiência 3.4, a falha é da aplicação, que o BGP não vê; o healthcheck consulta o /health da edge e retira o anúncio ao fim de 4,72 s em média. Este é o elo que liga a minha camada à do Rodrigo.

### Slide 8: Camada 2: o HAProxy como edge da CDN

Orador: Rodrigo

A minha camada é a edge da CDN. Em cada zona há um HAProxy que recebe o tráfego do VIP anycast e faz três coisas. Guarda em cache o conteúdo estático. Faz session stickiness com um cookie SERVERID, que é diferente do SESSIONID da aplicação: um prende o cliente a um nó, o outro identifica o carrinho. E verifica a saúde dos nós a cada 2 segundos, expondo um /health que responde 200 se houver nós vivos e 503 se não houver nenhum. Esse 503 é o sinal que o healthcheck BGP usa.

### Slide 9: Exp. 4.1 e 4.2: cache e stickiness

Orador: Rodrigo

Na Experiência 4.1, com acerto na cache o tempo médio desceu de 7,06 para 5,11 ms e o débito subiu cerca de 38 por cento. O resultado mais importante é que, nos acertos, os servidores de aplicação deixaram de receber pedidos, o que confirmámos nas capturas. Na 4.2, em funcionamento normal 100 por cento dos pedidos de cada sessão foram para o mesmo nó. Parámos esse nó a meio e o HAProxy redistribuiu os pedidos sem nenhum erro HTTP; o preço foi uma latência média de 59 ms. Quando caem todos os nós, o /health passa a 503 em 4,58 segundos.

### Slide 10: Exp. 4.3: contacto com IaaS na Azure

Orador: Rodrigo

Na Experiência 4.3 fizemos o contacto com IaaS pedido no enunciado. Provisionámos duas máquinas virtuais na Microsoft Azure, em Madrid e em Varsóvia, e medimos o RTT real entre elas: 42,39 ms por ICMP e 41,99 ms no handshake TCP. O primeiro byte HTTP chegou ao fim de 84 ms, cerca de dois RTT. Isto valida o laboratório: os atrasos que emulámos com tc netem, entre 30 e 100 ms, estão na mesma ordem de grandeza de ligações reais entre regiões europeias.

### Slide 11: Camada 3: onde vive o carrinho

Orador: Gonçalo

A minha camada é a aplicação e o estado. A aplicação é uma API de carrinho sem estado local: o utilizador é identificado pelo cookie SESSIONID e o carrinho fica numa base de dados partilhada pelas duas zonas. O teorema CAP diz que, numa partição, temos de escolher entre consistência e disponibilidade, e o PACELC acrescenta que, sem partição, escolhemos entre latência e consistência. Comparei duas opções reais: o Redis com replicação assíncrona e Sentinel, rápido mas que pode perder escritas, e o CockroachDB, com consenso Raft, mais lento mas sem perdas. Um conceito central é o leaseholder, o nó que coordena cada intervalo de dados.

### Slide 12: Exp. 5.2: a consistência custa RTTs

Orador: Gonçalo

Este gráfico é da Experiência 5.2: latência de escrita, medida através da aplicação, em função do RTT entre zonas. O Redis, a escrever na zona do primário, fica sempre à volta de 2 ms, mas na Experiência 5.1 vimos que a outra zona só vê a escrita cerca de meio RTT depois. No CockroachDB depende de onde se escreve e de onde está o leaseholder. Na zona do leaseholder, com a maioria, fica abaixo de 10 ms. Da outra zona, custa vários RTTs: 252,7 ms a 60 ms de RTT. O pior caso chega a 512,9 ms a 100 ms. Por isso fixei o leaseholder na Zona B, onde está a maioria.

### Slide 13: Exp. 5.3: numa partição, o Redis perde dados

Orador: Gonçalo

A Experiência 5.3 é o teste decisivo. Isolei a Zona A da Zona B e continuei a escrever nas duas. O Redis aceitou escritas nas duas zonas, porque cada lado achava que tinha o primário. Quando a partição terminou, o Sentinel reconciliou e descartou entre 821 e 829 escritas que já tinham sido confirmadas ao cliente. O CockroachDB fez a escolha oposta: recusou escritas na zona sem maioria durante cerca de 32 segundos, mas não perdeu nenhuma. Para um carrinho de compras, perder o que o cliente já viu confirmado é inaceitável, por isso a integração usa o CockroachDB.

### Slide 14: Exp. 6.1: o failover de ponta a ponta

Orador: Guilherme

Na Fase 3 juntámos as três camadas num único laboratório, validado em Docker Desktop e na cloud privada Proxmox VE do DEIS. O cenário: o client-a cria um carrinho na Zona A, provocamos a falha da Zona A e verificamos se o cliente continua a ser servido pela Zona B com o mesmo carrinho. Testámos dois tipos de falha, um enlace que morre em silêncio, com BFD, repetido três vezes, e a paragem de todos os nós de aplicação. As repetições 2 e 3 tiveram 1,64 s e um pedido falhado; a primeira demorou 8,69 s e o Gonçalo explica porquê; a paragem das aplicações demorou 11,41 s e o Rodrigo explica essa cadeia. O estado foi preservado nos quatro casos.

### Slide 15: Porque demorou cada tempo

Orador: Rodrigo e Gonçalo

Rodrigo: na paragem dos nós de aplicação, os routers continuam vivos, por isso o BGP sozinho não vê nada. O HAProxy tem de falhar duas sondas, a cada 2 s, para marcar os nós em baixo, cerca de 4,6 s; depois o healthcheck tem de ver o 503 e retirar o anúncio, cerca de 4,7 s. A soma dá os 11,41 s medidos. Gonçalo: na repetição 1 do enlace, a rede convergiu em cerca de 1,9 s, mas o primeiro SELECT ficou cerca de 6,5 s sem resposta, porque o leaseholder do carrinho estava no db-a1, isolado. Repeti a falha com o leaseholder em cada zona: 2,1 s com o leaseholder em B e 6,8 a 7,1 s com ele em A. Fixar o leaseholder na zona com maioria poupa cerca de 5 segundos.

### Slide 16: Demonstração 1: cache contra estado

Orador: Rodrigo

Este vídeo, gravado na VM 106100, mostra na interface da aplicação os cabeçalhos reais de cada resposta. O primeiro clique em Testar Cache dá MISS, 9 ms, servido pela aplicação; o segundo dá HIT, 4 ms, servido da RAM do HAProxy. Já a escrita no carrinho demora 268 ms, porque o CockroachDB precisa de consenso entre as duas zonas. A CDN acelera o que é estático, o estado paga a distância.

### Slide 17: Demonstração 2: failover BGP e BFD

Orador: Guilherme

Neste vídeo injetamos perda total nos dois sentidos do enlace entre o ISP-A e a Zona A. Com o BFD, a interface regista o failover da Zona A para a Zona B em menos de um segundo, e o cliente continua com o mesmo SESSIONID e o mesmo carrinho. Na consola do CockroachDB vemos um nó suspeito, mas zero intervalos indisponíveis, porque a Zona B tem a maioria. Ao restaurar o enlace, o tráfego regressa sozinho à Zona A.

### Slide 18: Demonstração 3: falha aplicacional

Orador: Rodrigo

Aqui param os dois nós de aplicação da Zona A, com os routers vivos. O HAProxy marca os nós em baixo, o /health passa a 503 e o healthcheck retira o anúncio BGP: o cliente vê um período de erros 503 e depois passa para a Zona B, com o carrinho intacto. Ao religar as aplicações, o HAProxy volta a verde e o tráfego regressa sozinho à Zona A.

### Slide 19: Conclusões e trabalho futuro

Orador: Gonçalo

Para concluir: a disponibilidade de ponta a ponta não é uma propriedade de nenhuma camada isolada. É a soma dos tempos de deteção de cada camada e depende de decisões de colocação que não se veem enquanto tudo funciona, como a posição do leaseholder. As principais limitações são que o atraso é emulado e que vários ensaios têm poucas repetições; com apenas duas zonas, perder a Zona B deixa a base de dados sem maioria. Como trabalho futuro, propomos um terceiro local, um limite de tempo por pedido HTTP, encurtar a cadeia de deteção das falhas aplicacionais e repetir a integração em IaaS.

### Slide 20: Perguntas

Orador: Todos

Cada um responde às perguntas sobre a sua camada: o Guilherme sobre a rede e o BGP, o Rodrigo sobre a edge e a Azure, e o Gonçalo sobre a aplicação e a base de dados. As perguntas sobre a integração podem ser respondidas por qualquer um.
