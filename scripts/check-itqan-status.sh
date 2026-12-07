#!/usr/bin/env bash
set -u

REPO_DIR="${ITQAN_REPO_DIR:-$HOME/.gemini/antigravity/scratch/quran-app}"
SERVER_URL=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --server)
      SERVER_URL="${2:-}"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

pass() { printf "  [PASS] %s\n" "$1"; }
warn() { printf "  [WARN] %s\n" "$1"; }
info() { printf "  [INFO] %s\n" "$1"; }

echo "=== Itqan Readiness & Completion Check ==="
echo "Repo: $REPO_DIR"
echo ""

if [[ ! -d "$REPO_DIR/.git" ]]; then
  warn "Git repository not found at $REPO_DIR"
  exit 1
fi

cd "$REPO_DIR" || exit 1

echo "1. Git & Branch Status"
branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "unknown")"
info "Current branch: $branch"
git fetch origin main --quiet 2>/dev/null || warn "Could not reach origin/main (offline or auth check needed)"

dirty="$(git status --porcelain 2>/dev/null)"
if [[ -z "$dirty" ]]; then
  pass "Working tree is clean"
else
  warn "Uncommitted or untracked changes detected:"
  echo "$dirty" | sed 's/^/    /'
fi

ahead_behind="$(git rev-list --left-right --count HEAD...origin/main 2>/dev/null || echo "")"
if [[ -n "$ahead_behind" ]]; then
  ahead="$(echo "$ahead_behind" | awk '{print $1}')"
  behind="$(echo "$ahead_behind" | awk '{print $2}')"
  if [[ "$ahead" == "0" && "$behind" == "0" ]]; then
    pass "Synced with origin/main (0 ahead, 0 behind)"
  else
    warn "Out of sync with origin/main (ahead: $ahead, behind: $behind)"
  fi
fi

echo ""
echo "Recent commits:"
git log -n 8 --oneline | sed 's/^/  /'

echo ""
echo "2. Feature & Infrastructure Milestones (File Presence)"
check_path() {
  local label="$1"
  local rel_path="$2"
  if [[ -e "$REPO_DIR/$rel_path" ]]; then
    pass "$label ($rel_path)"
  else
    warn "Missing $label ($rel_path)"
  fi
}

check_path "CI workflow" ".github/workflows/ci.yml"
check_path "Docker Publish workflow" ".github/workflows/docker-publish.yml"
check_path "FastAPI backend" "server/app/main.py"
check_path "Arabic comprehension store" "src/lib/study/arabicComprehensionStore.ts"
check_path "Quranic comprehension view" "src/components/arabic/QuranicComprehensionView.tsx"
check_path "Legal page" "src/app/legal/page.tsx"
check_path "Support modal" "src/components/about/SupportItqanModal.tsx"
check_path "Usage metrics helper" "src/lib/telemetry/usageMetrics.ts"
check_path "Vercel deploy helper" "scripts/clone-and-deploy-vercel.sh"

echo ""
echo "3. Type-Check, Unit Tests & Production Build"
if npm run type-check --silent >/dev/null 2>&1; then
  pass "npm run type-check passed"
else
  warn "npm run type-check failed"
fi

if npm test --silent >/dev/null 2>&1; then
  pass "npm test passed"
else
  warn "npm test failed"
fi

if npm run build --silent >/dev/null 2>&1; then
  pass "npm run build passed"
else
  warn "npm run build failed"
fi

echo ""
echo "4. GitHub Actions Status"
if command -v gh >/dev/null 2>&1; then
  gh run list --repo QasimShafi08/quran-tajweed-studio --limit 5 2>/dev/null | sed 's/^/  /' || warn "Could not query GitHub Actions via gh"
else
  info "GitHub CLI (gh) not installed"
fi

echo ""
echo "5. Optional Server Check"
if [[ -n "$SERVER_URL" ]]; then
  base_url="${SERVER_URL%/}"
  if curl -fsS --max-time 5 "$base_url/health" >/dev/null 2>&1; then
    pass "Server /health reachable at $base_url/health"
  else
    warn "Server /health unreachable at $base_url/health"
  fi
  if curl -fsS --max-time 5 "$base_url/metrics/summary" >/dev/null 2>&1; then
    pass "Server /metrics/summary reachable at $base_url/metrics/summary"
  else
    info "Server /metrics/summary not reachable yet (expected before telemetry prompt runs)"
  fi
else
  info "Skipped (pass --server https://your-uncle-server-url to probe /health and /metrics/summary)"
fi
