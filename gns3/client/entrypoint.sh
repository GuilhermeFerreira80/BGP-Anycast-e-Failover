#!/bin/sh
set -eu

if [ -n "${GATEWAY_IP:-}" ]; then
    ip route replace default via "$GATEWAY_IP"
fi

if [ -n "${ANYCAST_PROXY_TARGET:-}" ]; then
    exec socat TCP-LISTEN:8080,fork,reuseaddr "TCP:${ANYCAST_PROXY_TARGET}"
fi

exec sleep infinity
