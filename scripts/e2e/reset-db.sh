#!/usr/bin/env bash
# Recreates the e2e database from the migrations, with one test admin.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="${E2E_DB:-qeshta_e2e}"
dropdb --force --if-exists "$DB" && createdb "$DB"
psql -q -d "$DB" -f supabase/tests/local_stub.sql >/dev/null 2>&1
for f in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" >/dev/null; done
psql -q -d "$DB" -c "insert into app_private.admins (user_id, email) values ('aaaaaaaa-0000-4000-8000-000000000001','admin@qeshta.test')"
