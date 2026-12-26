-- فكّة A03 (#82): wallet and ledger. Run with scripts/test-db.sh (self-contained helpers).
\set ON_ERROR_STOP 1
set client_min_messages = warning;
reset role;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;
create or replace function tests.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false); $$;
create or replace function tests.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
declare v_msg text;
begin
  begin execute p_sql;
  exception when others then
    v_msg := sqlerrm;
    if v_msg not like p_code || '%' then raise exception 'FAIL: expected "%" from [%], got "%"', p_code, p_sql, v_msg; end if;
    return;
  end;
  raise exception 'FAIL: expected "%" but [%] succeeded', p_code, p_sql;
end; $$;
create or replace function tests.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'FAIL: %', p_label; end if;
  raise notice 'ok - %', p_label;
end; $$;
grant execute on all functions in schema tests to anon, authenticated;
set client_min_messages = notice;

\set ua '''aaaaaaaa-0000-0000-0000-00000000000a'''
\set ub '''bbbbbbbb-0000-0000-0000-00000000000b'''
\set uc '''cccccccc-0000-0000-0000-00000000000c'''

insert into public.player_profiles(id, display_name, avatar) values
  (:ua, 'أ', '🦊'), (:ub, 'ب', '🐼'), (:uc, 'ج', '🐸');

-- Zero start: a missing wallet reads as zero and reading creates nothing ----------------------
set role authenticated;
select tests.login(null);
select tests.expect_error($$select public.get_wallet()$$, 'not_authenticated');
select tests.login(:ua);
select tests.ok((public.get_wallet() ->> 'balance')::int = 0 and jsonb_array_length(public.get_wallet() -> 'entries') = 0
                and public.get_wallet() -> 'next_cursor' = 'null'::jsonb, 'missing wallet reads as zero with empty history');
reset role;
select tests.ok((select count(*) from public.wallets) = 0, 'reading a missing wallet creates no row (no opening credit)');

-- Posting: sequence, balance_after, idempotency, conflicts -----------------------------------
select app_private.post_ledger_entry(:ua, 'match', 'r1:1', 80, '{"base":20,"win":10,"welcome":50}', 30, 'fakka-v1') is not null as x \gset
select tests.ok((select balance = 80 and last_seq = 1 from public.wallets where profile_id = :ua), 'first credit: balance 80, seq 1');
select tests.ok((select balance_after = 80 and seq = 1 and doubleable = 30 from public.wallet_ledger where profile_id = :ua), 'receipt records balance_after, seq and doubleable');
select app_private.post_ledger_entry(:ua, 'match', 'r1:1', 80, '{"base":20,"win":10,"welcome":50}', 30, 'fakka-v1') is not null as x \gset
select tests.ok((select count(*) = 1 and max(balance) = 80 from public.wallets w join public.wallet_ledger l using (profile_id) where w.profile_id = :ua),
                'same key and inputs returns the original receipt without a second credit');
select tests.expect_error($$select app_private.post_ledger_entry('aaaaaaaa-0000-0000-0000-00000000000a', 'match', 'r1:1', 90)$$, 'request_conflict');
select tests.expect_error($$select app_private.post_ledger_entry('aaaaaaaa-0000-0000-0000-00000000000a', 'match', 'r1:2', 0)$$, 'new row for relation');
select app_private.post_ledger_entry(:ua, 'ad', 'att-1', 20) is not null as x \gset
select app_private.post_ledger_entry(:ua, 'purchase', 'req-1', -75, '{}', 0, null, null, null, 'frame_1', 75) is not null as x \gset
select tests.ok((select balance = 25 and last_seq = 3 from public.wallets where profile_id = :ua), 'running balance 80 + 20 - 75 = 25');
select tests.ok((select balance_after from public.wallet_ledger where profile_id = :ua and seq = 3) = 25, 'balance_after follows each posting');

-- Floor: no negative balance, rollback leaves nothing -----------------------------------------
select tests.expect_error($$select app_private.post_ledger_entry('aaaaaaaa-0000-0000-0000-00000000000a', 'purchase', 'req-2', -26)$$, 'insufficient_balance');
select tests.ok((select balance = 25 and last_seq = 3 and (select count(*) from public.wallet_ledger where profile_id = :ua) = 3 from public.wallets where profile_id = :ua),
                'a rejected debit changes neither wallet nor ledger');
