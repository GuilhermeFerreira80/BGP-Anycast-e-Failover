# Guião do Podcast de Estudo — Global CDN (DD-2627 Grp04)

> Áudio: Podcast_Estudo_Global_CDN_Grp04.mp3 (~32 min, PT-PT)

**Raquel:** Olá e bem-vindo ao episódio especial de estudo do Grupo 04 de Disponibilidade e Desempenho do ISEC! Hoje vamos dissecar, do parafuso mais pequeno até à arquitetura global, o vosso projeto de uma Global CDN com aplicação web stateful.

**Duarte:** Exatamente, Raquel. A ideia deste episódio é simples: se ouvires isto com atenção, vais conseguir explicar ao docente não só o que construíram, mas principalmente o porquê de cada decisão técnica e o significado de cada número medido.

**Raquel:** Então vamos começar mesmo pelo princípio. O que é, afinal, uma CDN global, e porque é que o desafio do professor mudou o rumo do projeto?

**Duarte:** Numa arquitetura tradicional, chamada unicast, tens um único servidor num único sítio. Se um utilizador estiver longe, o pacote tem de atravessar metade do mundo, aumentando a latência. E se esse centro de dados cair, o serviço inteiro morre. Uma CDN, ou Content Delivery Network, coloca pontos de presença chamados edge locations perto dos utilizadores para servir ficheiros rapidamente e dar redundância.

**Raquel:** Certo, mas servir imagens estáticas numa CDN é relativamente simples. Onde é que está o verdadeiro desafio que o professor vos lançou?

**Duarte:** Está numa palavra: stateful! O professor desafiou o Grupo 04 a simular duas zonas geográficas — Zona A, como se fosse Europa, e Zona B, como se fosse América — ligadas por uma hierarquia realista de vários routers de operadores, e a pôr lá em cima uma aplicação com estado: um carrinho de compras. Quando a Zona A cai a meio de uma compra, o utilizador tem de ser desviado automaticamente para a Zona B sem perder os artigos que já tinha posto no carrinho!

**Raquel:** E para resolver isso sem virar uma confusão, vocês dividiram o problema em três camadas independentes.

**Duarte:** Exato. Camada 1, do Guilherme: Rede e Encaminhamento, com cinco routers FRRouting em contentores, BGP Anycast, BFD e emulação de latência com tc netem. Camada 2, do Rodrigo: CDN Edge, com HAProxy 3.0 LTS para caching HTTP, balanceamento de carga com cookies e deteção de saúde, mais o ensaio real em cloud pública na Microsoft Azure. E Camada 3, do Gonçalo: Aplicação FastAPI do carrinho de compras e bases de dados distribuídas — comparando Redis Sentinel com CockroachDB.

**Raquel:** Antes de mergulharmos nas camadas, vamos explicar as peças mais pequenas para ninguém se perder. Fala-se muito em prefixo barra 24, VIP barra 32 na interface loopback e Sistemas Autónomos. O que é cada uma dessas coisas?

**Duarte:** Boa pergunta. Na Internet, o BGP não anuncia endereços isolados um a um; por convenção, anuncia blocos de endereços, e em IPv4 o bloco mínimo aceite globalmente é um barra 24, que tem 256 endereços. No vosso laboratório, esse prefixo anycast é o 192.168.100.0 barra 24. Dentro dele vive o endereço de serviço, o VIP 192.168.100.1 barra 32.

**Raquel:** E porque é que o VIP 192.168.100.1 barra 32 está configurado na interface loopback, chamada lo, dentro dos proxies HAProxy edge-a e edge-b?

**Duarte:** Porque a interface física do contentor já tem o IP normal da LAN da zona — 172.16.1.10 no edge-a e 172.16.2.10 no edge-b. Ao colocares 192.168.100.1 barra 32 na loopback, o kernel Linux aceita pacotes destinados a esse IP virtual sem entrar em conflito com a rede local. Depois, cada router de fronteira tem uma rota estática a dizer: tudo o que for para 192.168.100.1 barra 32, entrega ao proxy em 172.16.x.10.

**Raquel:** E o que são os números de Sistema Autónomo, os ASNs, que aparecem na vossa topologia?

