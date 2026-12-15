# Guião da Apresentação v4 — Global CDN (Grupo 04)

DD 2026/27 · ISEC/DEIS · Guilherme Ferreira, Rodrigo Andrade, Gonçalo Fresco · baseado em DD-2627-Grp04-Apresentacao-v4.pptx (28 diapositivos)

Este guião divide a apresentação v4 pelos três elementos, seguindo as camadas do trabalho: o Guilherme fala da rede, o Rodrigo da edge e o Gonçalo da aplicação e base de dados. Os números de diapositivo são os da v4. Antes do guião de cada pessoa há uma revisão: o que está certo, o que tem de ser corrigido e a ordem recomendada.

## 0. Resumo da divisão

| Pessoa | Camada | Diapositivos (numeração v4) | Total |
|---|---|---|---|
| Rodrigo Andrade | Abertura + Camada 2 · Edge | 1, 2, 3, 16, 17, 18, 24, 23 (esq.), 26 | 8,5 + 2 vídeos |
| Guilherme Ferreira | Camada 1 · Rede + Integração | 6, 7, 8, 12, 13, 14, 15, 22, 25 | 9 + 1 vídeo |
| Gonçalo Fresco | Camada 3 · App e BD + Método + Conclusão | 4, 5, 9, 10, 11, 19, 20, 21, 23 (dir.), 27 | 9,5 |
| Todos | Perguntas | 28 | 1 |

> [chave] Regra da divisão: cada pessoa apresenta os conceitos de introdução que pertencem à sua camada. O talão do bengaleiro e a aplicação sem estado (4 e 5) são da Camada 3, a zona que cai e a deteção da falha (6 a 8) são da Camada 1, e a cache e as sessões fixas são da Camada 2.

## 1. Revisão: a apresentação está de acordo com o trabalho? {deep}

Comparei todos os números dos 28 diapositivos com o relatório (capítulos 3 a 6 e conclusão) e com as configurações FRR do repositório. Quase tudo bate certo. Há um erro e alguns pontos a afinar.

### O que está certo

| Diapositivo | Valores verificados no relatório |
|---|---|
| 13 · Exp. 3.1 | 3,54 s de convergência; 0,306 ms e 0,273 ms por zona |
| 14 · Exp. 3.2 | 0,14 s; 193 s (1933 pacotes); 11,17 s; 0,99 s (9 pacotes) |
| 15 · Exp. 3.3/3.4 | 100,484 ms → 0,2 ms; 4,72 s e 2,50 s; Azure 42,39 ms |
| 17 · Exp. 4.1/4.2 | 7,06 → 5,11 ms (−27,6 %); 551 → 762 req/s (+38,4 %); 200 → 0 pedidos aos backends; 60/60; 59,11 ms; 4,58 s |
| 18 · Exp. 4.3 | 42,39 ms; 41,99 ms; 84,01 ms; cerca de 2290 km |
| 20 · Exp. 5.2 | todas as séries do gráfico (2,1 a 2,7; 9,9/8,2/9,9/7,2; 132,9/252,7/412,2; 163,3/314,4/512,9) |
| 21 · Exp. 5.3 | 821 a 829 escritas perdidas; cerca de 32 s indisponível |
| 22 e 23 · Exp. 6.1 | 8,69 / 1,64 / 1,64 / 11,41 s; 9/1/1/14 pedidos falhados; leaseholder em B 2,1 s e em A cerca de 7 s; 1,9 s e 6,5 s nas notas |
| 12 · Método | 21 contentores, VM 106100, 12/12 testes, 13 capturas |

### O que tem de ser corrigido