select app_private.post_ledger_entry(:ua, 'purchase', 'req-3', -25) is not null as x \gset
select tests.ok((select balance = 0 from public.wallets where profile_id = :ua), 'balance may reach exactly zero');
select tests.expect_error($$update public.wallets set balance = -1 where profile_id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$, 'wallet_immutable');
select tests.expect_error($$insert into public.wallets(profile_id, balance) values ('bbbbbbbb-0000-0000-0000-00000000000b', 5)$$, 'wallet_nonzero_start');

-- Append-only and unbypassable ----------------------------------------------------------------
select tests.expect_error($$update public.wallet_ledger set delta = 1000 where seq = 1$$, 'wallet_ledger_immutable');
select tests.expect_error($$delete from public.wallet_ledger$$, 'wallet_ledger_immutable');
select tests.expect_error($$truncate public.wallet_ledger$$, 'wallet_ledger_immutable');
select tests.expect_error($$delete from public.wallets$$, 'wallet_immutable');
select tests.expect_error($$update public.wallets set balance = 999 where profile_id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$, 'wallet_immutable');
-- A raw insert cannot choose its own seq or balance: the trigger assigns both.
insert into public.wallet_ledger(profile_id, seq, kind, key, delta, balance_after) values (:ub, 77, 'ad', 'raw', 20, 9999);
select tests.ok((select seq = 1 and balance_after = 20 from public.wallet_ledger where profile_id = :ub), 'raw insert gets server seq and balance_after');
select tests.expect_error($$insert into public.wallet_ledger(profile_id, seq, kind, key, delta, balance_after) values ('bbbbbbbb-0000-0000-0000-00000000000b', 1, 'ad', 'raw2', -21, 0)$$, 'insufficient_balance');
select tests.expect_error($$insert into public.wallet_ledger(profile_id, seq, kind, key, delta, balance_after) values ('bbbbbbbb-0000-0000-0000-00000000000b', 1, 'bogus', 'k', 1, 0)$$, 'new row for relation');

-- Reconciliation ------------------------------------------------------------------------------
select tests.ok(not exists (select 1 from app_private.reconcile_wallets()), 'reconciliation: wallets and running sums match the ledger');
alter table public.wallets disable trigger wallet_guard_row;
update public.wallets set balance = balance + 1 where profile_id = :ub;
select tests.ok((select count(*) from app_private.reconcile_wallets() where profile_id = :ub and problem = 'wallet_total') = 1, 'reconciliation detects a tampered balance');
update public.wallets set balance = balance - 1 where profile_id = :ub;
alter table public.wallets enable trigger wallet_guard_row;
select tests.ok(not exists (select 1 from app_private.reconcile_wallets()), 'reconciliation clean again');

-- Parent link (double) and doubled flag ------------------------------------------------------
select app_private.post_ledger_entry(:uc, 'match', 'r2:1', 30, '{"base":20,"win":10}', 30) is not null as x \gset
select receipt_id as rc from public.wallet_ledger where profile_id = :uc and seq = 1 \gset
select app_private.post_ledger_entry(:uc, 'ad', 'dbl-1', 30, '{"double":30}', 0, null, null, null, null, null, :'rc') is not null as x \gset

-- Owner-only reads and paging -----------------------------------------------------------------
do $$ begin for g in 1..7 loop perform app_private.post_ledger_entry('aaaaaaaa-0000-0000-0000-00000000000a', 'ad', 'p' || g, 5); end loop; end $$;
set role authenticated;
select tests.login(:ua);
select tests.ok(public.get_wallet() ->> 'balance' = '35', 'owner sees own balance');
select tests.ok(jsonb_array_length(public.get_wallet(null, 3) -> 'entries') = 3
                and (public.get_wallet(null, 3) -> 'entries' -> 0 ->> 'seq')::int = 11, 'first page is newest first');
select (public.get_wallet(null, 4) ->> 'next_cursor')::bigint as cur \gset
select tests.ok(:cur = 8, 'next cursor is the last seq on the page');
select tests.ok(jsonb_array_length(public.get_wallet(:cur, 4) -> 'entries') = 4
                and (public.get_wallet(:cur, 4) -> 'entries' -> 0 ->> 'seq')::int = 7, 'cursor is exclusive and continues without overlap');
