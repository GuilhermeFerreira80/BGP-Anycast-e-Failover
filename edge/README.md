# Camada 2 — CDN Edge (Responsável: Rodrigo)

Proxy reverso com cache e *session stickiness* das duas zonas (`edge-a`, `edge-b`).

- Contrato a respeitar: [`docs/CONTRATO_INTERFACES.md`](../docs/CONTRATO_INTERFACES.md) (secções 2, 3 e 4.2)
- Tarefas: [`docs/PLANO_TRABALHO.md`](../docs/PLANO_TRABALHO.md) (IDs `RA*`)
- Guardar aqui: `docker-compose.yml`, configuração do proxy (NGINX/HAProxy/ATS) e os *stubs* de *backend* usados na Fase 1.
