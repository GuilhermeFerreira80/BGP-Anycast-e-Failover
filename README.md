# DD-2627 — Grupo 04 — Projeto Autónomo

**Tema:** Global CDN (Proof-of-Concept: BGP Anycast + CDN Edge + Stateful Web App)  
**Unidade Curricular:** Disponibilidade e Desempenho (DD) — ISEC (DEIS)  
**Orientador:** Luís Eduardo Faria dos Santos  

## Elementos do Grupo (Grupo 04)
- **Guilherme Marques Ferreira** (`a2024133874@isec.pt`) — branch `guilherme`
- **Rodrigo Miguel Coimbras Andrade** (`a2023128407@isec.pt`) — branch `rodrigo`
- **Gonçalo Neves Fresco** (`a2024139328@isec.pt`) — branch `goncalo`

---

## Arquitetura do Projeto (3 Camadas — GNS3 / PVE)

1. **Camada de Network & Routing:**
   - Topologia multi-router com **FRRouting em containers** (hierarquia de ISP e *transit providers* entre **2 zonas geográficas**).
   - **BGP Anycast** + realismo de rede com **`tc netem`** (latência, *jitter*, *packet loss*).
2. **Camada de CDN Edge:**
   - **Reverse Proxy & Caching:** NGINX, HAProxy ou Apache Traffic Server em containers Docker nas *edge locations*.
   - **Load Balancing & Session Stickiness:** cookies de sessão para evitar perda de estado imediato entre nós *edge*.
3. **Camada da Stateful Application & Database:**
   - **Application Nodes:** Web app *stateful* (Python Flask/FastAPI ou Node.js) em containers Docker.
   - **Distributed State Database:** Redis Cluster (sessões) e/ou CockroachDB / MariaDB Galera Cluster (estado transacional replicado entre zonas com latência).

---

## Estrutura do Repositório

```text
ProjetoAuto/
├── AGENTS.md               # Pipeline obrigatória para todos os agentes de IA
├── CLAUDE.md               # Apontador da pipeline para Claude Code
├── .github/                # Instruções da pipeline para GitHub Copilot
├── relatorio/              # Relatório LaTeX ativo (main.tex, Capitulos/, Inicio/, Setup/, bib/)
├── docs/                   # Plano de trabalho, contrato de interfaces, guião laboratorial e enunciados PDF
├── gns3/                   # Camada 1 (Guilherme): topologia (.gns3) e configs FRR
├── edge/                   # Camada 2 (Rodrigo): proxy CDN, cache e stickiness
├── app/                    # Camada 3 (Gonçalo): app stateful e base de dados distribuída
├── capturas/               # Capturas Wireshark (.pcapng): DD-2627-Proj-Grp04-CapXX-NN.pcapng
├── scripts/                # rede/ (Guilherme), edge/ (Rodrigo), app/ (Gonçalo)
├── logs/                   # Uma pasta por elemento (WORKLOG, REGISTO_IA, MEDICOES) + integracao/
└── arquivo/                # Versões antigas (v1, overleaf_extracted, Grp05) - NÃO EDITAR
```

---

## Divisão do Trabalho

| Elemento | Camada | Capítulo |
|---|---|---|
| Guilherme | 1 — Network & Routing (FRR, BGP Anycast, BFD, `tc netem`) | 3 |
| Rodrigo | 2 — CDN Edge (cache, *stickiness*) + IaaS cloud | 4 |
| Gonçalo | 3 — Stateful App & Base de Dados Distribuída | 5 |

Cada elemento trabalha de forma independente contra o contrato de interfaces; a integração das 3 camadas é feita no fim (Capítulo 6).

---

## Documentos Principais
- **Plano de Trabalho e Divisão de Tarefas:** [`docs/PLANO_TRABALHO.md`](docs/PLANO_TRABALHO.md)
- **Contrato de Interfaces entre Camadas (IPs, portas, API):** [`docs/CONTRATO_INTERFACES.md`](docs/CONTRATO_INTERFACES.md)
- **Guião Laboratorial (3 Camadas):** [`docs/GUIAO_LABORATORIAL.md`](docs/GUIAO_LABORATORIAL.md)
- **Sistema de Logs e Medições:** [`logs/README.md`](logs/README.md)
- **Pipeline para Agentes de IA:** [`AGENTS.md`](AGENTS.md)

## Convenção de Capturas Wireshark
`DD-2627-Proj-Grp04-CapXX-NN.pcapng`
(onde `XX` é o capítulo com 2 dígitos e `NN` o número sequencial da captura).
