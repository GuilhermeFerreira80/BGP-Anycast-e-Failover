# Guia de Estudo — Global CDN (Grupo 04)

DD 2026/27 · ISEC/DEIS · Guilherme Ferreira, Rodrigo Andrade, Gonçalo Fresco · versão de 13/12/2026

Este guia parte do zero. Não precisas de saber o que é BGP, cache ou base de dados distribuída: cada conceito é explicado com uma comparação do dia a dia antes de aparecer no projeto. Lê pela ordem: primeiro os conceitos, depois o sistema montado, depois as experiências.

## 0. Como ler este guia

O guia está dividido em quatro partes:

| Parte | Secções | O que vais aprender |
|---|---|---|
| A · Conceitos | 1 a 5 | O problema e todas as ideias de que precisas, uma de cada vez, sem números |
| B · O sistema | 6 | Como as peças encaixam, seguindo a viagem de um pedido |
| C · Experiências | 7 a 11 | O que testámos, o que aconteceu e o que isso quer dizer |
| D · Revisão | 12 a 14 | Cábula de números, perguntas da defesa e glossário |

Ao longo do texto vais encontrar caixas coloridas:

> [imagina] Uma comparação com o dia a dia, para perceberes a ideia antes do termo técnico.

> [projeto] Onde é que aquele conceito aparece no nosso trabalho.

> [resumo] A ideia a reter, numa ou duas frases.

> [defesa] Uma frase pronta a usar na apresentação ou na discussão com o docente.

Conselho: não tentes decorar números na primeira leitura. Primeiro percebe as ideias (Parte A e B). Os números só fazem sentido depois.

## 1. O problema que o projeto resolve {deep}

### Uma loja online com carrinho de compras

Imagina uma loja online. O cliente vai pondo artigos no carrinho e o site tem de se lembrar desse carrinho até ao fim da compra.

A forma mais simples de montar isto é ter um único servidor, num único sítio. Mas isso tem dois problemas:

1. Lentidão: um cliente que esteja longe do servidor espera mais por cada resposta, porque os dados têm de viajar até lá e voltar.
2. Fragilidade: se esse servidor ou esse centro de dados avaria, a loja inteira deixa de funcionar.

A solução usada pelas grandes empresas é ter cópias do serviço em vários sítios do mundo. No nosso projeto usamos dois sítios, a que chamamos Zona A (por exemplo, Europa) e Zona B (por exemplo, América).

> [imagina] Uma cadeia de lojas com duas filiais em cidades diferentes. Cada cliente vai à filial mais perto. Se uma filial fechar, os clientes passam a ir à outra, e a ficha de cliente tem de estar disponível nas duas.

### As três perguntas que isto levanta

Ter duas zonas parece simples, mas cria três problemas diferentes. Cada elemento do grupo tratou de um:

| Pergunta | Camada | Quem |
|---|---|---|
| Como é que cada cliente chega à zona mais perto e muda sozinho para a outra se essa avariar? | 1 · Rede | Guilherme |
| Como é que cada zona responde depressa e reparte o trabalho por vários servidores? | 2 · Edge (CDN) | Rodrigo |
| Como é que o carrinho continua lá quando o cliente muda de zona? | 3 · Aplicação e estado | Gonçalo |

### O que fizemos, numa frase

> [resumo] Construímos esta loja em ponto pequeno, dentro de um computador, com duas zonas e todas as peças de uma rede real. Depois provocámos avarias de propósito e medimos quanto tempo o cliente fica sem serviço e se o carrinho se perde.

A unidade curricular chama-se Disponibilidade e Desempenho. São exatamente as duas coisas que medimos:
- Disponibilidade: o serviço está a funcionar? Quanto tempo esteve parado? Perdeu dados?
- Desempenho: quão rápido responde? Quantos pedidos aguenta por segundo?

## 2. Conceitos de rede, do zero {rede}

Esta secção explica a Camada 1, a do Guilherme: como os dados chegam de um sítio a outro e como a rede reage a avarias.

### Endereço IP e pacotes

Em uma frase: um endereço IP é a morada de uma máquina na rede.

Um endereço IP tem este aspeto: `172.16.1.21`. Quando uma máquina envia dados a outra, os dados são partidos em pequenos pedaços chamados pacotes. Cada pacote leva escrita a morada de destino, como uma carta.

Um conjunto de moradas com o mesmo início chama-se rede ou prefixo, e escreve-se com uma barra:
- `172.16.1.0/24` quer dizer «todas as moradas que começam por 172.16.1», ou seja, 256 moradas;
- `/32` quer dizer uma única morada.

> [imagina] O prefixo /24 é uma rua inteira; o /32 é uma porta concreta dessa rua.

> [projeto] A Zona A usa a «rua» `172.16.1.x` e a Zona B usa a `172.16.2.x`. O final indica o papel de cada máquina: `.1` é o router, `.10` o proxy, `.21` e `.22` as aplicações, `.31` e `.32` as bases de dados.

### Router

Em uma frase: um router é uma máquina que recebe pacotes e decide por onde os enviar a seguir.

> [imagina] Uma rotunda com placas. Cada pacote chega, o router lê a morada de destino e escolhe a saída certa.

> [projeto] Usámos cinco routers feitos com o programa FRRouting (FRR), uma versão gratuita do software que corre em routers profissionais.

### Contentor (Docker)

Em uma frase: um contentor é uma espécie de mini-computador que corre dentro do teu computador.

Com o Docker conseguimos ter mais de 20 «máquinas» (routers, proxies, aplicações, bases de dados) num só portátil. O Docker Compose é um ficheiro de texto que diz que contentores ligar e como estão ligados entre si. Assim, qualquer pessoa reproduz o laboratório com um só comando.

> [projeto] O laboratório completo tem 21 contentores. Correu no portátil e também, sem alterações, numa máquina virtual da cloud privada Proxmox do DEIS.

### Sistemas autónomos

A Internet não é uma rede única: é a soma de milhares de redes independentes (operadores como MEO, NOS, empresas, universidades). Cada uma chama-se sistema autónomo (AS) e tem um número.

As redes estão organizadas em níveis: um operador grande (Tier-1) liga operadores regionais (ISP), que por sua vez ligam os clientes e as empresas.

> [projeto] Imitámos esta hierarquia com cinco sistemas autónomos:

| Router | Número do AS | Papel |
|---|---|---|
| frr-tier1 | 65000 | Operador grande, liga os dois ISP |
| frr-isp-a | 65001 | Operador regional da Zona A (liga o client-a) |
| frr-isp-b | 65002 | Operador regional da Zona B (liga o client-b) |
| frr-edge-a | 65101 | Entrada da Zona A |
| frr-edge-b | 65102 | Entrada da Zona B |

### BGP: como a Internet escolhe caminhos

