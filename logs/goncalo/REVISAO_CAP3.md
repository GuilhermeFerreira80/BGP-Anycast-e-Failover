# Revisão cruzada do Capítulo 3 (F4-4)

- **Revisor:** Gonçalo Fresco (com Claude Code)
- **Autor do capítulo:** Guilherme Ferreira
- **Versão revista:** `relatorio/Capitulos/capitulo3.tex` na `main`, commit `d2e18c9` (2026-12-09)
- **Como foi verificado:**
  - todos os números do texto e das tabelas foram comparados com `logs/guilherme/MEDICOES.csv`;
  - as 4 capturas `Cap03-01..04` foram abertas com `tshark`;
  - as chaves `\cite` foram procuradas nos `.bib`;
  - o relatório da `main` foi compilado em TeX Live.

Só o Guilherme edita o `capitulo3.tex`. Esta lista é uma proposta: cada ponto indica a linha, o problema e uma sugestão.

---

## Resumo

O capítulo está sólido. Estão corretos:

- **Números.** Todos batem com o CSV. Recalculei as médias e os intervalos das Tabelas 3.2 a 3.4 e estão certos: 0,14 / 11,17 / 106,7 / 0,99 / 4,72 / 2,50.
- **Capturas.** As contagens de pacotes citadas no texto confirmam-se:
  - Cap03-01: 6 OPEN, 20 UPDATE, 4 NOTIFICATION, 6 KEEPALIVE;
  - Cap03-02: 40 BFD e 13 tramas BGP;
  - Cap03-03: 23 tramas BGP;
  - Cap03-04: 38 HTTP e 4 BGP.
- **Referências.** Todas as citações existem em `rede.bib`.
- **Regras do docente.** Não há `\textbf`, o grupo aparece como Grp04 e as capturas são citadas com `\captura{03}{NN}`.

Encontrei 4 pontos a corrigir (A1–A4), 5 sugestões de conteúdo (B1–B5) e alguns pormenores de forma (C).

---

## A. A corrigir

### A1. Exp. 3.4: os tempos não "correspondem exatamente" ao modelo (linha 194)

O texto diz que 4,72 s e 2,50 s "correspondem exatamente ao produto do intervalo de sondagem pelo limiar de falhas/sucessos somado ao tempo de invocação do vtysh e convergência eBGP (~0,14 s)". As contas não dão isso:

- **Failover:** 3 falhas × 1 s + 0,14 s ≈ 3,1 s. Como a falha pode começar em qualquer ponto do intervalo de sondagem, o valor esperado fica entre 2,1 e 3,1 s. O medido foi **4,42–5,03 s**.
- **Recuperação:** 2 sucessos × 1 s + 0,14 s ≈ 2,1 s, ou seja, entre 1,1 e 2,1 s. O medido foi **2,37–2,71 s**.

Sobram cerca de 1,5–2 s no failover e cerca de 0,4 s na recuperação. O `scripts/rede/healthcheck_bgp.sh` explica a diferença. Cada ciclo faz:

1. `docker exec <router> sh -c "curl --max-time 1 ..."` (linhas 58–66);
2. `sleep "$INTERVAL"` (linha 83).

O período real de sondagem é portanto **1 s + duração da sondagem**. A sondagem inclui o arranque do `docker exec`, e quando o pedido falha o `curl` pode esperar até 1 s. Com 3 falhas, o tempo esperado é 3 × (1 + t_sondagem). Os 4,72 s medidos correspondem a t_sondagem ≈ 0,5 s, o que é plausível. Sugestão: trocar "correspondem exatamente" por esta explicação, ou medir t_sondagem para a confirmar.

### A2. Exp. 3.2: a captura mostra uma falha unidirecional, não "silenciosa" nos dois sentidos (linhas 28, 106, 143)

Na `Cap03-02` (BFD 300 ms × 3, captada do lado de `frr-isp-a`, 10.1.1.1):

