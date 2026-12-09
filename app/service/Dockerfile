FROM python:3.12-slim

# iproute2 dá o comando "tc" para o netem (GN1-4); curl para testes dentro do container.
RUN apt-get update \
 && apt-get install -y --no-install-recommends iproute2 curl \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .

ENV NODE_NAME=app-local ZONE=A STATE_BACKEND=redis PYTHONUNBUFFERED=1
EXPOSE 8000
HEALTHCHECK --interval=5s --timeout=2s --retries=3 CMD curl -fs http://localhost:8000/health || exit 1
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