Em uma frase: o BGP é a «conversa» que os sistemas autónomos têm entre si para dizer que moradas conseguem alcançar.

Cada router diz aos vizinhos: «para chegar à rua X, podes passar por mim». A isto chama-se anunciar um prefixo. Quando deixa de conseguir, diz «já não chego lá»: retira o anúncio.

Quando um router recebe vários caminhos para o mesmo destino, escolhe um seguindo uma lista de regras por ordem. A regra mais conhecida é preferir o caminho que atravessa menos sistemas autónomos.

> [atencao] O BGP não mede a velocidade dos caminhos. Escolhe pelo número de sistemas autónomos e pelas regras que o administrador definir. Um caminho curto mas lento continua a ser escolhido. Vamos provar isto numa experiência (secção 7).

Detalhes que podem perguntar:
- o BGP conversa por TCP (um tipo de ligação fiável, que garante que nada se perde) na porta 179;
- as mensagens principais são OPEN (apresentação), UPDATE (anunciar ou retirar caminhos), KEEPALIVE («ainda estou vivo») e NOTIFICATION (erro, vou desligar).

### Anycast: a mesma morada em dois sítios

Em uma frase: anycast é anunciar o mesmo endereço a partir de vários sítios, para que cada cliente vá parar ao mais próximo.

Normalmente cada morada pertence a uma só máquina (unicast). No anycast, duas máquinas em sítios diferentes têm a mesma morada, e o BGP leva cada cliente à que estiver «mais perto» (pelas regras do BGP).

> [imagina] Duas filiais com a mesma morada, em cidades diferentes. O carteiro entrega cada carta na filial mais próxima. Se uma filial fechar e avisar os correios, as cartas passam a ir todas para a outra, sem o cliente mudar nada.

> [projeto] O endereço do serviço é `192.168.100.1` (chamamos-lhe VIP, de endereço virtual). As duas zonas anunciam a rede `192.168.100.0/24`. O client-a fica mais perto da Zona A e o client-b da Zona B. Se a Zona A deixar de anunciar, o client-a passa automaticamente para a Zona B.

> [atencao] Se a rede mudar o cliente de zona a meio de uma ligação, a nova zona não conhece essa ligação e corta-a. O cliente tem de abrir uma ligação nova. Por isso o carrinho não pode estar guardado na memória de um servidor de uma zona: tem de estar num sítio que as duas zonas conseguem ler (secção 4).

### Detetar avarias: keepalive, Hold Timer e BFD

Para mudar o cliente de zona, primeiro a rede tem de perceber que algo avariou. Há dois tipos de avaria:

1. Avaria com aviso: o router é desligado de forma organizada e despede-se dos vizinhos. A mudança é imediata.
2. Avaria silenciosa: um cabo é cortado e ninguém avisa. Os vizinhos só percebem pela falta de notícias.

Para as avarias silenciosas, o BGP usa dois temporizadores:
- KEEPALIVE: cada router diz «estou vivo» de 60 em 60 segundos;
- Hold Timer: se passarem 180 segundos sem notícias, dá o vizinho como morto.

Isto quer dizer que, com os valores por omissão, uma avaria silenciosa pode deixar o serviço parado cerca de 3 minutos.

> [imagina] Numa chamada telefónica o outro lado deixa de falar. Se só desligares ao fim de 3 minutos de silêncio, perdes muito tempo. O BFD é como ouvir a respiração da outra pessoa: dás logo pela falta.

O BFD é um protocolo muito leve que troca pequenos pacotes a cada 300 milissegundos. Se falharem 3 seguidos (cerca de 0,9 segundos), avisa o BGP de que o vizinho caiu. Fala por UDP na porta 3784.

### Latência, RTT e tc netem

Em uma frase: latência é o tempo que os dados demoram a chegar; o RTT é o tempo de ida e volta.

> [imagina] Atiras uma bola contra uma parede e contas o tempo até ela voltar à tua mão. Quanto mais longe a parede, maior o RTT.

Dentro de um só computador tudo é quase instantâneo (menos de 1 milissegundo). Entre a Europa e a América, um RTT real é da ordem dos 100 milissegundos. Para o laboratório ser realista, usamos o `tc netem`, uma ferramenta do Linux que atrasa os pacotes de propósito.

> [projeto] Combinámos sempre falar em RTT entre zonas: 0, 30, 60 e 100 ms (metade do atraso em cada sentido). No teste final usámos 60 ms. Para confirmar que estes valores são realistas, o Rodrigo mediu uma rede real na Azure: entre Madrid e Varsóvia, 42 ms.

### Health check: a rede não sabe se a aplicação está viva

Problema: o router de uma zona pode estar perfeito, mas a aplicação por trás pode ter morrido. O BGP só olha para a rede, por isso continua a anunciar a zona e os clientes recebem erros.

A solução é um health check (verificação de saúde): um pequeno programa que pergunta regularmente ao serviço «estás bem?».

> [imagina] Um segurança que, de segundo a segundo, pergunta ao balcão se está a atender. Se não responder 3 vezes seguidas, põe a placa «fechado» na porta.

> [projeto] O script `healthcheck_bgp.sh` pergunta ao proxy da zona (`GET /health`) cerca de uma vez por segundo. Após 3 falhas seguidas retira o anúncio BGP da zona; após 2 sucessos volta a anunciá-lo.

## 3. Conceitos da web e da edge, do zero {edge}

Esta secção explica a Camada 2, a do Rodrigo: o que acontece quando o pedido chega a uma zona.

### HTTP: pedidos e respostas

Quando abres um site, o browser envia um pedido HTTP e o servidor devolve uma resposta. Os pedidos mais comuns:
- GET: ler alguma coisa (ver o carrinho);
- POST: enviar ou criar alguma coisa (pôr um artigo no carrinho);
- DELETE: apagar (esvaziar o carrinho).

Cada resposta traz um código de estado:
- 200: correu bem; 201: foi criado;
- 503: serviço indisponível (o servidor existe, mas não consegue responder).

Pedidos e respostas levam cabeçalhos: etiquetas com informação extra. Por exemplo, o nosso `X-Zone: B` diz que zona respondeu.

### Proxy reverso e CDN

Em uma frase: um proxy reverso é uma porta de entrada que recebe todos os pedidos e os passa aos servidores que estão por trás.

> [imagina] A receção de um hotel. Os clientes falam sempre com a receção, que encaminha cada pedido para o quarto ou serviço certo. O cliente nunca precisa de saber quantos quartos há.

Uma CDN (Content Delivery Network) é uma rede de muitos destes proxies espalhados pelo mundo, perto dos clientes. O proxy de cada local chama-se edge (borda), porque está na borda da rede, junto ao utilizador.

