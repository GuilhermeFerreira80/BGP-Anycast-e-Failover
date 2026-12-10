# Revisão cruzada do Capítulo 5 (F4-4)

- **Revisor:** Rodrigo Andrade (com Antigravity)
- **Autor do capítulo:** Gonçalo Fresco
- **Versão revista:** `relatorio/Capitulos/capitulo5.tex` na `main` (`bf1c5fd`, 2026-12-10)
- **Como foi verificado:**
  - regras obrigatórias do docente (`0` `\textbf`/`\bfseries`/`\bf`, `0` macros exclusivas de `amsmath`, `0` marcadores `PREENCHER`/`TODO`, `0` não-ASCII em `lstlisting`, legendas por cima das tabelas);
  - todas as 14 citações `\cite` cruzadas contra `relatorio/bib/app.bib` e `relatorio/bibliografia.bib`;
  - verificação direta das medianas da Exp. 5.1 (RTT 60 ms) e das perdas/indisponibilidade da Exp. 5.3 (partição Redis) contra `logs/goncalo/MEDICOES.csv` (1988 linhas);
  - abertura e contagem de tramas das 3 capturas `DD-2627-Proj-Grp04-Cap05-01..03.pcapng` com `tshark 4.6.7`.

Só o Gonçalo edita o `capitulo5.tex`.

---

## Resumo — O que está excelente e validado

O Capítulo 5 está muito rigoroso, transparente e tecnicamente sólido:

- **Regras do docente:** `0` ocorrências de `\textbf`/`\bfseries`/`\bf` no corpo; `0` macros exclusivas de `amsmath`; `0` `PREENCHER`/`TODO`; `0` caracteres não-ASCII dentro dos blocos `lstlisting`; legendas todas por cima das tabelas (alinhadas com os Caps. 2, 3, 4 e 6).
- **Referências:** todas as 14 chaves citadas resolvem (`13/13` em `relatorio/bib/app.bib` com prefixo `app:` + `tc:netem` em `relatorio/bibliografia.bib`, `0` em falta e `0` não utilizadas em `app.bib`).
- **Rastreabilidade com `logs/goncalo/MEDICOES.csv` (1988 linhas):**
  - Calibração (`5` linhas), Exp. 5.1 (`485`), Exp. 5.2 (`1452`), Exp. 5.3 válidas (`36`) e inválidas marcadas (`10`).
  - Medianas da Exp. 5.1 a RTT 60 ms confirmadas à milésima: Redis `30,264 / 1,893 ms`; CockroachDB *lease* em B `2,842 / 250,434 ms`; CockroachDB *lease* em A `63,853 / 128,094 ms`.
  - Perdas da Exp. 5.3 (Redis partição, escritor A): `827`, `829` e `821` escritas confirmadas perdidas; indisponibilidade do escritor B `7048`, `7053` e `7077 ms` (`7,0–7,1 s`), exatamente como reportado na Tabela `tab:app:exp53` e no texto.
- **Capturas (`tshark`):** todas presentes e válidas, com tabela de filtros Wireshark clara (`tab:app:capturas`):
  - `DD-2627-Proj-Grp04-Cap05-01.pcapng` (`304,0 KB`, `1746` tramas);
  - `DD-2627-Proj-Grp04-Cap05-02.pcapng` (`7,51 MB`, `12 413` tramas);
  - `DD-2627-Proj-Grp04-Cap05-03.pcapng` (`5,10 MB`, `31 425` tramas).
- **Rigor científico:** a discussão da refutação de H2 (perda no *split-brain* de partição em vez da queda simples do primário), a explicação das 4/0/2/5 idas e voltas inter-zona confirmadas em `Cap05-02` e o registo transparente das corridas `5.3-invalida` são pontos fortíssimos para a defesa.

---

## A. Pontos sugeridos (pequenos ajustes / clarificações)

### A1. Clarificar a afirmação «o *edge* deve encaminhar/preferir a zona B para escritas» (linhas 358 e 416)
Nas linhas 358 e 416 lê-se que *«o edge deve encaminhar as escritas para a zona do leaseholder sempre que possível»* / *«o edge deve preferir a zona B para pedidos que escrevem estado»*.
- **Contexto da Camada 2 / Integração:** na arquitetura integrada do projeto (`edge/haproxy/haproxy.cfg`), `edge-a` encaminha exclusivamente para `app-a1/a2` (LAN A) e `edge-b` para `app-b1/b2` (LAN B) — quem encaminha o cliente para a Zona A ou B é o BGP *anycast* (Camada 1), não o HAProxy.
- **Sugestão:** manter a conclusão arquitetural (é excelente!), mas formular com 1 frase de precisão — por exemplo, *«numa arquitetura de produção, a camada de encaminhamento/edge beneficiaria de direcionar escritas para a zona do leaseholder (neste laboratório, cada proxy edge encaminha apenas para os nós da sua LAN e a escolha de zona é feita pelo BGP anycast)»*. Evita qualquer pergunta-armadilha na defesa sobre se o `edge-a` envia pedidos diretamente para `app-b1`.

### A2. Quebras de linha em caminhos `\texttt` longos (linhas 72, 220, 250)
Tal como registado no `WORKLOG.md` do Gonçalo (2 pequenos avisos *overfull*), acrescentar `\allowbreak` após `/` e `\_` em `docs/CONTRATO\_INTERFACES.md` (linha 72), `logs/goncalo/MEDICOES.csv` (linhas 220 e 250) e `scripts/app/zonas.sh` (linha 100) ajuda a eliminar os avisos *overfull \hbox* no Overleaf.

### A3. Pequeno detalhe de forma nas Tabelas `tab:app:exp51` e `tab:app:exp52` (opcional)
As colunas `RTT 0`, `RTT 30`, `RTT 60`, `RTT 100` são perfeitamente percetíveis porque a unidade `(ms)` está na legenda; se quiseres alinhar ainda mais com `tab:app:calib`, podes indicar `(ms)` no cabeçalho ou deixar como está (opcional).

---

## B. Alinhamento com o Capítulo 6 (Exp. 6.1)
- A definição de `statement_timeout = 2 s` (linha 95) casou na perfeição com o `timeout check 3s` do HAProxy na integração. Na captura `Cap06-02.pcapng` (Rep. 1 da Exp. 6.1), observa-se claramente a recuperação do CockroachDB após o isolamento de `db-a1` (respostas `503` transitórias seguidas de `200 OK` com `Server-Timing: app;dur=6,98–9,10 ms` e `4/4` carrinhos preservados).
