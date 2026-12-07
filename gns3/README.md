# Camada 1 — Network & Routing (Responsável: Guilherme)

Topologia multi-router FRRouting (Tier-1, ISP-A, ISP-B, Edge Router A, Edge Router B), BGP Anycast, BFD e `tc netem`.

- Contrato a respeitar: [`docs/CONTRATO_INTERFACES.md`](../docs/CONTRATO_INTERFACES.md) (secções 1, 2, 3 e 4.3)
- Tarefas: [`docs/PLANO_TRABALHO.md`](../docs/PLANO_TRABALHO.md) (IDs `GF*`)

Guardar nesta pasta:
- Ficheiro de topologia exportado: `*.gns3` (ambiente integrado da Fase 3)
- Definições de *appliances*: `*.gns3a`
- Configurações FRRouting (`frr.conf`) por nó em `configs/frr/`
- Endereços dos *links* de trânsito (documentar aqui)

> **Nota:** Imagens de disco pesadas (`.qcow2`, `.vmdk`, `.ova`, `.img`) estão excluídas no `.gitignore` para não sobrecarregar o repositório Git.
