# Revisão cruzada do Capítulo 4 (F4-4)

- **Revisor:** Guilherme Ferreira (com Antigravity)
- **Autor do capítulo:** Rodrigo Andrade
- **Versão revista:** `relatorio/Capitulos/capitulo4.tex` em `origin/rodrigo`, commit `07b506c` (2026-12-10)
- **Como foi verificado:**
  - todos os números do texto e das Tabelas 4.1, 4.2 e 4.3 foram cruzados com `logs/rodrigo/MEDICOES.csv`;
  - as 3 capturas `Cap04-01..03.pcapng` foram abertas e contadas com `tshark 4.6.7`;
  - todas as chaves `\cite` foram verificadas contra `relatorio/bib/edge.bib`;
  - foram verificadas as regras do docente (`Grp04`, ausência de `\textbf`/`\bfseries`, ausência de `\text{` sem `amsmath`, `\captura{04}{NN}`, legendas por cima das tabelas).

Só o Rodrigo edita o `capitulo4.tex`.

---

## Resumo — O que está excelente e validado

O capítulo está muito bem escrito, claro e tecnicamente rigoroso:

- **Regras do docente:** `0` ocorrências de `\textbf`/`\bfseries` no corpo; `0` ocorrências de `\text{` (a correção para `$2 \times \mathrm{RTT}$` na linha 331 já foi aplicada); Grupo `04` correto; legendas das tabelas por cima (alinhadas com os Caps. 3 e 5).
- **Referências:** todas as 9 chaves `\cite{edge:...}` existem em `relatorio/bib/edge.bib` (`0` em falta).
- **Capturas (`tshark`):** todas as contagens citadas no texto confirmam-se ao pacote:
  - `DD-2627-Proj-Grp04-Cap04-01.pcapng` (4,89 MB): 18 respostas `X-Cache-Status: MISS` + 30 respostas `X-Cache-Status: HIT` intactas;
  - `DD-2627-Proj-Grp04-Cap04-02.pcapng` (0,26 MB): 175 respostas `200 OK` + 30 respostas `503 Service Unavailable`;
  - `DD-2627-Proj-Grp04-Cap04-03.pcapng` (103,7 KB): 780 tramas totais (180 ICMP = 90 echo req + 90 echo reply, 600 TCP, 120 mensagens HTTP).
- **Análise técnica:** a explicação analítica da latência média de `failover` ($(1000 + 19 \times 8{,}65)/20 \approx 58{,}2\text{ ms}$ vs `59,11 ms` medidos) e a coerência entre ICMP RTT (`42,39 ms`), TCP connect (`41,99 ms`) e HTTP TTFB (`84,01 ms` $\approx 2 \times \mathrm{RTT}$) na Exp. 4.3 no Azure são pontos fortíssimos para a defesa oral.

---

## A. Pontos a corrigir / melhorar

### A1. Tempos de recuperação da Exp. 4.2 não constam em `logs/rodrigo/MEDICOES.csv` (linhas 261, 265, 269, 273)
Na Tabela 4.2 e no texto são citados os tempos de recuperação após queda total (`2,35 s`, `2,40 s`, `2,43 s`, média `2,39 s`), mas nas linhas 14, 17 e 20 de `logs/rodrigo/MEDICOES.csv` apenas está registado `tempo_detecao_ms` (`4839.1`, `4364.0`, `4541.2`).
- **Sugestão:** acrescentar `tempo_recuperacao_ms=2350` (etc.) no campo `observacoes` dessas 3 linhas do `logs/rodrigo/MEDICOES.csv` para garantir rastreabilidade 100% entre o CSV e o relatório (regra 3f/3g do enunciado).

### A2. Verificar largura das Tabelas 4.2 e 4.3 no PDF compilado (risco de *overfull*)
- **Tabela 4.2 (linha 255):** 6 colunas com `p{4.2cm}` + `4581,43 (± 240,09)` pode encostar ou ultrapassar ligeiramente a margem direita em A4.
- **Tabela 4.3 (linha 306):** 6 colunas com texto longo (`ICMP ping (90 pkts, 0% perda)` e `42,39 (± 0,14)`).
- **Caminhos `\texttt` longos:** em `exp41_cache_benchmark.py`, `exp42_stickiness_failover.py` e `edge/haproxy/haproxy.cfg`, adicionar `\allowbreak` após `/` e `\_` caso o Overleaf assinale *overfull \hbox*.

### A3. Filtros Wireshark explícitos no guião (opcional, melhora a defesa)
Tal como sugerido na revisão do Cap. 3, incluir 1 linha com os filtros Wireshark recomendados para inspecionar cada captura:
- `Cap04-01`: `http.response && (tcp.port == 8080 || tcp.port == 8001 || tcp.port == 8002)` (observar `X-Cache-Status` e `Age`);
- `Cap04-02`: `http.response.code == 503 || http.set_cookie`;
- `Cap04-03`: `icmp || http`.

---

## B. Alinhamento com a Fase 3 (Integração)
- A nota na linha 283 sobre o tempo de deteção do HAProxy (`~4,6 s`) somar-se ao ciclo de sondagem de `healthcheck_bgp.sh` (`~4,7 s` na Exp. 3.4) é uma ligação excelente entre o Cap. 4 e o Cap. 3 — vai dar uma previsão teórica direta (~9 s de deteção composta) para comparar com o que medirmos na Exp. 6.1!