> [projeto] Cada zona tem um proxy HAProxy (`edge-a` e `edge-b`). É ele que tem o endereço anycast `192.168.100.1`. Atrás de cada proxy há dois servidores de aplicação (`app-a1` e `app-a2` na Zona A; `app-b1` e `app-b2` na Zona B).

### Cache

Em uma frase: cache é guardar uma cópia de uma resposta para a dar logo da próxima vez, sem voltar a pedir ao servidor.

> [imagina] Ter leite no frigorífico em vez de ir ao supermercado de cada vez que queres um copo.

Só se guardam coisas que não mudam, como imagens e ficheiros fixos (no projeto, tudo o que está em `/static`). O carrinho (`/api`) muda a toda a hora e nunca pode ser guardado.

Três palavras a saber:
- HIT: a resposta estava na cache e foi dada logo;
- MISS: não estava, o proxy teve de a ir buscar ao servidor (e guardou-a);
- BYPASS: não se pode guardar, vai sempre ao servidor.

O servidor diz o que se pode guardar através do cabeçalho `Cache-Control`: `public, max-age=3600` (pode guardar durante 1 hora) ou `no-store` (nunca guardes).

### Balanceamento de carga

Com dois servidores por zona, o proxy reparte os pedidos entre eles. O modo mais simples é round-robin: um pedido para cada, à vez.

### Cookies, sessão e stickiness

O HTTP esquece tudo entre pedidos: cada pedido chega «sem memória». Para o site se lembrar de quem és, usa cookies.

Em uma frase: um cookie é um pequeno papel que o servidor dá ao browser e que o browser mostra em todos os pedidos seguintes.

> [imagina] A pulseira de um festival: mostras a pulseira em cada entrada e eles sabem quem és.

No projeto há dois cookies, com funções diferentes. Esta é uma das perguntas mais prováveis:

| Cookie | Quem o dá | Para que serve |
|---|---|---|
| SESSIONID | A aplicação (Camada 3) | «Este é o teu carrinho.» Identifica a sessão; o carrinho está guardado na base de dados com este número. |
| SERVERID | O proxy HAProxy (Camada 2) | «És atendido pelo servidor app-a2.» Mantém o cliente sempre no mesmo servidor. |

Manter o cliente sempre no mesmo servidor chama-se stickiness (aderência). Se esse servidor morrer, o proxy envia o pedido para o outro servidor e dá um SERVERID novo (a isto chama-se redispatch). O SESSIONID não muda, por isso o carrinho é o mesmo.

### O /health do proxy

O HAProxy pergunta às aplicações de 2 em 2 segundos se estão vivas. Ele próprio responde a `GET /health`:
- 200 se tiver pelo menos uma aplicação viva;
- 503 se não tiver nenhuma.

> [resumo] Este /health é a ponte entre a Camada 2 e a Camada 1: é ele que o health check da rede lê para decidir se retira a zona do BGP.

### Porquê HAProxy

Comparámos três proxies gratuitos (NGINX, HAProxy e Apache Traffic Server). Só o HAProxy faz de raiz as três coisas que precisávamos: cache, stickiness por cookie e verificação ativa de saúde com o /health. No NGINX, duas delas só existem na versão paga.

## 4. Conceitos de dados distribuídos, do zero {app}

Esta secção explica a Camada 3, a do Gonçalo: onde vive o carrinho e o que acontece aos dados quando há avarias. É a parte com mais teoria, por isso vai com calma.

### Estado: aquilo que o sistema tem de lembrar

Em uma frase: estado é a informação que tem de sobreviver entre pedidos; no nosso caso, o carrinho.

> [imagina] Um empregado de café que decora os pedidos de cada mesa. Se ele for para casa, perdem-se todos. É mais seguro escrever os pedidos num caderno que todos os empregados podem consultar.

Por isso a nossa aplicação é stateless (sem estado): não guarda nada na sua memória. Cada servidor recebe o SESSIONID, vai ao «caderno» (a base de dados) buscar o carrinho e responde. Assim, qualquer servidor de qualquer zona consegue atender qualquer cliente.

### Réplicas: o caderno tem de existir nas duas zonas

Se o caderno estiver só na Zona A e a Zona A cair, perde-se tudo. Por isso a base de dados tem cópias (réplicas) nas duas zonas.

O problema é que as zonas estão longe (60 ms de ida e volta). Manter as cópias iguais custa tempo. Há duas maneiras de o fazer.

### Replicação assíncrona e síncrona

> [imagina] Assíncrona é mandar uma mensagem e seguir com a vida, sem esperar resposta. Síncrona é telefonar e esperar que a pessoa confirme que percebeu.

| | Assíncrona | Síncrona |
|---|---|---|
| Quando responde «feito» ao cliente | Logo, e copia para a outra zona depois | Só depois de a cópia confirmar |
| Rapidez | Muito rápida | Mais lenta: espera pela distância |
| Risco | A outra zona vê o dado com atraso; se houver avaria antes de copiar, o dado pode perder-se | Não perde dados confirmados |

### Partição de rede

Em uma frase: uma partição é quando as duas zonas estão vivas mas deixaram de conseguir falar uma com a outra.

Cada lado não sabe se o outro morreu ou se só a ligação caiu. É a situação mais difícil para uma base de dados.

### Teorema CAP

O teorema CAP fala de três propriedades:
- C, Consistência: todos veem sempre o valor mais recente;
- A, Disponibilidade (Availability): o sistema responde sempre;
- P, Tolerância a Partições: o sistema aguenta que a rede se parta.

As partições acontecem sempre na vida real, por isso a pergunta prática é: durante uma partição, preferes C ou A?

- Escolher C: o lado que não consegue confirmar com o outro recusa escritas. Fica «indisponível», mas não há contradições.
- Escolher A: os dois lados continuam a aceitar escritas. Fica disponível, mas quando a ligação voltar há conflitos, e alguma coisa tem de ser deitada fora.

> [imagina] Dois sócios com uma conta conjunta e os telefones cortados. Ou nenhum gasta dinheiro até voltarem a falar (C), ou ambos gastam e arriscam que o saldo não bata certo depois (A).

### PACELC: e quando não há avarias?

O CAP só fala do que acontece durante uma partição. O PACELC completa-o:
- se houver Partição: escolhe-se entre A e C (como no CAP);
- Else (senão, no dia a dia normal): escolhe-se entre Latência (rapidez) e Consistência.

> [resumo] Mesmo sem avarias, ser consistente obriga a esperar pela distância entre as zonas. Ser rápido obriga a aceitar que a outra zona fique um bocadinho atrasada.

### Maioria e consenso (Raft)

> [imagina] Uma comissão de 3 pessoas que decide por maioria. Bastam 2 para aprovar uma decisão. Se só estiver uma pessoa na sala, não pode decidir nada sozinha.

Raft é o nome do método (algoritmo) que as bases de dados usam para decidir por maioria. Uma escrita só é aceite quando a maioria dos nós a guardou. Com 3 nós, a maioria são 2: o sistema aguenta perder 1 nó, mas não 2.