**Duarte:** Um Sistema Autónomo é uma rede sob uma única administração, como um ISP ou um centro de dados. Como estamos em laboratório, usámos a gama privada reservada pelo RFC 6996: o router central Tier-1 Core é o AS 65000; o ISP regional da Zona A é o AS 65001 e o da Zona B é o AS 65002; finalmente, o router de fronteira da Zona A é o AS 65101 e o da Zona B é o AS 65102. Além do prefixo anycast, cada zona também anuncia em unicast a sua própria LAN — 172.16.1.0 barra 24 na Zona A e 172.16.2.0 barra 24 na Zona B.

**Raquel:** Espera: porque é que precisam de anunciar as LANs em unicast se os clientes usam o VIP anycast?

**Duarte:** Brilhante! Os clientes usam o VIP anycast, mas as bases de dados da Zona A e da Zona B precisam de falar diretamente umas com as outras para replicar o carrinho de compras! Como as LANs são anunciadas em unicast pelos cinco routers FRR, todo o tráfego de replicação entre o db-a1 e o db-b1 atravessa obrigatoriamente o router Tier-1, onde está aplicado o tc netem a 60 milissegundos. Assim, a latência simulada afeta tanto os clientes como a base de dados!

**Raquel:** E como é que os três conseguiram trabalhar em paralelo sem ficarem à espera uns dos outros?

**Duarte:** Através do Contrato de Interfaces, definido na Fase 0. Fixaram todos os IPs, portas — 80 no proxy, 8000 na app, 179 no BGP, 3784 no BFD —, os endpoints HTTP e os cabeçalhos obrigatórios. Cada um desenvolveu na sua branch do Git usando stubs para imitar as camadas vizinhas, e quando juntaram tudo na Fase 3, encaixou sem alterar a lógica de nenhuma camada.

**Raquel:** Vamos agora entrar a fundo na Camada 1, a camada de rede do Guilherme. Comecemos pelo protocolo BGP-4, definido no RFC 4271. Porque é que o BGP usa TCP na porta 179 em vez de UDP?

**Duarte:** Esta é uma pergunta clássica de defesa oral! O BGP troca tabelas de rotas enormes, que na Internet real passam de um milhão de prefixos. Precisa de entrega fiável, ordenada e com controlo de fluxo. Em vez de reinventar retransmissões e janelas deslizantes em cima de UDP, delega isso ao TCP na porta 179. Mas há um preço: se um cabo for cortado silenciosamente sem sinalização elétrica, o TCP não avisa logo a aplicação, e o BGP fica à espera que expire o Hold Timer.

**Raquel:** E que mensagens BGP é que vocês viram nas capturas Wireshark da Experiência 3.1?

**Duarte:** Na captura Cap03-01, depois do handshake TCP de três vias, vimos quatro tipos base: OPEN, onde os routers negociam o ASN, o Router-ID, as capacidades e o Hold Time — que no perfil tradicional do FRRouting 10.3.1 é de 180 segundos, com KEEPALIVE a cada 60 segundos; UPDATE, que anuncia prefixos alcançáveis com os seus atributos ou retira rotas através de withdrawn routes; KEEPALIVE, enviado periodicamente para dizer 'estou vivo'; e NOTIFICATION, que sinaliza um erro e fecha logo a sessão. Mais tarde, na Experiência 3.3, vimos ainda um quinto tipo: ROUTE-REFRESH, tipo 5, que permite reaplicar políticas sem derrubar a sessão TCP!

**Raquel:** E como é que o IP Anycast, dos RFCs 4786 e 7094, funciona em cima disto?

**Duarte:** Tanto o frr-edge-a como o frr-edge-b anunciam o mesmo prefixo 192.168.100.0 barra 24. O router ISP-A recebe dois caminhos: um direto do Edge-A com comprimento de AS-path igual a 1 — apenas o AS 65101 — e outro pelo Tier-1 e ISP-B com comprimento 3 — AS 65000, 65002 e 65102. Como o BGP prefere o AS-path mais curto, o client-a vai automaticamente para a Zona A e o client-b vai para a Zona B. Isto cria áreas de captação, chamadas catchments.

**Raquel:** Agora vem outra pergunta muito provável na defesa: se a Zona A ficar lentíssima, o BGP muda sozinho para a Zona B?

**Duarte:** Não! E vocês provaram isso de forma brutal na Experiência 3.3. Aplicaram 100 milissegundos de atraso com tc netem no enlace direto da Zona A, deixando a Zona B a apenas 0,2 milissegundos. O client-a continuou agarrado à Zona A com 100,484 milissegundos de RTT, porque o processo de decisão BGP — weight, local-preference, AS-path, origin, MED, eBGP sobre iBGP, métrica IGP e Router-ID — simplesmente não inclui latência! Só quando intervieram por política explícita, subindo a local-preference para 200 no ISP-A ou fazendo AS-path prepending três vezes no Edge-A, é que o tráfego saltou para a Zona B e o RTT caiu de 100 para 0,2 milissegundos!

