-- Room chat (plan.md §8, V2).
--
--  * Room-wide plain text, 1–200 characters, no links previews, attachments or private messages.
--  * Writable only in LOBBY, REVEAL (incl. the scoreboard) and FINISHED. Never while a question,
--    wager or locked round is on screen, so nothing typed then can be queued for later.
--  * Rate limit: 5 messages per 10 seconds per player.
--  * The host can delete a message, mute a player and close the chat for the whole room.
--  * Retention (owner decision 2026-12-19): messages never outlive the room. Deleting a room or a
--    player cascades to its messages, and cleanup_rooms() deletes a room's messages as soon as it
--    marks the room EXPIRED, without waiting for the 7-day grace before the room row goes.
--    activity_logs keep only message ids for host actions, never the text.
--
-- Chat is not game state, so it does NOT call app_private.bump(): a message must not make every
-- phone refetch the whole room snapshot. It bumps rooms.chat_version instead. Clients already
-- receive Realtime UPDATEs for their rooms row; useRoom ignores rows whose state_version did not
-- change, and useRoomChat refetches the chat when chat_version moves.

alter table public.rooms
  add column chat_version bigint not null default 0,
  add column chat_enabled boolean not null default true;

-- Owner decision 2026-12-19: a player sees only messages sent after they joined. A removed player
-- who comes back starts again from their return, so they never read what was said while they were out.
alter table public.players
  add column chat_muted boolean not null default false,
  add column chat_since timestamptz not null default clock_timestamp();

-- Every path back in (join_room, join_profile_room) flips status to active.
create function app_private.reset_chat_since()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'removed' and new.status = 'active' then
    new.chat_since := clock_timestamp();
  end if;
  return new;
end;
$$;
revoke all on function app_private.reset_chat_since() from public, anon, authenticated;
create trigger players_chat_since before update of status on public.players
  for each row execute function app_private.reset_chat_since();

create table public.chat_messages (
  id          bigint generated always as identity primary key,
  room_id     uuid not null references public.rooms (id) on delete cascade,
  player_id   uuid not null references public.players (id) on delete cascade,
  client_id   uuid not null,
  -- Null only after the host deletes it: the text is wiped, the row stays so a retry can't re-post it.
  body        text check (char_length(body) between 1 and 200),
  created_at  timestamptz not null default clock_timestamp(),
  deleted_at  timestamptz,
  deleted_by  uuid references public.players (id) on delete set null,
  unique (player_id, client_id),
  check (body is not null or deleted_at is not null)
);
create index chat_messages_room_idx on public.chat_messages (room_id, id desc);
create index chat_messages_rate_idx on public.chat_messages (player_id, created_at desc);
alter table public.chat_messages enable row level security;
revoke all on public.chat_messages from public, anon, authenticated;

-- A member of a live room, or a stable error.
create function app_private.chat_room(p_room_id uuid, p_lock boolean)
returns public.rooms language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
begin
  perform app_private.require_uid();
  if p_lock then
    select * into r from public.rooms where id = p_room_id for update;
  else
    select * into r from public.rooms where id = p_room_id;
  end if;
  if r.id is null or r.phase = 'EXPIRED' or r.expires_at < now() then
    perform app_private.fail('room_not_found');
  end if;
  if (app_private.current_player(r.id)).id is null then perform app_private.fail('not_a_member'); end if;
  return r;
end;
$$;
revoke all on function app_private.chat_room(uuid, boolean) from public, anon, authenticated;

create function app_private.chat_touch(p_room_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.rooms set chat_version = chat_version + 1 where id = p_room_id;
$$;
revoke all on function app_private.chat_touch(uuid) from public, anon, authenticated;

-- The latest 60 visible messages since the caller joined, oldest first, with the sender as they look now.
create or replace function public.get_room_chat(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := app_private.chat_room(p_room_id, false);
  me public.players := app_private.current_player(p_room_id);
begin
  return jsonb_build_object(
    'version', r.chat_version,
    'enabled', r.chat_enabled,
    'open', r.phase in ('LOBBY', 'REVEAL', 'FINISHED'),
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
               order by c.id desc limit 60) m
        join public.players p on p.id = m.player_id));
end;
$$;
revoke all on function public.get_room_chat(uuid) from public, anon;
grant execute on function public.get_room_chat(uuid) to authenticated;