> [projeto] Usámos 3 nós de base de dados: `db-a1` na Zona A e `db-b1` e `db-b2` na Zona B. A maioria (2) está na Zona B. Com duas zonas e três nós, uma das zonas tem sempre de ficar com dois. Consequência: se a Zona A cair, a Zona B continua a decidir; se a Zona B cair, a Zona A fica sozinha e não pode aceitar escritas.

### Leaseholder: quem tem a chave do armário

> [imagina] Um armário partilhado em que só uma pessoa tem a chave. Quem quiser tirar ou pôr alguma coisa tem de lhe pedir. Se essa pessoa estiver longe, cada pedido demora. Se ficar fechada noutra sala, os outros têm de esperar que a chave «expire» antes de fazer uma nova.

O CockroachDB divide os dados em pedaços (chamados ranges). Cada pedaço tem um nó responsável, o leaseholder, que coordena todas as leituras e escritas desse pedaço. Daqui saem duas consequências importantes:
1. Escrever a partir de uma zona longe do leaseholder é lento, porque o pedido tem de viajar até ele.
2. Se o leaseholder ficar isolado por uma avaria, os outros nós só podem assumir o papel dele depois de a concessão expirar: são alguns segundos sem conseguir ler nem escrever aquele pedaço.

> [projeto] Fixámos o leaseholder na Zona B, junto da maioria. Vais ver nas experiências que esta decisão poupa tempo nas escritas e cerca de 5 segundos de interrupção quando a Zona A falha.

### As duas bases de dados que comparámos

| | Redis + Sentinel | CockroachDB |
|---|---|---|
| Como copia | Assíncrona: um principal (primário) que copia para uma réplica | Por maioria (Raft) |
| No dia a dia | Muito rápido; a outra zona vê os dados com atraso | Sempre consistente; mais lento quando se escreve longe do leaseholder |
| Numa partição | Os dois lados continuam a escrever (escolhe A) | O lado sem maioria recusa escritas (escolhe C) |
| Perigo | Split-brain: dois «chefes» ao mesmo tempo, e o perdedor perde as escritas | Indisponibilidade do lado minoritário |
| Em sigla PACELC | PA/EL | PC/EC |

O Sentinel é um conjunto de «vigilantes» do Redis. Se a maioria dos vigilantes deixar de ver o primário durante 5 segundos, promove a réplica a novo primário.

> [imagina] O split-brain é uma empresa que perde contacto com o chefe e nomeia um chefe novo, enquanto o antigo continua a dar ordens noutra sala. Quando voltam a falar, as ordens do chefe antigo são anuladas.

### A aplicação

A aplicação é um pequeno servidor escrito em Python (FastAPI) com estas operações:

| Pedido | O que faz |
|---|---|
| GET /api/cart | Devolve o carrinho |
| POST /api/cart/items | Acrescenta um artigo |
| DELETE /api/cart | Esvazia o carrinho |
| GET /api/whoami | Diz que servidor e que zona responderam |
| GET /health | 200 se consegue falar com a base de dados; 503 se não |

Dois pormenores que podem perguntar:
- a aplicação pode trabalhar com Redis ou com CockroachDB; troca-se com uma variável (`STATE_BACKEND`), sem mudar o resto do código;
- cada consulta ao CockroachDB tem um limite de 2 segundos (`statement_timeout`). Sem ele, se a base de dados não tivesse maioria, o pedido ficava pendurado para sempre; com ele, a aplicação responde 503 e o cliente fica a saber.

## 5. Como nos organizámos {deep}

### As fases

1. Fase 0, organização: combinámos tudo o que cada camada precisa de saber das outras.
2. Fase 1, construção isolada: cada um construiu a sua camada sozinho.
3. Fase 2, experiências isoladas: cada um testou e mediu a sua camada.
4. Fase 3, integração: juntámos tudo e fizemos o teste final em conjunto.
5. Fase 4, fecho: revimos os capítulos uns dos outros e fechámos o relatório.

### O contrato de interfaces

> [imagina] Antes de três empreiteiros construírem uma casa (um faz a canalização, outro a eletricidade, outro as paredes), combinam a planta: onde ficam os canos e as tomadas. Depois cada um trabalha sozinho e no fim tudo encaixa.

O contrato (`docs/CONTRATO_INTERFACES.md`) fixou os endereços IP, as portas, os pedidos que a aplicação aceita e os cabeçalhos. Enquanto as outras camadas não estavam prontas, cada um usou stubs: versões falsas e mínimas que fingem ser a camada vizinha.

> [resumo] Graças ao contrato, na integração só foi preciso juntar as peças. Não foi preciso mudar a lógica de nenhuma camada.

### Provar tudo

- Cada medição ficou registada em ficheiros `MEDICOES.csv`, com data e observações. As medições que correram mal ficaram marcadas, não foram apagadas.
- Cada experiência tem uma captura Wireshark: uma gravação de todos os pacotes que passaram na rede, que serve de prova. Os nomes seguem o padrão `DD-2627-Proj-Grp04-CapXX-NN.pcapng`.
- Revimos os capítulos uns dos outros: o Guilherme reviu o 4, o Rodrigo o 5 e o Gonçalo o 3.

## 6. O sistema completo: a viagem de um pedido {integ}

Agora que conheces as peças, vê como encaixam.

### O mapa

```
  client-a (10.10.1.100)                               client-b (10.10.2.100)
        |                                                    |
  ISP-A (AS 65001) ------ Tier-1 (AS 65000) ------ ISP-B (AS 65002)
        |                 (atraso de 60 ms aqui)             |
  router da Zona A (AS 65101)                     router da Zona B (AS 65102)
        |                                                    |
  ZONA A  (172.16.1.x)                            ZONA B  (172.16.2.x)
    proxy edge-a (.10, tem o VIP)                   proxy edge-b (.10, tem o VIP)
    app-a1 (.21)   app-a2 (.22)                     app-b1 (.21)   app-b2 (.22)
    db-a1 (.31)                                     db-b1 (.31)    db-b2 (.32)
```

### Um pedido normal, passo a passo

O client-a quer ver o carrinho e pede `http://192.168.100.1/api/cart`.

1. O pedido sai do client-a e chega ao seu operador, o ISP-A.
2. O ISP-A conhece dois caminhos para o endereço anycast: um direto para a Zona A (atravessa 1 sistema autónomo) e outro pelo Tier-1 até à Zona B (atravessa 3). Escolhe o mais curto: Zona A.
3. O router da Zona A entrega o pedido ao proxy `edge-a`, que tem o endereço `192.168.100.1`.
4. O proxy vê que é um pedido `/api` (não pode usar cache) e olha para o cookie SERVERID para saber a que servidor o enviar, por exemplo `app-a2`.
5. A `app-a2` lê o cookie SESSIONID e pede o carrinho à base de dados.
6. Se for uma escrita, a base de dados precisa da confirmação da maioria, que está na Zona B. A escrita atravessa a rede, com os 60 ms de atraso.
7. A resposta volta pelo mesmo caminho, com cabeçalhos que dizem quem respondeu (`X-Edge-Node`, `X-App-Node`, `X-Zone`).