| Tempo (s) | Evento |
|---|---|
| 1,93 | último pacote BFD enviado por 10.1.1.1 (o `netem loss 100%` corta o sentido ISP-A → Edge-A) |
| 2,02 | 10.1.1.2 (Edge-A) continua a enviar BFD `Up` |
| **2,835** | 10.1.1.2 envia **BFD `Down`** (cerca de 0,9 s depois do último pacote recebido, como esperado com 300 ms × 3) |
| **2,837** | 10.1.1.2 envia **BGP NOTIFICATION** a 10.1.1.1, **e este recebe-a** |
| 2,90–2,95 | UPDATEs no enlace ISP-A ↔ Tier-1: a rota passa para a Zona B |
| 2,04 → 2,92 | o maior intervalo sem respostas ICMP é de 0,88 s |

Ou seja, a perda só existe num sentido. O lado ISP-A não deteta a falha pelo seu próprio BFD: converge porque **recebe** a sinalização (BFD Down e NOTIFICATION) do Edge-A. Numa falha verdadeiramente silenciosa nos dois sentidos, o ISP-A teria de detetar sozinho, por timeout BFD ou Hold Timer.

O valor medido (~0,9 s) não deve mudar muito, porque os dois lados usam os mesmos temporizadores. Mesmo assim, o texto e a tabela devem descrever o que realmente aconteceu. Há duas opções:
- **(a)** aplicar `loss 100%` nos dois sentidos (as duas interfaces do enlace) e repetir;
- **(b)** manter os dados e escrever "perda total num sentido (ISP-A → Edge-A)", explicando que o Edge-A deteta e sinaliza.

O mesmo acontece provavelmente nos testes com timers 3/9 e por omissão, porque foram feitos com o mesmo comando.

### A3. Hora da `Cap03-02` diferente da hora das linhas BFD do CSV

- **Captura:** 20:44:11,8 → 20:44:19,1. Contém BFD, por isso corresponde a um ensaio com BFD.
- **Linhas BFD no CSV:** 20:44:35, 20:44:37 e 20:44:39. Às 20:44:11–19, o CSV tem a repetição 2 dos timers 3/9 (20:44:18).
- **Repetições BFD com 2 s de intervalo:** cada uma inclui falha, convergência (~0,9 s), reposição e restabelecimento das sessões BFD e BGP. Em 2 s isso é muito apertado; a captura mostra que só o restabelecimento do BGP demorou cerca de 2,7 s (de 2,84 a 5,52 s).

Sugestão: confirmar se a captura vem de uma corrida separada e dizê-lo no texto, ou corrigir as horas do CSV. Confirmar também que cada repetição esperou que as sessões voltassem a `Established` e o BFD a `Up` antes da falha seguinte. Na defesa, uma inconsistência destas entre a captura e o CSV é fácil de apontar.

### A4. Tabelas, figura e alguns parágrafos saem fora da margem do PDF

Compilei o relatório da `main` em TeX Live (pdflatex + bibtex). O Capítulo 3 compila sem erros, mas o log tem estes avisos *overfull* (o texto passa a margem direita):

| Linhas | Elemento | Excesso |
|---|---|---|
| 154–163 | Tabela 3.3 (política BGP) | **135,6 pt (~4,8 cm)** |
| 178–190 | Tabela 3.4 (health check) | **114,3 pt (~4,0 cm)** |
| 128–139 | Tabela 3.2 (failover) | **77,1 pt (~2,7 cm)** |
| 42–43 | parágrafo da topologia | 90,9 pt |
| 72–73 | figura TikZ da topologia | 55,5 pt |
| 105–109 | itens do guião (nomes longos de scripts em `\texttt`) | 18–52 pt |

Sugestões:
- **Tabelas:** usar `\footnotesize`, colunas `p{...}` com quebra de linha e cabeçalhos mais curtos. Por exemplo, "Convergência (s)" → "Conv. (s)", e na Tabela 3.4 trocar "Não ocorre (mantém Zona A em 503)" por "—" com uma nota por baixo.
- **Figura:** reduzir `minimum width` e `node distance`.
- **Caminhos `\texttt` longos:** pôr `\allowbreak` a seguir às `/` e aos `_`.