**Raquel:** E quanto tempo demora o failover quando uma zona falha? Fala-me dos números da Experiência 3.2.

**Duarte:** A Experiência 3.2 é a estrela da Camada 1 e mostra que o que domina o failover não é o BGP, mas sim a forma como a falha é detetada. Numa retirada controlada com no network ou numa paragem limpa com docker stop, há sinalização imediata — UPDATE de retirada ou TCP FIN/RST — e o tráfego converge em 0,14 segundos com zero pacotes perdidos.

**Raquel:** E quando o enlace morre em silêncio, com perda de 100 por cento de pacotes sem sinalização?

**Duarte:** Aí o cenário muda radicalmente! Com os timers por omissão do FRR, 60 e 180 segundos, a interrupção ultrapassou os 180 segundos — cerca de 193 segundos, perdendo 1933 pacotes num fluxo de 10 pacotes por segundo. Baixando os timers BGP para 3 e 9 segundos, a convergência caiu para 11,17 segundos com cerca de 107 pacotes perdidos. Mas só quando ativaram BFD — Bidirectional Forwarding Detection, RFC 5880, sobre UDP porta 3784 com intervalos de 300 milissegundos e multiplicador 3 — é que atingiram convergência sub-segundo: 0,99 segundos em média, com apenas 9 pacotes perdidos! São 11 vezes mais rápidos que timers reduzidos e quase 200 vezes mais rápidos que os timers por omissão.

**Raquel:** Adoro também os dois problemas reais que vocês apanharam durante o laboratório da Camada 1. Quais foram?

**Duarte:** O primeiro foi na Experiência 3.4, com o healthcheck_bgp.sh. Se a aplicação web morre mas o router continua vivo, o BGP não sabe de nada e continua a mandar clientes para um serviço a dar erro 503 — um blackhole aplicacional. O script consulta o /health da edge a cada segundo e, após três falhas, retira o prefixo, comutando em 4,72 segundos em média — já considerando que cada ciclo demora 1 segundo de pausa mais cerca de meio segundo do docker exec e da sondagem HTTP. Mas ao tentar repor o anúncio depois da recuperação, o FRR marcou o prefixo como inaccessible!

**Raquel:** E porquê?!

**Duarte:** Por causa da Distância Administrativa! A rota blackhole tinha sido configurada com distância administrativa 250. Quando o Edge-A retirou o anúncio, aprendeu a rota remota da Zona B via eBGP com distância administrativa 20. Como 20 ganha a 250, o FRR instalou a rota remota na RIB, e o import-check bloqueou o re-anúncio local. Ao corrigir o blackhole para distância administrativa 1 — que ganha a 20, enquanto a rota mais específica barra 32 continua a entregar o tráfego ao proxy — a recuperação passou a funcionar em 2,50 segundos! O segundo detalhe foi descoberto na revisão cruzada do Gonçalo: após um docker stop e start, o Docker renumerou eth0 e eth1, fazendo a perda inicial da Cap03-02 ser unidirecional. Resolveram no script passando a detetar a interface dinamicamente pelo IP antes de cada falha.

**Raquel:** Passemos agora à Camada 2, a CDN Edge do Rodrigo. Porque é que escolheram HAProxy 3.0 LTS em vez do famoso NGINX ou do Varnish?

