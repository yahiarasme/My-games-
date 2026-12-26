-- فكّة A04 (#83): pure match reward calculation.
-- Spec: docs/economy/contracts.md "Day buckets and quotas" and rules.md. No tables, no writes,
-- no client RPC: #86 will call it under the wallet and usage locks from #85.
--
-- Inputs are the daily counters of slots already consumed (before this result), whether this
-- result is a rank-one finish, and whether the welcome bonus is still unclaimed. Values are the
-- approved V1 schedule and must not change here (rules.md).
--   games 1..5 pay 20/15/10/10/5, game 6+ pays 0
--   rank one pays 10 for the first three wins of the day, independent of the game slot
--   welcome 50 once per profile, outside daily limits, never doubled
--   doubleable = base + victory

create or replace function app_private.calc_match_reward(
  p_games_used integer, p_wins_used integer, p_is_win boolean, p_welcome_pending boolean)
returns table(base integer, victory integer, welcome integer, doubleable integer, total integer,
              game_slot_consumed boolean, win_slot_consumed boolean)
language plpgsql immutable parallel safe set search_path = '' as $$
declare
  g integer := p_games_used + 1;   -- 1-based position of this game in the day
  b integer;
  v integer;
  w integer;
begin
  if p_games_used is null or p_wins_used is null or p_is_win is null or p_welcome_pending is null
     or p_games_used < 0 or p_wins_used < 0 then
    raise exception 'invalid_request' using errcode = 'P0001';
  end if;
  b := case g when 1 then 20 when 2 then 15 when 3 then 10 when 4 then 10 when 5 then 5 else 0 end;
  v := case when p_is_win and p_wins_used < 3 then 10 else 0 end;
  w := case when p_welcome_pending then 50 else 0 end;
  return query select b, v, w, b + v, b + v + w, g <= 5, v > 0;
end;
$$;

revoke all on function app_private.calc_match_reward(integer, integer, boolean, boolean) from public, anon, authenticated;