### E se a Zona A avariar?

Imagina que o cabo entre o ISP-A e a Zona A é cortado, sem aviso:

1. O BFD deixa de receber os seus pacotes e, ao fim de cerca de 0,9 segundos, avisa o BGP de que a Zona A caiu.
2. O ISP-A esquece o caminho direto e passa a usar o caminho pelo Tier-1 até à Zona B.
3. O próximo pedido do client-a chega ao `edge-b`. Traz o cookie `SERVERID=app-a2`, mas esse servidor não existe na Zona B: o proxy ignora-o, escolhe `app-b1` e dá um SERVERID novo.
4. A `app-b1` nunca viu este cliente, mas não precisa: lê o SESSIONID e vai buscar o carrinho à base de dados.
5. Como a maioria e o leaseholder estão na Zona B, a base de dados responde. O carrinho aparece intacto.

> [resumo] Cada camada fez a sua parte: a rede mudou o cliente de zona, o proxy aceitou-o e deu-lhe um servidor novo, e a base de dados tinha o carrinho guardado nas duas zonas.

## 7. Experiências da Camada 1 · Rede {rede}

Cada experiência está explicada sempre da mesma forma: a pergunta, o que fizemos, o que aconteceu e o que isso quer dizer.

### Experiência 3.1 · A rede funciona?

**Pergunta.** Os routers ligam-se e cada cliente vai para a sua zona?

**O que fizemos.** Reiniciámos as ligações BGP e medimos quanto tempo a rede demorou a estabilizar. Depois testámos de onde vinham as respostas a cada cliente.

**O que aconteceu.** A rede estabilizou em 3,54 segundos. O client-a foi parar à Zona A e o client-b à Zona B.

**O que quer dizer.** O anycast funciona: cada cliente é servido pela zona mais perto, com o mesmo endereço.

### Experiência 3.2 · Quanto tempo demora a reagir a uma avaria?

**Pergunta.** Se a Zona A avariar, quanto tempo fica o cliente sem serviço?

**O que fizemos.** O client-a enviou 10 pacotes por segundo para o serviço. Provocámos avarias de vários tipos e contámos os pacotes perdidos.

**O que aconteceu.**

| Tipo de avaria | Tempo sem serviço | Pacotes perdidos |
|---|---|---|
| Com aviso (desligar de forma organizada) | 0,14 s | 0 |
| Silenciosa, temporizadores normais (60/180 s) | cerca de 193 s | 1933 |
| Silenciosa, temporizadores reduzidos (3/9 s) | 11,17 s | cerca de 107 |
| Silenciosa, com BFD | 0,99 s | 9 |

**O que quer dizer.** O que decide o tempo de reação não é o BGP em si, é a forma como a avaria é detetada. Com aviso é imediato. Em silêncio, com os valores normais, o serviço fica mais de 3 minutos parado. O BFD resolve isto: menos de 1 segundo.

> [defesa] Conta útil: a 10 pacotes por segundo, os pacotes perdidos a dividir por 10 dão os segundos parados. 1933 pacotes correspondem a cerca de 193 s; 9 pacotes a cerca de 0,9 s.

### Experiência 3.3 · O BGP escolhe o caminho mais rápido?

**Pergunta.** Se a Zona A ficar lenta, a rede manda o cliente para a Zona B?

**O que fizemos.** Pusemos 100 ms de atraso no caminho para a Zona A. A Zona B estava rápida (cerca de 0,2 ms).

**O que aconteceu.** O client-a continuou na Zona A, com 100,484 ms. Só mudou para a Zona B (0,2 ms) quando alterámos as regras do BGP à mão: dando preferência ao outro caminho (`local-preference`) ou tornando o caminho da Zona A artificialmente mais comprido (`as-path prepending`).

**O que quer dizer.** Prova que o BGP não olha para a velocidade. Só uma regra definida pelo administrador muda o caminho.

### Experiência 3.4 · E se só a aplicação morrer?

**Pergunta.** Se a aplicação da Zona A der erro mas o router estiver bem, o que acontece?

**O que fizemos.** Pusemos o serviço da Zona A a responder 503, primeiro sem e depois com o health check.

**O que aconteceu.** Sem health check, o cliente recebeu erros para sempre. Com o health check, o tráfego mudou para a Zona B em 4,72 segundos e voltou em 2,50 segundos quando a Zona A recuperou.

**O que quer dizer.** A rede sozinha não deteta falhas da aplicação. É preciso alguém que pergunte «estás bem?» e retire a zona do BGP. Os 4,72 s vêm de 3 tentativas falhadas, cada uma com cerca de 1,5 segundos.

## 8. Experiências da Camada 2 · Edge {edge}

### Experiência 4.1 · Quanto ajuda a cache?

**Pergunta.** Quanto mais rápido é responder da cache do que ir ao servidor?

**O que fizemos.** Pedimos o mesmo ficheiro de 100 KB muitas vezes: primeiro obrigando o proxy a ir sempre ao servidor (MISS), depois deixando-o usar a cache (HIT).

**O que aconteceu.**

| | Ir ao servidor (MISS) | Da cache (HIT) |
|---|---|---|
| Tempo médio por pedido | 7,06 ms | 5,11 ms |
| Pedidos por segundo | 550,90 | 762,34 |
| Pedidos que chegaram aos servidores | 200 em cada 200 | 0 |

**O que quer dizer.** Com a cache, as respostas são mais rápidas e os servidores não recebem trabalho nenhum. Num cenário real, com o servidor longe (por exemplo, 84 ms na Azure), a diferença seria muito maior.

### Experiência 4.2 · Stickiness e avaria de um servidor

**Pergunta.** O cliente fica sempre no mesmo servidor? E se esse servidor morrer?

**O que fizemos.** Fizemos 20 pedidos seguidos, desligámos o servidor que estava a atender e fizemos mais 20. Depois desligámos os dois.

**O que aconteceu.**
- Os 20 pedidos foram todos para o mesmo servidor.
- Quando esse servidor morreu, não houve nenhum erro: o proxy passou o cliente para o outro servidor e deu-lhe um SERVERID novo. O tempo médio subiu para 59,11 ms, porque o primeiro pedido esperou 1 segundo até o proxy desistir do servidor morto.
- Com os dois servidores mortos, o /health do proxy passou a responder 503 ao fim de 4,58 segundos.