1. Diapositivo 13: diz «6 sessões eBGP em Established», mas a topologia tem 4 sessões eBGP (tier-1↔ISP-A, tier-1↔ISP-B, ISP-A↔edge-A, ISP-B↔edge-B, confirmado nos `frr.conf`). O 6 vem das 6 mensagens OPEN na captura Cap03-01. Corrigir para «4 sessões eBGP em Established». A legenda «convergência do eBGP após o arranque» também deve passar a «após reiniciar as sessões no frr-isp-a», que é o que a Exp. 3.1 faz.
2. Diapositivos 2 a 9: as notas dizem «Orador: (por atribuir)». Atribuir conforme a tabela da secção 0.
3. Diapositivos 24 a 26: os títulos dizem «EXP. 1», «EXP. 2», «EXP. 3», o que confunde com a numeração das experiências do relatório (3.1 a 6.1). Basta «Demonstração 1 · Cache e estado», «Demonstração 2 · Corte de ligação», «Demonstração 3 · Falha da aplicação».
4. Os números dos vídeos não são os do relatório: 9/4 ms contra 7,06/5,11 ms, 268 ms contra 252,7 ms, 0,65 s contra 1,64 s, e 7,19 s contra 11,41 s. É normal (é uma gravação única, não a média medida), mas convém escrever no diapositivo «valores desta gravação» e ter a resposta pronta (ver secção 7).

> [atencao] Os 0,65 s do diapositivo 25 são menores do que o tempo de deteção do BFD (300 ms × 3 ≈ 0,9 s). Um docente atento pode perguntar como é possível. Confirmem com o Guilherme como o vídeo mede esse tempo (provavelmente entre o último pedido com sucesso e o primeiro na Zona B, com sondagem espaçada, o que não conta o tempo antes do primeiro pedido falhado). Se não houver explicação clara, é mais seguro tirar o número e dizer «em menos de um segundo», como as notas já dizem.

### Outros pontos (não são erros)

- A captura Cap06-01 está na raiz do repositório e não em `capturas/`. O diapositivo 12 diz 13 capturas e o relatório também, mas na pasta só estão 12. O Guilherme deve movê-la.
- O ficheiro `apresentacao/~$DD-2627-Grp04-Apresentacao-Final.pptx` é um ficheiro de bloqueio do PowerPoint e deve ser apagado.
- Os diapositivos 7 e 9 repetem as três camadas. Não é grave: o 7 dá a analogia e o 9 o objetivo técnico. Se faltar tempo, o 9 pode ser dito em 20 segundos.

## 2. O fluxo está correto? {integ}

A história está bem construída: começa num caso do dia a dia (o carrinho), faz as perguntas, liga cada pergunta a uma camada, mostra porque é difícil, define o objetivo e depois apresenta camada a camada, a integração, as demonstrações e as conclusões. A ordem das camadas (rede → edge → app) é a mesma do relatório e a mesma do caminho de um pedido.

Há duas mudanças de ordem que tornam a apresentação mais fluida, porque reduzem as trocas de orador e põem cada vídeo ao lado da explicação que lhe corresponde.

1. Trocar o 11 (Topologia) com o 12 (Método). Assim o Gonçalo diz Enunciado → Método seguido, e o Guilherme entra com a Topologia e continua logo na Camada 1. Na v4, o Guilherme fala no 11, sai para o Gonçalo no 12 e volta no 13.
2. Arrumar a integração assim: Demo 1 (sistema a funcionar) → 22 → Demo 2 (corte de ligação) → 23 → Demo 3 (falha da aplicação). Cada vídeo aparece logo a seguir ao resultado que mostra.

### Ordem recomendada

