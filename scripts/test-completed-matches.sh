# Sourced before the A06 suite substitutes synthetic events. Keep game fixtures,
# fault injection and test switches in a separate disposable database.
(
  original=$DB
  DB=${DB}_matches
  createdb -T "$original" "$DB"
  trap 'dropdb --force "$DB"' EXIT
  run -f supabase/tests/completed_matches.test.sql >/dev/null

  # No worker may pass the wallet until all six are delivering the same key.
  run >/dev/null <<'SQL' &
begin;
lock public.wallets in access exclusive mode;
set local statement_timeout='15s';
do $$
begin
  while (select count(distinct pid) from pg_locks
         where relation='public.wallets'::regclass and not granted
           and database=(select oid from pg_database where datname=current_database())) < 6
  loop perform pg_sleep(0.01); end loop;
end $$;
commit;
SQL
  gate=$!
  until [[ $(run -Atc "select exists(select from pg_locks where pid<>pg_backend_pid()
      and database=(select oid from pg_database where datname=current_database())
      and relation='public.wallets'::regclass and mode='AccessExclusiveLock' and granted)") == t ]]; do
    kill -0 "$gate" || exit 1
    sleep 0.02
  done
  workers=()
  for i in {1..6}; do
    run -c 'call app_private.deliver_match_rewards()' &
    workers+=("$!")
  done
  wait "$gate"
  for worker in "${workers[@]}"; do wait "$worker"; done
  run -f supabase/tests/completed_delivery.test.sql >/dev/null
)