**O que quer dizer.** Dentro de uma zona, a avaria de um servidor é invisível para o cliente. Quando a zona inteira fica sem servidores, o proxy avisa (503) e a rede pode retirar a zona.

> [defesa] Conta dos 59 ms: um pedido demorou cerca de 1000 ms e os outros 19 cerca de 8,65 ms. (1000 + 19 × 8,65) / 20 ≈ 58 ms.

### Experiência 4.3 · Os atrasos que usamos são realistas?

**Pergunta.** Os 30 a 100 ms que simulamos correspondem à realidade?

**O que fizemos.** Criámos duas máquinas na nuvem da Microsoft (Azure), uma em Madrid e outra em Varsóvia, e medimos o tempo entre elas.

**O que aconteceu.** RTT de 42,39 ms. Um pedido HTTP completo demorou cerca de 84 ms, o dobro: uma ida e volta para abrir a ligação e outra para pedir e receber a resposta.

**O que quer dizer.** Os valores simulados no laboratório são realistas: 30 a 60 ms dentro da Europa, 100 ms entre continentes.

## 9. Experiências da Camada 3 · Estado {app}

### Experiência 5.1 · Quanto tempo até a outra zona ver a escrita?

**Pergunta.** Se eu puser um artigo no carrinho na Zona A, quando é que a Zona B o vê?

**O que fizemos.** Escrevemos na Zona A e lemos repetidamente na Zona B até o artigo aparecer, com os atrasos de 0, 30, 60 e 100 ms.

**O que aconteceu (com 60 ms).**
- Redis: a escrita demorou cerca de 2 ms, mas a Zona B só viu o artigo cerca de 30 ms depois (metade do RTT). Durante esse tempo, a Zona B mostrou um carrinho desatualizado.
- CockroachDB: a Zona B viu o artigo logo na primeira leitura, em todas as medições. Mas a escrita demorou cerca de 250 ms.

**O que quer dizer.** É o PACELC na prática. O Redis é rápido, mas a outra zona fica atrasada. O CockroachDB é sempre consistente, mas cada escrita paga a distância.

> [defesa] A consistência forte não elimina a distância: só decide quem paga por ela.

### Experiência 5.2 · Quanto custa escrever, conforme a zona?

**Pergunta.** Quanto demora uma escrita, conforme a zona de onde se escreve e onde está o leaseholder?

**O que fizemos.** Medimos o tempo de escrita a partir de cada zona, com os quatro atrasos, e com o leaseholder ora numa zona ora na outra.

**O que aconteceu (com 60 ms de RTT).**

| Situação | Tempo de escrita | Viagens entre zonas |
|---|---|---|
| Redis, a escrever na zona do primário | cerca de 2 ms | 0 |
| Redis, a escrever na outra zona | cerca de 63 ms | 1 |
| CockroachDB, a escrever na zona do leaseholder e da maioria (B) | menos de 10 ms | 0 |
| CockroachDB, leaseholder em B, a escrever da Zona A | 252,7 ms | 4 |
| CockroachDB, leaseholder em A, a escrever da Zona A | cerca de 130 ms | 2 |
| CockroachDB, leaseholder em A, a escrever da Zona B | cerca de 314 ms | 5 |

**O que quer dizer.** O tempo de cada escrita é praticamente um número inteiro de viagens entre zonas (cada viagem são 60 ms). Há duas razões para atravessar a rede:
1. ir pedir ao leaseholder, se ele estiver na outra zona;
2. obter a confirmação da maioria, se a maioria não estiver na zona do leaseholder.

Com o leaseholder e a maioria juntos na Zona B, quem escreve na Zona B não atravessa a rede nenhuma vez. Por isso fixámos o leaseholder na Zona B.

> [defesa] Para saber quantas viagens custa uma escrita: (tempo com atraso − tempo sem atraso) ÷ RTT. Exemplo: (252,7 − 9,9) ÷ 60 ≈ 4.

### Experiência 5.3 · Avarias de zona e partição

**Pergunta.** Quando uma zona cai, ou quando as zonas deixam de se falar, o que acontece às escritas?

**O que fizemos.** Pusemos um cliente em cada zona a escrever 20 vezes por segundo, durante 60 segundos. Aos 10 segundos provocámos uma avaria que durou cerca de 30 segundos. Testámos três avarias: queda da Zona A, queda da Zona B e partição (as duas zonas vivas, mas sem se conseguirem falar).

**O que aconteceu na partição (o caso mais importante).**

| | Redis | CockroachDB |
|---|---|---|
| A Zona A continuou a aceitar escritas? | Sim | Não: recusou durante cerca de 32 s |
| A Zona B continuou a aceitar escritas? | Sim, após cerca de 7 s (tempo do Sentinel a nomear novo primário) | Sim, sempre |
| Escritas confirmadas que se perderam | 821 a 829 (quase todas as da Zona A durante a partição) | 0 |

O que se passou no Redis, passo a passo:
1. A rede entre as zonas foi cortada.
2. Os vigilantes da Zona B (que são a maioria) deixaram de ver o primário da Zona A e nomearam a réplica da Zona B como novo primário.
3. Durante a partição havia dois primários, um em cada zona, ambos a dizer «guardado» aos clientes. Isto é o split-brain.
4. Quando a rede voltou, o primário antigo da Zona A foi despromovido e substituído por uma cópia do novo. Tudo o que tinha recebido entretanto foi deitado fora.

**O que aconteceu nas quedas de zona.**
- Redis, Zona A cai: a Zona B ficou cerca de 7 s sem escrever (o Sentinel a nomear novo primário) e depois continuou. Não se perdeu nada.
- CockroachDB, Zona A cai: a Zona B nunca parou, porque tem a maioria.
- CockroachDB, Zona B cai: a Zona A, sozinha e sem maioria, não pôde escrever até a Zona B voltar.

**O que quer dizer.** É o teorema CAP na prática. O Redis escolheu a disponibilidade e perdeu dados que o cliente julgava guardados. O CockroachDB escolheu a consistência: recusou escritas do lado mais fraco, mas não perdeu nada.

> [atencao] Antes da experiência esperávamos perder dados quando o primário Redis morresse. Não perdeu: a cópia já tinha tudo. A perda veio da partição. Não troques estes dois casos na defesa.

> [resumo] Para um carrinho de compras, perder artigos que o cliente viu confirmados é inaceitável. Por isso o teste final usa o CockroachDB, com a maioria e o leaseholder na Zona B.

## 10. O teste final: tudo junto (Experiência 6.1) {integ}

### Pergunta e montagem

**Pergunta.** Com as três camadas juntas, se a Zona A falhar, o cliente continua a ser servido pela Zona B e o carrinho continua lá?

**O que fizemos.** O client-a criou um carrinho com dois artigos na Zona A. Depois provocámos dois tipos de falha:
1. cortar o cabo da Zona A sem aviso, com o BFD ligado (repetido 3 vezes);
2. desligar as duas aplicações da Zona A, deixando a rede e o proxy vivos.

