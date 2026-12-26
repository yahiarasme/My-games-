-- فكّة A04 (#83): pure reward calculation. Self-contained; run with scripts/test-db.sh.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
reset role;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;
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

-- Compact "base/victory/welcome/doubleable/total/gameSlot/winSlot" for readable assertions.
create or replace function tests.rw(g int, w int, win boolean, wel boolean) returns text language sql as $$
  select concat_ws('/', base, victory, welcome, doubleable, total, game_slot_consumed::int, win_slot_consumed::int)
    from app_private.calc_match_reward(g, w, win, wel) $$;

-- Games 1 through 6 without a win (welcome already claimed)
select tests.ok(tests.rw(0, 0, false, false) = '20/0/0/20/20/1/0', 'game 1: 20');
select tests.ok(tests.rw(1, 0, false, false) = '15/0/0/15/15/1/0', 'game 2: 15');
select tests.ok(tests.rw(2, 0, false, false) = '10/0/0/10/10/1/0', 'game 3: 10');
select tests.ok(tests.rw(3, 0, false, false) = '10/0/0/10/10/1/0', 'game 4: 10');
select tests.ok(tests.rw(4, 0, false, false) = '5/0/0/5/5/1/0', 'game 5: 5');
select tests.ok(tests.rw(5, 0, false, false) = '0/0/0/0/0/0/0', 'game 6: 0, no slot consumed');
select tests.ok(tests.rw(40, 0, false, false) = '0/0/0/0/0/0/0', 'game 41: still 0');

-- Daily play maximum 60 + 30 = 90
select tests.ok((select sum(base) from generate_series(0, 9) g, lateral app_private.calc_match_reward(g, 0, false, false)) = 60, 'five paid games sum to 60 (later games add nothing)');
select tests.ok((select sum(victory) from generate_series(0, 9) g, lateral app_private.calc_match_reward(g, g, true, false)) = 30, 'three paid wins sum to 30');

-- Victory limit is independent of the game limit
select tests.ok(tests.rw(0, 0, true, false) = '20/10/0/30/30/1/1', 'win 1 on game 1: 30');
select tests.ok(tests.rw(1, 1, true, false) = '15/10/0/25/25/1/1', 'win 2 on game 2: 25');
select tests.ok(tests.rw(2, 2, true, false) = '10/10/0/20/20/1/1', 'win 3 on game 3: 20');
select tests.ok(tests.rw(3, 3, true, false) = '10/0/0/10/10/1/0', 'win 4 pays no victory bonus');
select tests.ok(tests.rw(5, 0, true, false) = '0/10/0/10/10/0/1', 'game 6 can still pay an unused win');
select tests.ok(tests.rw(9, 2, true, false) = '0/10/0/10/10/0/1', 'game 10 pays the third win');
select tests.ok(tests.rw(9, 3, true, false) = '0/0/0/0/0/0/0', 'game 10 with win limit reached pays nothing');
select tests.ok(tests.rw(0, 3, true, false) = '20/0/0/20/20/1/0', 'win limit used up on earlier days of play does not touch the game slot');
select tests.ok(tests.rw(2, 1, false, false) = '10/0/0/10/10/1/0', 'a non-win never pays or consumes a win slot');

-- Welcome bonus: once, outside limits, never doubled
select tests.ok(tests.rw(0, 0, true, true) = '20/10/50/30/80/1/1', 'first win with welcome: 80, doubleable 30');
select tests.ok(tests.rw(0, 0, false, true) = '20/0/50/20/70/1/0', 'first game without a win with welcome: 70');
select tests.ok(tests.rw(5, 3, false, true) = '0/0/50/0/50/0/0', 'welcome alone (game 6, no win slot) pays 50, doubleable 0');
select tests.ok(tests.rw(7, 3, true, true) = '0/0/50/0/50/0/0', 'welcome does not consume or change daily slots');
select tests.ok((select welcome from app_private.calc_match_reward(2, 0, true, false)) = 0, 'no welcome once claimed');

-- Doubling exclusions: doubleable is base + victory only
select tests.ok((select bool_and(doubleable = base + victory and total = doubleable + welcome)
                   from generate_series(0, 8) g, generate_series(0, 4) w, (values (true), (false)) a(win), (values (true), (false)) c(wel),
                        lateral app_private.calc_match_reward(g, w, win, wel)), 'doubleable = base + victory and total = doubleable + welcome for all combinations');
select tests.ok((select max(total) from generate_series(0, 8) g, generate_series(0, 4) w, lateral app_private.calc_match_reward(g, w, true, false)) = 30
                and (select max(total) from generate_series(0, 8) g, lateral app_private.calc_match_reward(g, 0, true, true)) = 80, 'worked examples: returning player max 30, first win 80, double adds 30 for 110');
-- rules.md: three matches with one win give a returning player 55
select tests.ok((select sum(total) from (select (app_private.calc_match_reward(0, 0, true, false)).total union all select (app_private.calc_match_reward(1, 1, false, false)).total
                                         union all select (app_private.calc_match_reward(2, 1, false, false)).total) s(total)) = 55, 'three matches with one win give 55');

-- Purity and validation
select tests.ok((select provolatile from pg_proc where proname = 'calc_match_reward') = 'i' and tests.rw(1, 1, true, false) = tests.rw(1, 1, true, false), 'function is immutable and repeatable');
select tests.expect_error($$select * from app_private.calc_match_reward(-1, 0, false, false)$$, 'invalid_request');
select tests.expect_error($$select * from app_private.calc_match_reward(0, -1, false, false)$$, 'invalid_request');
select tests.expect_error($$select * from app_private.calc_match_reward(null, 0, false, false)$$, 'invalid_request');
select tests.expect_error($$select * from app_private.calc_match_reward(0, 0, null, false)$$, 'invalid_request');
set role authenticated;
select tests.expect_error($$select * from app_private.calc_match_reward(0, 0, false, false)$$, 'permission denied');
reset role;

select 'MATCH REWARD PASSED';
