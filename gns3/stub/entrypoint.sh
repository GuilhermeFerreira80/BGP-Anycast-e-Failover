#!/bin/sh
set -eu

# Configura o VIP anycast na loopback (contrato sec. 2 e 5)
ip addr add 192.168.100.1/32 dev lo 2>/dev/null || true

# Garante rota por omissao via Edge Router da zona
if [ -n "${GATEWAY_IP:-}" ]; then
    ip route replace default via "$GATEWAY_IP"
fi

exec python3 /app/server.py