O laboratório completo (21 contentores, com 60 ms entre zonas) correu no portátil e na cloud privada do DEIS (Proxmox), onde passou os 12 testes automáticos.

### Resultados

| Falha | Tempo sem serviço | Pedidos falhados | Carrinho |
|---|---|---|---|
| Cabo cortado, 1.ª vez | 8,69 s | 9 | Intacto |
| Cabo cortado, 2.ª vez | 1,64 s | 1 | Intacto |
| Cabo cortado, 3.ª vez | 1,64 s | 1 | Intacto |
| Aplicações desligadas | 11,41 s | 14 | Intacto |

> [resumo] O carrinho sobreviveu às quatro falhas. A Zona B mostrou exatamente os dois artigos criados na Zona A (router-frr e switch-l3), com o mesmo SESSIONID.

### Porque é que os tempos são diferentes

**1,64 s (cabo cortado, 2.ª e 3.ª vez).** O BFD deteta em cerca de 0,9 s; soma-se o tempo de abrir uma ligação nova até à Zona B, com 60 ms de atraso.

**11,41 s (aplicações desligadas).** Aqui o BFD não ajuda, porque a rede está bem. A avaria passa por duas verificações, uma a seguir à outra:
1. o proxy demora cerca de 4,6 s a perceber que as duas aplicações morreram e a pôr o /health a 503;
2. o health check da rede demora cerca de 4,7 s (3 tentativas) a retirar a Zona A do BGP.

**8,69 s (cabo cortado, 1.ª vez).** Este foi o caso mais interessante. A rede mudou o cliente para a Zona B em cerca de 1,9 s, tal como nas outras vezes. Mas depois a base de dados demorou cerca de 6,5 s a responder.

A explicação é o leaseholder. Nessa primeira vez, o leaseholder do carrinho estava no `db-a1`, na Zona A, que ficou isolada. Os nós da Zona B tiveram de esperar que a concessão expirasse para poderem assumir. Até lá, ninguém conseguiu ler o carrinho. Depois disso o leaseholder passou para a Zona B e lá ficou, e por isso a 2.ª e a 3.ª vez já foram rápidas.

### A confirmação

Para confirmar esta explicação, o Gonçalo repetiu a falha com o leaseholder de propósito em cada zona:

| Onde estava o leaseholder | Tempo sem serviço |
|---|---|
| Zona B (junto da maioria) | cerca de 2,1 s |
| Zona A (a zona isolada) | 6,8 a 7,1 s |

> [defesa] Fixar o leaseholder na zona com maioria não serve só para escrever mais depressa: poupa cerca de 5 segundos de interrupção quando a outra zona falha. Foi algo que só a integração revelou.

## 11. As grandes conclusões {deep}

### As três lições

1. O tempo de reação a uma avaria depende sobretudo de como a avaria é detetada: com aviso 0,14 s, em silêncio cerca de 193 s, com BFD 0,99 s.
2. A consistência tem um preço: ou se paga em tempo em cada escrita (CockroachDB) ou se arrisca perder dados numa partição (Redis).
3. A disponibilidade sentida pelo cliente é a soma das camadas, e depende de decisões que não se veem enquanto tudo funciona, como o sítio onde está o leaseholder.

> [defesa] A disponibilidade de ponta a ponta não é uma propriedade de nenhuma camada sozinha: é a soma dos tempos de deteção de cada camada e das decisões sobre onde ficam os dados.

### Limitações (o que o trabalho não prova)

- Tudo correu no mesmo computador: não há avarias de hardware independentes.
- O atraso entre zonas é simulado, fixo e sem perdas, mais regular do que uma rede real.
- Algumas experiências têm poucas repetições: chegam para mostrar o comportamento, não para fazer estatística.
- Com só duas zonas, uma tem de ter a maioria: se a Zona B cair, deixa de ser possível escrever.

### O que faríamos a seguir

- Uma terceira zona (ou só um nó árbitro), para que a perda de qualquer zona deixe sempre uma maioria viva.
- Um limite de tempo em cada pedido da aplicação, para responder 503 mais depressa em qualquer situação.
- Testar o Redis com as opções que o fazem recusar escritas quando não vê a réplica.
- Encurtar as verificações do proxy e do health check, que somam os 11,41 s.
- Repetir o teste final na nuvem, com zonas em regiões reais.

## 12. Cábula de números {deep}

Só depois de perceberes as secções anteriores. Cada número tem ao lado o que significa.

| Número | O que significa |
|---|---|
| 0,14 s | Reação a uma avaria com aviso |
| cerca de 193 s | Reação a uma avaria silenciosa, com os temporizadores normais do BGP |
| 0,99 s | Reação a uma avaria silenciosa com BFD |
| 100,484 ms | O cliente ficou na zona lenta: o BGP não olha para a velocidade |
| 4,72 s | Health check da rede a retirar uma zona cuja aplicação morreu |
| 7,06 → 5,11 ms | Tempo por pedido sem e com cache |
| 0 | Pedidos que chegaram aos servidores com a cache |
| 59,11 ms | Tempo médio quando o servidor do cliente morreu (sem erros) |
| 4,58 s | O proxy a declarar a zona sem servidores (503) |
| 42,39 ms | RTT real entre Madrid e Varsóvia (Azure) |
| cerca de 30 ms | Atraso até a outra zona ver uma escrita no Redis, a 60 ms |
| 252,7 ms | Escrita no CockroachDB a partir da zona sem o leaseholder, a 60 ms |
| menos de 10 ms | Escrita no CockroachDB na zona do leaseholder e da maioria |
| 821 a 829 | Escritas confirmadas que o Redis perdeu na partição |
| cerca de 32 s | Tempo em que o CockroachDB recusou escritas no lado sem maioria |
| 1,64 s | Teste final, cabo cortado, situação normal |
| 8,69 s | Teste final, 1.ª vez: o leaseholder estava na zona isolada |
| 11,41 s | Teste final, aplicações desligadas |
| 2,1 s contra 7 s | Interrupção com o leaseholder em B e em A |
| 4 em 4 | Carrinhos preservados no teste final |

## 13. Perguntas prováveis da defesa {deep}

### Sobre o projeto em geral

P: Qual é o objetivo do projeto, numa frase?

Mostrar e medir como um site com carrinho de compras continua a funcionar, sem perder o carrinho, quando está em duas zonas e uma delas avaria.

P: Porque dividiram o trabalho em três camadas?

Porque há três problemas diferentes: levar o cliente à zona certa (rede), responder depressa e repartir o trabalho (edge) e guardar o carrinho (estado). Assim cada um trabalhou em paralelo, com um contrato que garantiu que tudo encaixava.