-- Retrying with the same client id returns the original message instead of a duplicate.
create or replace function public.send_chat_message(p_room_id uuid, p_body text, p_client_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := app_private.chat_room(p_room_id, true);  -- serializes the rate check per room
  me public.players := app_private.current_player(p_room_id);
  v_body text;
  m public.chat_messages;
begin
  if p_client_id is null then perform app_private.fail('invalid_request'); end if;
  select * into m from public.chat_messages where player_id = me.id and client_id = p_client_id;
  if m.id is not null then
    return jsonb_build_object('id', m.id, 'created_at', m.created_at);
  end if;

  if not r.chat_enabled then perform app_private.fail('chat_disabled'); end if;
  if me.chat_muted then perform app_private.fail('chat_muted'); end if;
  if r.phase not in ('LOBBY', 'REVEAL', 'FINISHED') then perform app_private.fail('chat_closed'); end if;

  -- Control characters (newlines included) become spaces; runs of spaces collapse. Invisible
  -- direction overrides, isolates and zero-width spaces are dropped, so nobody can reverse how a
  -- message reads or post an empty-looking one. ZWJ/ZWNJ stay for emoji and Persian/Urdu words.
  v_body := regexp_replace(coalesce(p_body, ''), '[\u061C\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]', '', 'g');
  v_body := btrim(regexp_replace(regexp_replace(v_body, '[[:cntrl:]]', ' ', 'g'), '\s+', ' ', 'g'));
  if char_length(v_body) not between 1 and 200
     or regexp_replace(v_body, '[\s\u200C\u200D\uFE00-\uFE0F]', '', 'g') = '' then
    perform app_private.fail('invalid_message');
  end if;

  if (select count(*) from public.chat_messages c
       where c.player_id = me.id and c.created_at > clock_timestamp() - interval '10 seconds') >= 5 then
    perform app_private.fail('chat_rate_limited');
  end if;

  insert into public.chat_messages (room_id, player_id, client_id, body)
  values (r.id, me.id, p_client_id, v_body)
  returning * into m;
  perform app_private.chat_touch(r.id);
  return jsonb_build_object('id', m.id, 'created_at', m.created_at);
end;
$$;
revoke all on function public.send_chat_message(uuid, text, uuid) from public, anon;
grant execute on function public.send_chat_message(uuid, text, uuid) to authenticated;

-- Host only. The text is wiped at once, not kept until the room expires. Deleting twice is fine.
create or replace function public.delete_chat_message(p_room_id uuid, p_message_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := app_private.chat_room(p_room_id, true);
  me public.players := app_private.current_player(p_room_id);
  m public.chat_messages;
begin
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  select * into m from public.chat_messages where id = p_message_id and room_id = r.id;
  if m.id is null then perform app_private.fail('message_not_found'); end if;
  if m.deleted_at is not null then return; end if;
  update public.chat_messages set body = null, deleted_at = clock_timestamp(), deleted_by = me.id where id = m.id;
  insert into public.activity_logs (room_id, player_id, action, detail)
  values (r.id, me.id, 'chat_delete', jsonb_build_object('message_id', m.id, 'sender_id', m.player_id));
  perform app_private.chat_touch(r.id);
end;
$$;
revoke all on function public.delete_chat_message(uuid, bigint) from public, anon;
grant execute on function public.delete_chat_message(uuid, bigint) to authenticated;

-- Host only. A muted player still reads the chat.
create or replace function public.set_chat_muted(p_room_id uuid, p_player_id uuid, p_muted boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := app_private.chat_room(p_room_id, true);
  me public.players := app_private.current_player(p_room_id);
begin
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if p_muted is null or p_player_id = me.id then perform app_private.fail('invalid_request'); end if;
  update public.players set chat_muted = p_muted
   where id = p_player_id and room_id = r.id and status = 'active' and chat_muted <> p_muted;
  if found then
    insert into public.activity_logs (room_id, player_id, action, detail)
    values (r.id, me.id, case when p_muted then 'chat_mute' else 'chat_unmute' end,
            jsonb_build_object('target_id', p_player_id));
    perform app_private.chat_touch(r.id);
  elsif not exists (select 1 from public.players where id = p_player_id and room_id = r.id and status = 'active') then
    perform app_private.fail('player_not_found');
  end if;
end;
$$;
revoke all on function public.set_chat_muted(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_chat_muted(uuid, uuid, boolean) to authenticated;

-- Host only: open or close the chat for everyone.
create or replace function public.set_chat_enabled(p_room_id uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms := app_private.chat_room(p_room_id, true);
  me public.players := app_private.current_player(p_room_id);
begin
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if p_enabled is null then perform app_private.fail('invalid_request'); end if;
  if r.chat_enabled = p_enabled then return; end if;
  update public.rooms set chat_enabled = p_enabled where id = r.id;
  insert into public.activity_logs (room_id, player_id, action, detail)
  values (r.id, me.id, case when p_enabled then 'chat_open' else 'chat_close' end, '{}');
  perform app_private.chat_touch(r.id);
end;
$$;
revoke all on function public.set_chat_enabled(uuid, boolean) from public, anon;
grant execute on function public.set_chat_enabled(uuid, boolean) to authenticated;

-- Same as migration 025, plus: an expired room keeps no chat during its 7-day grace period.
create or replace function app_private.cleanup_rooms()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_expired int;
  v_deleted int;
  v_attempts int;
  v_chat int;
begin
  update public.rooms
     set phase = 'EXPIRED', state_version = state_version + 1, updated_at = now()
   where phase <> 'EXPIRED' and expires_at < now();
  get diagnostics v_expired = row_count;

  delete from public.chat_messages m
   using public.rooms r
   where r.id = m.room_id and r.phase = 'EXPIRED';
  get diagnostics v_chat = row_count;

  delete from public.rooms
   where phase = 'EXPIRED' and expires_at < now() - interval '7 days';
  get diagnostics v_deleted = row_count;

  delete from public.join_attempts where attempted_at < now() - interval '1 day';
  get diagnostics v_attempts = row_count;

  return jsonb_build_object('expired', v_expired, 'deleted', v_deleted, 'join_attempts', v_attempts,
                            'chat_messages', v_chat);
end;
$$;
revoke all on function app_private.cleanup_rooms() from public, anon, authenticated;
