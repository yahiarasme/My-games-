-- Public player profile (Phase 4, first slice): a player can open the profile of
-- another player in the same room. Visibility is room-scoped: the caller must be an
-- active member of the room, and the target must be an active member of that same room.
-- Access ends with the room: once it expires (24 hours after its last activity) neither
-- side can look the other up, even by calling the RPC directly with saved ids.
-- The target is addressed by room membership id, so the client never learns auth ids.
-- Only public fields leave the server: current name, avatar and aggregate stats.
-- Badges stay derived in the client from those aggregates, exactly like the own profile.

-- Shared aggregate builder (moved from get_my_profile_stats, unchanged rules).
create function app_private.profile_stats(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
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
  from public.player_match_results m where m.player_id = p_uid;

  with ordered as (
    select (m.rank = 1 and m.player_count > 1) as won,
           row_number() over (order by m.completed_at, m.room_id, m.session_number) as rn
    from public.player_match_results m where m.player_id = p_uid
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
    from public.player_match_results m where m.player_id = p_uid group by m.game_type
  ) g;

  return totals || jsonb_build_object('best_win_streak', streak, 'by_game', games);
end;
$$;
revoke all on function app_private.profile_stats(uuid) from public, anon, authenticated;

create or replace function public.get_my_profile_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  return app_private.profile_stats(app_private.require_uid());
end;
$$;

create function public.get_room_player_profile(p_room_id uuid, p_player_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_uid();
  target public.players;
  prof public.player_profiles;
begin
  if not exists (select 1 from public.rooms r
                 where r.id = p_room_id and r.phase <> 'EXPIRED' and r.expires_at >= now()) then
    perform app_private.fail('room_not_found');
  end if;
  if not exists (select 1 from public.players p
                 where p.room_id = p_room_id and p.auth_user_id = uid and p.status = 'active') then
    perform app_private.fail('not_a_member');
  end if;
  select * into target from public.players p
   where p.id = p_player_id and p.room_id = p_room_id and p.status = 'active';
  if not found then perform app_private.fail('player_not_found'); end if;
  select * into prof from public.player_profiles where id = target.auth_user_id;

  return jsonb_build_object(
    'player_id', target.id,
    'display_name', coalesce(prof.display_name, target.display_name),
    'avatar', coalesce(prof.avatar, target.avatar),
    'is_me', target.auth_user_id = uid,
    -- last_played_at is activity timing, not a public stat.
    'stats', app_private.profile_stats(target.auth_user_id) - 'last_played_at'
  );
end;
$$;
revoke all on function public.get_room_player_profile(uuid, uuid) from public, anon;
grant execute on function public.get_room_player_profile(uuid, uuid) to authenticated;
