"""Camada de armazenamento do estado da app (sessões + carrinho).

Duas implementações com a mesma interface, escolhidas por STATE_BACKEND:
  - RedisStore     -> replicação assíncrona (primário + réplica, opcionalmente Sentinel)
  - CockroachStore -> consenso Raft (escrita confirmada por maioria)

Ver app/ESCOLHA_BD.md para a justificação.
"""
from __future__ import annotations

import os
import time
from abc import ABC, abstractmethod


class Store(ABC):
    """Interface comum. Um carrinho é um dicionário {item: qty}."""

    @abstractmethod
    def ping(self) -> bool: ...

    @abstractmethod
    def create_session(self, session_id: str) -> None: ...

    @abstractmethod
    def get_cart(self, session_id: str) -> dict[str, int]: ...

    @abstractmethod
    def add_item(self, session_id: str, item: str, qty: int) -> dict[str, int]: ...

    @abstractmethod
    def clear_cart(self, session_id: str) -> None: ...


# --------------------------------------------------------------------------
# Redis
# --------------------------------------------------------------------------
class RedisStore(Store):
    """Chaves:
      sess:<id>  -> marca de sessão (com TTL)
      cart:<id>  -> hash item -> qty (com TTL)

    Escritas vão sempre para o primário. Leituras vão para REDIS_READ_URL se
    estiver definido (ex.: a réplica local da zona, para medir o atraso de
    replicação na Exp. 5.1); caso contrário, também para o primário.
    """

    def __init__(self) -> None:
        import redis
        from redis.sentinel import Sentinel

        timeout = float(os.getenv("REDIS_TIMEOUT_S", "1.0"))
        self.ttl = int(os.getenv("SESSION_TTL_S", "86400"))
        sentinels = os.getenv("REDIS_SENTINELS", "").strip()

        if sentinels:
            # Formato: "host1:26379,host2:26379,host3:26379"
            hosts = []
            for hp in sentinels.split(","):
                host, port = hp.strip().rsplit(":", 1)
                hosts.append((host, int(port)))
            master_name = os.getenv("REDIS_MASTER_NAME", "mymaster")
            sentinel = Sentinel(hosts, socket_timeout=timeout)
            # master_for redescobre o primário após um failover do Sentinel.
            self.writer = sentinel.master_for(
                master_name, socket_timeout=timeout, decode_responses=True
            )
        else:
            url = os.getenv("REDIS_URL", "redis://localhost:6379/0")
            self.writer = redis.Redis.from_url(
                url, socket_timeout=timeout, socket_connect_timeout=timeout,
                decode_responses=True,
            )

        read_url = os.getenv("REDIS_READ_URL", "").strip()
        self.reader = (
            redis.Redis.from_url(
                read_url, socket_timeout=timeout, socket_connect_timeout=timeout,
                decode_responses=True,
            )
            if read_url
            else self.writer
        )

    def ping(self) -> bool:
        try:
            return bool(self.writer.ping())
        except Exception:
            return False

    def create_session(self, session_id: str) -> None:
        self.writer.set(f"sess:{session_id}", int(time.time()), ex=self.ttl)

    def get_cart(self, session_id: str) -> dict[str, int]:
        raw = self.reader.hgetall(f"cart:{session_id}")
        return {k: int(v) for k, v in raw.items()}

    def add_item(self, session_id: str, item: str, qty: int) -> dict[str, int]:
        key = f"cart:{session_id}"
        pipe = self.writer.pipeline(transaction=True)
        pipe.hincrby(key, item, qty)
        pipe.expire(key, self.ttl)
        pipe.expire(f"sess:{session_id}", self.ttl)
        pipe.hgetall(key)
        raw = pipe.execute()[-1]
        return {k: int(v) for k, v in raw.items()}

    def clear_cart(self, session_id: str) -> None:
        self.writer.delete(f"cart:{session_id}")


