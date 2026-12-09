#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$REPO_DIR/.env"
EXAMPLE_FILE="$REPO_DIR/.env.example"

DRY_RUN=false
WITH_CADDY=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    --with-caddy)
      WITH_CADDY=true
      shift
      ;;
    *)
      shift
      ;;
  esac
done

is_port_free() {
  local port="$1"
  if command -v python3 >/dev/null 2>&1; then
    python3 - "$port" <<'PY'
import socket, sys
port = int(sys.argv[1])
with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
    s.settimeout(0.2)
    try:
        s.bind(("127.0.0.1", port))
    except OSError:
        sys.exit(1)
sys.exit(0)
PY
    return $?
  elif command -v lsof >/dev/null 2>&1; then
    ! lsof -iTCP:"$port" -sTCP:LISTEN -Pn >/dev/null 2>&1
    return $?
  fi
  return 0
}

pick_available_port() {
  local preferred="$1"
  local max_port="$2"
  local candidate="$preferred"
  while [[ "$candidate" -le "$max_port" ]]; do
    if is_port_free "$candidate"; then
      echo "$candidate"
      return 0
    fi
    candidate=$((candidate + 1))
  done
  echo "$preferred"
  return 1
}

upsert_env_var() {
  local file="$1"
  local key="$2"
  local val="$3"
  if grep -qE "^${key}=" "$file" 2>/dev/null; then
    python3 - "$file" "$key" "$val" <<'PY'
import pathlib, re, sys
p = pathlib.Path(sys.argv[1])
key, val = sys.argv[2], sys.argv[3]
lines = p.read_text(encoding="utf-8").splitlines()
out = []
replaced = False
for line in lines:
    if re.match(rf"^{re.escape(key)}=", line):
        out.append(f"{key}={val}")
        replaced = True
    else:
        out.append(line)
if not replaced:
    out.append(f"{key}={val}")
p.write_text("\n".join(out) + "\n", encoding="utf-8")
PY
  else
    printf "%s=%s\n" "$key" "$val" >> "$file"
  fi
}

cd "$REPO_DIR"

WEB_PORT="$(pick_available_port 3000 3050)"
API_PORT="$(pick_available_port 8000 8050)"

MODE_LABEL="main pathways (3000 / 8000)"
if [[ "$WEB_PORT" != "3000" || "$API_PORT" != "8000" ]]; then
  MODE_LABEL="shared-host fallback ports ($WEB_PORT / $API_PORT)"
fi

echo "=== Itqan Adaptive Deployment ==="
echo "Selected mode: $MODE_LABEL"

if [[ "$DRY_RUN" == "true" ]]; then
  echo "[dry-run] Would configure WEB_HOST_PORT=$WEB_PORT, API_HOST_PORT=$API_PORT in .env"
else
  if [[ ! -f "$ENV_FILE" && -f "$EXAMPLE_FILE" ]]; then
    cp "$EXAMPLE_FILE" "$ENV_FILE"
  fi
  touch "$ENV_FILE"
  upsert_env_var "$ENV_FILE" "COMPOSE_PROJECT_NAME" "itqan"
  upsert_env_var "$ENV_FILE" "WEB_HOST_PORT" "$WEB_PORT"
  upsert_env_var "$ENV_FILE" "API_HOST_PORT" "$API_PORT"

  mkdir -p \
    "$REPO_DIR/server-data/web" \
    "$REPO_DIR/server-data/cache" \
    "$REPO_DIR/server-data/hf-cache" \
    "$REPO_DIR/server-data/qari-cache"

  if [[ "$WITH_CADDY" == "true" ]]; then
    docker compose --profile edge-caddy up -d
  else
    docker compose up -d
  fi

  echo "Waiting for API health at http://127.0.0.1:${API_PORT}/v1/health ..."
  for _ in $(seq 1 20); do
    if curl -fsS "http://127.0.0.1:${API_PORT}/v1/health" >/dev/null 2>&1; then
      echo "[PASS] Backend /v1/health is ready."
      break
    fi
    sleep 2
  done
fi

echo ""
echo "Access URLs:"
echo "  Web UI:     http://localhost:${WEB_PORT}"
echo "  API Health: http://localhost:${API_PORT}/v1/health"
echo ""
echo "Optional Reverse-Proxy Snippets (for existing Caddy/Nginx on shared hosts):"
echo "  # Caddy (subdomain):"
echo "  itqan.example.com {"
echo "    handle /v1/* { reverse_proxy 127.0.0.1:${API_PORT} }"
echo "    handle { reverse_proxy 127.0.0.1:${WEB_PORT} }"
echo "  }"
echo ""
echo "  # Nginx (subpath or subdomain):"
echo "  location /v1/ { proxy_pass http://127.0.0.1:${API_PORT}; }"
echo "  location /    { proxy_pass http://127.0.0.1:${WEB_PORT}; }"
