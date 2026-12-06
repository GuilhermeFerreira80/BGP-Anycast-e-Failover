# Guião Laboratorial — BGP Anycast e Failover (DD-2627 Grp07)

Este guião operacionaliza as **6 experiências** definidas na Proposta ([`relatorio/Capitulos/capitulo2.tex`](../relatorio/Capitulos/capitulo2.tex)).  
Sempre que executares uma experiência, regista os resultados em [`logs/MEDICOES.csv`](../logs/MEDICOES.csv) e atualiza [`logs/WORKLOG.md`](../logs/WORKLOG.md).

---

## 0. Pré-requisitos e Topologia Base

### Software necessário
- **GNS3** + **VMware Workstation** (GNS3 VM)
- **Wireshark** (integrado no GNS3)
- *Appliances* GNS3: **FRRouting (FRR)** + **Linux/VPCS** (com `nginx`, `ping`, `mtr`, `iperf3`, `iproute2`/`tc`, `iptables`)

### Tabela de Endereçamento e ASNs

| Nó | Função | AS | Interfaces & IPs | Serviço / VIP |
|---|---|---|---|---|
| **Cliente** | VPCS ou VM Linux | — | `eth0: 10.0.0.100/24` (GW `10.0.0.1`) | `ping`, `mtr`, `iperf3`, `curl` |
| **Router-Transito** | Router FRR | `65000` | `eth0: 10.0.0.1/24`<br>`eth1: 10.1.0.1/24`<br>`eth2: 10.2.0.1/24` | `net.ipv4.ip_forward=1` |
| **DC-A** | FRR + `nginx` | `65001` | `eth0: 10.1.0.2/24`<br>`lo`/`dummy0`: `192.168.100.1/24` | Anuncia `192.168.100.0/24`<br>`nginx` identifica "DC-A" |
| **DC-B** | FRR + `nginx` | `65002` | `eth0: 10.2.0.2/24`<br>`lo`/`dummy0`: `192.168.100.1/24` | Anuncia `192.168.100.0/24`<br>`nginx` identifica "DC-B" |

### Configuração Base FRR (`vtysh`)

**DC-A (`AS 65001`):**
```text
configure terminal
router bgp 65001
 bgp router-id 10.1.0.2
 no bgp ebgp-requires-policy
 neighbor 10.1.0.1 remote-as 65000
 !
 address-family ipv4 unicast
  network 192.168.100.0/24
 exit-address-family
end
write memory
```
*(DC-B é análogo com `AS 65002`, `router-id 10.2.0.2` e `neighbor 10.2.0.1 remote-as 65000`.)*

**Router-Transito (`AS 65000`):**
```text
configure terminal
router bgp 65000
 bgp router-id 10.0.0.1
 no bgp ebgp-requires-policy
 neighbor 10.1.0.2 remote-as 65001
 neighbor 10.2.0.2 remote-as 65002
end
write memory
```

> **Guardar sempre:** exportar as configs finais de cada nó para `gns3/configs/<nó>/` e o ficheiro `.gns3` para `gns3/topologia/`.

---

## Experiência 1: Sessões eBGP e Ciclo de Vida
- **Objetivo:** Estabelecer sessões eBGP e observar o arranque da máquina de estados BGP.
- **Captura Wireshark:** `capturas/DD-2627-Proj-Grp07-Cap02-01.pcapng` (ligação `Router-Transito <-> DC-A`).
- **Procedimento:**
  1. Iniciar captura Wireshark antes de ativar os vizinhos BGP (ou fazer `clear ip bgp *`).
  2. Observar o *3-way handshake* TCP na porta `179`, mensagens `OPEN` (ASN, Hold Time, BGP ID, capabilities) e `KEEPALIVE`.
  3. Validar no FRR:
     ```text
     show bgp summary
     show bgp neighbor 10.1.0.2
     ```
- **Registar:** *Hold Time* e *Keepalive* negociados (confirmar perfil default vs *datacenter* do FRR).

---

