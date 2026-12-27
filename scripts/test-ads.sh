# Sourced by scripts/test-db.sh: rewarded ads plus concurrent begin, settle and cancel (needs $DB and run()).
echo "== rewarded ads (#113)"
run -f supabase/tests/ads.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
AP='ad000000-0000-0000-0000-0000000000a1'
run -tA -c "insert into public.player_profiles(id, display_name, avatar) values ('$AP','متفرج','🦊');
            update app_private.ad_rollout set enabled = true, provider = 'test', confirm = 'callback';" >/dev/null
for r in 1 2 3 4 5 6 7 8; do
  run -tA -c "select app_private.post_ledger_entry('$AP','match','ad-m$r',20,'{\"base\":20}',20)" >/dev/null
done
as_ad() { run -tA -c "set role authenticated; select set_config('request.jwt.claim.sub','$AP',false); $1" >/dev/null 2>&1; }
# 8 receipts plus direct, each asked for twice at once: exactly five slots reserved.
for r in 1 2 3 4 5 6 7 8; do for t in 1 2; do
  as_ad "select public.begin_ad('double','$(run -tA -c "select receipt_id from public.wallet_ledger where profile_id='$AP' and key='ad-m$r'")');" &
done; done
as_ad "select public.begin_ad('direct');" & as_ad "select public.begin_ad('direct');" &
wait
RES=$(run -tA -c "select ads_reserved from public.wallet_daily_usage where profile_id='$AP'")
# Every attempt gets two different proofs and a cancel in parallel: each ends once, paid or released.
for id in $(run -tA -c "select id from app_private.ad_attempts where profile_id='$AP'"); do
  for e in a b; do run -tA -c "select app_private.settle_ad('test','$id-$e','$id')" >/dev/null & done
  as_ad "select public.cancel_ad('$id');" &
done
wait
read -r LIVE BAD <<<"$(run -tA -F' ' -c "select (select count(*) from app_private.ad_attempts where profile_id='$AP' and status='reserved'),
  (select count(*) from app_private.reconcile_ads() where profile_id='$AP') + (select count(*) from app_private.reconcile_wallets() where profile_id='$AP')")"
run -tA -c "update app_private.ad_rollout set enabled = false" >/dev/null
echo "reserved=$RES live=$LIVE mismatches=$BAD"
[[ "$RES" == 5 && "$LIVE" == 0 && "$BAD" == 0 ]] || { echo 'FAIL: ads concurrency'; exit 1; }
echo 'ok - parallel ads never pass five slots, each attempt ends once, ledger and counters reconcile'
