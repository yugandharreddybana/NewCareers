#!/usr/bin/env bash
# Diagnoses CareerOps local backend readiness. Exit 0 = ready.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
fail=0
ok() { echo "[OK]  $*"; }
bad() { echo "[FAIL] $*"; fail=1; }
warn() { echo "[WARN] $*"; }

echo "== CareerOps doctor (local H2 stack) =="

if ! command -v java >/dev/null 2>&1; then
  bad "Java not on PATH. Install JDK 21+."
else
  ok "Java $(java -version 2>&1 | head -n1)"
fi

if [[ ! -f "$ROOT/backend/mvnw" ]]; then
  bad "backend/mvnw is missing."
else
  ok "Project Maven Wrapper present"
fi

if ! command -v node >/dev/null 2>&1; then
  warn "Node not on PATH (needed for the frontend)."
else
  ok "Node $(node -v)"
fi

if curl -fsS "http://127.0.0.1:8100/api/health" >/dev/null 2>&1; then
  ok "Backend already up on :8100"
else
  ok "Backend not running yet (expected before start-backend)"
fi

echo ""
if [[ "$fail" -ne 0 ]]; then
  echo "Doctor found problems. Fix [FAIL] lines, then ./scripts/bootstrap-local.sh && ./scripts/start-backend.sh"
  exit 1
fi
echo "Doctor passed. Start with: ./scripts/start-backend.sh"
exit 0