## Experiência 2: Anúncio Anycast e Seleção de Caminho
- **Objetivo:** Confirmar anúncio simultâneo de `192.168.100.0/24` por DC-A e DC-B e seleção de melhor caminho.
- **Captura Wireshark:** `capturas/DD-2627-Proj-Grp07-Cap02-02.pcapng` (ligação eBGP).
- **Procedimento:**
  1. No `Router-Transito`, verificar tabela BGP e FIB:
     ```text
     show bgp ipv4 unicast 192.168.100.0/24
     show ip route 192.168.100.0/24
     ```
  2. Do **Cliente**, fazer pedidos HTTP (`curl http://192.168.100.1`) e confirmar qual DC responde.
  3. Testar alteração de `local-preference` (route-map de entrada no trânsito) e `AS path prepending` e observar `UPDATE`s na captura.
  4. Testar `bgp bestpath as-path multipath-relax` + `maximum-paths 2` e verificar o impacto numa ligação TCP ativa.
- **Registar:** Critério de desempate observado e comportamento de sessões TCP ao mudar de caminho.

---

## Experiência 3: Falha e Convergência (4 Variantes)
- **Objetivo:** Medir tempo de deteção, tempo de convergência e pacotes perdidos consoante o tipo de falha.
- **Captura Wireshark:** `capturas/DD-2627-Proj-Grp07-Cap02-03.pcapng` (no fio do cliente/trânsito e no fio eBGP afetado).
- **Fluxo contínuo do Cliente:** `ping -i 0.1 192.168.100.1` (10 pacotes/s) ou fluxo UDP com `iperf3`.
- **Variantes a testar e registar em `logs/MEDICOES.csv`:**
  - **3a — Paragem do nó GNS3:** botão *Stop* no DC ativo (esperado: `FIN`/`RST` ou `NOTIFICATION` derruba logo a sessão).
  - **3b — Falha silenciosa do fio:** apagar o cabo virtual GNS3 ou `iptables -A INPUT -p tcp --dport 179 -j DROP` (esperado: espera pelo *Hold Timer*).
  - **3c — Retirada controlada:** `no network 192.168.100.0/24` no `vtysh` (esperado: `UPDATE` com *withdrawn routes*).
  - **3d — Falha aplicacional:** parar `nginx` mantendo o FRR ativo (demonstra tráfego enviado para serviço morto sem *health check*).

---

## Experiência 4: Comparação de Timers e BFD
- **Objetivo:** Repetir a **falha silenciosa (3b)** comparando 3 configurações, com múltiplas repetições ($N \ge 5$).
- **Captura Wireshark:** `capturas/DD-2627-Proj-Grp07-Cap02-04.pcapng` (observar pacotes BFD na porta UDP `3784`).
- **Configurações a comparar:**
  1. *Timers* BGP por omissão (ex.: `180s / 60s`).
  2. *Hold Time* reduzido (ex.: `timers bgp 3 9`).
  3. **BGP + BFD** (ex.: intervalos BFD `300 ms`, multiplicador `3`).
- **Registar:** Média e dispersão de tempo de deteção e pacotes perdidos em `logs/MEDICOES.csv`.

---

## Experiência 5: Latência e Política de Encaminhamento
- **Objetivo:** Provar que o BGP não otimiza latência por omissão e usar política para preferir o caminho mais rápido.
- **Captura Wireshark:** `capturas/DD-2627-Proj-Grp07-Cap02-05.pcapng`.
- **Procedimento:**
  1. Aplicar atraso assimétrico com `tc netem` (ou `link_delay` no GNS3): `50 ms` para DC-A e `5 ms` para DC-B.
  2. Com atributos iguais, medir RTT (`ping`, `mtr`) e débito (`iperf3`) e verificar se o BGP escolhe o caminho lento.
  3. Aplicar `local-preference` / `AS path prepending` para preferir DC-B e voltar a medir.
  4. *(Extensão)* Adicionar 2.º cliente + 2.º router de trânsito para demonstrar *catchments* distintos.

---

## Experiência 6: Contacto com IaaS (Azure for Students)
- **Objetivo:** Comparar latência real entre regiões Azure com a emulada na Experiência 5.
- **Captura Wireshark (se aplicável):** `capturas/DD-2627-Proj-Grp07-Cap02-06.pcapng`.
- **Procedimento:**
  1. Criar 2 VMs Linux em regiões Azure distintas (conta *Azure for Students*).
  2. Estabelecer túnel *overlay* (WireGuard) entre as VMs e correr FRR/BGP sobre o túnel.
  3. Medir RTT real, documentar capturas do portal Azure e configs, e comparar conceptualmente com *Azure Traffic Manager* (DNS vs IP Anycast).
