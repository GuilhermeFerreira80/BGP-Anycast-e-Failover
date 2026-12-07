# Camada 3 — Stateful App & Base de Dados Distribuída (Responsável: Gonçalo)

Aplicação web *stateful* (carrinho de compras) e base de dados distribuída entre as duas zonas.

- Contrato a respeitar: [`docs/CONTRATO_INTERFACES.md`](../docs/CONTRATO_INTERFACES.md) (secções 2, 3 e 4.1)
- Tarefas: [`docs/PLANO_TRABALHO.md`](../docs/PLANO_TRABALHO.md) (IDs `GN*`)
- Escolha da base de dados (GN1-1): [`ESCOLHA_BD.md`](ESCOLHA_BD.md)
- Guardar aqui: código da app, `Dockerfile`, `docker-compose.yml` com as 2 zonas e configuração da base de dados.

## App (GN1-2) — [`service/`](service/)

FastAPI + Uvicorn na porta `8000`. Ficheiros:

| Ficheiro | Conteúdo |
|---|---|
| `main.py` | Endpoints do contrato, cabeçalhos `X-App-Node` / `X-Zone` / `Cache-Control`, cookie `SESSIONID` |
| `stores.py` | Armazenamento do estado: `RedisStore` (assíncrono) e `CockroachStore` (Raft), mesma interface |
| `static/teste.txt` | Ficheiro estático de teste (`Cache-Control: public, max-age=3600`) |
| `Dockerfile` | Imagem `python:3.12-slim` com `iproute2` (para o `tc netem`) |

### Variáveis de ambiente

| Variável | Exemplo | Notas |
|---|---|---|
| `NODE_NAME` | `app-a1` | Valor do cabeçalho `X-App-Node` |
| `ZONE` | `A` | Valor do cabeçalho `X-Zone` |
| `STATE_BACKEND` | `redis` ou `cockroach` | Escolhe o *backend* de estado |
| `REDIS_URL` | `redis://redis-a1:6379/0` | Redis sem Sentinel |
| `REDIS_SENTINELS` | `sentinel-a1:26379,sentinel-b1:26379,sentinel-b2:26379` | Se definido, as escritas vão para o primário descoberto pelo Sentinel |
| `REDIS_MASTER_NAME` | `mymaster` | Nome do grupo no Sentinel |
| `REDIS_READ_URL` | `redis://redis-b1:6379/0` | Opcional: ler da réplica local (Exp. 5.1) |
| `COCKROACH_DSN` | `postgresql://root@db-a1:26257,db-b1:26257,db-b2:26257/defaultdb?sslmode=disable` | Vários hosts: tenta o seguinte se um falhar |
| `COCKROACH_DATABASE` | `cdn` | Criada automaticamente |
| `SESSION_TTL_S` | `86400` | Validade da sessão no Redis |

### Comportamento a saber explicar
- O `SESSIONID` é um UUID gerado pela app e guardado na base de dados, nunca em memória: qualquer nó de qualquer zona reconhece-o.
- Um cookie com formato válido é sempre aceite, mesmo que essa sessão ainda não tenha chegado à réplica que a zona lê (replicação assíncrona). Assim, a Exp. 5.1 vê um carrinho vazio/atrasado em vez de uma sessão nova.
- Se a base de dados não responder, `/health` devolve `503` (é isto que faz o proxy do Rodrigo e o *health check* BGP do Guilherme retirarem a zona) e `/api/*` devolve `503` com `{"error":"state_backend_unavailable"}`.
- O cabeçalho `Server-Timing: app;dur=<ms>` dá o tempo do pedido dentro da app (útil para separar o tempo da base de dados do tempo de rede nas medições).

### Testar só a app (sem compose)
```powershell
docker build -t grp04-app ./app/service
docker network create t
docker run -d --name t-redis --network t redis:7.4
docker run -d --name t-app --network t -p 8001:8000 -e STATE_BACKEND=redis -e REDIS_URL=redis://t-redis:6379/0 grp04-app
python scripts/app/smoke_test.py http://localhost:8001
```
