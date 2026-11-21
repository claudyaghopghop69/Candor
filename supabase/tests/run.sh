#!/usr/bin/env bash
# Applies the migration to a throwaway local Postgres DB and runs the RLS checks.
# Usage: PGHOST=localhost PGPORT=5432 PGUSER=postgres bash supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=candor_test_$$
createdb "$DB"
trap 'dropdb "$DB"' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/auth_stub.sql -f migrations/0001_init.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/rls_test.sql
