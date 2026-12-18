-- Own-profile stats: aggregates only. The client never receives the match list,
-- room ids or other players; it learns just how many matches it has played and
-- the totals that stats and badges are built from.
-- A "win" needs at least one opponent, so a solo room can never count as a win.
create function public.get_my_profile_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_uid();
  totals jsonb;
  streak int;
  games jsonb;
begin
  select jsonb_build_object(
    'matches', count(*),
    'wins', count(*) filter (where m.rank = 1 and m.player_count > 1),
    'podiums', count(*) filter (where m.rank <= 3 and m.player_count > 1),
    'best_score', coalesce(max(m.score), 0),
    'total_score', coalesce(sum(m.score), 0),
    'biggest_room', coalesce(max(m.player_count), 0),
    'last_played_at', max(m.completed_at)
  ) into totals
  from public.player_match_results m where m.player_id = uid;

  with ordered as (
    select (m.rank = 1 and m.player_count > 1) as won,
           row_number() over (order by m.completed_at, m.room_id, m.session_number) as rn
    from public.player_match_results m where m.player_id = uid
  ), islands as (
    select won, rn - row_number() over (partition by won order by rn) as grp from ordered
  )
  select coalesce(max(n), 0) into streak
  from (select count(*)::int as n from islands where won group by grp) s;

  select coalesce(jsonb_agg(jsonb_build_object('game_type', g.game_type, 'matches', g.matches, 'wins', g.wins)
                            order by g.matches desc, g.game_type), '[]'::jsonb) into games
  from (
    select m.game_type, count(*) as matches,
           count(*) filter (where m.rank = 1 and m.player_count > 1) as wins
    from public.player_match_results m where m.player_id = uid group by m.game_type
  ) g;

  return totals || jsonb_build_object('best_win_streak', streak, 'by_game', games);
end;
$$;

revoke all on function public.get_my_profile_stats() from public, anon;
grant execute on function public.get_my_profile_stats() to authenticated;
