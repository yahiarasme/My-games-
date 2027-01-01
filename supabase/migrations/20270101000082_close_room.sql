-- Host closes the room from the settings (owner request, 2027-01-01).
-- Same end state as the idle cleanup: phase EXPIRED, so every player sees "the room is closed"
-- and the code stops working. The cleanup job deletes it after 7 days.
create or replace function public.close_room(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;

  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase = 'EXPIRED' then return; end if;

  update public.rooms
     set phase = 'EXPIRED', wager = null, expires_at = now(),
         state_version = state_version + 1, updated_at = now()
   where id = r.id;
end;
$$;
revoke all on function public.close_room(uuid) from public, anon;
grant execute on function public.close_room(uuid) to authenticated;
