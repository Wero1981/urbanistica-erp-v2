FROM python:3.12-slim-bookworm AS builder

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1

# La imagen oficial ya incluye las cabeceras de su Python en /usr/local/include.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        build-essential \
        default-libmysqlclient-dev \
        pkg-config \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build
COPY requirements.txt ./requirements.txt

# Este entorno pertenece exclusivamente a la imagen, no al entorno virtual local.
RUN python -m venv /opt/venv \
    && /opt/venv/bin/python -m pip install -r requirements.txt \
    && /opt/venv/bin/python -m pip check


FROM python:3.12-slim-bookworm AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    PATH="/opt/venv/bin:$PATH"

# Connector/C permite utilizar mysqlclient con MariaDB sin instalar un servidor.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libmariadb3 \
        openssl \
        ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 urbanistica \
    && useradd --uid 10001 --gid urbanistica --no-create-home \
        --home-dir /app --shell /usr/sbin/nologin urbanistica

COPY --from=builder /opt/venv /opt/venv

WORKDIR /app
COPY requirements.txt manage.py ./
COPY config/ ./config/
COPY apps/ ./apps/

# Solo el almacenamiento es escribible; el código y las dependencias son de root.
RUN install -d -o urbanistica -g urbanistica -m 0750 /app/private \
    && install -d -o urbanistica -g urbanistica -m 0755 /app/staticfiles

USER 10001:10001
EXPOSE 8000

# El arranque no ejecuta migraciones, importaciones ni cargas de demostración.
CMD ["gunicorn", \
     "config.wsgi:application", \
     "--bind", "0.0.0.0:8000", \
     "--workers", "2", \
     "--no-control-socket", \
     "--access-logfile", "-", \
     "--error-logfile", "-"]
