#!/bin/sh
set -eu

if [ -n "${GATEWAY_IP:-}" ]; then
    ip route replace default via "$GATEWAY_IP"
fi

exec sleep infinity
