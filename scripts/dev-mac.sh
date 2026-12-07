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

if [[ ! -d "$VENV_DIR" ]]; then
  echo "[dev:mac] Creating Python virtual environment at server/.venv..."
  python3 -m venv "$VENV_DIR"
  "$VENV_DIR/bin/pip" install --upgrade pip
  "$VENV_DIR/bin/pip" install -r "$SERVER_DIR/requirements.txt"
fi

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
