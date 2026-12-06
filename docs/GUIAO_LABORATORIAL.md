# Guião Laboratorial — Global CDN Proof-of-Concept (DD-2627 Grp04)

Este guião operacionaliza a arquitetura **Proof-of-Concept (PoC)** de uma **CDN Global com aplicação web *stateful*** em **GNS3** e/ou na cloud privada **PVE (Proxmox)**, com **2 zonas geográficas simuladas** e **hierarquia multi-router de ISP / *transit providers***.

Sempre que executares um ensaio, regista os resultados em [`logs/MEDICOES.csv`](../logs/MEDICOES.csv) e atualiza [`logs/WORKLOG.md`](../logs/WORKLOG.md).

---

## Arquitetura em 3 Camadas

### Camada 1 — Network & Routing (FRRouting em Containers + `tc netem`)
- **Hierarquia multi-router (Internet simulada):** Não usar um único router de trânsito; montar múltiplos routers **FRRouting (FRR) dentro de containers** representando ISPs locais, *Transit Providers* (Tier-1/Tier-2) e *Edge Routers* das **2 zonas geográficas** (ex.: **Zona A — Europa** e **Zona B — América**).
- **BGP Anycast:** Os *Edge Routers* de ambas as zonas anunciam o mesmo prefixo *anycast* (ex.: `192.168.100.0/24`, VIP `192.168.100.1`).
- **Realismo de rede (`tc netem`):** Aplicar latência, *jitter* e *packet loss* entre as zonas e nos *links* de trânsito com [`tc-netem(8)`](https://man7.org/linux/man-pages/man8/tc-netem.8.html):
  ```bash
  # Exemplo: 60ms de latência ± 10ms jitter e 0.5% perda entre Zona A e Zona B
  tc qdisc add dev eth0 root netem delay 60ms 10ms loss 0.5%
  ```
- **Validações e Capturas (`DD-2627-Proj-Grp04-CapXX-01.pcapng`, `-02.pcapng`):**
  - Convergência eBGP/iBGP entre *transit providers* e seleção de caminho *anycast* por zona (clientes da Zona A vão para Edge A; clientes da Zona B vão para Edge B).
  - *Failover* quando uma zona cai (retirada de anúncio / falha de *link* / BFD) e impacto no tráfego.

### Camada 2 — CDN Edge (NGINX / HAProxy / Apache Traffic Server em Docker)
- **Reverse Proxy & Caching:** Em cada zona geográfica, correr **NGINX**, **HAProxy** ou **Apache Traffic Server** em contentores Docker para:
  - Intercetar pedidos dos clientes no VIP *anycast*.
  - Fazer **cache de conteúdos estáticos** (medir *Cache HIT* vs *Cache MISS* e redução de latência/carga na origem).
  - Encaminhar pedidos dinâmicos para os nós de aplicação.
- **Load Balancing & Session Stickiness:** Configurar **HAProxy** ou **NGINX** com *session stickiness* baseada em **cookies** (`Set-Cookie` / `stick-table` / `hash`), garantindo que um cliente não salta aleatoriamente entre nós *edge* perdendo o estado imediato da sessão.
- **Validações e Capturas (`DD-2627-Proj-Grp04-CapXX-03.pcapng`):**
  - Cabeçalhos HTTP (`X-Cache-Status: HIT/MISS`, cookie de *stickiness*).
  - Comportamento de uma sessão *stateful* durante mudança de rota BGP (*anycast* re-routing) vs *stickiness* local.

### Camada 3 — Stateful Application & Distributed Database (Docker)
- **Application Nodes:** Instâncias leves de uma web app *stateful* (**Python Flask/FastAPI** ou **Node.js**) em contentores Docker junto aos proxies *edge* em cada zona (ex.: carrinho de compras, contador de sessão, login ou notas persistentes).
- **Distributed State Database (entre as 2 zonas):**
  - **Estado de sessão simples:** **Redis Cluster** distribuído entre as duas zonas simuladas no GNS3/PVE.
  - **Estado transacional consistente:** **CockroachDB** (multi-node) ou **MariaDB Galera Cluster** distribuído entre as zonas, lidando com replicação sobre ligações com latência (`tc netem`) mantendo consistência.
- **Validações e Capturas (`DD-2627-Proj-Grp04-CapXX-04.pcapng`):**
  - Escrita na Zona A -> leitura consistente na Zona B após replicação (e impacto da latência `tc netem` no tempo de resposta transacional).
  - Failover completo: cliente da Zona A é redirecionado por BGP Anycast para a Zona B e **mantém o estado da aplicação** sem perda de dados.

---

## Referências Base (Recomendadas pelo Docente)
- `tc-netem`: https://man7.org/linux/man-pages/man8/tc-netem.8.html
- Containers & Self-hosted CDN: https://platform9.com/blog/containers-have-made-it-easy-to-build-your-own-cdn-should-you/
- Self-hosting a CDN (Abilian Lab): https://lab.abilian.com/Tech/Cloud/Self-hosting%20a%20CDN/
- How to build a CDN (Part 1–3): https://dev.to/janreges/how-to-build-a-cdn-1-3-introduction-and-basic-components-345o
- CDN Up and Running (GitHub): https://github.com/leandromoreira/cdn-up-and-running
- Interação sugerida com **Grupo 07** (foco em *web apps*).