# --------------------------------------------------------------------------
# CockroachDB
# --------------------------------------------------------------------------
class CockroachStore(Store):
    """Tabelas:
      sessions(session_id PK, created_at)
      cart_items(session_id, item, qty, PK(session_id, item))

    COCKROACH_DSN aceita vários hosts (libpq multi-host), por exemplo:
      postgresql://root@db-a1:26257,db-b1:26257,db-b2:26257/defaultdb?sslmode=disable
    Se o primeiro nó não responder, a ligação tenta o seguinte.
    """

    SCHEMA = (
        """CREATE TABLE IF NOT EXISTS sessions (
               session_id STRING PRIMARY KEY,
               created_at TIMESTAMPTZ NOT NULL DEFAULT now()
           )""",
        """CREATE TABLE IF NOT EXISTS cart_items (
               session_id STRING NOT NULL,
               item       STRING NOT NULL,
               qty        INT    NOT NULL CHECK (qty > 0),
               PRIMARY KEY (session_id, item)
           )""",
    )

    def __init__(self) -> None:
        import psycopg
        from psycopg.conninfo import make_conninfo
        from psycopg_pool import ConnectionPool

        self.psycopg = psycopg
        dsn = os.getenv(
            "COCKROACH_DSN",
            "postgresql://root@localhost:26257/defaultdb?sslmode=disable",
        )
        timeout = int(float(os.getenv("COCKROACH_TIMEOUT_S", "2")))
        database = os.getenv("COCKROACH_DATABASE", "cdn")

        # 1) Criar a base de dados (ligação à defaultdb indicada no DSN).
        with psycopg.connect(dsn, connect_timeout=timeout, autocommit=True) as conn:
            conn.execute(f'CREATE DATABASE IF NOT EXISTS "{database}"')

        # 2) Pool de ligações à base de dados da app.
        # statement_timeout: sem quórum (ex.: zona isolada), uma instrução ficaria pendurada
        # indefinidamente; com o limite, a app responde 503 depressa, como pede o contrato.
        stmt_timeout_ms = int(float(os.getenv("COCKROACH_STATEMENT_TIMEOUT_S", "2")) * 1000)

        def configurar(conn):
            conn.autocommit = True
            conn.execute(f"SET statement_timeout = {stmt_timeout_ms}")
            conn.autocommit = False

        self.pool = ConnectionPool(
            make_conninfo(dsn, dbname=database, connect_timeout=timeout),
            min_size=1,
            max_size=int(os.getenv("COCKROACH_POOL_MAX", "10")),
            check=ConnectionPool.check_connection,
            configure=configurar,
            timeout=timeout,
            open=True,
        )
        with self.pool.connection() as conn:
            for stmt in self.SCHEMA:
                conn.execute(stmt)

    def _run(self, fn, retries: int = 5):
        """Executa fn(conn) numa transação, repetindo em erros 40001
        (conflito de serialização), como recomenda a documentação do CockroachDB."""
        for attempt in range(retries):
            try:
                with self.pool.connection() as conn:
                    with conn.transaction():
                        return fn(conn)
            except self.psycopg.errors.SerializationFailure:
                if attempt == retries - 1:
                    raise
                time.sleep(0.01 * (2 ** attempt))

    def ping(self) -> bool:
        try:
            self._run(lambda c: c.execute("SELECT 1").fetchone(), retries=1)
            return True
        except Exception:
            return False

    def create_session(self, session_id: str) -> None:
        self._run(lambda c: c.execute(
            "INSERT INTO sessions (session_id) VALUES (%s) ON CONFLICT DO NOTHING",
            (session_id,),
        ))

    @staticmethod
    def _select_cart(conn, session_id: str) -> dict[str, int]:
        rows = conn.execute(
            "SELECT item, qty FROM cart_items WHERE session_id = %s ORDER BY item",
            (session_id,),
        ).fetchall()
        return {item: qty for item, qty in rows}

    def get_cart(self, session_id: str) -> dict[str, int]:
        return self._run(lambda c: self._select_cart(c, session_id))

    def add_item(self, session_id: str, item: str, qty: int) -> dict[str, int]:
        def tx(conn):
            conn.execute(
                """INSERT INTO cart_items (session_id, item, qty) VALUES (%s, %s, %s)
                   ON CONFLICT (session_id, item)
                   DO UPDATE SET qty = cart_items.qty + excluded.qty""",
                (session_id, item, qty),
            )
            return self._select_cart(conn, session_id)

        return self._run(tx)

    def clear_cart(self, session_id: str) -> None:
        self._run(lambda c: c.execute(
            "DELETE FROM cart_items WHERE session_id = %s", (session_id,)
        ))


def make_store() -> Store:
    backend = os.getenv("STATE_BACKEND", "redis").lower()
    if backend == "redis":
        return RedisStore()
    if backend in ("cockroach", "cockroachdb", "crdb"):
        return CockroachStore()
    raise ValueError(f"STATE_BACKEND desconhecido: {backend!r} (usar redis ou cockroach)")
