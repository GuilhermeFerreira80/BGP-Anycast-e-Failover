# Scripts de Automação e Medição

Cada camada tem a sua subpasta (só o responsável a edita):

| Pasta | Responsável | Conteúdo |
|---|---|---|
| [`rede/`](rede/) | Guilherme | Injeção de falhas, `tc netem` nos *links* de trânsito, *health check* → retirada BGP, medições de convergência |
| [`edge/`](edge/) | Rodrigo | Geração de pedidos HTTP, medições de cache HIT/MISS e *stickiness* |
| [`app/`](app/) | Gonçalo | `tc netem` entre zonas, medições de latência de escrita/leitura e atraso de replicação |
