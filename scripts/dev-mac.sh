#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER_DIR="$ROOT_DIR/server"
VENV_DIR="$SERVER_DIR/.venv"

API_PID=""
WEB_PID=""

cleanup() {
  echo ""
  echo "[dev:mac] Shutting down Next.js & FastAPI ai-server..."
  if [[ -n "$WEB_PID" ]] && kill -0 "$WEB_PID" 2>/dev/null; then
    kill -TERM "$WEB_PID" 2>/dev/null || true
  fi
  if [[ -n "$API_PID" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill -TERM "$API_PID" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
}

trap cleanup INT TERM EXIT

select_python310_plus() {
  local cand
  for cand in python3.12 python3.11 python3.10 /opt/homebrew/bin/python3 /usr/local/bin/python3 python3; do
    if command -v "$cand" >/dev/null 2>&1; then
      if "$cand" -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 10) else 1)' 2>/dev/null; then
        command -v "$cand"
        return 0
      fi
    fi
  done
  return 1
}

if [[ ! -d "$VENV_DIR" ]]; then
  PYTHON_BIN="$(select_python310_plus || true)"
  if [[ -z "$PYTHON_BIN" ]]; then
    echo "[dev:mac] Error: Python 3.10+ is required (macOS system Python 3.9 is not supported)." >&2
    echo "[dev:mac] Install Python 3.11+ (e.g. 'brew install python@3.11') and retry." >&2
    exit 1
  fi
  echo "[dev:mac] Creating Python virtual environment at server/.venv using $PYTHON_BIN..."
  "$PYTHON_BIN" -m venv "$VENV_DIR"
  "$VENV_DIR/bin/pip" install --upgrade pip
  "$VENV_DIR/bin/pip" install -r "$SERVER_DIR/requirements.txt"
fi

export CACHE_DIR="${CACHE_DIR:-$HOME/.cache/itqan}"
export HF_HOME="${HF_HOME:-$HOME/.cache/itqan/hf-cache}"
export QARI_CACHE_DIR="${QARI_CACHE_DIR:-$HOME/.cache/itqan/qari-cache}"
mkdir -p "$CACHE_DIR" "$HF_HOME" "$QARI_CACHE_DIR"

echo "[dev:mac] Starting native FastAPI ai-server on http://localhost:8000 (DEVICE=auto)..."
(
  cd "$SERVER_DIR"
  DEVICE=auto "$VENV_DIR/bin/uvicorn" app.main:app --host 127.0.0.1 --port 8000 --reload
) &
API_PID=$!

echo "[dev:mac] Starting Next.js dev server on http://localhost:3000..."
(
  cd "$ROOT_DIR"
  NEXT_PUBLIC_API_BASE_URL="${NEXT_PUBLIC_API_BASE_URL:-http://localhost:8000}" npm run dev
) &
WEB_PID=$!

wait "$WEB_PID" "$API_PID"