| # | Diap. v4 | Conteúdo | Orador |
|---|---|---|---|
| 1 | 1 | Capa | Rodrigo |
| 2 | 2, 3 | O carrinho e a pergunta | Rodrigo |
| 3 | 4, 5 | Talão (SESSIONID) e aplicação sem estado | Gonçalo |
| 4 | 6, 7, 8 | Zona inteira cai, três camadas, porque é difícil | Guilherme |
| 5 | 9, 10, 12 | Objetivo, enunciado, método | Gonçalo |
| 6 | 11, 13, 14, 15 | Topologia e Camada 1 | Guilherme |
| 7 | 16, 17, 18 | Camada 2 | Rodrigo |
| 8 | 19, 20, 21 | Camada 3 | Gonçalo |
| 9 | 24 | Demo 1 · cache e estado no sistema integrado | Rodrigo |
| 10 | 22 | Exp. 6.1 · os quatro ensaios | Guilherme |
| 11 | 25 | Demo 2 · corte de ligação | Guilherme |
| 12 | 23 | Porque cada tempo (dir. Gonçalo, esq. Rodrigo) | Gonçalo → Rodrigo |
| 13 | 26 | Demo 3 · falha da aplicação | Rodrigo |
| 14 | 27 | Conclusões | Gonçalo |
| 15 | 28 | Perguntas | Todos |

> [defesa] Se o Guilherme preferir não mexer na ordem, o guião abaixo funciona na mesma. Só mudam as frases de passagem.

## 3. Rodrigo — Abertura e Camada 2 · Edge {edge}

### Diapositivo 1 · Capa

Bom dia. Somos o Grupo 04 e vamos apresentar uma CDN global em duas zonas, com três camadas: a rede, com BGP anycast; a edge, com HAProxy; e uma aplicação com estado sobre uma base de dados distribuída. Cada um de nós ficou com uma camada. No fim mostramos as três a funcionar juntas quando uma zona inteira falha.

### Diapositivo 2 · Imagina que estás a fazer compras online

Começamos com uma situação que todos conhecemos. Juntamos três artigos ao carrinho: auscultadores, um teclado e um livro. Fechamos o portátil, ou a rede cai. Quando voltamos, o carrinho está exatamente como o deixámos. Parece simples.

### Diapositivo 3 · Mas onde ficou o carrinho?

Mas onde ficou o carrinho? Como guarda um site a informação quando fechamos o browser? O que acontece se o servidor que nos atendia deixar de funcionar? E se falhar não um servidor, mas uma zona inteira? Foi daqui que partiu o trabalho. O Gonçalo começa pela primeira pergunta.

### Diapositivo 16 · HAProxy: cache, sessões fixas e estado de saúde

A minha camada é a edge da CDN. Em cada zona há um HAProxy 3.0 que recebe o tráfego do endereço anycast e faz três coisas. Primeiro, guarda em cache, em 64 MB de RAM, o conteúdo de /static: o primeiro pedido vem com X-Cache-Status MISS e os seguintes com HIT, sem chamar a aplicação. Segundo, prende cada cliente ao mesmo nó com o cookie SERVERID. Não é o SESSIONID do Gonçalo: o SERVERID diz qual nó atende, o SESSIONID diz qual é o carrinho. Terceiro, sonda o /health de cada nó a cada 2 segundos e expõe um /health próprio: 200 se houver pelo menos um nó vivo, 503 se a zona ficar sem nenhum. Esse 503 é o sinal que o Guilherme usa para retirar o anúncio BGP.

> [atencao] Diferença SERVERID/SESSIONID: é quase certo que o docente pergunta. SERVERID é do HAProxy e é sobre desempenho (reaproveitar o mesmo nó); SESSIONID é da aplicação e é sobre o estado (o carrinho).

### Diapositivo 17 · Exp. 4.1 e 4.2

Na Experiência 4.1 comparámos pedidos de 100 KiB sem cache e com cache. Com cache, a latência média desceu de 7,06 para 5,11 ms, menos 27,6 %, e o débito subiu de 551 para 762 pedidos por segundo, mais 38 %. O mais importante é o gráfico: nos acertos, os servidores de aplicação receberam zero pedidos, o que confirmámos nas capturas. Em laboratório a origem está perto; numa CDN real, com a origem longe, o ganho seria muito maior.

