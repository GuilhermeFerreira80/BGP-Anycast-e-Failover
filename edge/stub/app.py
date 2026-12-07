"""Stub mínimo de nó de aplicação (Fase 1 — Camada 2 CDN Edge).

Implementa a API definida em docs/CONTRATO_INTERFACES.md (secção 4.1)
para testar o proxy HAProxy de forma isolada, sem depender da Camada 3:
  - GET /health
  - GET /api/whoami
  - GET /static/<ficheiro>
  - GET /_stub/stats (auxiliar para medir carga real recebida na Exp. 4.1)
  - POST /_stub/reset (reinicia contadores entre ensaios)
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import signal
import threading
import time
import uuid
from urllib.parse import urlparse

APP_NODE = os.environ.get("APP_NODE", "app-a1")
ZONE = os.environ.get("ZONE", "A")
PORT = int(os.environ.get("PORT", "8000"))
STATIC_DELAY_MS = float(os.environ.get("STATIC_DELAY_MS", "0"))

# Conteúdos estáticos gerados em memória para testes de cache (Exp. 4.1)
STATIC_FILES = {
    "/static/teste.txt": (
        "text/plain; charset=utf-8",
        (
            f"DD-2627 Grp04 - Ficheiro estatico de teste (Camada 2 CDN Edge)\n"
            f"Gerado pelo stub de origem: {APP_NODE} (Zona {ZONE})\n"
        ).encode("utf-8"),
    ),
    "/static/payload-100k.txt": (
        "text/plain; charset=utf-8",
        (f"DD-2627-GRP04-STATIC-PAYLOAD-{ZONE}-" * 3400)[:102400].encode("utf-8"),
    ),
}

_stats_lock = threading.Lock()
_stats = {
    "total_requests": 0,
    "static_requests": 0,
    "api_requests": 0,
    "health_requests": 0,
}


def _inc_stat(key: str) -> None:
    with _stats_lock:
        _stats["total_requests"] += 1
        if key in _stats:
            _stats[key] += 1


def _get_stats() -> dict:
    with _stats_lock:
        return dict(_stats)


def _reset_stats() -> None:
    with _stats_lock:
        for key in _stats:
            _stats[key] = 0


class StubAppHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args) -> None:
        # Log compacto para facilitar diagnóstico em docker logs
        print(f"[{APP_NODE}] {self.address_string()} - {format % args}", flush=True)

    def _send_common_headers(self, content_type: str, content_length: int, cache_control: str) -> None:
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(content_length))
        self.send_header("Cache-Control", cache_control)
        self.send_header("X-App-Node", APP_NODE)
        self.send_header("X-Zone", ZONE)

    def _send_json(self, status: int, payload: dict, cache_control: str = "no-store", extra_headers: dict | None = None) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self._send_common_headers("application/json", len(body), cache_control)
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _extract_session_id(self) -> tuple[str, bool]:
        cookie_hdr = self.headers.get("Cookie", "")
        for part in cookie_hdr.split(";"):
            part = part.strip()
            if part.startswith("SESSIONID="):
                return part.split("=", 1)[1], False
        return f"stub-{uuid.uuid4().hex[:12]}", True

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/health":
            _inc_stat("health_requests")
            self._send_json(
                200,
                {"status": "ok", "node": APP_NODE, "zone": ZONE},
                cache_control="no-store",
            )
            return

        if path == "/api/whoami":
            _inc_stat("api_requests")
            session_id, is_new = self._extract_session_id()
            extra = {}
            if is_new:
                extra["Set-Cookie"] = f"SESSIONID={session_id}; Path=/; HttpOnly"
            self._send_json(
                200,
                {
                    "node": APP_NODE,
                    "zone": ZONE,
                    "session_id": session_id,
                    "x_forwarded_for": self.headers.get("X-Forwarded-For", ""),
                },
                cache_control="no-store",
                extra_headers=extra,
            )
            return

        if path.startswith("/static/"):
            _inc_stat("static_requests")
            if STATIC_DELAY_MS > 0:
                time.sleep(STATIC_DELAY_MS / 1000.0)
            entry = STATIC_FILES.get(path)
            if entry is None:
                self._send_json(404, {"error": "static file not found", "path": path})
                return
            content_type, body = entry
            self.send_response(200)
            self._send_common_headers(content_type, len(body), "public, max-age=3600")
            self.send_header("ETag", f'"{abs(hash(path))}"')
            self.end_headers()
            self.wfile.write(body)
            return

        if path == "/_stub/stats":
            self._send_json(
                200,
                {"node": APP_NODE, "zone": ZONE, "stats": _get_stats()},
                cache_control="no-store",
            )
            return

        self._send_json(
            200,
            {"service": "dd-2627-stub-app", "node": APP_NODE, "zone": ZONE, "path": path},
            cache_control="no-store",
        )

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/_stub/reset":
            _reset_stats()
            self._send_json(200, {"reset": True, "node": APP_NODE}, cache_control="no-store")
            return
        self._send_json(404, {"error": "not found", "path": parsed.path})


def main() -> None:
    signal.signal(signal.SIGTERM, lambda *_: os._exit(0))
    server = ThreadingHTTPServer(("0.0.0.0", PORT), StubAppHandler)
    print(f"[{APP_NODE}] Stub app a escutar em 0.0.0.0:{PORT} (Zona {ZONE})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
