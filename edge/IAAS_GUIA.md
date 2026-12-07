# Guia IaaS — Experiência 4.3 (RA1-7 / RA2-3)

**Responsável:** Rodrigo Andrade (branch `rodrigo`)  
**Objetivo (Enunciado, alínea 3e / Plano RA1-7 e RA2-3):** Criar 2 máquinas virtuais (VMs) em **regiões geográficas distintas** numa *cloud* pública (IaaS), medir o **RTT real** entre regiões e comparar esses valores com os parâmetros `tc netem` usados localmente pelas Camadas 1 (Guilherme) e 3 (Gonçalo).

---

## 1. Escolha do Fornecedor IaaS (Gratuito para Estudantes)

Qualquer uma das opções abaixo funciona sem custos:

| Opção | Plano | Regiões sugeridas (ex. Europa ↔ América) | Tipo de VM |
|---|---|---|---|
| **Azure for Students** *(recomendado ISEC)* | \$100 crédito com email `@isec.pt` (sem cartão de crédito) | **Zona A:** `westeurope` (Países Baixos) ou `spaincentral` · **Zona B:** `eastus` (Virgínia, EUA) | `Standard_B1s` (1 vCPU, 1 GB RAM, Ubuntu 24.04 LTS) |
| **Oracle Cloud Free Tier** | *Always Free* (requer cartão para validação) | **Zona A:** `eu-madrid-1` ou `eu-frankfurt-1` · **Zona B:** `us-ashburn-1` | `VM.Standard.E2.1.Micro` (Ubuntu 24.04 LTS) |

> **Atenção aos custos:** No Azure for Students, **apagar os Resource Groups** (ou fazer *Deallocate* das VMs) imediatamente após recolher as medições da Exp. 4.3.

---

## 2. Passo-a-Passo para Criar as 2 VMs (Exemplo Azure for Students)

1. Aceder ao portal Azure (`https://portal.azure.com`) com a conta académica `@isec.pt`.
2. Criar **VM-A (Zona A — Europa)**:
   - *Resource Group:* `rg-dd2627-grp04-eu`
   - *Region:* `West Europe` (ou `Spain Central`)
   - *Image:* `Ubuntu Server 24.04 LTS`
   - *Size:* `Standard_B1s`
   - *Inbound ports:* permitir **SSH (22)** e **HTTP (80)** (se quiseres testar `curl` / HAProxy entre regiões) + regra NSG para **ICMP** (opcional para `ping`, ou usar RTT TCP na porta 80/22).
3. Criar **VM-B (Zona B — América)**:
   - *Resource Group:* `rg-dd2627-grp04-us`
   - *Region:* `East US`
   - Mesma imagem (`Ubuntu Server 24.04 LTS`), tamanho `Standard_B1s` e portas `22`, `80` + ICMP.
4. Anotar os IPs públicos de cada VM (`<IP_VM_A>` e `<IP_VM_B>`), bem como a região exata de cada uma (para documentar no Cap. 4).

*(Dica de segurança no NSG: restringir a origem de SSH/ICMP ao teu IP público e ao IP público da outra VM.)*

---

## 3. Medição do RTT Real (Exp. 4.3)

Ligar por SSH à **VM-A (Europa)** (`ssh azureuser@<IP_VM_A>`) e executar 3 repetições de medições para a **VM-B (América)**:

### A. Medição ICMP (`ping`) — 30 pacotes por repetição
```bash
# Repetição 1, 2 e 3 (30 pacotes cada, intervalo 0.2s)
ping -c 30 -i 0.2 <IP_VM_B>
```
Registar `min / avg / max / mdev` (o `mdev` corresponde ao *jitter* real!) e taxa de perda de pacotes (`packet loss`).

### B. Medição HTTP / TCP (opcional, ainda mais próxima da CDN)
Na **VM-B**, levantar um servidor HTTP simples na porta 80 (ou o próprio `edge-a` em Docker):
```bash
# Na VM-B (servidor mínimo temporário na porta 80)
sudo python3 -m http.server 80
```
Na **VM-A**, medir tempo de ligação TCP (`time_connect`) e tempo até ao primeiro byte (`time_starttransfer`) em 20 pedidos:
```bash
for i in $(seq 1 20); do
  curl -s -o /dev/null -w "req=$i tcp_connect=%{time_connect}s ttfb=%{time_starttransfer}s total=%{time_total}s\n" "http://<IP_VM_B>/"
done
```

### C. Captura Wireshark opcional na VM-A (`DD-2627-Proj-Grp04-Cap04-03.pcapng`)
```bash
sudo apt-get update && sudo apt-get install -y tshark
sudo tshark -i any -f "host <IP_VM_B>" -a duration:30 -w DD-2627-Proj-Grp04-Cap04-03.pcapng
```
Transferir para o PC com `scp azureuser@<IP_VM_A>:~/DD-2627-Proj-Grp04-Cap04-03.pcapng capturas/`.

---

## 4. Como Registar em `logs/rodrigo/MEDICOES.csv`

Apenas valores **realmente medidos** (nunca estimados). Exemplo de formato de linha a adicionar a `logs/rodrigo/MEDICOES.csv`:

```csv
2026-12-XXT10:00:00Z,Rodrigo Andrade,Exp4.3,iaas_eu_us_ping,1,icmp://<IP_VM_B>,N/A,<avg_ms>,0.00,0.00,vm-us,DD-2627-Proj-Grp04-Cap04-03.pcapng,"regioes=westeurope->eastus;min=<min>ms;max=<max>ms;jitter=<mdev>ms;loss=<loss>%"
```

## 5. Comparação para o Capítulo 4

No relatório (Secção "Contacto com IaaS" de `capitulo4.tex`), comparar o RTT médio e o *jitter* reais medidos entre Europa e Costa Leste dos EUA (tipicamente ~70–100 ms RTT) com os perfis `tc netem` usados localmente:
- Camada 1 (Guilherme — *links* de trânsito entre Zona A e Zona B)
- Camada 3 (Gonçalo — replicação inter-zona `0 / 30 / 60 / 100 ms` na Exp. 5.2)

Esta ligação demonstra cientificamente que a parametrização do ambiente laboratorial local é realista face a uma infraestrutura *cloud* transatlântica real.