Na 4.2, em funcionamento normal, 60 de 60 pedidos de cada sessão foram para o mesmo nó. Parámos esse nó a meio do teste e o HAProxy passou os pedidos para o outro sem nenhum erro HTTP; o preço foi a latência média subir para 59 ms, por causa dos pedidos que ficaram à espera do nó caído. Quando caem os dois nós da zona, o /health da edge passa a 503 em 4,58 segundos.

### Diapositivo 18 · Exp. 4.3 · Azure

O enunciado pedia contacto com IaaS. Criámos duas VMs Ubuntu na Azure, em Madrid e em Varsóvia, a cerca de 2290 km. O RTT medido foi de 42,39 ms por ICMP e 41,99 ms no handshake TCP. O primeiro byte HTTP chegou aos 84 ms, cerca de dois RTT: um para abrir a ligação, outro para o pedido. Isto valida o laboratório: os atrasos que emulámos com tc netem, entre 30 e 100 ms, estão na mesma ordem de grandeza de ligações reais entre regiões europeias, e os 60 ms da integração são um cenário realista. Passo ao Gonçalo, que explica onde vive o carrinho.

### Diapositivo 24 · Demonstração 1 · Cache e estado

Antes de provocarmos falhas, vejamos o sistema integrado a funcionar, gravado na VM do Proxmox do DEIS com 21 contentores e 60 ms entre zonas. O primeiro clique em «Testar cache» dá MISS, servido pela aplicação em 9 ms; o segundo dá HIT, servido da RAM do HAProxy em 4 ms. Já a escrita no carrinho demora 268 ms, porque o CockroachDB precisa de acordo entre as duas zonas. A CDN acelera o que é estático; o estado paga a distância. Agora o Guilherme mostra o que acontece quando uma zona cai.

### Diapositivo 23 · lado esquerdo · Os 11,41 s da falha da aplicação

Quando são os nós de aplicação que param, os routers continuam vivos e o BGP sozinho não vê nada. A deteção é uma cadeia. O HAProxy tem de falhar duas sondas, a cada 2 segundos, para marcar os nós em baixo: cerca de 4,6 s. Depois o healthcheck tem de ver três 503 seguidos no /health para retirar o anúncio: cerca de 4,7 s. O resto é o cliente a reconectar à Zona B. A soma dá os 11,41 s. Para encurtar este tempo, encurtam-se os intervalos de sondagem, não o BGP.

### Diapositivo 26 · Demonstração 3 · Falha da aplicação

Aqui paramos o app-a1 e o app-a2, com os routers vivos. O HAProxy da Zona A marca os nós em baixo e começa a responder 503. O healthcheck retira o anúncio BGP e o cliente passa para a Zona B, com o carrinho intacto. Ao religar as aplicações, o HAProxy volta a verde e o tráfego regressa sozinho à Zona A. O Gonçalo fecha com as conclusões.

## 4. Guilherme — Camada 1 · Rede e Integração {rede}

### Diapositivo 6 · E se falhar o sítio inteiro?

Agora subimos a escala. E se falhar o sítio inteiro, aquilo a que chamamos uma zona? Surgem três perguntas: como chega o cliente a uma zona que ainda funciona, quem o atende quando lá chega e se o carrinho está guardado fora da zona que caiu.

### Diapositivo 7 · Três perguntas, três camadas

Cada pergunta é uma camada do nosso trabalho. Chegar é a rede: como uma linha de apoio com um único número que toca na loja aberta mais próxima. Em técnico, BGP anycast: o mesmo endereço IP anunciado pelas duas zonas. Ser atendido é a edge: uma receção que encaminha para um balcão aberto, lembra-se de quem te atendeu e tem à mão o que toda a gente pede. Lembrar é a aplicação e a base de dados: o casaco guardado em duas lojas.

### Diapositivo 8 · Mas manter isto não é trivial

