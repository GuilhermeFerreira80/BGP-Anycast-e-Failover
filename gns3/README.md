# Camada 1 — Network & Routing (Guilherme)

Implementação da hierarquia multi-router **FRRouting em contentores**, com anúncio *anycast* (`192.168.100.0/24`), prefixos *unicast* por zona (`172.16.1.0/24`, `172.16.2.0/24`), clientes de teste (`client-a`, `client-b`) e *stubs* HTTP (`stub-edge-a`, `stub-edge-b`) conforme o [`CONTRATO_INTERFACES.md`](../docs/CONTRATO_INTERFACES.md).

## Plano de Endereçamento dos Links de Trânsito

| Rede Docker | Sub-rede (GW Docker) | Router 1 | Router 2 |
|---|---|---|---|
| `net-t1-a` | `10.0.1.0/29` (`.6`) | `frr-tier1` (`10.0.1.1`) | `frr-isp-a` (`10.0.1.2`) |
| `net-t1-b` | `10.0.2.0/29` (`.6`) | `frr-tier1` (`10.0.2.1`) | `frr-isp-b` (`10.0.2.2`) |
| `net-isp-a-edge` | `10.1.1.0/29` (`.6`) | `frr-isp-a` (`10.1.1.1`) | `frr-edge-a` (`10.1.1.2`) |
| `net-isp-b-edge` | `10.2.1.0/29` (`.6`) | `frr-isp-b` (`10.2.1.1`) | `frr-edge-b` (`10.2.1.2`) |
| `net-cli-a` | `10.10.1.0/24` (`.254`) | `frr-isp-a` (`10.10.1.1`) | `client-a` (`10.10.1.100`) |
| `net-cli-b` | `10.10.2.0/24` (`.254`) | `frr-isp-b` (`10.10.2.1`) | `client-b` (`10.10.2.100`) |
| `net-zona-a` | `172.16.1.0/24` (`.254`) | `frr-edge-a` (`172.16.1.1`) | `stub-edge-a` (`172.16.1.10`) |
| `net-zona-b` | `172.16.2.0/24` (`.254`) | `frr-edge-b` (`172.16.2.1`) | `stub-edge-b` (`172.16.2.10`) |

## Arranque e Validação Rápida

```bash
cd gns3
docker compose up -d --build

# 1. Ver sessões BGP no Tier-1 e nos ISPs
docker exec frr-tier1 vtysh -c "show bgp summary"
docker exec frr-isp-a vtysh -c "show bgp ipv4 unicast 192.168.100.0/24"

# 2. Validar catchments (Cliente A -> zona A, Cliente B -> zona B)
docker exec client-a curl -s http://192.168.100.1/
docker exec client-b curl -s http://192.168.100.1/
```

## Estrutura da Pasta
- `docker-compose.yml` — Topologia isolada da Fase 1/2 (com `stub-edge-a` e `stub-edge-b`)
- `docker-compose.integrado.yml` — Topologia integrada da Fase 3 (`I3-1`, sem *stubs*, com redes fixas `grp04-zona-a` e `grp04-zona-b` prontas para `edge/` e `app/`)
- `configs/frr/` — Ficheiros `daemons` e `frr.conf` para os 5 routers FRR
- `stub/` — Servidor HTTP mínimo (`172.16.x.10:80` + VIP `192.168.100.1/32` na `lo`)
- `client/` — Contentores `client-a` e `client-b` com `curl`, `ping`, `mtr`, `iperf3`, `tcpdump`
- `topologia/` — Exportações GNS3 (`.gns3`, `.gns3a`)
- `ESTUDO_CAMADA1.md` — Resumo teórico (`GF1-1`)
