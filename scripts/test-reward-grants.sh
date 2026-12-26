#!/usr/bin/env bash
# Sourced by test-db.sh in its disposable database after the wallet suite.
run -f supabase/tests/reward_grants.test.sql >/dev/null

# Hold the wallet table until every independent backend is waiting on it.
# Fail on any missing connection, statement error or timeout.
grant_race() (
  local profile=$1 clients=$2 fixed_session=${3:-} gate worker
  local -a workers=()
  local tmp
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  run >/dev/null <<SQL &
begin;
lock public.wallets in access exclusive mode;
\! touch "$tmp/ready"
set local statement_timeout = '15s';
do \$\$
begin
  while (select count(distinct pid) from pg_locks
         where relation='public.wallets'::regclass and not granted
           and database=(select oid from pg_database where datname=current_database())) < $clients
  loop perform pg_sleep(0.01); end loop;
end \$\$;
commit;
SQL
  gate=$!
  until [[ -f "$tmp/ready" ]]; do kill -0 "$gate" || exit 1; sleep 0.01; done
  for ((i=1; i<=clients; i++)); do
    run -Atc "select tests.settle($profile,${fixed_session:-$i})" >"$tmp/result-$i" &
    workers+=("$!")
  done
  wait "$gate"
  for worker in "${workers[@]}"; do wait "$worker"; done
  run -c "select tests.reconcile_grants()" >/dev/null
  if [[ -n $fixed_session ]]; then
    [[ $(sort -u "$tmp"/result-* | wc -l) == 1 ]] || exit 1
  else
    # Prove the concurrent wave consumed all eight paid slots before catch-up.
    run -c "select tests.ok((select last_seq=8 from public.wallets
             where profile_id=tests.profile($profile)), 'eight concurrent receipts')" >/dev/null
    for ((i=1; i<=clients; i++)); do
      [[ -s "$tmp/result-$i" ]] || exit 1
    done
    # A worker may have settled an earlier pending key. Revisit in fresh transactions.
    for ((i=1; i<=clients; i++)); do
      run -Atc "select tests.settle($profile,$i)" >/dev/null
    done
  fi
  run -c "select tests.reconcile_grants()" >/dev/null
  echo "ok - $clients concurrent connections, profile $profile, session ${fixed_session:-distinct}"
)

grant_race 1 24 1
grant_race 2 20
grant_race 2 24 20
grant_race 3 8
run -f supabase/tests/reward_outcomes.test.sql >/dev/null
run -f supabase/tests/reward_boundaries.test.sql >/dev/null
