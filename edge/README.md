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
├── docker-compose.yml       # Rede 172.16.1.0/24 (Zona A): edge-a (.10) + stubs app-a1 (.21) e app-a2 (.22)
├── haproxy/
│   └── haproxy.cfg          # Configuração parametrizada por variáveis de ambiente (reutilizável em edge-b)
├── stub/
│   ├── Dockerfile           # Imagem leve Python 3.12 Alpine (zero dependências externas)
│   └── app.py               # Stub conforme secção 4.1 (/health, /api/whoami, /static/*, /_stub/stats)
└── IAAS_GUIA.md             # Guia passo-a-passo para a Exp. 4.3 (2 VMs em regiões cloud distintas)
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

## Preparação para a Fase 3 (Integração)

O ficheiro `edge/haproxy/haproxy.cfg` está parametrizado pelas variáveis de ambiente:
- **Zona A (`edge-a` em `172.16.1.10`):** `EDGE_NODE=edge-a`, `APP1_NAME=app-a1`, `APP1_HOST=172.16.1.21`, `APP2_NAME=app-a2`, `APP2_HOST=172.16.1.22`
- **Zona B (`edge-b` em `172.16.2.10`):** `EDGE_NODE=edge-b`, `APP1_NAME=app-b1`, `APP1_HOST=172.16.2.21`, `APP2_NAME=app-b2`, `APP2_HOST=172.16.2.22`

Na Fase 3, basta arrancar `edge-a` e `edge-b` sem os *stubs*, apontando para os nós reais da Camada 3 e adicionando o VIP *anycast* `192.168.100.1/32` na interface `lo`.
