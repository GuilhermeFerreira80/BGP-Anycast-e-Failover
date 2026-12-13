FROM alpine:3.20

RUN apk add --no-cache \
    iproute2 \
    iputils \
    curl \
    mtr \
    iperf3 \
    tcpdump \
    bind-tools \
    socat

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]
