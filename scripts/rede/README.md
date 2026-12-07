# Scripts da Camada 1 — Network & Routing (Guilherme)

- **`healthcheck_bgp.sh`** (`GF1-6`): Monitoriza `GET http://172.16.<z>.10/health` e retira/repõe automaticamente o anúncio de `192.168.100.0/24` no `frr-edge-a` ou `frr-edge-b` via `vtysh`.
  ```bash
  ./scripts/rede/healthcheck_bgp.sh a 1 3 2
  ```
- **`netem.sh`** (`GF1-7`): Aplica `tc netem` nas interfaces de trânsito do `frr-tier1`, seguindo a convenção de **RTT alvo** (`0 / 30 / 60 / 100 ms`, metade em cada sentido) definida na Camada 3.
  ```bash
  ./scripts/rede/netem.sh set 60        # ~60ms RTT (30ms por sentido)
  ./scripts/rede/netem.sh set 60 5 0.5  # ~60ms RTT, ±5ms jitter, 0.5% perda
  ./scripts/rede/netem.sh status
  ./scripts/rede/netem.sh clear
  ```
