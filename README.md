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
├── v2/                     # Relatório LaTeX atual (main.tex, Capitulos/, Inicio/, Setup/)
├── gns3/                   # Topologia GNS3 (.gns3), appliances (.gns3a) e configs FRR/nginx
├── capturas/               # Capturas Wireshark (.pcapng) segundo a norma do enunciado
├── scripts/                # Scripts de medição (ping/mtr/iperf3), tc netem e health checks
├── v1/                     # Versão anterior do relatório (arquivo)
├── overleaf_extracted/     # Template original Overleaf (arquivo)
└── SEC-2526-Grp05-ProjM01/ # Projeto de referência (arquivo)
```

---

## Fluxo de Trabalho Git (Branches)

- **`main`**: branch principal com a versão estável e revista do relatório, topologia e capturas.
- **`guilherme`**, **`rodrigo`**, **`goncalo`**: branches individuais de trabalho.

### Comandos úteis no dia a dia
```powershell
# Mudar para a tua branch
git checkout guilherme   # (ou rodrigo / goncalo)

# Atualizar a tua branch com as novidades da main
git pull origin main
git merge main

# Guardar alterações na tua branch
git add .
git commit -m "Descrição clara da alteração"
git push origin guilherme
```

---

## Topologia de Referência (GNS3 + FRRouting)

- **Cliente (VPCS/Linux):** `10.0.0.100/24`
- **Router de Trânsito (FRR — AS 65000):** `eth0: 10.0.0.1`, `eth1: 10.1.0.1`, `eth2: 10.2.0.1`
- **DC-A (FRR + nginx — AS 65001):** `eth0: 10.1.0.2`, VIP `192.168.100.1/24` (anuncia `192.168.100.0/24`)
- **DC-B (FRR + nginx — AS 65002):** `eth0: 10.2.0.2`, VIP `192.168.100.1/24` (anuncia `192.168.100.0/24`)

## Convenção de Capturas Wireshark
Todas as capturas devem seguir o padrão exigido pelo enunciado:
`DD-2627-Proj-Grp07-CapXX-NN.pcapng`
(onde `XX` é o capítulo com 2 dígitos e `NN` o número sequencial da captura).