Há três dificuldades. A falha pode passar despercebida: por omissão, o BGP só percebe que uma ligação morreu quando expira um temporizador, o que pode demorar minutos. Copiar não é o mesmo que guardar: com cópia assíncrona, uma escrita já confirmada ao cliente pode não ter chegado à outra zona e perder-se. E a consistência custa tempo, porque as zonas têm de esperar umas pelas outras. Disponibilidade, consistência e desempenho puxam em sentidos diferentes, e é preciso medir quanto custa cada escolha. O Gonçalo explica o objetivo e como trabalhámos.

### Diapositivo 11 · Topologia (falar logo depois do Método)

Esta é a arquitetura final. Os clientes usam sempre o mesmo endereço, 192.168.100.1, anunciado por BGP pelas duas zonas: isto é o anycast. A rede tem cinco routers FRR que mostram a hierarquia de ISPs que o docente pediu: um tier-1, dois ISPs regionais e um router de borda por zona. Em cada zona há um HAProxy, dois nós de aplicação e nós CockroachDB: um na Zona A e dois na Zona B, por isso a maioria fica em B. O atraso entre zonas é emulado com tc netem no tier-1; na integração usámos 60 ms de RTT.

### Diapositivo 13 · Exp. 3.1 · Anycast com BGP

Na minha camada o objetivo é que o mesmo prefixo seja anunciado pelas duas zonas e que o tráfego mude de zona quando uma falha. O frr-edge-a e o frr-edge-b anunciam o mesmo 192.168.100.0/24 por eBGP. Cada cliente segue o melhor caminho BGP e chega à zona mais próxima, sem saber que existem duas. Na Experiência 3.1, depois de reiniciar as sessões, o BGP convergiu em 3,54 segundos, com as 4 sessões eBGP estabelecidas, e cada cliente foi servido pela sua zona em cerca de 0,3 ms.

> [atencao] Dizer 4 sessões, não 6 (ver secção 1). O 6 é o número de mensagens OPEN na captura.

### Diapositivo 14 · Exp. 3.2 · A deteção domina o failover

Este é o resultado mais importante da minha camada, em escala logarítmica. Quando a falha é sinalizada, ou seja, o anúncio é retirado, a convergência foi de 0,14 s. Numa falha silenciosa com os timers por omissão, 60 e 180 segundos, a interrupção foi de cerca de 193 segundos, com 1933 pacotes perdidos. Com timers de 3 e 9 segundos desceu para 11,17 s. Com BFD a 300 ms vezes 3 desceu para 0,99 s, com 9 pacotes perdidos. A lição: o que domina o failover não é o BGP, é a deteção da falha.

### Diapositivo 15 · Exp. 3.3 e 3.4

O tc netem dá realismo ao laboratório: latência, jitter e perda. Na Experiência 3.3 pusemos 100 ms na Zona A e o cliente continuou lá, a 100,484 ms, porque o BGP escolhe pelo AS-path e pelas políticas, não pela latência. Só com local-preference 200 ou AS-path prepending é que passou para a Zona B, a 0,2 ms. A latência só conta se for traduzida em política.

Na 3.4 a falha é da aplicação: os routers estão vivos e o BGP não vê nada. O nosso healthcheck consulta o /health da edge e retira o anúncio, em 4,72 s em média, e repõe-no sozinho em 2,50 s quando a aplicação volta. É aqui que a minha camada se liga à do Rodrigo.

### Diapositivo 22 · Exp. 6.1 · Os quatro ensaios

Na fase de integração juntámos as três camadas num único laboratório, validado em Docker e na VM do Proxmox do DEIS. O cenário: o client-a cria um carrinho na Zona A, provocamos a falha da Zona A e verificamos se continua a ser servido na Zona B com o mesmo carrinho. Testámos o corte silencioso de uma ligação com BFD, três vezes, e a paragem dos dois nós de aplicação. As repetições 2 e 3 deram 1,64 s, com um pedido falhado: cerca de 0,9 s de BFD mais o RTT e uma nova ligação TCP. A primeira deu 8,69 s e a paragem das aplicações 11,41 s; o Gonçalo e o Rodrigo explicam já porquê. Em todos os casos o carrinho foi preservado.

