-- فكّة A07 (#84): Africa/Cairo day buckets and remaining counters. Self-contained; run with scripts/test-db.sh.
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

-- Local-time helper: a timestamp as Cairo wall-clock text for readable assertions.
create or replace function tests.cairo(p timestamptz) returns text language sql as $$
  select to_char(p at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI:SS') $$;
set timezone = 'UTC';

-- Ordinary winter day (UTC+2) -------------------------------------------------------------------
select tests.ok(app_private.cairo_day('2026-01-10 21:59:59+00') = '2026-01-10', 'winter 23:59:59 local is still the 10th');
select tests.ok(app_private.cairo_day('2026-01-10 22:00:00+00') = '2026-01-11', 'winter midnight local starts the 11th');
select tests.ok(app_private.cairo_next_reset('2026-01-10 12:00:00+00') = '2026-01-10 22:00:00+00', 'winter reset is 22:00 UTC (00:00 Cairo)');
select tests.ok(app_private.cairo_next_reset('2026-01-10 22:00:00+00') = '2026-01-11 22:00:00+00', 'an event exactly at reset belongs to the new day');

-- Summer (UTC+3) -------------------------------------------------------------------------------------
select tests.ok(app_private.cairo_day('2026-07-10 20:59:59+00') = '2026-07-10' and app_private.cairo_day('2026-07-10 21:00:00+00') = '2026-07-11', 'summer boundary is 21:00 UTC');
select tests.ok(app_private.cairo_next_reset('2026-07-10 05:00:00+00') = '2026-07-10 21:00:00+00', 'summer reset is 21:00 UTC (00:00 Cairo)');
-- The server session timezone must not matter.
set timezone = 'America/Los_Angeles';
select tests.ok(app_private.cairo_day('2026-07-10 21:00:00+00') = '2026-07-11' and app_private.cairo_next_reset('2026-07-10 05:00:00+00') = '2026-07-10 21:00:00+00', 'session timezone does not change buckets');
set timezone = 'UTC';

-- DST start: Fri 2026-04-24 00:00 -> 01:00 (local midnight is skipped, the day is 23 hours) -----
select tests.ok(app_private.cairo_day('2026-04-23 21:59:59+00') = '2026-04-23', 'before the jump: still 23 April');
select tests.ok(app_private.cairo_day('2026-04-23 22:00:00+00') = '2026-04-24', 'first instant after the jump (01:00 local) is 24 April');
select tests.ok(tests.cairo('2026-04-23 22:00:00+00') = '2026-04-24 01:00:00', 'that instant reads 01:00 on the wall clock');
select tests.ok(app_private.cairo_day_start('2026-04-24') = '2026-04-23 22:00:00+00', 'start of the skipped-midnight day is its first existing instant');
select tests.ok(app_private.cairo_next_reset('2026-04-24 10:00:00+00') = '2026-04-24 21:00:00+00', 'reset after the 23 hour day');
select tests.ok(app_private.cairo_next_reset('2026-04-24 10:00:00+00') - app_private.cairo_day_start('2026-04-24') = interval '23 hours', 'the spring-forward day is 23 hours long, not 24');
select tests.ok(app_private.cairo_day('2026-04-24 20:59:59+00') = '2026-04-24' and app_private.cairo_day('2026-04-24 21:00:00+00') = '2026-04-25', 'DST-start day ends at 21:00 UTC');

-- DST end: Thu 2026-10-29 24:00 -> 23:00 (23:00-24:00 repeats, the day is 25 hours) ----------------
select tests.ok(app_private.cairo_next_reset('2026-10-28 22:00:00+00') - app_private.cairo_day_start('2026-10-29') = interval '25 hours', 'the fall-back day is 25 hours long');
select tests.ok(app_private.cairo_day('2026-10-29 20:30:00+00') = '2026-10-29' and tests.cairo('2026-10-29 20:30:00+00') = '2026-10-29 23:30:00', 'first 23:30 (summer time) is 29 October');
select tests.ok(app_private.cairo_day('2026-10-29 21:30:00+00') = '2026-10-29' and tests.cairo('2026-10-29 21:30:00+00') = '2026-10-29 23:30:00', 'repeated 23:30 (winter time) is still 29 October');
select tests.ok(app_private.cairo_day('2026-10-29 21:59:59+00') = '2026-10-29' and app_private.cairo_day('2026-10-29 22:00:00+00') = '2026-10-30', 'the repeated hour does not reset early; reset is 22:00 UTC');
select tests.ok(app_private.cairo_next_reset('2026-10-29 20:30:00+00') = '2026-10-29 22:00:00+00', 'reset instant for the fall-back day');
-- Every day of the year has exactly one bucket and consecutive resets (no gap, no overlap).
select tests.ok((select count(*) = 365 and bool_and(app_private.cairo_next_reset(app_private.cairo_day_start(d::date)) = app_private.cairo_day_start(d::date + 1)
                                                      and app_private.cairo_day(app_private.cairo_day_start(d::date)) = d::date
                                                      and app_private.cairo_day(app_private.cairo_day_start(d::date + 1) - interval '1 microsecond') = d::date)
                   from generate_series('2026-01-01'::date, '2026-12-31', interval '1 day') d), 'all 365 days of 2026 tile the timeline exactly, including DST days');

-- Counters ---------------------------------------------------------------------------------------------
\set ua '''dddd0001-0000-0000-0000-00000000000a'''
\set ub '''dddd0001-0000-0000-0000-00000000000b'''
insert into public.player_profiles(id, display_name, avatar) values (:ua, 'أ', '🦊'), (:ub, 'ب', '🐼');

select tests.ok(app_private.daily_limits(:ua, '2026-06-10 12:00:00+00') = jsonb_build_object(
  'day', '2026-06-10', 'reset_at', '2026-06-10 21:00:00+00'::timestamptz, 'is_current', false,
  'games', '{"used":0,"limit":5,"remaining":5}'::jsonb, 'wins', '{"used":0,"limit":3,"remaining":3}'::jsonb,
  'ads', '{"used":0,"reserved":0,"limit":5,"remaining":5}'::jsonb), 'missing usage row reads as full limits');
select tests.ok(not exists (select 1 from public.wallet_daily_usage), 'reading limits creates no row');

insert into public.wallet_daily_usage(profile_id, day, games_used, wins_used, ads_used, ads_reserved) values
  (:ua, '2026-06-10', 5, 3, 3, 1), (:ua, '2026-06-11', 1, 0, 0, 0);
select tests.ok((app_private.daily_limits(:ua, '2026-06-10 20:59:59+00') -> 'games' ->> 'remaining') = '0'
            and (app_private.daily_limits(:ua, '2026-06-10 20:59:59+00') -> 'wins' ->> 'remaining') = '0'
            and (app_private.daily_limits(:ua, '2026-06-10 20:59:59+00') -> 'ads' ->> 'remaining') = '1', 'remaining counters: games 0, wins 0, ads 5-3-1=1');
-- Midnight reset: one second later the counters are the next day's.
select tests.ok((app_private.daily_limits(:ua, '2026-06-10 21:00:00+00') -> 'games' ->> 'remaining') = '4'
            and (app_private.daily_limits(:ua, '2026-06-10 21:00:00+00') ->> 'day') = '2026-06-11'
            and (app_private.daily_limits(:ua, '2026-06-10 21:00:00+00') -> 'ads' ->> 'remaining') = '5', 'midnight reset selects the new day row (games 4 left, all 5 ads)');
-- Delayed event: committed after midnight but stamped before it reads the ORIGINAL day.
select tests.ok((app_private.daily_limits(:ua, '2026-06-10 20:59:00+00') -> 'games' ->> 'remaining') = '0', 'a delayed earlier event still sees its original day counters');
select tests.ok((app_private.daily_limits(:ua, '2026-06-10 20:59:00+00') ->> 'reset_at')::timestamptz = '2026-06-10 21:00:00+00', 'reset_at of a past bucket is that bucket''s own reset');
-- Usage isolation between profiles
select tests.ok((app_private.daily_limits(:ub, '2026-06-10 12:00:00+00') -> 'games' ->> 'remaining') = '5', 'other profile unaffected');
-- Limits are enforced in storage
select tests.expect_error($$insert into public.wallet_daily_usage(profile_id, day, games_used) values ('dddd0001-0000-0000-0000-00000000000b', '2026-06-10', 6)$$, 'new row for relation');
select tests.expect_error($$insert into public.wallet_daily_usage(profile_id, day, wins_used) values ('dddd0001-0000-0000-0000-00000000000b', '2026-06-10', 4)$$, 'new row for relation');
select tests.expect_error($$insert into public.wallet_daily_usage(profile_id, day, ads_used, ads_reserved) values ('dddd0001-0000-0000-0000-00000000000b', '2026-06-10', 3, 3)$$, 'new row for relation');
-- Transaction spanning the reset: the bucket follows the stored event time, not the commit time
select tests.ok((app_private.daily_limits(:ua, '2026-06-10 20:59:59.999+00') ->> 'day') = '2026-06-10'
            and (app_private.daily_limits(:ua, '2026-06-10 21:00:00.001+00') ->> 'day') = '2026-06-11', 'a result stamped before midnight and committed after keeps the earlier day');

-- Cross-DST: the same profile, DST-start day, still one bucket per local date
insert into public.wallet_daily_usage(profile_id, day, games_used) values (:ub, '2026-04-24', 2);
select tests.ok((app_private.daily_limits(:ub, '2026-04-23 22:00:00+00') -> 'games' ->> 'used') = '2' and (app_private.daily_limits(:ub, '2026-04-24 20:59:59+00') -> 'games' ->> 'used') = '2'
            and (app_private.daily_limits(:ub, '2026-04-23 21:59:59+00') -> 'games' ->> 'used') = '0', 'DST-start day is one bucket from 01:00 to its reset');

-- Access ---------------------------------------------------------------------------------------------------
set role authenticated;
select tests.login(null);
select tests.expect_error($$select public.get_daily_limits()$$, 'not_authenticated');
select tests.login(:ub);
select tests.ok((public.get_daily_limits() -> 'games' ->> 'remaining') = '5' and (public.get_daily_limits() ->> 'is_current') = 'true', 'owner reads today (server time) and sees only own counters');
select tests.expect_error($$select * from public.wallet_daily_usage$$, 'permission denied');
select tests.expect_error($$update public.wallet_daily_usage set games_used = 0$$, 'permission denied');
select tests.expect_error($$insert into public.wallet_daily_usage(profile_id, day) values ('dddd0001-0000-0000-0000-00000000000b', '2030-01-01')$$, 'permission denied');
select tests.expect_error($$select app_private.daily_limits('dddd0001-0000-0000-0000-00000000000b')$$, 'permission denied');
select tests.expect_error($$select app_private.cairo_day(now())$$, 'permission denied');
set role anon;
select tests.expect_error($$select public.get_daily_limits()$$, 'permission denied');
reset role;

select 'DAILY LIMITS PASSED';
