# Contrato de Interfaces entre Camadas — DD-2627 Grp04

Este documento fixa **tudo o que uma camada precisa de saber sobre as outras**. Se cada elemento respeitar o contrato, as três camadas encaixam na Fase 3 (integração) sem alterações.

> Alterações a este ficheiro: só por Pull Request à `main`, aprovado pelos três elementos.
> Ver a divisão de tarefas em [`PLANO_TRABALHO.md`](PLANO_TRABALHO.md).

---

## 1. Sistemas Autónomos (Camada 1 — Guilherme)

| Nó | Container | ASN | Papel |
|---|---|---|---|
| Tier-1 Core | `frr-tier1` | 65000 | Trânsito entre os dois ISPs |
| ISP-A (Zona A) | `frr-isp-a` | 65001 | ISP regional da Zona A |
| ISP-B (Zona B) | `frr-isp-b` | 65002 | ISP regional da Zona B |
| Edge Router A | `frr-edge-a` | 65101 | Fronteira da Zona A; anuncia o *anycast* |
| Edge Router B | `frr-edge-b` | 65102 | Fronteira da Zona B; anuncia o *anycast* |

Os endereços dos *links* de trânsito entre routers ficam ao critério do Guilherme (documentados em `gns3/README.md`); não afetam as outras camadas.

---

## 2. Endereçamento Partilhado

### Prefixo *anycast*
- Prefixo anunciado por `frr-edge-a` **e** `frr-edge-b`: `192.168.100.0/24`
- VIP do serviço: **`192.168.100.1`**
- O VIP está configurado (como `/32` na `lo`) **no proxy edge** de cada zona; o Edge Router tem uma rota estática `192.168.100.1/32 via 172.16.<z>.10`.

### LANs das zonas (anunciadas em *unicast* por cada Edge Router)
Os prefixos das LANs são encaminhados entre zonas pela rede simulada, para que a replicação da base de dados atravesse os *links* com `tc netem`.

| Zona | LAN | Gateway (Edge Router) |
|---|---|---|
| A (ex.: Europa) | `172.16.1.0/24` | `172.16.1.1` (`frr-edge-a`) |
| B (ex.: América) | `172.16.2.0/24` | `172.16.2.1` (`frr-edge-b`) |

### Endereços fixos dentro de cada LAN (`<z>` = 1 para Zona A, 2 para Zona B)

| Endereço | Container (Zona A / Zona B) | Dono | Notas |
|---|---|---|---|
| `172.16.<z>.1` | `frr-edge-a` / `frr-edge-b` | Guilherme | *Gateway* da zona |
| `172.16.<z>.10` | `edge-a` / `edge-b` | Rodrigo | Proxy CDN; também tem o VIP `192.168.100.1/32` |
| `172.16.<z>.21` | `app-a1` / `app-b1` | Gonçalo | Nó de aplicação 1 |
| `172.16.<z>.22` | `app-a2` / `app-b2` | Gonçalo | Nó de aplicação 2 |
| `172.16.<z>.30–.39` | `db-a1`, `db-a2`… / `db-b1`… | Gonçalo | Nós de base de dados / Redis (o Gonçalo decide quantos) |
| `172.16.<z>.100–.199` | — | Livre | Clientes de teste, ferramentas de medição |

### Clientes
| Cliente | Endereço | Ligado a |
|---|---|---|
| Cliente A | `10.10.1.100/24` | `frr-isp-a` (`10.10.1.1`) |
| Cliente B | `10.10.2.100/24` | `frr-isp-b` (`10.10.2.1`) |

---

## 3. Portas

| Serviço | Porta | Dono |
|---|---|---|
| Proxy edge (HTTP, no VIP e no IP da LAN) | `80/tcp` | Rodrigo |
| Nós de aplicação | `8000/tcp` | Gonçalo |
| Base de dados | portas próprias da tecnologia escolhida (ex.: Redis `6379`, CockroachDB `26257` + UI `8080`, Galera `3306`/`4567`/`4568`/`4444`) | Gonçalo |
| BGP | `179/tcp` | Guilherme |
| BFD | `3784/udp` | Guilherme |

---

## 4. API HTTP

### 4.1 Nós de aplicação (`app-*:8000`) — dono: Gonçalo

| Método e caminho | Resposta | Notas |
|---|---|---|
| `GET /health` | `200` `{"status":"ok","node":"app-a1","zone":"A"}` | `503` se a app não conseguir falar com a base de dados |
| `GET /api/whoami` | `200` `{"node":"app-a1","zone":"A","session_id":"..."}` | Identifica que nó e que zona responderam |
| `GET /api/cart` | `200` `{"session_id":"...","items":[{"item":"livro","qty":2}]}` | Lê o carrinho da sessão |
| `POST /api/cart/items` | `201` com o carrinho atualizado | Corpo JSON `{"item":"livro","qty":2}` |
| `DELETE /api/cart` | `204` | Esvazia o carrinho |
| `GET /static/<ficheiro>` | ficheiro estático | Com `Cache-Control: public, max-age=3600` |

Regras comuns:
- Todas as respostas levam os cabeçalhos `X-App-Node: <nome-do-container>` e `X-Zone: A|B`.
- Sessão da aplicação: cookie **`SESSIONID`**, criado pela app e guardado na base de dados distribuída (**não** em memória do nó), para que qualquer nó de qualquer zona o reconheça.
- Respostas `/api/*` levam `Cache-Control: no-store`.

### 4.2 Proxy edge (`edge-*:80`) — dono: Rodrigo

| Caminho | Comportamento |
|---|---|
| `GET /health` | Respondido pelo próprio proxy: `200 OK` se tiver pelo menos um nó de app saudável, `503` caso contrário |
| `/static/*` | Em cache no proxy; resposta com `X-Cache-Status: HIT` ou `MISS` |
| `/api/*` | Sem cache; encaminhado para `app-<z>1` / `app-<z>2` com *stickiness* |

Regras comuns:
- Cookie de *stickiness*: **`SERVERID`** (criado pelo proxy). É diferente do `SESSIONID` da app: um prende o cliente a um nó, o outro identifica a sessão da aplicação.
- Todas as respostas levam `X-Edge-Node: edge-a|edge-b`.
- O proxy passa `X-Forwarded-For` aos nós de aplicação.

### 4.3 *Health check* → BGP — dono: Guilherme
- O script de *health check* corre junto do Edge Router e consulta `GET http://172.16.<z>.10/health`.
- Se falhar N vezes seguidas, retira o anúncio de `192.168.100.0/24` nessa zona; quando volta a responder, repõe o anúncio.

---

## 5. Stubs para Trabalhar Sem Depender dos Colegas

| Quem | Substitui | Stub mínimo que respeita o contrato |
|---|---|---|
| Guilherme | Proxy do Rodrigo | Servidor HTTP em `172.16.<z>.10:80` com o VIP na `lo`, que responde `zona A` / `zona B` em `/` e `200` em `/health` (ex.: `python3 -m http.server` ou `nginx` com 2 `location`) |
| Rodrigo | App do Gonçalo | 2 *backends* em `:8000` que respondem a `/health`, `/api/whoami` e `/static/teste.txt` com o cabeçalho `X-App-Node` (ex.: `traefik/whoami`, `hashicorp/http-echo` ou `nginx` com `add_header`) |
| Gonçalo | Rede e proxy | Nenhum: a app é testada diretamente com `curl http://<app>:8000/...`; a latência entre zonas é simulada com `tc netem` nos contentores |
