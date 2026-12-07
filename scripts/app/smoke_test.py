"""Teste de conformidade da app com o contrato (docs/CONTRATO_INTERFACES.md, 4.1).

Uso:  python scripts/app/smoke_test.py http://localhost:8000 [http://outro-no:8000 ...]

Para cada URL: cria uma sessão, adiciona itens, lê e esvazia o carrinho, e
verifica códigos HTTP, corpo JSON e cabeçalhos obrigatórios. Com mais de um URL,
verifica também que a sessão criada no primeiro nó é reconhecida nos outros
(estado na base de dados, não em memória do nó).

Só usa a biblioteca padrão do Python.
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from http.cookiejar import CookieJar

FAILS = 0


def check(cond: bool, msg: str) -> None:
    global FAILS
    print(("  OK   " if cond else "  FALHA ") + msg)
    if not cond:
        FAILS += 1


def call(opener, method: str, url: str, body: dict | None = None, cookie: str | None = None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    if cookie:
        req.add_header("Cookie", f"SESSIONID={cookie}")
    try:
        resp = opener.open(req, timeout=5)
    except urllib.error.HTTPError as e:
        resp = e
    raw = resp.read()
    try:
        payload = json.loads(raw) if raw else None
    except ValueError:
        payload = raw.decode(errors="replace")
    return resp.status, resp.headers, payload


def test_node(base: str) -> str:
    print(f"\n== {base}")
    jar = CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

    st, h, body = call(op, "GET", f"{base}/health")
    check(st == 200 and body.get("status") == "ok", f"GET /health -> {st} {body}")
    node, zone = h.get("X-App-Node"), h.get("X-Zone")
    check(bool(node) and zone in ("A", "B"), f"X-App-Node={node} X-Zone={zone}")
    check(body.get("node") == node and body.get("zone") == zone, "corpo de /health coincide com os cabeçalhos")

    st, h, body = call(op, "GET", f"{base}/api/whoami")
    sid = body.get("session_id") if isinstance(body, dict) else None
    check(st == 200 and sid, f"GET /api/whoami -> {st} {body}")
    check("SESSIONID" in (h.get("Set-Cookie") or ""), "Set-Cookie SESSIONID na primeira visita")
    check(h.get("Cache-Control") == "no-store", f"Cache-Control /api = {h.get('Cache-Control')}")

    st, h, body = call(op, "GET", f"{base}/api/whoami")
    check(body.get("session_id") == sid, "mesma sessão no segundo pedido (cookie reutilizado)")
    check("SESSIONID" not in (h.get("Set-Cookie") or ""), "sem Set-Cookie novo no segundo pedido")

    st, _, body = call(op, "DELETE", f"{base}/api/cart")
    check(st == 204, f"DELETE /api/cart -> {st}")

    st, _, body = call(op, "POST", f"{base}/api/cart/items", {"item": "livro", "qty": 2})
    check(st == 201 and body["items"] == [{"item": "livro", "qty": 2}], f"POST livro x2 -> {st} {body}")
    st, _, body = call(op, "POST", f"{base}/api/cart/items", {"item": "livro", "qty": 1})
    check(body["items"] == [{"item": "livro", "qty": 3}], f"POST livro x1 soma -> {body}")
    st, _, body = call(op, "POST", f"{base}/api/cart/items", {"item": "caneta", "qty": 5})
    st, _, body = call(op, "GET", f"{base}/api/cart")
    check(st == 200 and body["session_id"] == sid
          and body["items"] == [{"item": "caneta", "qty": 5}, {"item": "livro", "qty": 3}],
          f"GET /api/cart -> {st} {body}")

    st, _, body = call(op, "POST", f"{base}/api/cart/items", {"item": "x", "qty": 0})
    check(st == 422, f"POST qty=0 rejeitado -> {st}")

    st, h, _ = call(op, "GET", f"{base}/static/teste.txt")
    check(st == 200 and h.get("Cache-Control") == "public, max-age=3600",
          f"GET /static/teste.txt -> {st} Cache-Control={h.get('Cache-Control')}")
    check(bool(h.get("X-App-Node")), "X-App-Node também em /static")
    return sid


def main() -> int:
    bases = [u.rstrip("/") for u in sys.argv[1:]] or ["http://localhost:8000"]
    sid = None
    for base in bases:
        sid = test_node(base)

    if len(bases) > 1:
        print("\n== partilha de sessão entre nós")
        op = urllib.request.build_opener()
        st, _, body = call(op, "POST", f"{bases[0]}/api/cart/items", {"item": "partilhado", "qty": 1}, cookie=sid)
        for base in bases[1:]:
            st, _, body = call(op, "GET", f"{base}/api/cart", cookie=sid)
            items = {i["item"] for i in body.get("items", [])} if isinstance(body, dict) else set()
            check("partilhado" in items, f"{base} vê o carrinho criado em {bases[0]}")

    print(f"\n{'TUDO OK' if FAILS == 0 else f'{FAILS} FALHA(S)'}")
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