---

## B. Sugestões de conteúdo

- **B1. Justificar Docker em vez de GNS3** (linhas 42 e 102). O Capítulo 2 (proposta) e a pasta `gns3/` referem o GNS3, mas o laboratório usa Docker Compose. O enunciado pede que se explique o "porquê" das escolhas. Bastam 2–3 frases: arranque leve, reprodutível por script, a mesma imagem FRR, e integração com as camadas 2 e 3, que também correm em Docker. (O Capítulo 2 é do Rodrigo, F4-1, mas convém os dois ficarem coerentes.)
- **B2. Responder às perguntas de investigação do Capítulo 2.** Há duas ainda sem resposta:
  - a **3**: desempate com atributos iguais e *multipath*/ECMP, que não foi testada;
  - a **6**: uma ligação TCP que muda de caminho a meio. É citada (RFC 7094) mas não foi medida, e é exatamente o que acontece na Exp. 6.1 de integração.

  Proposta: uma tabela curta "pergunta → secção ou experiência que a responde", ou dizer explicitamente que as perguntas 3 e 6 ficam para o Capítulo 6.
- **B3. Explicar as mensagens ROUTE-REFRESH da `Cap03-03`.** Das 23 tramas BGP, várias são **ROUTE-REFRESH (tipo 5)**, as que aparecem quando se aplica um route-map com `clear bgp ... soft`. É um bom pormenor para o texto e para a defesa: mostra que a mudança de política não derruba a sessão.
- **B4. Falha silenciosa com timers por omissão: N = 1 e "> 180 s".** Os 1933 pacotes perdidos a 10 pacotes/s correspondem a cerca de **193 s**. Pode indicar-se esse valor (~193 s), coerente com o Hold Timer de 180 s mais a convergência, e assumir N = 1 como limitação (o ensaio demora mais de 3 minutos).
- **B5. Filtros Wireshark no guião.** Indicar para cada captura o filtro útil: `bgp`, `bgp.type == 3` (NOTIFICATION), `bfd`, `bfd.sta == 1` (Down), `http.response.code == 503`, `icmp`. Assim fica cumprida a alínea "capturas referenciadas e explicadas" do enunciado.

---

## C. Forma (opcional; é preciso acordo do grupo)

- **C1. Legendas das tabelas:** no Capítulo 3 estão **por baixo**; nos Capítulos 4 e 5 estão **por cima**, que é a convenção habitual para tabelas. Convém o grupo escolher uma.
- **C2. Espaçamento dos parágrafos:** os Capítulos 2 e 5 usam `\vspace*{10pt}\hspace*{12pt}` no início dos parágrafos (estilo do template); o Capítulo 3 não. Fica visualmente diferente no PDF.
- **C3. Abreviaturas usadas e em falta na lista:** **IGP** (linha 10), **LAN** (linha 77), **IP**. Eu posso acrescentá-las.
- **C4. Processo de decisão BGP** (linha 22): a lista é uma versão simplificada. No FRR há ainda o *weight* antes do LOCAL_PREF e, antes do router-id, a métrica IGP até ao next-hop. Basta escrever "de forma simplificada".

---

## Pontos fortes (para manter)

- A descoberta da distância administrativa 250 e do `inaccessible` (linha 36) é um excelente exemplo de problema real, com a causa explicada.
- A Exp. 3.3 mostra de forma muito clara que o BGP não otimiza latência (100,484 ms contra 0,22 ms).
- A ligação explícita entre o health check e o `/health` da Camada 2 prepara bem a integração.

## Nota fora do âmbito (para o Rodrigo e para o Guilherme, que revê o Cap. 4)

A compilação da `main` dá um **erro** no Capítulo 4, linha 331: `! Undefined control sequence` em `$2 \times \text{RTT}$`. O `\text` precisa do pacote `amsmath`, que não está carregado. A correção mais simples é `$2 \times \mathrm{RTT}$`. O PDF é gerado na mesma, mas no Overleaf esta linha aparece como erro.
