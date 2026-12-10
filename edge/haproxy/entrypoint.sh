#!/bin/sh
# Entrypoint da Camada 2 (Fase 3 — Integração I3-2)
# Responsável: Rodrigo Andrade (branch rodrigo)
# Configura o VIP anycast na loopback (192.168.100.1/32) e a rota por omissão
# via Edge Router FRR da zona (172.16.1.1 / 172.16.2.1), iniciando depois o HAProxy.
set -eu

if [ -n "${ANYCAST_VIP:-}" ]; then
    ip addr replace "${ANYCAST_VIP}" dev lo 2>/dev/null \
        || ip addr add "${ANYCAST_VIP}" dev lo 2>/dev/null \
        || true
fi

if [ -n "${GATEWAY_IP:-}" ]; then
    ip route replace default via "${GATEWAY_IP}"
fi

exec haproxy -W -db -f /usr/local/etc/haproxy/haproxy.cfg
