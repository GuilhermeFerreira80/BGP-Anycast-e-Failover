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
| `COCKROACH_STATEMENT_TIMEOUT_S` | `2` | Limite por instrução: sem quórum a app responde `503` em ~2 s em vez de ficar pendurada |
| `SESSION_TTL_S` | `86400` | Validade da sessão no Redis |

### Comportamento a saber explicar
- O `SESSIONID` é um UUID gerado pela app e guardado na base de dados, nunca em memória: qualquer nó de qualquer zona reconhece-o.
- Um cookie com formato válido é sempre aceite, mesmo que essa sessão ainda não tenha chegado à réplica que a zona lê (replicação assíncrona). Assim, a Exp. 5.1 vê um carrinho vazio/atrasado em vez de uma sessão nova.
- Se a base de dados não responder, `/health` devolve `503` (é isto que faz o proxy do Rodrigo e o *health check* BGP do Guilherme retirarem a zona) e `/api/*` devolve `503` com `{"error":"state_backend_unavailable"}`.
- O cabeçalho `Server-Timing: app;dur=<ms>` dá o tempo do pedido dentro da app (útil para separar o tempo da base de dados do tempo de rede nas medições).

## Ambiente com as 2 zonas (GN1-3) — [`docker-compose.yml`](docker-compose.yml)

```text
        Zona A  172.16.1.0/24                      Zona B  172.16.2.0/24
  app-a1 .21   app-a2 .22                      app-b1 .21   app-b2 .22
  db-a1  .31 (CockroachDB)                     db-b1  .31   db-b2  .32 (CockroachDB)
  redis-a1 .35 (primário)                      redis-b1 .35 (réplica)
  sentinel-a1 .36                              sentinel-b1 .36   sentinel-b2 .37
              \                                 /
               .1 ───────── wan (router) ───── .1      <- tc netem aqui (GN1-4)
```

- O router `wan` tem os IPs dos Edge Routers do contrato (`172.16.1.1` / `172.16.2.1`); todo o tráfego entre zonas passa por ele. Na integração (Fase 3) é substituído pelos `frr-edge-a/b` do Guilherme.
- O *gateway* das redes Docker passa para `.254` para libertar o `.1`.
- As rotas entre zonas são adicionadas pelo script dentro de cada contentor (via contentor auxiliar), para não alterar as imagens do Redis/CockroachDB. **Depois de reiniciar um contentor, correr `zonas.sh rotas`.**
- Maioria na Zona B (CockroachDB 2 de 3 nós, Sentinel 2 de 3): ver [`ESCOLHA_BD.md`](ESCOLHA_BD.md), secção 5.

```sh
sh scripts/app/zonas.sh up                      # backend cockroach (omissão)
STATE_BACKEND=redis sh scripts/app/zonas.sh up  # backend redis
sh scripts/app/zonas.sh estado                  # nós CockroachDB, papéis Redis, primário do Sentinel
sh scripts/app/zonas.sh rotas                   # repor rotas após reiniciar contentores
sh scripts/app/zonas.sh down                    # apagar tudo
python scripts/app/smoke_test.py http://localhost:8011 http://localhost:8012 http://localhost:8021 http://localhost:8022
```

### Latência WAN entre zonas (GN1-4)
```sh
sh scripts/app/netem.sh set 60    # RTT entre zonas 60 ms (30 ms em cada sentido)
sh scripts/app/netem.sh rtt       # confirma com ping app-a1 -> db-b1
sh scripts/app/netem.sh off
```
**Convenção do grupo:** os níveis 0 / 30 / 60 / 100 ms do plano (Exp. 5.2) são o **RTT** entre zonas, comparável com o RTT real entre regiões da experiência IaaS (RA2-3). A coluna `netem_inter_zona_ms` de `MEDICOES.csv` guarda o RTT alvo.

Calibração real (20 pings, `logs/goncalo/MEDICOES.csv`, `exp=calib-netem`): RTT alvo 0 / 30 / 60 / 100 ms → RTT médio medido 0,087 / 30,18 / 60,28 / 100,17 ms.