P: Qual é a diferença entre o SESSIONID e o SERVERID?

O SESSIONID é da aplicação e identifica o carrinho. O SERVERID é do proxy e prende o cliente a um servidor. Quando o cliente muda de zona, o SERVERID antigo é ignorado e trocado; o SESSIONID mantém-se e é ele que recupera o carrinho.

### Sobre a rede

P: O BGP escolhe a zona mais rápida?

Não. Escolhe pelo número de sistemas autónomos e pelas regras do administrador. Na experiência 3.3, o cliente ficou na zona com 100 ms até mudarmos as regras.

P: Para que serve o BFD?

Para detetar avarias silenciosas em menos de 1 segundo. Sem ele, o BGP espera até 180 segundos: medimos cerca de 193 s sem serviço, contra 0,99 s com BFD.

P: E se a aplicação morrer e o router continuar bem?

O BGP não dá por nada e continua a mandar clientes para lá. Por isso há um health check que pergunta ao proxy se está bem e retira a zona do BGP (4,72 s).

### Sobre a edge

P: O que é a cache e quanto ajudou?

É guardar respostas que não mudam para as dar logo. O tempo por pedido desceu de 7,06 para 5,11 ms e os servidores deixaram de receber pedidos.

P: Porquê o HAProxy?

Porque é o único gratuito que faz, de raiz, cache, stickiness por cookie e verificação de saúde com o /health. No NGINX, duas dessas funções só existem na versão paga.

### Sobre o estado (espera mais perguntas aqui, se fores o Gonçalo)

P: O que quer dizer a aplicação ser stateless?

Não guarda nada na sua memória. O carrinho está na base de dados, por isso qualquer servidor de qualquer zona pode atender o cliente.

P: Explica o CAP com os vossos resultados.

Numa partição tem de se escolher entre consistência e disponibilidade. O CockroachDB escolheu consistência: a zona sem maioria recusou escritas cerca de 32 s, mas não perdeu nada. O Redis escolheu disponibilidade: as duas zonas continuaram a escrever e perderam-se 821 a 829 escritas.

P: E o PACELC?

Diz que, mesmo sem avarias, há uma escolha entre rapidez e consistência. O Redis escreve em cerca de 2 ms, mas a outra zona vê o dado 30 ms depois. O CockroachDB é sempre consistente, mas uma escrita longe do leaseholder demora cerca de 250 ms.

P: O que é o leaseholder?

É o nó da base de dados que coordena um pedaço dos dados, como quem tem a chave de um armário. Se estiver longe, as escritas são lentas; se ficar isolado numa avaria, os outros têm de esperar alguns segundos antes de o substituir.

P: Porque puseram a maioria e o leaseholder na Zona B?

Com duas zonas e três nós, uma zona tem de ficar com dois. Pondo também lá o leaseholder, as escritas nessa zona não atravessam a rede e a perda da Zona A não se nota. O preço é que, se cair a Zona B, a Zona A não consegue escrever.

P: Porque é que o Redis perdeu dados na partição?

Porque ficou com dois primários, um em cada zona (split-brain). Quando a rede voltou, o primário antigo foi substituído por uma cópia do novo e as escritas que tinha aceitado foram deitadas fora.

P: Como evitariam essa perda?

O Redis tem opções que fazem o primário recusar escritas quando não vê a réplica. Fica indisponível desse lado, mas não perde dados: aproxima-se do comportamento do CockroachDB.

### Sobre o teste final

P: Porque é que a primeira vez demorou 8,69 s e as outras 1,64 s?

A rede mudou o cliente de zona em cerca de 1,9 s. O resto foi a base de dados à espera, porque o leaseholder do carrinho estava na zona isolada. Confirmámos repetindo a falha com o leaseholder em cada zona: cerca de 2,1 s com ele em B, cerca de 7 s com ele em A.

P: Porque é que desligar as aplicações demorou mais (11,41 s)?

Porque a avaria passa por duas verificações seguidas: o proxy (cerca de 4,6 s) e depois o health check da rede (cerca de 4,7 s). No corte de cabo basta o BFD, em cerca de 0,9 s.

P: Qual foi a coisa mais importante que aprenderam?

Que juntar as camadas revela coisas que nenhuma mostra sozinha: o sítio do leaseholder decidiu 5 segundos de interrupção. E que guardar medições e capturas de tudo é o que nos permitiu explicar isso.

## 14. Glossário {deep}

| Termo | Explicação simples |
|---|---|
| Anycast | O mesmo endereço anunciado em vários sítios; cada cliente vai ao mais próximo |
| AS (sistema autónomo) | Uma rede independente com um número (um operador, uma empresa) |
| BFD | Protocolo que deteta avarias em menos de 1 segundo e avisa o BGP |
| BGP | Protocolo com que as redes anunciam umas às outras que endereços alcançam |
| Cache | Cópia guardada de uma resposta, para a dar logo da próxima vez |
| CAP | Numa partição, escolhe-se entre consistência e disponibilidade |
| CDN | Rede de proxies espalhados perto dos clientes |
| Contentor (Docker) | Mini-computador que corre dentro do computador |
| Cookie | Pequeno papel que o servidor dá ao browser e que este mostra em cada pedido |
| Edge | O proxy que fica na borda da rede, perto do cliente |
| Health check | Verificação regular de que um serviço está vivo |
| HIT / MISS / BYPASS | Veio da cache / teve de ir ao servidor / não se pode guardar |
| Hold Timer | Tempo sem notícias ao fim do qual o BGP dá o vizinho como morto (180 s) |
| HTTP | A linguagem dos pedidos e respostas da web |
| Leaseholder | O nó que coordena um pedaço dos dados no CockroachDB |
| Maioria (quórum) | Número mínimo de nós para decidir (2 em 3) |
| PACELC | Sem avarias, escolhe-se entre rapidez e consistência |
| Partição | As zonas estão vivas mas não se conseguem falar |
| Prefixo (/24, /32) | Um conjunto de endereços (/24: 256 endereços; /32: um só) |
| Proxy reverso | Porta de entrada que recebe os pedidos e os passa aos servidores |
| Raft | Método para os nós de uma base de dados decidirem por maioria |
| Réplica | Cópia dos dados noutra máquina |
| Router | Máquina que decide por onde enviar cada pacote |
| RTT | Tempo de ida e volta entre dois pontos |
| Sentinel | Os «vigilantes» do Redis, que nomeiam um novo primário se ele falhar |
| Split-brain | Dois primários ao mesmo tempo, sem saberem um do outro |
| Stateless | Que não guarda nada na memória entre pedidos |
| Stickiness | Manter o cliente sempre no mesmo servidor |
| tc netem | Ferramenta que atrasa pacotes de propósito para simular distância |
| VIP | O endereço do serviço (192.168.100.1), o mesmo nas duas zonas |
