#!/usr/bin/env bash
# Runs the database engine tests against a throwaway local PostgreSQL database.
# Usage: PGHOST=/tmp/pg PGPORT=54329 PGUSER=postgres scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# Pass --fakka to run just the economy suites.
DB="qeshta_test_$$"
psql -q -d postgres -c "create database $DB" >/dev/null
trap 'psql -q -d postgres -c "drop database if exists $DB with (force)" >/dev/null' EXIT

run() { psql -q -v ON_ERROR_STOP=1 -d "$DB" "$@"; }

run -f supabase/tests/local_stub.sql >/dev/null
for f in supabase/migrations/*.sql; do run -f "$f" >/dev/null; done

if [[ ${1:-} != --fakka ]]; then
echo "== engine tests"
run -f supabase/tests/engine.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== admin tests"
run -f supabase/tests/admin.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== change game"
run -f supabase/tests/change_game.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== fresh questions"
run -f supabase/tests/fresh_questions.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== final wager"
run -f supabase/tests/final_wager.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== closest final wager"
run -f supabase/tests/closest_wager.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== امشي مع الأغلبية"
run -f supabase/tests/majority.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== طلّع المشترك"
run -f supabase/tests/common.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== client errors"
run -f supabase/tests/client_errors.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== test bots"
run -f supabase/tests/test_bots.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

fi
echo "== wallet and ledger"
run -f supabase/tests/wallet.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
# 12 parallel credits (each key sent twice) and 4 parallel debits against one wallet: serialised, exactly once, never negative.
WP='eeeeeeee-0000-0000-0000-000000000001'
run -tA -c "insert into public.player_profiles(id, display_name, avatar) values ('$WP', 'محفظة', '🦊')" >/dev/null
for i in $(seq 1 12); do for a in 1 2; do
  run -tA -c "select app_private.post_ledger_entry('$WP', 'ad', 'par-$i', 10)" >/dev/null &
done; done
wait
for i in 1 2 3 4; do
  run -tA -c "select app_private.post_ledger_entry('$WP', 'purchase', 'spend-$i', -50)" >/dev/null 2>&1 &
done
wait
read -r WBAL WSEQ WCNT WREC <<<"$(run -tA -F' ' -c "select w.balance, w.last_seq, (select count(*) from public.wallet_ledger where profile_id = w.profile_id), (select count(*) from app_private.reconcile_wallets()) from public.wallets w where w.profile_id = '$WP';")"
echo "balance=$WBAL seq=$WSEQ entries=$WCNT mismatches=$WREC"
# 12 x 10 = 120 credited, at most two 50 debits fit before the floor: 20 left, 14 entries.
[[ "$WBAL" == 20 && "$WSEQ" == 14 && "$WCNT" == 14 && "$WREC" == 0 ]] || { echo 'FAIL: wallet concurrency'; exit 1; }
echo 'ok - parallel wallet writes applied once, balance never negative, ledger reconciles'

if [[ ${1:-} != --fakka ]]; then
echo "== host tools"
run -f supabase/tests/host_tools.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== delete account"
run -f supabase/tests/delete_account.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== room cleanup and API surface"
run -f supabase/tests/room_cleanup.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

fi
echo "== match reward calculation"
run -f supabase/tests/match_reward.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== daily limits (Africa/Cairo)"
run -f supabase/tests/daily_limits.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== match receipt (owner read)"
run -f supabase/tests/match_receipt.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== completed match delivery"
source scripts/test-completed-matches.sh

echo "== serialized reward grants"
source scripts/test-reward-grants.sh

source scripts/test-shop.sh

source scripts/test-stickers.sh

source scripts/test-ads.sh

echo "== room frames (#111)"
run -f supabase/tests/room_frames.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== lobby entrances"
run -f supabase/tests/entrances.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== victory celebrations"
run -f supabase/tests/celebrations.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'

echo "== titles"
run -f supabase/tests/titles.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
echo "== admin catalog (#106, #107)"
run -f supabase/tests/admin_catalog.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
echo "== Fakka monitor"
run -f supabase/tests/fakka_monitor.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
run -f supabase/tests/admin_gift.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
if [[ ${1:-} == --fakka ]]; then echo "ALL FAKKA TESTS PASSED"; exit 0; fi

echo "== concurrency: 20 players submit at once, each retrying twice"
uid() { printf '00000000-0000-0000-0000-%012d' "$1"; }
as_user() { printf "set role authenticated; select set_config('request.jwt.claim.sub','%s',false);" "$1"; }

CODE=$(run -tA -c "$(as_user "$(uid 1)") select public.create_room('مضيف','🦊')->>'code';" | tail -1)
ROOM=$(run -tA -c "select id from public.rooms where code='$CODE';")
for i in $(seq 2 20); do
  run -tA -c "$(as_user "$(uid "$i")") select public.join_room('$CODE','لاعب $i','🐼');" >/dev/null
done
run -tA -c "$(as_user "$(uid 1)") select public.update_room_settings('$ROOM','closest',1,60); select public.start_game('$ROOM');" >/dev/null
ROUND=$(run -tA -c "select id from public.rounds where room_id='$ROOM';")

for i in $(seq 1 20); do
  key=$(printf 'bbbbbbbb-0000-0000-0000-%012d' "$i")
  for attempt in 1 2; do
    run -tA -c "$(as_user "$(uid "$i")") select public.submit_answer('$ROUND','$((i * 7))','$key',1);" >/dev/null &
  done
done
wait

read -r SUBS SCORES PHASE <<<"$(run -tA -F' ' -c "select
  (select count(*) from public.submissions where round_id='$ROUND'),
  (select count(*) from public.round_scores where round_id='$ROUND'),
  (select phase from public.rooms where id='$ROOM');")"
echo "submissions=$SUBS scores=$SCORES phase=$PHASE"
[[ "$SUBS" == 20 && "$SCORES" == 20 && "$PHASE" == REVEAL ]] || { echo 'FAIL: concurrency'; exit 1; }
echo 'ok - each submission recorded once, scores finalised once, round revealed'
echo 'ALL DATABASE TESTS PASSED'