### Diapositivo 25 · Demonstração 2 · Corte de ligação

Neste vídeo injetamos perda total nos dois sentidos da ligação entre o ISP-A e a Zona A. O BFD deteta a falha e a interface mostra o cliente a passar da Zona A para a Zona B em menos de um segundo, com o mesmo SESSIONID e o mesmo carrinho. Na consola do CockroachDB aparece um nó suspeito, mas nenhum intervalo indisponível, porque a Zona B tem a maioria. Ao repor a ligação, o tráfego volta sozinho à Zona A.

## 5. Gonçalo — Camada 3 · Aplicação e Base de Dados {app}

### Diapositivo 4 · O browser guarda apenas um talão

Primeira resposta: o browser não guarda o carrinho. Guarda só um cookie com um identificador, o SESSIONID. É como o talão de um bengaleiro: o talão não é o casaco, apenas o identifica. O servidor recebe o pedido com o SESSIONID, vai à base de dados buscar o carrinho dessa sessão e responde.

### Diapositivo 5 · Se um servidor falha, outro continua

E como o carrinho está na base de dados e não no servidor, qualquer servidor consegue continuar a conversa. Se o app-1 cai, o pedido seguinte vai para o app-2, que lê o mesmo carrinho. Chama-se a isto uma aplicação sem estado local: o que tem de sobreviver fica na base de dados. Mas e se cair a zona inteira? O Guilherme continua.

### Diapositivo 9 · O que queremos saber

Chegamos à pergunta do trabalho: quando uma zona inteira falha, o carrinho sobrevive, e quanto tempo demora até o cliente voltar a ser servido? O objetivo foi construir uma prova de conceito de CDN global em duas zonas, com as três camadas, e medir o failover de ponta a ponta.

### Diapositivo 10 · Do enunciado ao laboratório

Esta tabela liga o que o enunciado pedia ao que construímos e à experiência que o mede. Na rede, vários routers FRR com a hierarquia de ISPs, anycast e tc netem: cinco routers FRR 10.3.1, experiências 3.1 a 3.4. Na edge, reverse proxy com cache, stickiness por cookie e contacto com IaaS: HAProxy 3.0 e Azure, experiências 4.1 a 4.3. Na aplicação, estado distribuído entre zonas: uma API de carrinho com Redis e CockroachDB, experiências 5.1 a 5.3. E a integração em duas zonas: 21 contentores, Exp. 6.1. O que nos distingue é a aplicação com estado e a integração: não ficámos só pelo BGP.

### Diapositivo 12 · Como garantimos resultados fiáveis

Antes de qualquer trabalho técnico, fixámos um contrato de interfaces com endereços, portas, a API e os cabeçalhos HTTP, e cada um trabalhou na sua branch. Isso permitiu medir cada camada isoladamente e depois juntar tudo sem alterar a lógica de nenhuma. Os mesmos 21 contentores correm em Docker Desktop e na VM 106100 do Proxmox do DEIS, onde passaram 12 testes automáticos em 12. A Azure serviu para validar o atraso. Todos os valores vêm de ficheiros CSV e cada experiência tem uma captura Wireshark. O Guilherme mostra a arquitetura.

### Diapositivo 19 · O carrinho vive na base de dados distribuída

