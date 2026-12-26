-- Owner request 2026-12-26: every game has the same waiting page after answering, with chat.
--
--  * أنا مين؟ joins the live answers list. Same boundary as the other games: only a player with a
--    stored submission for this round receives it, as raw text without verdicts, key or stakes.
--  * Chat also opens during ANSWERING, only for players who have already answered this round.
--    Everyone else (still answering, or spectating) can't write, and receives no message sent since
--    the round started, because it could hold the answer. They get the full chat at the reveal.

-- Migration 040 rewrote this function in place, so patch it. Abort on a different version.
do $patch$
declare
  original text := pg_get_functiondef('public.get_room_snapshot(text)'::regprocedure);
  gate text := $g$rd.state = 'ANSWERING' and rd.game_type in ('unique_answer', 'closest', 'majority', 'common') and v_my_sub.id is not null$g$;
begin
  if cardinality(string_to_array(original, gate)) <> 2 then raise exception 'Unexpected live answers gate'; end if;
  execute replace(original, gate,
    $g$rd.state = 'ANSWERING' and rd.game_type in ('unique_answer', 'closest', 'majority', 'common', 'who_am_i') and v_my_sub.id is not null$g$);
end;
$patch$;

-- The one place that decides when a player can use the chat.
create function app_private.chat_open(p_room public.rooms, p_player_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_room.phase in ('LOBBY', 'REVEAL', 'FINISHED')
      or (p_room.phase = 'ANSWERING' and exists (
            select 1 from public.rounds rd
              join public.submissions s on s.round_id = rd.id and s.player_id = p_player_id
             where rd.room_id = p_room.id and rd.session_number = p_room.session_number
               and rd.round_number = p_room.current_round_number));
$$;
revoke all on function app_private.chat_open(public.rooms, uuid) from public, anon, authenticated;

create or replace function public.get_room_chat(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := app_private.chat_room(p_room_id, false);
  me public.players := app_private.current_player(p_room_id);
  v_open boolean := app_private.chat_open(r, me.id);
  v_until timestamptz;
begin
  if r.phase = 'ANSWERING' and not v_open then
    select rd.started_at into v_until from public.rounds rd
     where rd.room_id = r.id and rd.session_number = r.session_number and rd.round_number = r.current_round_number;
  end if;
  return jsonb_build_object(
    'version', r.chat_version,
    'enabled', r.chat_enabled,
    'open', v_open,
    'muted', me.chat_muted,
    -- Only the host needs the list, to unmute.
    'muted_players', case when r.host_player_id = me.id then (
        select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'avatar', p.avatar)
                                  order by p.joined_at), '[]')
          from public.players p where p.room_id = r.id and p.status = 'active' and p.chat_muted) end,
    'messages', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', m.id, 'player_id', m.player_id, 'display_name', p.display_name,
               'avatar', p.avatar, 'body', m.body, 'created_at', m.created_at) order by m.id), '[]')
        from (select * from public.chat_messages c
               where c.room_id = r.id and c.deleted_at is null and c.created_at >= me.chat_since
                 and (v_until is null or c.created_at < v_until)
               order by c.id desc limit 60) m
        join public.players p on p.id = m.player_id));
end;
$$;

do $patch$
declare
  original text := pg_get_functiondef('public.send_chat_message(uuid,text,uuid)'::regprocedure);
  gate text := $g$if r.phase not in ('LOBBY', 'REVEAL', 'FINISHED') then$g$;
begin
  if cardinality(string_to_array(original, gate)) <> 2 then raise exception 'Unexpected chat phase gate'; end if;
  execute replace(original, gate, 'if not app_private.chat_open(r, me.id) then');
end;
$patch$;
