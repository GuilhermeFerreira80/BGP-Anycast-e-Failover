# Scripts da Camada 1 — Network & Routing (Guilherme)

## Scripts Operacionais (Fase 1)
- **`healthcheck_bgp.sh`** (`GF1-6`): Monitoriza `GET http://172.16.<z>.10/health` e retira/repõe automaticamente o anúncio de `192.168.100.0/24` no `frr-edge-a` ou `frr-edge-b` via `vtysh`.
- **`netem.sh`** (`GF1-7`): Aplica `tc netem` nas interfaces de trânsito do `frr-tier1` seguindo a convenção de **RTT alvo** (`0 / 30 / 60 / 100 ms`, metade em cada sentido).

## Scripts de Experiências Reprodutíveis (Fase 2)
- **`exp31_ebgp_catchments.py`** (`GF2-1`): Arranque eBGP, timers negociados, *catchments* e captura `Cap03-01.pcapng`.
- **`exp32_failover_bfd.py`** (`GF2-2`): Retirada controlada, paragem de nó e falha silenciosa (timers `60/180 s`, `3/9 s` e BFD `300 ms × 3`) + captura `Cap03-02.pcapng`.
- **`exp33_netem_policy.py`** (`GF2-3`): Calibração `tc netem` e manipulação de caminho (`local-preference` e `AS path prepending`) + captura `Cap03-03.pcapng`.
- **`exp34_healthcheck.py`** (`GF2-4`): Falha aplicacional sem vs com `healthcheck_bgp.sh` + captura `Cap03-04.pcapng`.

## Scripts de Integração (Fase 3)
- **`integracao_rede.sh`** (`I3-1`): Arranca/gere `gns3/docker-compose.integrado.yml` (sem *stubs*, criando as redes `grp04-zona-a` e `grp04-zona-b` prontas para `edge/` e `app/`), ativa/desativa BFD (`300 ms × 3`) e verifica o estado de BGP, BFD e `GET /health` dos proxies reais.
  ```bash
  ./scripts/rede/integracao_rede.sh up
  ./scripts/rede/integracao_rede.sh bfd-on
  ./scripts/rede/integracao_rede.sh status
  ```
- **`exp61_integracao.py`** (`I3-4`): Executa a Experiência 6.1 ponta a ponta nas 3 camadas integradas (`tc netem 60 ms`, falha silenciosa bidirecional com BFD N=3 + falha aplicacional `app-a1/a2` com `healthcheck_bgp.sh`), grava `Cap06-01.pcapng`, `Cap06-02.pcapng`, `Cap06-03.pcapng` e preenche `logs/integracao/MEDICOES.csv`.
