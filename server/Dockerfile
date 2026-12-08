FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    CACHE_DIR=/data/cache \
    HF_HOME=/data/hf-cache \
    QARI_CACHE_DIR=/data/qari-cache

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    && rm -rf /var/lib/apt/lists/*

ARG INSTALL_CUDA=false
COPY requirements.txt .
RUN if [ "$INSTALL_CUDA" = "true" ]; then \
      pip install --no-cache-dir -r requirements.txt; \
    else \
      pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu "torch>=2.3.0,<3.0.0" && \
      pip install --no-cache-dir -r requirements.txt; \
    fi

COPY app ./app

RUN groupadd --gid 1000 appuser \
    && useradd --uid 1000 --gid 1000 --create-home --shell /bin/bash appuser \
    && mkdir -p /data/cache /data/hf-cache /data/qari-cache \
    && chown -R appuser:appuser /app /data/cache /data/hf-cache /data/qari-cache
USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8000/v1/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