### Teste direto aos nós (GN1-5)
Sem proxy nem BGP: um cliente dentro da Zona A (`172.16.1.100`, gama livre do contrato) faz pedidos aos 4 nós em `:8000`:
```sh
docker run --rm -i --network grp04-app_zona-a --ip 172.16.1.100 --cap-add NET_ADMIN grp04-app sh -c '
  ip route add 172.16.2.0/24 via 172.16.1.1
  curl -i http://172.16.2.21:8000/api/whoami
  cat > /tmp/s.py; python /tmp/s.py http://172.16.1.21:8000 http://172.16.1.22:8000 http://172.16.2.21:8000 http://172.16.2.22:8000' \
  < scripts/app/smoke_test.py
```

| Acesso a partir do PC | Endereço |
|---|---|
| Apps Zona A | `http://localhost:8011`, `http://localhost:8012` |
| Apps Zona B | `http://localhost:8021`, `http://localhost:8022` |
| Consola CockroachDB | `http://localhost:8080` |

### Testar só a app (sem compose)
```powershell
docker build -t grp04-app ./app/service
docker network create t
docker run -d --name t-redis --network t redis:7.4
docker run -d --name t-app --network t -p 8001:8000 -e STATE_BACKEND=redis -e REDIS_URL=redis://t-redis:6379/0 grp04-app
python scripts/app/smoke_test.py http://localhost:8001
```

## Modo integrado (Fase 3, I3-3) — [`docker-compose.integrado.yml`](docker-compose.integrado.yml)

Os mesmos nós, IPs, base de dados e *leaseholder* em B, mas **sem o contentor `wan`**: os contentores entram nas redes `grp04-zona-a` / `grp04-zona-b` criadas pela Camada 1 e o tráfego entre zonas passa pelos 5 routers FRR e pelo `tc netem` do `frr-tier1`.

```bash
bash scripts/rede/integracao_rede.sh up                              # 1. Camada 1 (Guilherme): routers + redes das zonas
sh scripts/app/integracao_app.sh up                                  # 2. Camada 3: app + BD, rotas via .1, cockroach init, lease em B
docker compose -f edge/docker-compose.integrado.yml up -d --build    # 3. Camada 2 (Rodrigo): edge-a / edge-b com o VIP
sh scripts/app/integracao_app.sh verificar                           # testes do I3-3
```

Rotas instaladas em cada contentor da zona `<z>` (por um contentor auxiliar, porque as imagens do CockroachDB e do Redis não têm `ip`):

| Destino | Via | Para quê |
|---|---|---|
| `172.16.<outra>.0/24` | `172.16.<z>.1` (`frr-edge-<z>`) | replicação CockroachDB/Redis e Sentinel entre zonas, pelos FRR + `netem` |
| `10.10.0.0/16` | `172.16.<z>.1` | respostas diretas aos clientes `client-a` / `client-b` |
| omissão | `172.16.<z>.254` (Docker) | portas publicadas no anfitrião (`127.0.0.1:8011/8012/8021/8022`, UI `8080`) |

**Depois de reiniciar ou voltar a arrancar um contentor** (por exemplo, quando a Zona A volta na Exp. 6.1), as rotas perdem-se: correr `integracao_app.sh rotas`, ou deixar `integracao_app.sh vigiar` a correr noutro terminal, que as repõe sozinho a cada arranque.

Resultado da validação (2026-12-10, ambiente integrado com as branches `guilherme` `a04c1e6` e `rodrigo` `07b506c`): `verificar` → **TUDO OK**:
- caminho `app-a1 → db-b1` com 6 saltos (`172.16.1.1 → 10.1.1.1 → 10.0.1.1 → 10.0.2.2 → 10.2.1.2 → db-b1`);
- RTT 0,155 ms sem `netem` e 60,366 ms com `scripts/rede/netem.sh set 60` no `frr-tier1`;
- 3 nós CockroachDB vivos e `/health` 200 nos 4 nós;
- `smoke_test` TUDO OK;
- `edge-a` / `edge-b` com `healthy_backends: 2`;
- `client-a` → VIP `192.168.100.1` → `edge-a` → `app-a1` (POST 201), e `client-b` → VIP → `edge-b` → `app-b1` lê o mesmo carrinho com o mesmo `SESSIONID`.
