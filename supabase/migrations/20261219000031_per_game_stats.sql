-- Per-game statistics (owner request 2026-12-19). The by_game split now carries the same
-- match-level aggregates as the totals, per game: matches, wins, podiums, best and average
-- score. Still aggregates only: no match list, room id, opponent or per-game timing.
-- Scores are only comparable inside one game, which is why best/average live here.
-- Patched into app_private.profile_stats (the shared builder used by get_my_profile_stats and
-- get_room_player_profile) so both views stay in step.
do $migration$
declare
  original text := pg_get_functiondef('app_private.profile_stats(uuid)'::regprocedure);
  old_obj text := $o$jsonb_build_object('game_type', g.game_type, 'matches', g.matches, 'wins', g.wins)$o$;
  old_agg text := $o$count(*) filter (where m.rank = 1 and m.player_count > 1) as wins
    from public.player_match_results m where m.player_id = p_uid group by m.game_type$o$;
begin
  if strpos(original, old_obj) = 0 or strpos(original, old_agg) = 0 then
    raise exception 'Unexpected profile_stats format';
  end if;
  execute replace(replace(original, old_obj,
    $n$jsonb_build_object('game_type', g.game_type, 'matches', g.matches, 'wins', g.wins,
                                              'podiums', g.podiums, 'best_score', g.best_score,
                                              'avg_score', g.avg_score)$n$),
    old_agg,
    $n$count(*) filter (where m.rank = 1 and m.player_count > 1) as wins,
           count(*) filter (where m.rank <= 3 and m.player_count > 1) as podiums,
           coalesce(max(m.score), 0) as best_score,
           coalesce(round(avg(m.score)), 0)::bigint as avg_score
    from public.player_match_results m where m.player_id = p_uid group by m.game_type$n$);
end;
$migration$;
