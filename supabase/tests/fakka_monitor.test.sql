-- Fakka monitor (alerts for wallet mismatch, stuck rewards, stopped delivery). Run with scripts/test-db.sh.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
reset role;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;
create or replace function tests.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false); $$;
create or replace function tests.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'FAIL: %', p_label; end if;
  raise notice 'ok - %', p_label;
end; $$;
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
grant execute on all functions in schema tests to anon, authenticated;
set client_min_messages = notice;

-- Everything below is rolled back so later suites on the same database are untouched.
begin;
\set adm '''a4000000-0000-0000-0000-0000000000a4'''
\set own '''a5000000-0000-0000-0000-0000000000a5'''
insert into public.player_profiles(id, display_name, avatar) values (:adm,'مشرف','🦊'),(:own,'مالك','🐼');
insert into app_private.admins(user_id, email) values (:adm, 'monitor-admin@example.com');
select app_private.post_ledger_entry(:own, 'ad', 'mon-fund', 40) is not null as x \gset

-- Clean system: no alerts, heartbeat recorded ---------------------------------------------------------
select tests.ok(app_private.run_fakka_health_check() = 0, 'clean system opens no alert');
select tests.ok((select last_run_at is not null from app_private.fakka_monitor), 'heartbeat recorded');

-- Access ----------------------------------------------------------------------------------------------
set role authenticated;
select tests.login(:own);
select tests.expect_error($$select public.admin_fakka_health()$$, 'admin_only');
select tests.expect_error($$select app_private.run_fakka_health_check()$$, 'permission denied');
select tests.login(:adm);
select tests.ok((public.admin_fakka_health()->>'monitor_stale')::boolean = false, 'admin sees a fresh monitor');
reset role;
set role anon;
select tests.expect_error($$select public.admin_fakka_health()$$, 'permission denied');
reset role;

-- Wallet mismatch opens one alert, repeats do not duplicate, clearing closes it ------------------------
alter table public.wallets disable trigger wallet_guard_row;
update public.wallets set balance = balance + 5 where profile_id = :own;
select tests.ok(app_private.run_fakka_health_check() = 1, 'tampered balance opens an alert');
select tests.ok(app_private.run_fakka_health_check() = 1, 'second run still one open alert');
select tests.ok((select count(*) from app_private.fakka_alerts where kind = 'wallet_mismatch' and resolved_at is null) = 1, 'no duplicate alert rows');
update public.wallets set balance = balance - 5 where profile_id = :own;
alter table public.wallets enable trigger wallet_guard_row;
select tests.ok(app_private.run_fakka_health_check() = 0, 'fixed balance clears the alert');
select tests.ok((select count(*) from app_private.fakka_alerts where kind = 'wallet_mismatch' and resolved_at is not null) = 1, 'alert kept as resolved history');

-- Delivery job stopped (stand-in cron schema, dispatch on) ---------------------------------------------
create schema cron;
create table cron.job(jobid int primary key, jobname text, active boolean);
create table cron.job_run_details(jobid int, status text, start_time timestamptz);
insert into cron.job values (1, 'fakka-match-delivery', true);
update app_private.match_rollout set dispatch = true;
select tests.ok(app_private.run_fakka_health_check() = 1, 'no successful run: delivery_stopped');
insert into cron.job_run_details values (1, 'succeeded', now() - interval '1 minute');
select tests.ok(app_private.run_fakka_health_check() = 0, 'recent success clears it');
update cron.job_run_details set start_time = now() - interval '9 minutes';
select tests.ok((select kind from app_private.fakka_findings()) = 'delivery_stopped', 'old success: delivery_stopped');
update cron.job_run_details set start_time = now();
update cron.job set active = false;
select tests.ok((select kind from app_private.fakka_findings()) = 'delivery_stopped', 'inactive job: delivery_stopped');
update cron.job set active = true;
update app_private.match_rollout set dispatch = false;
update cron.job_run_details set start_time = now() - interval '1 day';
select tests.ok(not exists (select from app_private.fakka_findings()), 'dispatch off: stopped job is not an alert');

-- Stuck reward: pending completion older than 10 minutes -----------------------------------------------
update app_private.match_rollout set dispatch = true;
update cron.job_run_details set start_time = now();
create or replace view app_private.pending_match_rewards as
  select null::uuid profile_id, null::uuid room_id, 0 session_number, now() - interval '20 minutes' completed_at,
         0::bigint rank, 'x' policy_version, null::uuid interval_id;
select tests.ok((select kind from app_private.fakka_findings()) = 'reward_stuck', 'old pending reward: reward_stuck');
reset role;
rollback;
select 'PASSED' as result;
