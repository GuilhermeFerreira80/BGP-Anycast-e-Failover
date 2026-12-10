# Camada 2 — CDN Edge (Responsável: Rodrigo)

Proxy reverso com cache HTTP e *session stickiness* das duas zonas (`edge-a`, `edge-b`).

- Contrato a respeitar: [`docs/CONTRATO_INTERFACES.md`](../docs/CONTRATO_INTERFACES.md) (secções 2, 3 e 4.2)
- Tarefas: [`docs/PLANO_TRABALHO.md`](../docs/PLANO_TRABALHO.md) (IDs `RA*`)

## Escolha Tecnológica (RA1-1): HAProxy 3.0 LTS (Community)

Foi selecionado o **HAProxy 3.0 LTS (`haproxy:3.0-alpine`)** em vez de NGINX Open Source ou Apache Traffic Server pelos seguintes motivos técnicos face ao contrato do grupo:
1. ***Session stickiness* nativo por cookie `SERVERID`** (`cookie SERVERID insert indirect nocache httponly`) em versão open-source, com *redispatch* automático quando um nó falha (no NGINX, `sticky cookie` é exclusivo do NGINX Plus pago).
2. ***Active health checks* e `/health` condicional nativos** (`option httpchk GET /health` + `nbsrv(bk_app) ge 1` devolvendo `200` ou `503`), essenciais para a integração com o *health check* BGP do Guilherme na Fase 3 (no NGINX, *active health checks* são também exclusivos do NGINX Plus).
3. **Cache HTTP em memória** para `/static/*` (respeitando `Cache-Control` / RFC 9111) com cabeçalho `X-Cache-Status` (`HIT`/`MISS`) e *bypass* explícito em `/api/*` (`BYPASS`), mantendo um único contentor leve por zona.

## Estrutura

```text
edge/
├── docker-compose.yml            # Fase 1 (isolada): edge-a (.10) + stubs app-a1 (.21) e app-a2 (.22)
├── docker-compose.integrado.yml  # Fase 3 (I3-2): edge-a (.10) e edge-b (.10) com VIP anycast e sem stubs
├── haproxy/
│   ├── Dockerfile                # haproxy:3.0-alpine + iproute2 + curl + entrypoint VIP/rota
│   ├── entrypoint.sh             # Configura 192.168.100.1/32 na lo e rota via 172.16.<z>.1
│   └── haproxy.cfg               # Configuração parametrizada por variáveis de ambiente (edge-a / edge-b)
├── stub/
│   ├── Dockerfile                # Imagem leve Python 3.12 Alpine (Fase 1)
│   └── app.py                    # Stub conforme secção 4.1 (/health, /api/whoami, /static/*, /_stub/stats)
└── IAAS_GUIA.md                  # Guia passo-a-passo para a Exp. 4.3 (2 VMs em regiões cloud distintas)
```

## Como Executar (Fase 1 — Desenvolvimento Isolado)

A partir da pasta `edge/`:

```powershell
# Arrancar proxy edge-a (porta 8080 no host -> 80/tcp interna) + stubs app-a1 e app-a2
docker compose up -d --build

# Ver estado dos contentores
docker compose ps

# Ver logs do HAProxy
docker compose logs -f edge-a

# Parar e remover ambiente
docker compose down
```

- Proxy HTTP no host: `http://127.0.0.1:8080` (ajustável com `EDGE_PORT=80`).
- Painel de estatísticas do HAProxy: `http://127.0.0.1:8404/stats`.
- *Stubs* locais para contabilização de carga na Exp. 4.1: `http://127.0.0.1:8001/_stub/stats` (`app-a1`) e `http://127.0.0.1:8002/_stub/stats` (`app-a2`).

## Fase 3 — Integração (`I3-2`, sem *stubs*)

O ficheiro `edge/docker-compose.integrado.yml` (`name: grp04-edge`) e a imagem `edge/haproxy/Dockerfile` (`grp04-edge:latest`) ligam-se diretamente às redes externas **`grp04-zona-a`** e **`grp04-zona-b`** criadas pela Camada 1 (`I3-1`), substituindo `stub-edge-a` e `stub-edge-b`:
- **`edge-a` (`172.16.1.10`, `grp04-zona-a`):** `cap_add: [NET_ADMIN]`, `ANYCAST_VIP=192.168.100.1/32` na `lo`, `GATEWAY_IP=172.16.1.1` (`frr-edge-a`), encaminhando para `app-a1` (`172.16.1.21:8000`) e `app-a2` (`172.16.1.22:8000`). Estatísticas locais em `127.0.0.1:8404/stats`.
- **`edge-b` (`172.16.2.10`, `grp04-zona-b`):** `cap_add: [NET_ADMIN]`, `ANYCAST_VIP=192.168.100.1/32` na `lo`, `GATEWAY_IP=172.16.2.1` (`frr-edge-b`), encaminhando para `app-b1` (`172.16.2.21:8000`) e `app-b2` (`172.16.2.22:8000`). Estatísticas locais em `127.0.0.1:8405/stats`.
- `timeout check` foi ajustado para `3s` em `edge/haproxy/haproxy.cfg` para manter margem acima do `statement_timeout` de `2s` do CockroachDB na Camada 3, e a porta `8080` não é publicada no host no modo integrado para não colidir com a consola web do `db-b1` (`8080:8080`).

Arranque e validação no stack integrado (após `bash scripts/rede/integracao_rede.sh up`):

```bash
docker compose -f edge/docker-compose.integrado.yml up -d --build
bash scripts/edge/test_integracao_edge.sh
```
