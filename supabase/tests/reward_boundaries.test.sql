-- فكّة A10 (#87): reward boundary fixtures through the real settlement path.
-- Reuses tests.event / tests.settle / tests.reconcile_grants from reward_grants.test.sql and the
-- pure calculation already covered in match_reward.test.sql and daily_limits.test.sql; this file
-- checks the boundaries end to end (decision rows, ledger receipts, counters) and adds no formula.
-- Sourced by scripts/test-reward-grants.sh after reward_outcomes.test.sql in the same database.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;

insert into public.player_profiles(id, display_name, avatar)
  select tests.profile(i), 'boundary', 'x' from generate_series(10, 40) i;

-- Settle one result per rank (1 = win, anything else = loss) at the given instants, oldest first.
-- Returns the totals actually paid, in order.
create function tests.play_at(p integer, stamps timestamptz[], ranks integer[]) returns integer[]
language plpgsql as $$
declare i integer; s integer; out integer[] := '{}';
begin
  for i in 1 .. array_length(ranks, 1) loop
    select coalesce(max(session_number), 0) + 1 into s from tests.events where profile_id = tests.profile(p);
    perform tests.event(p, s, stamps[i], ranks[i]);
    out := out || (tests.settle(p, s)).total;
  end loop;
  return out;
end $$;

-- Same, one minute apart starting at `start`.
create function tests.play(p integer, start timestamptz, ranks integer[]) returns integer[]
language sql as $$
  select tests.play_at(p, array(select start + (g - 1) * interval '1 minute' from generate_series(1, array_length(ranks, 1)) g), ranks)
$$;

-- A returning player: welcome already claimed on an earlier Cairo day.
create function tests.returning(p integer) returns void language plpgsql as $$
begin
  perform tests.ok(tests.play(p, '2025-12-30 12:00Z', array[2]) = array[70], 'setup: first ever game claims welcome');
end $$;

create function tests.usage(p integer, d date) returns text language sql as $$
  select games_used || '/' || wins_used from public.wallet_daily_usage where profile_id = tests.profile(p) and day = d
$$;
create function tests.receipts(p integer) returns bigint language sql as $$
  select count(*) from public.wallet_ledger where profile_id = tests.profile(p)
$$;

-- First game: win and loss -------------------------------------------------------------------------
select tests.ok(tests.play(10, '2026-02-01 12:00Z', array[1]) = array[80], 'first game win pays 80 (20 + 10 + 50 welcome)');
select tests.ok((select (base, victory, welcome, doubleable, total) = (20, 10, 50, 30, 80) and ledger_seq = 1
                   from app_private.match_reward_decisions where profile_id = tests.profile(10)), 'first win decision: welcome is outside doubleable');
select tests.ok((select (l.components, l.doubleable, l.delta, l.balance_after) = ('{"base":20,"win":10,"welcome":50}'::jsonb, 30::bigint, 80::bigint, 80::bigint)
                   from public.wallet_ledger l where l.profile_id = tests.profile(10)), 'first win receipt: doubleable 30 excludes the 50 welcome');
select tests.ok(tests.play(11, '2026-02-01 12:00Z', array[2]) = array[70], 'first game loss pays 70 (20 + 50 welcome)');
select tests.ok((select (base, victory, welcome, doubleable, total) = (20, 0, 50, 20, 70)
                   from app_private.match_reward_decisions where profile_id = tests.profile(11)), 'first loss decision: doubleable 20');
select tests.ok(tests.usage(10, '2026-02-01') = '1/1' and tests.usage(11, '2026-02-01') = '1/0', 'counters after one game: win consumes both slots, loss only the game slot');

-- Welcome eligibility: once per profile across days, never again ---------------------------------------
select tests.ok(tests.play(12, '2026-02-01 12:00Z', array[2, 2]) = array[70, 15], 'first day: welcome on game 1 only');
select tests.ok(tests.play(12, '2026-02-02 12:00Z', array[2]) = array[20], 'next day: no second welcome');
select tests.ok(tests.play(12, '2026-03-01 12:00Z', array[1]) = array[30], 'a later win pays no welcome either');
select tests.ok((select count(*) = 1 and sum(welcome) = 50 from app_private.match_reward_decisions where profile_id = tests.profile(12) and welcome > 0), 'exactly one welcome decision');
select tests.ok(not exists (select from public.wallet_ledger where profile_id = tests.profile(12) and seq > 1 and (components->>'welcome')::int > 0), 'no later receipt carries welcome');
select tests.ok((select bool_and(doubleable = delta - (components->>'welcome')::int) from public.wallet_ledger where profile_id = tests.profile(12)), 'doubleable is always total minus welcome');

-- Games 1 through 6 and beyond (all losses) -------------------------------------------------------------
select tests.returning(13);
select tests.ok(tests.play(13, '2026-02-01 12:00Z', array[2,2,2,2,2,2,2,2,2,2]) = array[20,15,10,10,5,0,0,0,0,0], 'losses: 20/15/10/10/5 then zero for game 6 and beyond');
select tests.ok(tests.usage(13, '2026-02-01') = '5/0', 'paid slots stop at 5 games, no win slot used');
select tests.ok((select count(*) = 10 and count(*) filter (where total = 0) = 5 and count(*) filter (where total = 0 and ledger_seq is null) = 5
                   from app_private.match_reward_decisions where profile_id = tests.profile(13) and day = '2026-02-01'), 'zero results leave a terminal decision with no ledger receipt');
select tests.ok(tests.receipts(13) = 6, 'ledger holds the welcome-day receipt plus five paid games only');
select tests.ok((select balance from public.wallets where profile_id = tests.profile(13)) = 70 + 60, 'balance 130 after a 60 loss-only day');

-- Third and fourth victories -------------------------------------------------------------------------------
select tests.returning(14);
select tests.ok(tests.play(14, '2026-02-01 12:00Z', array[1,1,1,1,1]) = array[30,25,20,10,5], 'wins 1-3 pay +10, win 4 and 5 pay base only');
select tests.ok(tests.usage(14, '2026-02-01') = '5/3', 'win counter stops at 3');
select tests.ok((select victory from app_private.match_reward_decisions where profile_id = tests.profile(14) and day = '2026-02-01' order by completed_at offset 2 limit 1) = 10
            and (select victory from app_private.match_reward_decisions where profile_id = tests.profile(14) and day = '2026-02-01' order by completed_at offset 3 limit 1) = 0, 'third win pays the bonus, fourth does not');

-- Sixth game with remaining win allowance, and without it ---------------------------------------------------
select tests.returning(15);
select tests.ok(tests.play(15, '2026-02-01 12:00Z', array[2,2,2,2,2,1]) = array[20,15,10,10,5,10], 'game 6 win pays the unused win bonus (base 0 + 10)');
select tests.ok(tests.usage(15, '2026-02-01') = '5/1', 'game 6 win consumes a win slot but no game slot');
select tests.ok((select (base, victory, doubleable) = (0, 10, 10) from app_private.match_reward_decisions where profile_id = tests.profile(15) and day = '2026-02-01' order by completed_at desc limit 1), 'game 6 decision: base 0, victory 10, doubleable 10');
select tests.returning(16);
select tests.ok(tests.play(16, '2026-02-01 12:00Z', array[1,1,1,2,2,1]) = array[30,25,20,10,5,0], 'game 6 win after three wins pays nothing');
select tests.ok(tests.usage(16, '2026-02-01') = '5/3', 'nothing consumed by a fully capped game 6');

-- Independent counters --------------------------------------------------------------------------------------------
select tests.returning(17);
select tests.ok(tests.play(17, '2026-02-01 12:00Z', array[2,2,2,1,1,1]) = array[20,15,10,20,15,10], 'late wins still pay: game 4 20, game 5 15, game 6 10');
select tests.ok(tests.usage(17, '2026-02-01') = '5/3', 'game and win counters advance independently');

-- Daily reward maximum -----------------------------------------------------------------------------------------------
select tests.returning(18);
select tests.ok((select sum(x) from unnest(tests.play(18, '2026-02-01 12:00Z', array[1,1,1,1,1,1,1,1,1,1,1,1])) x) = 90, 'twelve wins in a day pay exactly the 90 maximum');
select tests.returning(19);
select tests.ok(tests.play(19, '2026-02-01 12:00Z', array[2,2,2,2,2,1,1,1,1,1]) = array[20,15,10,10,5,10,10,10,0,0], 'five losses then wins reach 90, later wins pay 0');
select tests.ok(tests.play(20, '2026-02-01 12:00Z', array[1,1,1,1,1,1,1,1]) = array[80,25,20,10,5,0,0,0], 'new player maximum on day one is 90 + 50 welcome = 140');
select tests.ok((select balance from public.wallets where profile_id = tests.profile(20)) = 140, 'new player balance 140 after the maximum first day');
select tests.ok(tests.play(20, '2026-02-02 12:00Z', array[1,1,1,1,1,1]) = array[30,25,20,10,5,0], 'the maximum resets the next Cairo day (no second welcome)');

-- Zero-reward scenarios ----------------------------------------------------------------------------------------------------
select tests.returning(21);
select tests.play(21, '2026-02-01 12:00Z', array[2,2,2,2,2]);
select tests.ok((select (balance, last_seq) from public.wallets where profile_id = tests.profile(21)) = (130::bigint, 6::bigint)
            , 'setup: five paid games');
select tests.ok(tests.play(21, '2026-02-01 13:00Z', array[2]) = array[0], 'game 6 loss pays 0');
select tests.ok((select (balance, last_seq) from public.wallets where profile_id = tests.profile(21)) = (130::bigint, 6::bigint)
            and tests.usage(21, '2026-02-01') = '5/0', 'a zero result changes neither balance, ledger nor counters');
select tests.ok((tests.settle(21, 7)).total = 0 and tests.receipts(21) = 6, 'settling a zero decision again is a no-op');
select tests.ok((select count(*) from public.wallet_ledger where profile_id = tests.profile(21) and delta = 0) = 0, 'no zero-delta ledger entry exists');

-- Cairo midnight and DST through settlement ----------------------------------------------------------------------------
-- Winter (UTC+2): 21:59:59Z is 23:59:59 local, 22:00Z is the next day.
select tests.returning(22);
select tests.ok(tests.play_at(22, array['2026-01-10 21:59:58Z', '2026-01-10 21:59:59Z', '2026-01-10 22:00:00Z', '2026-01-10 22:00:01Z']::timestamptz[], array[2,2,2,2]) = array[20,15,20,15], 'winter: the reset falls exactly at 22:00Z');
select tests.ok(tests.usage(22, '2026-01-10') = '2/0' and tests.usage(22, '2026-01-11') = '2/0', 'winter buckets 10 and 11 hold two games each');
-- Summer (UTC+3): reset at 21:00Z.
select tests.returning(23);
select tests.ok(tests.play_at(23, array['2026-07-10 20:59:59Z', '2026-07-10 21:00:00Z']::timestamptz[], array[2,2]) = array[20,20], 'summer: the reset falls at 21:00Z');
-- DST start 2026-04-24: local midnight does not exist, the 23-hour day starts at 22:00Z on the 23rd.
select tests.returning(24);
select tests.ok(tests.play_at(24, array['2026-04-23 21:59:59Z', '2026-04-23 22:00:00Z', '2026-04-24 20:59:59Z', '2026-04-24 21:00:00Z']::timestamptz[], array[2,2,2,2]) = array[20,20,15,20],
                'DST start: 22:00Z opens 24 April, 21:00Z the next day');
select tests.ok((select array_agg(day order by completed_at) from app_private.match_reward_decisions where profile_id = tests.profile(24) and day >= '2026-04-01') = array['2026-04-23', '2026-04-24', '2026-04-24', '2026-04-25']::date[], 'DST start: days assigned 23, 24, 24, 25 April');
-- DST end 2026-10-29: 23:00-24:00 happens twice, the 25-hour day resets only at 22:00Z.
select tests.returning(25);
select tests.ok(tests.play_at(25, array['2026-10-29 20:30:00Z', '2026-10-29 21:30:00Z', '2026-10-29 21:59:59Z', '2026-10-29 22:00:00Z']::timestamptz[], array[2,2,2,2]) = array[20,15,10,20],
                'DST end: both 23:30 instants and 23:59:59 share the day, 22:00Z starts the next');
select tests.ok((select array_agg(day order by completed_at) from app_private.match_reward_decisions where profile_id = tests.profile(25) and day >= '2026-10-01') = array['2026-10-29', '2026-10-29', '2026-10-29', '2026-10-30']::date[], 'DST end: days assigned 29, 29, 29, 30 October');
-- The 25-hour day still pays only five games and three wins.
select tests.returning(26);
select tests.ok((select sum(x) from unnest(tests.play_at(26, array(select '2026-10-28 21:00:00Z'::timestamptz + g * interval '2 hours' from generate_series(0, 11) g), array[1,1,1,1,1,1,1,1,1,1,1,1])) x) = 90, 'a 25-hour day cannot exceed the 90 maximum');
select tests.ok((select count(*) from app_private.match_reward_decisions where profile_id = tests.profile(26) and day = '2026-10-29') = 12, 'all twelve results fall on 29 October');

-- Invalid inputs and edge cases -------------------------------------------------------------------------------------------------
select tests.returning(27);
select tests.event(27, 50, '2026-02-01 12:00Z', 1);
select tests.expect_error('select tests.settle(27, 51)', 'invalid_request');
select tests.expect_error('select app_private.settle_match_reward(tests.profile(27), tests.profile(98), 50)', 'invalid_request');
select tests.expect_error('select tests.settle(39, 1)', 'invalid_request');
update tests.events set policy_version = 'fakka-v2' where profile_id = tests.profile(27) and session_number = 50;
select tests.expect_error('select tests.settle(27, 50)', 'invalid_request');
update tests.events set policy_version = 'fakka-v1', interval_id = null where profile_id = tests.profile(27) and session_number = 50;
select tests.expect_error('select tests.settle(27, 50)', 'invalid_request');
update tests.events set interval_id = tests.profile(98), rank = null where profile_id = tests.profile(27) and session_number = 50;
select tests.expect_error('select tests.settle(27, 50)', 'invalid_request');
update tests.events set rank = 0 where profile_id = tests.profile(27) and session_number = 50;
select tests.expect_error('select tests.settle(27, 50)', '%rank_check%');
update tests.events set rank = 1, completed_at = 'infinity' where profile_id = tests.profile(27) and session_number = 50;
select tests.expect_error('select tests.settle(27, 50)', '');
select tests.ok(not exists (select from app_private.match_reward_decisions where profile_id = tests.profile(27) and session_number = 50)
            and tests.receipts(27) = 1 and not exists (select from public.wallet_daily_usage where profile_id = tests.profile(27) and day = '2026-02-01'),
                'rejected inputs leave no decision, receipt or counter');
-- Rank 2 and above all lose; rank 1 only wins. A tied rank 1 pays each player independently.
select tests.ok(tests.play(28, '2026-02-01 12:00Z', array[3]) = array[70] and tests.play(29, '2026-02-01 12:00Z', array[1]) = array[80]
            and tests.play(30, '2026-02-01 12:00Z', array[1]) = array[80], 'rank 3 pays like a loss; two rank-one players each get the win bonus');
-- Settling a late earlier-day event never changes a later day it does not belong to
select tests.returning(31);
select tests.play(31, '2026-02-05 12:00Z', array[2,2,2,2,2]);
select tests.event(31, 90, '2026-02-04 12:00Z', 1);
select tests.ok((tests.settle(31, 90)).total = 30 and tests.usage(31, '2026-02-04') = '1/1' and tests.usage(31, '2026-02-05') = '5/0', 'a delayed result takes its own day''s first slot, leaving a full later day untouched');

-- Whole-suite invariants over every fixture profile ---------------------------------------------------------------------------------
select tests.reconcile_grants();
select tests.ok((select bool_and(l.doubleable = (l.components->>'base')::int + (l.components->>'win')::int and l.delta = l.doubleable + (l.components->>'welcome')::int)
                   from public.wallet_ledger l where l.kind = 'match' and l.profile_id::text like 'a8500000-%'), 'every receipt: doubleable = base + win, total = doubleable + welcome');
select tests.ok((select max(day_total) <= 90 from (select profile_id, day, sum(total - welcome) day_total from app_private.match_reward_decisions group by profile_id, day) t), 'no profile ever earns more than 90 from play on one Cairo day');
select tests.ok((select count(*) filter (where welcome > 0) <= 1 from app_private.match_reward_decisions group by profile_id order by 1 desc limit 1), 'no profile has more than one welcome');
select 'REWARD BOUNDARIES PASSED';
