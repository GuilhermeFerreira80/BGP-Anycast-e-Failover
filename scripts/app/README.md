# scripts/app
Responsável: Gonçalo. Ver [../README.md](../README.md).

| Script | Uso |
|---|---|
| `zonas.sh` | `sh scripts/app/zonas.sh up\|rotas\|estado\|down` — arranca as 2 zonas (`app/docker-compose.yml`), põe as rotas via router `wan`, inicializa o CockroachDB e mostra o estado. Correr no Git Bash. |
| `netem.sh` | `sh scripts/app/netem.sh set <rtt_ms> [jitter_ms] [perda_%]\|off\|show\|rtt [n]` — `tc netem` no router `wan`, nas duas interfaces. **O valor é o RTT entre zonas** (metade em cada sentido; ex.: `set 60` → 30 ms por sentido). `rtt` faz ping de `app-a1` para `db-b1`. |
| `exp51.sh` + `exp51_cliente.py` | Exp. 5.1 (GN2-1), atraso de replicação A → B. `sh scripts/app/exp51.sh medir [n]` (Redis e CockroachDB × RTT 0/30/60/100, acrescenta ao `MEDICOES.csv`), `lease <zona-a\|zona-b> [n]` (só CockroachDB, *leaseholder* fixado nessa zona com `lease_preferences`), `captura [n]` (`Cap05-01`), `resumo` (mediana/p95/máx.). Ensaios sem sujar o CSV: `MEDICOES_CSV=/caminho/ensaio.csv sh scripts/app/exp51.sh medir 3`. O cliente corre num contentor ligado às duas zonas (`172.16.1.100` + `172.16.2.100`): só a replicação atravessa a WAN. |
| `smoke_test.py` | `python scripts/app/smoke_test.py <url-no1> [<url-no2> ...]` — verifica a API do contrato (secção 4.1) em cada nó e, com vários URLs, que a sessão criada num nó é vista nos outros. Só biblioteca padrão. |
