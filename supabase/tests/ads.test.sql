-- فكّة D06 (#113): rewarded ads. Run with scripts/test-db.sh after match_receipt.
\set ON_ERROR_STOP 1
reset role;
set client_min_messages = notice;
do $$
declare
  ua uuid := 'ad000000-0000-0000-0000-000000000001'; ub uuid := 'ad000000-0000-0000-0000-000000000002';
  a jsonb; b jsonb; r uuid; other uuid; v uuid; yesterday date;
begin
  insert into public.player_profiles(id, display_name, avatar) values (ua, 'أ', '🦊'), (ub, 'ب', '🐼');
  perform tests.login(ua);
  perform tests.ok(public.get_ads() = '{"enabled": false}', 'ads: off by default');
  perform tests.expect_error('select public.begin_ad(''direct'')', 'ads_disabled');
  begin update app_private.ad_rollout set enabled = true; raise exception 'FAIL: enabled without a provider';
  exception when check_violation then null; end;
  update app_private.ad_rollout set enabled = true, provider = 'test', confirm = 'callback';

  -- Direct, callback mode.
  a := public.begin_ad('direct'); v := (a ->> 'attempt_id')::uuid;
  perform tests.ok(a ->> 'amount' = '20' and a ->> 'status' = 'reserved', 'ads: direct reserves 20');
  perform tests.ok(public.begin_ad('direct') ->> 'attempt_id' = v::text, 'ads: asking again reuses the live attempt');
  perform tests.ok((public.get_ads() ->> 'remaining')::int = 4 and jsonb_array_length(public.get_ads() -> 'open') = 1, 'ads: reservation uses a slot and is listed');
  perform tests.expect_error(format('select public.confirm_ad(%L)', v), 'ad_unverified');
  perform tests.login(ub);
  perform tests.expect_error(format('select public.get_ad_attempt(%L)', v), 'invalid_request');
  perform tests.expect_error(format('select public.cancel_ad(%L)', v), 'invalid_request');
  perform tests.login(ua);
  perform tests.expect_error(format('select app_private.settle_ad(''other'', ''e1'', %L)', v), 'invalid_request');
  a := app_private.settle_ad('test', 'e1', v);
  perform tests.ok(a ->> 'status' = 'credited' and a ->> 'balance' = '20', 'ads: a verified event pays 20');
  perform app_private.settle_ad('test', 'e1', v); a := app_private.settle_ad('test', 'e1-again', v);
  perform tests.ok(a ->> 'balance' = '20', 'ads: replayed and second events pay nothing more');
  a := public.cancel_ad(v);
  perform tests.ok(a ->> 'status' = 'credited', 'ads: cancel after credit changes nothing');

  -- One event cannot pay two attempts, even across players.
  perform tests.login(ub);
  other := (public.begin_ad('direct') ->> 'attempt_id')::uuid;
  perform tests.expect_error(format('select app_private.settle_ad(''test'', ''e1'', %L)', other), 'request_conflict');
  perform tests.ok(public.get_ad_attempt(other) ->> 'status' = 'reserved', 'ads: a reused event leaves the other attempt alone');
  perform public.cancel_ad(other); perform public.cancel_ad(other);
  perform tests.ok((public.get_ads() ->> 'remaining')::int = 5, 'ads: cancel twice frees one slot once');
  a := app_private.settle_ad('test', 'e2', other);
  perform tests.ok(a ->> 'status' = 'canceled'
    and exists (select 1 from app_private.ad_proofs where event_id = 'e2' and outcome = 'late')
    and (public.get_ads() ->> 'remaining')::int = 5, 'ads: proof after release is kept but not paid');

  -- Double.
  perform tests.login(ua);
  r := (app_private.post_ledger_entry(ua, 'match', 'm1', 80, '{"base":20,"win":10,"welcome":50}', 30)).receipt_id;
  other := (app_private.post_ledger_entry(ua, 'match', 'm2', 5, '{"base":5}', 0)).receipt_id;
  perform tests.expect_error(format('select public.begin_ad(''double'', %L)', other), 'invalid_request');
  perform tests.expect_error('select public.begin_ad(''double'')', 'invalid_request');
  perform tests.expect_error(format('select public.begin_ad(''direct'', %L)', r), 'invalid_request');
  perform tests.expect_error('select public.begin_ad(''other'')', 'invalid_request');
  perform tests.login(ub);
  perform tests.expect_error(format('select public.begin_ad(''double'', %L)', r), 'invalid_request');
  perform tests.login(ua);
  a := public.begin_ad('double', r);
  perform tests.ok(a ->> 'amount' = '30', 'ads: double offers base plus win, never the welcome');
  a := app_private.settle_ad('test', 'e3', (a ->> 'attempt_id')::uuid);
  perform tests.ok(a ->> 'balance' = '135', 'ads: double pays the exact amount');
  perform tests.expect_error(format('select public.begin_ad(''double'', %L)', r), 'already_doubled');
  select receipt_id into other from public.wallet_ledger where profile_id = ua and kind = 'ad' order by seq limit 1;
  perform tests.expect_error(format('select public.begin_ad(''double'', %L)', other), 'invalid_request');

  -- Shared quota: 2 used, 3 left, sixth refused.
  for n in 1..3 loop
    a := public.begin_ad('direct'); perform app_private.settle_ad('test', 'q' || n, (a ->> 'attempt_id')::uuid);
  end loop;
  perform tests.ok((public.get_ads() ->> 'remaining')::int = 0, 'ads: direct and double share five slots');
  perform tests.expect_error('select public.begin_ad(''direct'')', 'ad_limit');

  -- Expiry releases the slot, and a late proof is not paid.
  perform tests.login(ub);
  v := (public.begin_ad('direct') ->> 'attempt_id')::uuid;
  update app_private.ad_attempts set expires_at = started_at where id = v;
  perform tests.ok(public.get_ad_attempt(v) ->> 'status' = 'expired' and (public.get_ads() ->> 'remaining')::int = 5,
    'ads: an expired attempt reads as expired and frees its slot');
  perform tests.ok(app_private.settle_ad('test', 'e4', v) ->> 'status' = 'expired', 'ads: proof after expiry is not paid');
  perform tests.ok((select ads_reserved from public.wallet_daily_usage where profile_id = ub) = 0, 'ads: expiry releases once');
  v := (public.begin_ad('direct') ->> 'attempt_id')::uuid;
  update app_private.ad_attempts set expires_at = started_at where id = v;
  a := public.begin_ad('direct');
  perform tests.ok(a ->> 'attempt_id' <> v::text
    and (select status from app_private.ad_attempts where id = v) = 'expired', 'ads: a new request replaces an expired attempt');
  v := (public.get_ads() -> 'open' -> 0 ->> 'attempt_id')::uuid;

  -- Reserved yesterday, verified after midnight: yesterday's bucket.
  yesterday := app_private.cairo_day(now()) - 1;
  insert into public.wallet_daily_usage(profile_id, day, ads_reserved) values (ub, yesterday, 1);
  update public.wallet_daily_usage set ads_reserved = 0 where profile_id = ub and day = yesterday + 1;
  update app_private.ad_attempts set day = yesterday where id = v;
  perform app_private.settle_ad('test', 'e5', v);
  perform tests.ok((select ads_used from public.wallet_daily_usage where profile_id = ub and day = yesterday) = 1
    and (public.get_ads() ->> 'remaining')::int = 5, 'ads: a callback after midnight counts on the reservation day');

  -- Browser-reported mode: a minimum watch time, one credit, and a watched ad survives switching off.
  update app_private.ad_rollout set confirm = 'client';
  v := (public.begin_ad('direct') ->> 'attempt_id')::uuid;
  perform tests.expect_error(format('select public.confirm_ad(%L)', v), 'ad_unverified');
  update app_private.ad_attempts set claimable_at = started_at where id = v;
  update app_private.ad_rollout set enabled = false;
  perform tests.ok(public.confirm_ad(v) ->> 'balance' = '40' and public.confirm_ad(v) ->> 'balance' = '40', 'ads: confirming twice pays once');
  perform tests.ok(not exists (select 1 from app_private.reconcile_ads() where profile_id in (ua, ub))
    and not exists (select 1 from app_private.reconcile_wallets() where profile_id in (ua, ub)), 'ads: counters, attempts and ledger reconcile');
end; $$;

-- Clients reach only the five RPCs.
do $$ begin
  perform tests.ok(not has_function_privilege('authenticated', 'app_private.settle_ad(text,text,uuid)', 'execute')
    and not has_table_privilege('authenticated', 'app_private.ad_attempts', 'select')
    and has_function_privilege('authenticated', 'public.begin_ad(text,uuid)', 'execute')
    and not has_function_privilege('anon', 'public.begin_ad(text,uuid)', 'execute'), 'ads: clients cannot settle or read attempts');
end; $$;
select tests.login('ad000000-0000-0000-0000-000000000001');
set role authenticated;
select public.get_ads();
reset role;
select 'ADS TESTS PASSED';
