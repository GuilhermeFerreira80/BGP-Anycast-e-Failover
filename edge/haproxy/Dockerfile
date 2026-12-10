FROM haproxy:3.0-alpine

USER root

RUN apk add --no-cache iproute2 curl

COPY entrypoint.sh /usr/local/bin/edge-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/edge-entrypoint.sh \
    && chmod +x /usr/local/bin/edge-entrypoint.sh

ENTRYPOINT ["/usr/local/bin/edge-entrypoint.sh"]
