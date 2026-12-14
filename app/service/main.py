"""App stateful (carrinho de compras) — Camada 3, DD-2627 Grp04.

Implementa a API da secção 4.1 de docs/CONTRATO_INTERFACES.md:
  GET    /health
  GET    /api/whoami
  GET    /api/cart
  POST   /api/cart/items   {"item": "livro", "qty": 2}
  DELETE /api/cart
  GET    /static/<ficheiro>

Configuração por variáveis de ambiente:
  NODE_NAME      nome do container (ex.: app-a1)  -> cabeçalho X-App-Node
  ZONE           A ou B                           -> cabeçalho X-Zone
  STATE_BACKEND  redis | cockroach                (ver stores.py)
"""
from __future__ import annotations

import logging
import os
import re
import time
import uuid
from pathlib import Path

from fastapi import Depends, FastAPI, Request, Response
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from stores import Store, make_store

NODE_NAME = os.getenv("NODE_NAME", "app-local")
ZONE = os.getenv("ZONE", "A")
COOKIE_NAME = "SESSIONID"
SESSION_RE = re.compile(r"^[0-9a-f]{32}$")
STATIC_DIR = Path(__file__).parent / "static"

log = logging.getLogger("app")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

app = FastAPI(title="DD-2627 Grp04 — Stateful Cart", docs_url=None, redoc_url=None)
_store: Store | None = None


def get_store() -> Store:
    """Liga à base de dados na primeira utilização (e volta a tentar se falhou),
    para que a app arranque mesmo que a base de dados ainda não esteja pronta."""
    global _store
    if _store is None:
        _store = make_store()
        log.info("store pronto: %s", type(_store).__name__)
    return _store


# --------------------------------------------------------------------------
# Cabeçalhos comuns e cookie de sessão
# --------------------------------------------------------------------------
@app.middleware("http")
async def common_headers(request: Request, call_next):
    request.state.new_session_id = None
    start = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        log.exception("erro a tratar %s %s", request.method, request.url.path)
        response = JSONResponse(
            {"error": "state_backend_unavailable", "node": NODE_NAME, "zone": ZONE},
            status_code=503,
        )
    elapsed_ms = (time.perf_counter() - start) * 1000

    response.headers["X-App-Node"] = NODE_NAME
    response.headers["X-Zone"] = ZONE
    # Tempo total do pedido dentro da app (inclui o acesso à base de dados).
    response.headers["Server-Timing"] = f"app;dur={elapsed_ms:.2f}"
    path = request.url.path
    if path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    elif path == "/static/cache-demo.txt":
        response.headers["Cache-Control"] = "public, max-age=1, s-maxage=3600"
    elif path.startswith("/static/"):
        response.headers["Cache-Control"] = "public, max-age=3600"

    if request.state.new_session_id:
        response.set_cookie(
            COOKIE_NAME, request.state.new_session_id,
            httponly=True, samesite="lax", path="/",
        )
    return response


def session_id(request: Request, store: Store = Depends(get_store)) -> str:
    """Devolve o SESSIONID do cliente, criando uma sessão nova se não existir.

    Um cookie com formato válido é sempre aceite, mesmo que a sessão ainda não
    exista na réplica que esta zona lê: com replicação assíncrona, a sessão
    criada noutra zona pode ainda não ter chegado (é isso que a Exp. 5.1 mede).
    """
    sid = request.cookies.get(COOKIE_NAME, "")
    if SESSION_RE.match(sid):
        return sid
    sid = uuid.uuid4().hex
    store.create_session(sid)
    request.state.new_session_id = sid
    return sid


def cart_body(sid: str, cart: dict[str, int]) -> dict:
    return {
        "session_id": sid,
        "items": [{"item": k, "qty": v} for k, v in sorted(cart.items())],
    }


# --------------------------------------------------------------------------
# Endpoints
# --------------------------------------------------------------------------
@app.get("/health")
def health():
    try:
        ok = get_store().ping()
    except Exception:
        ok = False
    body = {"status": "ok" if ok else "unavailable", "node": NODE_NAME, "zone": ZONE}
    return JSONResponse(body, status_code=200 if ok else 503)


@app.get("/api/whoami")
def whoami(sid: str = Depends(session_id)):
    return {"node": NODE_NAME, "zone": ZONE, "session_id": sid}


@app.get("/api/cart")
def get_cart(sid: str = Depends(session_id), store: Store = Depends(get_store)):
    return cart_body(sid, store.get_cart(sid))


class CartItem(BaseModel):
    item: str = Field(min_length=1, max_length=100)
    qty: int = Field(default=1, ge=1, le=1000)


@app.post("/api/cart/items", status_code=201)
def add_item(body: CartItem, sid: str = Depends(session_id),
             store: Store = Depends(get_store)):
    return cart_body(sid, store.add_item(sid, body.item, body.qty))


@app.delete("/api/cart", status_code=204)
def clear_cart(sid: str = Depends(session_id), store: Store = Depends(get_store)):
    store.clear_cart(sid)
    return Response(status_code=204)


@app.get("/static/cache-demo.txt")
def static_cache_demo():
    # Ativo estatico (~100 KiB) sem ETag: HAProxy guarda em RAM (s-maxage=3600),
    # browser nao guarda em disco (max-age=0) -> permite observar MISS -> HIT no browser.
    payload = "DD-2627 Grp04 Global CDN — ativo estatico de demonstracao de cache HTTP.\n" * 1400
    return Response(
        content=payload,
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "public, max-age=1, s-maxage=3600"},
    )


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
