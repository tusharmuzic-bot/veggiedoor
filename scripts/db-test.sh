#!/usr/bin/env bash
# Run SQL regression tests against the current Supabase database.
# Requires PG* env vars (PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE) or
# DATABASE_URL. Fails fast on the first assertion.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PSQL=(psql -v ON_ERROR_STOP=1 -X -q)
if [[ -n "${DATABASE_URL:-}" && -z "${PGHOST:-}" ]]; then
  PSQL+=("$DATABASE_URL")
fi

echo "▶ has_role scoping"
"${PSQL[@]}" -f db/tests/has_role.test.sql

echo "▶ policy regression"
"${PSQL[@]}" -f db/tests/policy-regression.sql

echo "✓ db regression suite passed"