select tests.ok(public.get_wallet(3, 50) -> 'next_cursor' = 'null'::jsonb and jsonb_array_length(public.get_wallet(3, 50) -> 'entries') = 2, 'last page has no cursor');
select tests.ok(jsonb_array_length(public.get_wallet(null, 500) -> 'entries') = 11 and jsonb_array_length(public.get_wallet(null, 0) -> 'entries') = 1, 'limit is clamped to 1..50');
select tests.expect_error($$select public.get_wallet(0)$$, 'invalid_request');
select tests.expect_error($$select public.get_wallet(-4)$$, 'invalid_request');
select tests.ok(not (public.get_wallet() -> 'entries' -> 0 ? 'key') and not (public.get_wallet() -> 'entries' -> 0 ? 'profile_id'), 'entries expose no source key or profile id');
reset role;
-- A newer entry lands between two page reads: older pages do not shift.
select app_private.post_ledger_entry(:ua, 'ad', 'late', 5) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select tests.ok((public.get_wallet(:cur, 4) -> 'entries' -> 0 ->> 'seq')::int = 7, 'a concurrent append does not shift older pages');
select tests.ok((public.get_wallet() -> 'entries' -> 0 ->> 'seq')::int = 12 and public.get_wallet() ->> 'balance' = '40', 'refresh shows the new entry');

-- Cross-user isolation ------------------------------------------------------------------------
select tests.login(:ub);
select tests.ok((public.get_wallet() ->> 'balance')::int = 20 and jsonb_array_length(public.get_wallet() -> 'entries') = 1, 'other user sees only their own wallet');
select tests.ok(jsonb_array_length(public.get_wallet(13, 50) -> 'entries') = 1, 'a cursor from another wallet leaks nothing (scoped to caller)');
select tests.login(:uc);
select tests.ok((public.get_wallet() -> 'entries' -> 0 ->> 'doubled') = 'false' and (public.get_wallet() -> 'entries' -> 1 ->> 'doubled') = 'true', 'doubled is derived from the linked credit');
select tests.expect_error($$select * from public.wallets$$, 'permission denied');
select tests.expect_error($$select * from public.wallet_ledger$$, 'permission denied');
select tests.expect_error($$insert into public.wallet_ledger(profile_id, kind, key, delta) values ('cccccccc-0000-0000-0000-00000000000c', 'ad', 'x', 100)$$, 'permission denied');
select tests.expect_error($$update public.wallets set balance = 1000000$$, 'permission denied');
select tests.expect_error($$select app_private.post_ledger_entry('cccccccc-0000-0000-0000-00000000000c', 'ad', 'x', 100)$$, 'permission denied');
select tests.expect_error($$select * from app_private.reconcile_wallets()$$, 'permission denied');
set role anon;
select tests.login(:ua);
select tests.expect_error($$select public.get_wallet()$$, 'permission denied');
select tests.expect_error($$select * from public.wallets$$, 'permission denied');
reset role;

-- Duplicate sources skipped by SQL must leave the running balance unchanged.
insert into public.wallet_ledger(profile_id, kind, key, delta)
values (:ua, 'match', 'r1:1', 80) on conflict do nothing;
select tests.ok(not exists(select 1 from app_private.reconcile_wallets()), 'ignored duplicate has no wallet effect');
select tests.expect_error(format('select app_private.post_ledger_entry(%L, ''ad'', ''wrong-owner'', 30, p_parent => %L)', :ua, :'rc'), 'invalid_request');
select tests.expect_error(format('select app_private.post_ledger_entry(%L, ''ad'', ''wrong-amount'', 20, p_parent => %L)', :uc, :'rc'), 'invalid_request');
select tests.expect_error(format('select app_private.post_ledger_entry(%L, ''ad'', ''second-double'', 30, p_parent => %L)', :uc, :'rc'), 'duplicate key');

-- Concurrency: parallel posts to one wallet serialise (checked by the shell harness below).
select tests.ok(not exists (select 1 from app_private.reconcile_wallets()), 'reconciliation clean after all scenarios');
select tests.ok(not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                             where n.nspname = 'public' and c.relname in ('wallets', 'wallet_ledger') and not c.relrowsecurity), 'RLS enabled on wallet tables');

select 'WALLET PASSED';
