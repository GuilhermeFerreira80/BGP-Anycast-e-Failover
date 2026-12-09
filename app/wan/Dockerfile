# Router "WAN" entre a Zona A e a Zona B (só para o desenvolvimento isolado da Camada 3).
# Tem 172.16.1.1 e 172.16.2.1, os mesmos IPs que os Edge Routers (frr-edge-a/b) terão na
# integração. Todo o tráfego entre zonas passa por aqui, e é aqui que se aplica o tc netem (GN1-4).
# A imagem serve também de ferramenta auxiliar (ip, ping, traceroute, dumpcap para capturas .pcapng).
FROM alpine:3.20
# coreutils: "date +%s.%N" com nanossegundos (o date do busybox não tem %N), para marcar a hora das falhas.
RUN apk add --no-cache iproute2 iputils tshark coreutils
CMD ["sleep", "infinity"]
