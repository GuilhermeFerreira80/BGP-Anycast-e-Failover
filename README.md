# DD-2627 — Grupo 07 — Projeto Autónomo

**Tema:** BGP Anycast e Failover de Camada de Rede para Alta Disponibilidade  
**Unidade Curricular:** Disponibilidade e Desempenho (DD) — ISEC  
**Orientador:** Luís Eduardo Faria dos Santos  

## Elementos do Grupo (Grupo 07)
- **Guilherme Marques Ferreira** (`a2024133874@isec.pt`) — branch `guilherme`
- **Rodrigo Miguel Coimbras Andrade** (`a2023128407@isec.pt`) — branch `rodrigo`
- **Gonçalo Neves Fresco** (`a2024139328@isec.pt`) — branch `goncalo`

---

## Estrutura do Repositório

```text
ProjetoAuto/
├── AGENTS.md               # Pipeline obrigatória para todos os agentes de IA
├── CLAUDE.md               # Apontador da pipeline para Claude Code
├── .github/                # Instruções da pipeline para GitHub Copilot
├── relatorio/              # Relatório LaTeX ativo (main.tex, Capitulos/, Inicio/, Setup/)
├── docs/                   # Guião laboratorial (GUIAO_LABORATORIAL.md) e enunciados PDF
├── gns3/                   # Topologia (.gns3) e configs FRR/nginx por nó
├── capturas/               # Capturas Wireshark (.pcapng) segundo a norma do enunciado
├── scripts/                # Scripts de medição, injeção de falhas e health checks
├── logs/                   # WORKLOG.md, MEDICOES.csv e REGISTO_IA.md
└── arquivo/                # Versões antigas (v1, overleaf_extracted, Grp05) - NÃO EDITAR
```

---

## Documentos Principais
- **Guião Laboratorial (Passo-a-Passo):** [`docs/GUIAO_LABORATORIAL.md`](docs/GUIAO_LABORATORIAL.md)
- **Sistema de Logs e Medições:** [`logs/README.md`](logs/README.md)
- **Pipeline para Agentes de IA:** [`AGENTS.md`](AGENTS.md)

---

## Fluxo de Trabalho Git (Branches)

- **`main`**: branch principal com a versão estável e revista do relatório, topologia e capturas.
- **`guilherme`**, **`rodrigo`**, **`goncalo`**: branches individuais de trabalho.

```powershell
# Mudar para a tua branch
git checkout guilherme   # (ou rodrigo / goncalo)

# Atualizar com a main
git pull origin main
git merge main

# Guardar alterações (depois de atualizar logs/)
git add .
git commit -m "[guilherme/area] descrição clara"
git push origin guilherme
```

---

## Convenção de Capturas Wireshark
Todas as capturas devem seguir o padrão exigido pelo enunciado:
`DD-2627-Proj-Grp07-CapXX-NN.pcapng`
(onde `XX` é o capítulo com 2 dígitos e `NN` o número sequencial da captura).