A minha camada é a aplicação e o estado. A aplicação é uma API de carrinho em FastAPI, sem estado local: o cliente é identificado pelo SESSIONID e qualquer nó de qualquer zona reconhece a sessão. A pergunta é que base de dados torna isto possível e a que preço. O teorema CAP diz que, numa partição, temos de escolher entre consistência e disponibilidade; o PACELC acrescenta que, sem partição, escolhemos entre latência e consistência. Comparei duas opções. O Redis com Sentinel é AP: replicação assíncrona, confirma logo no primário, é rápido mas pode perder escritas. O CockroachDB é CP: consenso Raft, só confirma depois da maioria, não perde escritas mas paga RTTs entre zonas. Um conceito central é o leaseholder, o nó que coordena cada intervalo de dados. Fixei-o na Zona B, onde estão 2 dos 3 nós.

### Diapositivo 20 · Exp. 5.2 · A consistência custa RTTs

Este gráfico mostra a latência de escrita medida através da aplicação, em função do RTT entre zonas. O Redis fica sempre à volta de 2 ms, mas na Experiência 5.1 vimos que a outra zona só vê a escrita cerca de meio RTT depois: 30,3 ms a 60 ms. No CockroachDB tudo depende de onde se escreve. Na zona do leaseholder, com a maioria, fica abaixo de 10 ms. Da outra zona custa vários RTTs: 252,7 ms a 60 ms de RTT. No pior caso, com o leaseholder na zona errada, chega a 512,9 ms a 100 ms. Por isso a posição do leaseholder é uma decisão de desempenho.

### Diapositivo 21 · Exp. 5.3 · A partição

Este é o teste decisivo. Isolei a Zona A da Zona B e continuei a escrever nas duas. O Redis aceitou escritas dos dois lados, porque cada lado achava que tinha o primário. Quando a partição acabou, o Sentinel reconciliou e descartou entre 821 e 829 escritas que já tinham sido confirmadas ao cliente. O CockroachDB fez a escolha oposta: a zona sem maioria recusou escritas durante cerca de 32 segundos, mas não perdeu nenhuma. Num carrinho de compras, perder o que o cliente já viu confirmado é inaceitável. Por isso a integração usa o CockroachDB, com a maioria na Zona B. O Rodrigo mostra o sistema integrado a funcionar.

### Diapositivo 23 · lado direito · Os 8,69 s e o leaseholder

Na primeira repetição do corte de ligação a rede desviou o cliente em cerca de 1,9 s, mas o primeiro SELECT ficou cerca de 6,5 s sem resposta. A captura mostrou porquê: o leaseholder do carrinho estava no db-a1, o nó isolado, e a base de dados teve de esperar pela transferência da concessão para a Zona B. Repeti a falha com o leaseholder em cada zona: 2,1 s com ele em B e cerca de 7 s com ele em A. Fixar o leaseholder na zona com maioria poupa cerca de 5 segundos. O Rodrigo explica o outro tempo, os 11,41 s.

### Diapositivo 27 · Conclusões

Para concluir: o BFD reduz a falha silenciosa de 193 s para 0,99 s, a cache elimina os pedidos à aplicação nos acertos e, com Raft, o carrinho foi preservado nos quatro ensaios, enquanto o Redis perdeu até 829 escritas. A disponibilidade de ponta a ponta não pertence a nenhuma camada sozinha: é a soma da deteção de cada camada, 0,99 s do BFD, cerca de 4,6 s do HAProxy, cerca de 4,7 s do healthcheck, mais até 5 s se o leaseholder estiver mal colocado. As limitações: o atraso é emulado (só a 4.3 usou IaaS real), há poucas repetições em alguns ensaios e, com duas zonas, perder a Zona B deixa a base de dados sem maioria. Como trabalho futuro: um terceiro local, um limite de tempo por pedido HTTP na aplicação, encurtar a deteção das falhas aplicacionais e repetir a integração em IaaS. Obrigado.

## 6. Passagens de palavra {integ}