**Duarte:** Uma razão técnica muito concreta: precisavam de três funcionalidades juntas na camada edge — cache HTTP para /static/*, session stickiness baseada em cookie SERVERID para /api/*, e active health checks aos backends para gerar um endpoint /health condicional que devolvesse 200 ou 503. Na versão gratuita open-source do NGINX, nem os sticky cookies nem os active health checks estão incluídos — exigem a licença comercial NGINX Plus. O Varnish faz cache excelente mas não tem o mesmo foco em balanceamento com cookies. O HAProxy 3.0 LTS oferece tudo isto de forma nativa e 100 por cento open-source!

**Raquel:** E como funciona a cache HTTP do RFC 9111 dentro do vosso HAProxy, e o que mediram na Experiência 4.1?

**Duarte:** O contrato diz que os ficheiros em /static/* levam Cache-Control public, max-age igual a 3600 segundos, enquanto /api/* leva Cache-Control no-store para nunca ser guardado em cache. O HAProxy usa uma cache em RAM de 64 megabytes. Na Experiência 4.1, com 5 repetições de 200 pedidos concorrentes a um ficheiro estático de 100 kilobytes, em modo MISS a latência média foi de 7,06 milissegundos e o débito de 550,9 pedidos por segundo, com os 200 pedidos distribuídos 100 para app-a1 e 100 para app-a2. Em modo HIT, a latência caiu 27,6 por cento para 5,11 milissegundos, o débito subiu 38,4 por cento para 762,3 pedidos por segundo, e os servidores de aplicação receberam exatamente zero pedidos — 100 por cento de offload!

**Raquel:** Agora um ponto que confunde muita gente: vocês têm DOIS cookies diferentes, SERVERID e SESSIONID. Para que serve cada um?

**Duarte:** Separação de responsabilidades! O SERVERID é criado e gerido pelo HAProxy na Camada 2 para session stickiness: garante que os pedidos de um cliente dentro da mesma zona vão sempre para o mesmo nó de aplicação, por exemplo app-a2. Já o SESSIONID é criado pela aplicação FastAPI na Camada 3 e guarda o identificador do carrinho na base de dados distribuída. Assim, se o nó app-a2 morrer — como na Experiência 4.2 — o HAProxy deteta, aciona option redispatch 1 após timeout connect de 1 segundo, reencaminha o pedido para app-a1 sem devolver nenhum erro HTTP ao cliente, e emite um novo SERVERID igual a app-a1. O cliente mantém o mesmo SESSIONID e continua a ver o seu carrinho!

**Raquel:** E se morrerem os DOIS nós de aplicação da Zona A ao mesmo tempo?

**Duarte:** O HAProxy faz sondagens GET /health aos backends a cada 2 segundos com fall igual a 2. Quando ambos caem, em cerca de 4,58 segundos o próprio HAProxy passa a responder 503 no seu endpoint GET /health. E esse 503 é exatamente o gatilho que o healthcheck_bgp.sh da Camada 1 estava à espera para retirar o prefixo da Zona A!

**Raquel:** Antes de irmos à Camada 3, falta a Experiência 4.3 na nuvem pública Microsoft Azure. O que é que essa experiência validou?

**Duarte:** Com uma subscrição Azure for Students, o Rodrigo provisionou duas VMs Ubuntu em regiões europeias separadas por cerca de 2290 quilómetros: spaincentral em Madrid e polandcentral em Varsóvia. Mediu um RTT ICMP médio de 42,39 milissegundos com 0 por cento de perda. E ao fazer pedidos HTTP com curl, o handshake TCP demorou 41,99 milissegundos — um RTT — e o tempo até ao primeiro byte HTTP foi de 84,01 milissegundos — exatamente 2 vezes o RTT: um RTT para abrir o TCP e outro para o GET e resposta 200 OK! Isto provou que os patamares de 30 e 60 milissegundos emulados com tc netem no laboratório são completamente realistas para uma distribuição geográfica europeia.

**Raquel:** Chegamos ao coração do desafio do docente: a Camada 3 do Gonçalo, onde vive o carrinho de compras. Porque é que escolher a base de dados distribuída é tão difícil?

**Duarte:** Por causa de dois teoremas fundamentais de sistemas distribuídos: o teorema CAP e a sua extensão PACELC. O CAP diz que, quando ocorre uma partição de rede entre a Zona A e a Zona B, um sistema distribuído tem de escolher entre Consistência — recusar escritas na zona minoritária para não divergir — ou Disponibilidade — aceitar escritas dos dois lados correndo o risco de conflitos e perda de dados. O PACELC acrescenta: mesmo quando NÃO há partição, em funcionamento normal, há um compromisso entre Latência e Consistência!

**Raquel:** E foi para provar isto na prática que o Gonçalo implementou DOIS backends diferentes na aplicação FastAPI.

**Duarte:** Exatamente! Primeiro, o Redis 7.4 com replicação assíncrona — primário na Zona A, réplica na Zona B — e 3 Sentinels. Em funcionamento normal, escrever no primário é rapidíssimo, cerca de 2 milissegundos, porque não espera pela Zona B. Mas na Experiência 5.1 viu-se que a Zona B só enxerga a escrita cerca de meio RTT depois — 30,3 milissegundos quando o RTT é 60. E na Experiência 5.3, quando isolou a Zona A da Zona B, o desastre aconteceu: ambos os lados aceitaram escritas, e quando a partição acabou e o Sentinel reconciliou, o Redis descartou entre 821 e 829 escritas que já tinham sido confirmadas com sucesso ao cliente — 98 a 99 por cento de perda de dados na zona minoritária!

**Raquel:** Imagina um cliente ver 'compra confirmada' e depois desaparecer tudo! E o que fez o CockroachDB no mesmo teste?

**Duarte:** O CockroachDB usa consenso síncrono Raft com 3 nós: 1 nó na Zona A, o db-a1, e 2 nós na Zona B, db-b1 e db-b2, colocando a maioria na Zona B. Cada escrita só é confirmada ao cliente depois de gravada na maioria, ou seja, em pelo menos 2 nós. Na partição da Experiência 5.3, a Zona A ficou sem maioria e recusou escritas durante cerca de 32 segundos — sacrificou disponibilidade na zona minoritária — mas perdeu rigorosamente ZERO escritas confirmadas!

**Raquel:** Mas no PACELC nada é grátis. Qual foi o custo em latência do CockroachDB na Experiência 5.2?

**Duarte:** Aqui entra um conceito que tens mesmo de dominar para a defesa: o leaseholder! No CockroachDB, cada intervalo de dados tem um nó coordenador chamado leaseholder, que gere as leituras e escritas. Na Experiência 5.2, quando escreves na mesma zona onde está o leaseholder com a maioria, a latência fica abaixo de 10 milissegundos. Mas quando escreves a partir da outra zona, a transação tem de atravessar o enlace WAN várias vezes: a 60 milissegundos de RTT, uma escrita demorou 252,7 milissegundos, e no pior caso a 100 milissegundos de RTT chegou a 512,9 milissegundos! Por isso, fixar o leaseholder na zona com maioria é crucial.

**Raquel:** Agora juntamos o puzzle todo na Fase 3: a Experiência 6.1, com os 21 contentores a correr em simultâneo sem stubs nem router temporário, e com 60 milissegundos de RTT entre zonas. O que acontece exatamente quando a Zona A cai a meio de uma sessão ativa?

**Duarte:** Acompanha o trajeto completo! Primeiro, o client-a cria um carrinho na Zona A com dois artigos, router-frr e switch-l3, passando pelo frr-isp-a, frr-edge-a, HAProxy edge-a e app-a2, que grava no CockroachDB e devolve o cookie SESSIONID. Depois cortamos silenciosamente o enlace da Zona A nos dois sentidos. Se o cliente tinha uma ligação TCP aberta com o edge-a, quando o BGP desvia o tráfego para a Zona B, o edge-b não conhece esse socket e envia um TCP RST — exatamente o risco do RFC 7094! O cliente abre então uma nova ligação TCP para o mesmo VIP 192.168.100.1, cai no edge-b e num nó app-b, envia o mesmo SESSIONID e recebe de volta HTTP 200 OK com os dois artigos intactos!

**Raquel:** E quanto tempo durou essa interrupção nos vossos ensaios da Experiência 6.1?

**Duarte:** Nas repetições 2 e 3 da falha silenciosa com BFD, a interrupção ponta a ponta foi de apenas 1,64 segundos, com um único pedido HTTP falhado — bate certinho com os 0,9 segundos do BFD mais o RTT de 60 milissegundos e a nova ligação TCP!

**Raquel:** Espera aí! E porque é que a repetição 1 demorou 8,69 segundos? Essa história é espetacular para contar ao docente!

**Duarte:** É mesmo! Inicialmente pensava-se que pudesse ser overhead das capturas, mas ao abrir a captura Cap06-03 da aplicação, o Gonçalo descobriu a verdade: a rede BGP+BFD convergiu na mesma em menos de 2 segundos, mas o primeiro SELECT ficou à espera cerca de 6,5 segundos porque o leaseholder do carrinho estava no nó db-a1, que ficou isolado na Zona A! O CockroachDB teve de esperar que a concessão expirasse para transferir o leaseholder para a Zona B. Nas repetições 2 e 3, como o leaseholder já estava na Zona B, o failover caiu logo para 1,64 segundos!

**Raquel:** E na outra variante da Experiência 6.1, quando pararam os dois nós de aplicação da Zona A?

**Duarte:** A interrupção foi de 11,41 segundos com 14 pedidos falhados, e o carrinho voltou a ser preservado! E o melhor é que esses 11,41 segundos confirmaram exatamente a soma em cascata prevista pelos Capítulos 3 e 4: cerca de 4,6 segundos para o HAProxy marcar os backends em baixo e devolver 503 no /health, mais cerca de 4,7 segundos para o healthcheck_bgp.sh detetar três 503 seguidos e retirar o prefixo BGP, mais a margem de ciclo e reconexão. A lição central do projeto é esta: a disponibilidade ponta a ponta não depende de uma camada isolada, é a soma de todas as cadeias de deteção!

**Raquel:** E ainda validaram todo este ambiente na nuvem privada Proxmox VE do DEIS!

**Duarte:** Sim! Criaram a VM 106100, DD-Grp04-GlobalCDN, dentro do intervalo obrigatório de DD 106100 a 106199 no PoolTeam06, em modo Linked Clone do template Ubuntu 200010, com 4 vCPUs, 6 gigabytes de RAM, disco expandido para 28,5 gigabytes e IP estático 192.168.61.50 na vmbr61. Correram exatamente os mesmos 21 contentores sem mudar uma linha de código, passaram 12 testes em 12 — 12 PASS, 0 FAIL — e gravaram lá os dois vídeos ao vivo da apresentação!

**Raquel:** Para fechar em grande, vamos fazer uma ronda relâmpago das 5 perguntas mais difíceis que o professor pode fazer na defesa oral! Primeira: porque usaram Docker Compose em vez de desenhar tudo no GNS3?

**Duarte:** Resposta direta: usámos as mesmas imagens oficiais de contentores — FRRouting 10.3.1, HAProxy 3.0, FastAPI, CockroachDB e Redis — com uma hierarquia real de 5 routers autónomos e tc netem no kernel Linux. Com 21 contentores em simultâneo, o Docker Compose deu reprodutibilidade total em Git, capturas tshark limpas e portabilidade imediata de um para um para a VM 106100 no Proxmox VE do DEIS.

**Raquel:** Segunda pergunta: porque é que o CockroachDB tem 1 nó na Zona A e 2 na Zona B, em vez de 2 e 2?

**Duarte:** Porque o consenso Raft precisa de uma maioria estrita — mais de metade dos nós. Com 2 e 2, se a ligação entre zonas cair, nenhum lado tem 3 nós e o sistema inteiro pára! Com 3 nós — 1 em A e 2 em B — a Zona B mantém maioria de 2 em 3 quando a Zona A cai. Em produção real, a solução ideal seria uma terceira zona geográfica, como trabalho futuro, para que a queda de qualquer zona deixe sempre maioria ativa.

**Raquel:** Terceira pergunta: se o BGP já muda para a Zona B, para que servem os cookies SERVERID do HAProxy?

**Duarte:** O BGP atua entre zonas, na Camada 3 de rede; o SERVERID atua dentro de cada zona, na Camada 7 HTTP, mantendo o cliente fixado no mesmo nó de aplicação enquanto este estiver saudável, aproveitando caches locais e conexões persistentes, sem impedir o failover transparente graças ao SESSIONID guardado na base de dados.

**Raquel:** Quarta pergunta: o que acontece se o serviço web da Zona A devolver 503 mas o router continuar vivo?

**Duarte:** Sem verificação de saúde, o BGP não deteta nada e cria um blackhole aplicacional. Com a cadeia HAProxy /health mais healthcheck_bgp.sh, o prefixo 192.168.100.0 barra 24 é retirado automaticamente do BGP e os clientes passam para a Zona B em cerca de 11,4 segundos.

**Raquel:** Última pergunta: o que é que este projeto provou sobre a relação entre disponibilidade e desempenho?

**Duarte:** Provou que são indissociáveis e cheios de compromissos reais: deteção rápida com BFD exige tráfego constante UDP mas corta falhas de 193 segundos para menos de 1 segundo; caching no edge corta 100 por cento da carga estática na origem; e consistência forte no CockroachDB evita perder 98 por cento das escritas como o Redis numa partição, mas custa vários RTTs inter-zona quando se escreve longe do leaseholder.

**Raquel:** Fantástico! Com este episódio revisto, dominas cada camada, cada protocolo e cada medição real do Grupo 04. Boa sorte na apresentação e na defesa oral!

**Duarte:** Bons estudos e arrasa nessa defesa!
