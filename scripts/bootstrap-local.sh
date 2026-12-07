#!/usr/bin/env bash
# Prepares any laptop for CareerOps local run (H2 test profile + frontend).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "== CareerOps local bootstrap =="
echo "Repo: $ROOT"

if ! command -v java >/dev/null 2>&1; then
  echo "FATAL: Java not on PATH. Install JDK 21+." >&2
  exit 1
fi
JAVA_VER="$(java -version 2>&1 | head -n1)"
echo "OK $JAVA_VER"

if [[ ! -f "$ROOT/backend/mvnw" ]]; then
  echo "FATAL: backend/mvnw missing." >&2
  exit 1
fi
echo "OK project Maven Wrapper"

mkdir -p "${HOME}/.careerops/db"
echo "OK H2 dir ${HOME}/.careerops/db"

echo ""
echo "Bootstrap done. Next:"
echo "  ./scripts/start-backend.sh"
echo "  cd frontend && npm install && npm run dev"
echo "Login: dev@careerops.ie / password"
echo "Optional: set FIRECRAWL_API_KEY in backend/.env for Firecrawl job ingest / company careers."