| Depois do diap. | Quem fala | Frase de passagem | Quem entra |
|---|---|---|---|
| 3 | Rodrigo | «O Gonçalo começa pela primeira pergunta.» | Gonçalo |
| 5 | Gonçalo | «Mas e se cair a zona inteira? O Guilherme continua.» | Guilherme |
| 8 | Guilherme | «O Gonçalo explica o objetivo e como trabalhámos.» | Gonçalo |
| 12 | Gonçalo | «O Guilherme mostra a arquitetura.» | Guilherme |
| 15 | Guilherme | «É aqui que a minha camada se liga à do Rodrigo.» | Rodrigo |
| 18 | Rodrigo | «Passo ao Gonçalo, que explica onde vive o carrinho.» | Gonçalo |
| 21 | Gonçalo | «O Rodrigo mostra o sistema integrado a funcionar.» | Rodrigo |
| 24 | Rodrigo | «Agora o Guilherme mostra o que acontece quando uma zona cai.» | Guilherme |
| 25 | Guilherme | «O Gonçalo explica a primeira repetição.» | Gonçalo |
| 23 (dir.) | Gonçalo | «O Rodrigo explica o outro tempo, os 11,41 s.» | Rodrigo |
| 26 | Rodrigo | «O Gonçalo fecha com as conclusões.» | Gonçalo |

## 7. Perguntas prováveis por pessoa {deep}

### Rodrigo

P: Qual a diferença entre o SERVERID e o SESSIONID?

O SERVERID é um cookie do HAProxy que prende o cliente ao mesmo nó, por desempenho. O SESSIONID é da aplicação e identifica o carrinho na base de dados. Se o nó do SERVERID cair, o redispatch manda o cliente para outro nó e o SESSIONID continua a dar o mesmo carrinho.

P: Porque é que a demonstração mostra 7,19 s e o relatório 11,41 s?

O vídeo é uma execução única. O tempo depende de em que ponto do ciclo de sondagem de 2 s a falha acontece. Os 11,41 s são o valor medido na Experiência 6.1 com o protocolo do relatório.

P: Porque é que o ganho da cache é só de 27 %?

Porque em laboratório a aplicação está a menos de 1 ms do proxy. O ganho principal é a carga: nos acertos, a aplicação recebeu zero pedidos. Com a origem longe, o ganho em latência seria muito maior.

### Guilherme

P: Porque é que o BGP não escolhe a zona com menos latência?

O processo de decisão do BGP usa local-preference, comprimento do AS-path e outros atributos, nunca a latência. Na Exp. 3.3 só mudou de zona com local-preference ou prepending.

P: O failover de 0,65 s no vídeo é menor do que a deteção do BFD (0,9 s). Como?

Ter uma resposta preparada com base na forma como o vídeo mede o tempo (ver secção 1). Se não houver, dizer que o valor de referência é 1,64 s, medido na Exp. 6.1.

P: Porque é que BFD e não só timers BGP mais curtos?

Timers de 3/9 s já dão 11,17 s, e baixar mais sobrecarrega o plano de controlo. O BFD é um protocolo leve, separado, com deteção abaixo de 1 s.

### Gonçalo

P: Porque não ficaram com o Redis, que é muito mais rápido?

Porque na partição perdeu entre 821 e 829 escritas já confirmadas. Num carrinho, confirmar e depois perder é pior do que recusar durante alguns segundos.

P: O que acontece se cair a Zona B?

A base de dados fica sem maioria (só 1 de 3 nós) e deixa de aceitar escritas. É a limitação das duas zonas; a solução é um terceiro local, que está no trabalho futuro.

P: Porque é que a escrita no vídeo demora 268 ms e não os 252,7 ms do gráfico?

O vídeo é uma execução única no Proxmox e o gráfico é a média da Exp. 5.2 em Docker. Estão na mesma ordem de grandeza: cerca de quatro RTT de 60 ms.

P: O que é o leaseholder?

Em cada intervalo de dados do CockroachDB, um nó tem a concessão para coordenar leituras e escritas. Se esse nó ficar isolado, o intervalo fica parado até a concessão passar para outro nó, e foram esses cerca de 5 s a mais na repetição 1.
