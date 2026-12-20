-- The host switches the room to another library game from the room settings, keeping the
-- same players. Only in the lobby (a finished match goes back to the lobby via play_again).
-- Same availability rule as hosting: a published, enabled game with questions; a game in
-- testing is visible to testers only (app_private.library_cards already encodes that).
create or replace function public.change_room_game(
  p_room_id uuid, p_game_id uuid, p_rounds int, p_answer_seconds int
) returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  game app_private.library_cards;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase <> 'LOBBY' then perform app_private.fail('invalid_phase'); end if;
  select * into game from app_private.library_cards
   where id = p_game_id and status = 'published' and is_enabled and questions > 0;
  if not found then perform app_private.fail('game_unavailable'); end if;
  if p_rounds is null or p_rounds not between 1 and least(20, game.questions) then
    perform app_private.fail('invalid_settings');
  end if;
  if p_answer_seconds is null or p_answer_seconds not between 10 and 120 then
    perform app_private.fail('invalid_settings');
  end if;

  update public.rooms
     set game_type = game.game_type,
         settings = settings || jsonb_build_object(
           'library_id', game.id, 'library_name', game.name, 'library_count', game.questions,
           'rounds', p_rounds, 'answer_seconds', p_answer_seconds)
   where id = p_room_id;
  perform app_private.bump(p_room_id);
end;
$$;
revoke all on function public.change_room_game(uuid, uuid, int, int) from public, anon;
grant execute on function public.change_room_game(uuid, uuid, int, int) to authenticated;
