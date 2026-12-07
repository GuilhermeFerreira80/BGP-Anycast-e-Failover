# Estudo Teórico — Camada 1: Network & Routing (`GF1-1`)

Resumo dos fundamentos teóricos de suporte à Camada 1 e às experiências do Capítulo 3.

## 1. BGP-4 (RFC 4271)
- **Transporte sobre TCP (porta 179):** O BGP utiliza TCP para garantir entrega fiável, ordenada e controlo de fluxo de tabelas de encaminhamento extensas, evitando reimplementar mecanismos de retransmissão. A contrapartida é que falhas silenciosas de ligação física dependem de *timers* de sessão ou de protocolos auxiliares (BFD) para serem detetadas.
- **Mensagens principais:**
  - `OPEN`: negocia ASN, *Hold Time* (por omissão 180 s no perfil tradicional FRR / 90 s sugerido no RFC 4271), *BGP Identifier* e *capabilities*.
  - `KEEPALIVE`: enviado periodicamente (tipicamente 1/3 do *Hold Time*) para confirmar que o par continua ativo.
  - `UPDATE`: anuncia prefixos alcançáveis (NLRI + atributos de caminho) ou retira prefixos (*Withdrawn Routes*).
  - `NOTIFICATION`: assinala erro ou fecho explícito da sessão e derruba a ligação TCP.
- **Processo de decisão:** Avalia atributos por ordem de precedência (Weight → Local Preference → AS_PATH mais curto → Origin → MED → eBGP preferido a iBGP → menor Router-ID). O BGP **não mede latência nem largura de banda**: escolhe com base em política e número de saltos de AS.
- **RFC 8212 (`ebgp-requires-policy`):** Versões recentes do FRR exigem política explícita (*route-maps*) em sessões eBGP para importar/exportar rotas; para controlo fino na topologia usam-se *route-maps* explícitos (ou `no bgp ebgp-requires-policy` em testes base).

## 2. IP Anycast (RFC 4786 e RFC 7094)
- **Princípio:** Múltiplos nós em localizações distintas anunciam o mesmo prefixo (`/24`, ex.: `192.168.100.0/24`). O encaminhamento BGP dirige cada cliente para a instância topologicamente mais próxima, formando áreas de captação (*catchments*).
- **Riscos em ligações TCP (RFC 7094):** Se o encaminhamento BGP mudar a meio de uma sessão TCP ativa, os pacotes passam a chegar a um nó *edge* que não possui o estado desse socket TCP e responde com `TCP RST`. Daí a necessidade de estado aplicacional persistido fora do nó (Camada 3).

## 3. Deteção de Falhas e BFD (RFC 5880 / RFC 5881)
- **Falha explícita vs silenciosa:** Se um processo FRR ou contentor parar, o fecho TCP (`FIN`/`RST`) ou uma mensagem `NOTIFICATION` derruba a sessão imediatamente. Numa falha silenciosa (corte de cabo ou `iptables -j DROP`), a sessão aguarda até expirar o *Hold Timer*.
- **BFD (UDP porta 3784):** Protocolo leve de deteção rápida de falhas no plano de dados (ex.: intervalos de `300 ms` com multiplicador `3` → deteção em `~900 ms`), notificando o BGP para retirar a rota sem esperar pelo *Hold Timer*.

## 4. Emulação de Rede com `tc-netem(8)`
- Aplica atraso (*delay*), *jitter* e perda de pacotes na fila de saída (*egress qdisc*) de uma interface Linux.
- **Convenção do grupo (alinhada com a Camada 3):** Os níveis `0 / 30 / 60 / 100 ms` representam o **RTT alvo** entre zonas; aplicando metade (`RTT / 2`) na saída de cada ligação no `frr-tier1`, obtém-se simetria e o RTT total desejado.
