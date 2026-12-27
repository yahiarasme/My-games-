-- فكّة D01 (#93): get_match_reward. Run with scripts/test-db.sh.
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

\set ua '''a0000000-0000-0000-0000-0000000000d1'''
\set ub '''b0000000-0000-0000-0000-0000000000d2'''
\set uc '''c0000000-0000-0000-0000-0000000000d3'''
\set ud '''d0000000-0000-0000-0000-0000000000d4'''
\set room '''99999999-0000-0000-0000-0000000000d1'''
insert into public.player_profiles(id, display_name, avatar) values (:ua,'أ','🦊'),(:ub,'ب','🐼'),(:uc,'ج','🐸'),(:ud,'د','🐯');
insert into public.player_match_results(player_id, room_id, session_number, game_type, score, rank, player_count, completed_at)
  select p::uuid, :room::uuid, 1, 'closest', 10, 1, 4, '2026-03-10 10:00:00Z'::timestamptz from (values (:ua),(:ub),(:uc)) v(p);
insert into app_private.match_participation(profile_id, room_id, session_number, completed_at, rank, policy_version, interval_id, bot_free, human, submitted)
  values (:ua, :room, 1, '2026-03-10 10:00:00Z', 1, 'fakka-v1', gen_random_uuid(), true, true, true),
         (:ub, :room, 1, '2026-03-10 10:00:00Z', 1, 'fakka-v1', gen_random_uuid(), false, true, true);
-- :uc has a result but no frozen facts (earning was off); :ud has no result.

set role authenticated;
select tests.login(null);
select tests.expect_error($$select public.get_match_reward('99999999-0000-0000-0000-0000000000d1')$$, 'not_authenticated');
select tests.login(:ua);
select tests.expect_error($$select public.get_match_reward(null)$$, 'invalid_request');
select tests.ok(public.get_match_reward(:room) ->> 'state' = 'pending', 'eligible and unsettled reads pending');
select tests.login(:ub);
select tests.ok(public.get_match_reward(:room) ->> 'state' = 'ineligible', 'a bot in the session reads ineligible, never pending');
select tests.login(:uc);
select tests.ok(public.get_match_reward(:room) ->> 'state' = 'ineligible', 'a result without frozen facts reads ineligible');
select tests.login(:ud);
select tests.ok(public.get_match_reward(:room) ->> 'state' = 'none', 'no result in the room reads none');
select tests.ok(public.get_match_reward(gen_random_uuid()) ->> 'state' = 'none', 'unknown room reads none');
reset role;

-- Settled: confirmed amounts and the original receipt --------------------------------------
select app_private.settle_match_reward(:ua, :room, 1) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select public.get_match_reward(:room) as r \gset
select tests.ok(:'r'::jsonb ->> 'state' = 'settled' and (:'r'::jsonb ->> 'total')::int = 80 and (:'r'::jsonb ->> 'welcome')::int = 50
                and (:'r'::jsonb ->> 'base')::int = 20 and (:'r'::jsonb ->> 'victory')::int = 10 and (:'r'::jsonb ->> 'doubleable')::int = 30
                and (:'r'::jsonb ->> 'balance_after')::int = 80, 'settled: 20 + 10 + 50 welcome = 80, balance after 80');
select tests.ok(not (:'r'::jsonb ? 'profile_id') and not (:'r'::jsonb ? 'key'), 'no identifiers beyond the receipt id');
select tests.login(:ub);
select tests.ok(public.get_match_reward(:room) ->> 'state' = 'ineligible', 'another player still sees only their own state');
select tests.expect_error($$select * from app_private.match_reward_decisions$$, 'permission denied');
set role anon;
select tests.expect_error($$select public.get_match_reward('99999999-0000-0000-0000-0000000000d1')$$, 'permission denied');
reset role;
select tests.ok(not exists (select 1 from app_private.reconcile_wallets() where profile_id = :ua), 'reading credited nothing');
-- Leave nothing behind: later suites assert there are no pre-launch participation rows.
alter table app_private.match_reward_decisions disable trigger match_decisions_immutable;
alter table app_private.match_participation disable trigger participation_immutable;
delete from app_private.match_reward_decisions where room_id = :room;
delete from app_private.match_participation where room_id = :room;
delete from public.player_match_results where room_id = :room;
alter table app_private.match_reward_decisions enable trigger match_decisions_immutable;
alter table app_private.match_participation enable trigger participation_immutable;
select 'MATCH RECEIPT TESTS PASSED' as result;
