#!/usr/bin/env python3
"""Stub HTTP mínimo para validar a Camada 1 (GF1-5) sem depender do proxy do Rodrigo."""

import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ZONE = os.environ.get("ZONE", "A")
NODE_NAME = os.environ.get("NODE_NAME", f"stub-edge-{ZONE.lower()}")
UNHEALTHY_FLAG = "/tmp/unhealthy"


class StubHandler(BaseHTTPRequestHandler):
    def _send(self, code: int, body: bytes, content_type: str = "text/plain; charset=utf-8") -> None:
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Edge-Node", NODE_NAME)
        self.send_header("X-Zone", ZONE)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/health":
            if os.path.exists(UNHEALTHY_FLAG):
                payload = json.dumps({"status": "unhealthy", "node": NODE_NAME, "zone": ZONE}).encode()
                self._send(503, payload, "application/json")
                return
            payload = json.dumps({"status": "ok", "node": NODE_NAME, "zone": ZONE}).encode()
            self._send(200, payload, "application/json")
            return

        if self.path == "/":
            self._send(200, f"zona {ZONE}\n".encode())
            return

        self._send(404, b"not found\n")

    def log_message(self, fmt: str, *args) -> None:
        print(f"[{NODE_NAME}] {self.address_string()} - {fmt % args}", flush=True)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", 80), StubHandler)
    print(f"[{NODE_NAME}] Listening on :80 (Zone {ZONE})", flush=True)
    server.serve_forever()
