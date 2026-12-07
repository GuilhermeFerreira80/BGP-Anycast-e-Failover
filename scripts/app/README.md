# scripts/app
Responsável: Gonçalo. Ver [../README.md](../README.md).

| Script | Uso |
|---|---|
| `zonas.sh` | `sh scripts/app/zonas.sh up\|rotas\|estado\|down` — arranca as 2 zonas (`app/docker-compose.yml`), põe as rotas via router `wan`, inicializa o CockroachDB e mostra o estado. Correr no Git Bash. |
| `smoke_test.py` | `python scripts/app/smoke_test.py <url-no1> [<url-no2> ...]` — verifica a API do contrato (secção 4.1) em cada nó e, com vários URLs, que a sessão criada num nó é vista nos outros. Só biblioteca padrão. |
