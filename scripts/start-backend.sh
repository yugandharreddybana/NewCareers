#!/usr/bin/env bash
# Starts Java backend on portable H2 test profile (:8100).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
"$ROOT/scripts/bootstrap-local.sh"

export SPRING_PROFILES_ACTIVE=test

# Load non-blank keys only from backend/.env (blank values must not override test defaults)
if [[ -f "$ROOT/backend/.env" ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "$line" =~ ^[[:space:]]*# ]] && continue
    [[ "$line" =~ ^[[:space:]]*$ ]] && continue
    if [[ "$line" =~ ^([^=]+)=(.*)$ ]]; then
      key="${BASH_REMATCH[1]}"
      val="${BASH_REMATCH[2]}"
      key="$(echo "$key" | xargs)"
      # Skip keys that aren't valid bash identifiers (e.g. captcha.secret).
      if [[ ! "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]]; then
        continue
      fi
      if [[ -n "$val" ]]; then
        export "$key=$val"
      fi
    fi
  done < "$ROOT/backend/.env"
fi

echo "Starting backend (profile=test, port 8100)..."
cd "$ROOT/backend"
# Use the locally-cached Maven wrapper distribution (no internet required).
MVN_BIN="$HOME/.m2/wrapper/dists/apache-maven-3.10.2/029671b4cede4cdd1ecdf50317a87c5a891b68e78ab1d012b4086b815835387d/bin/mvn"
if [[ ! -x "$MVN_BIN" ]]; then
  echo "FATAL: cached Maven not found at $MVN_BIN" >&2
  exit 1
fi
exec "$MVN_BIN" -Prun spring-boot:run -Dspring-boot.run.profiles=test
