-- Host can hand the room over to another player (owner request, 2026-12-31).
-- Same effect as the automatic failover in migration 022: the old host stays as a normal player.
create or replace function public.transfer_host(p_room_id uuid, p_player_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  target public.players;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;

  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if p_player_id = me.id then perform app_private.fail('already_host'); end if;

  select * into target from public.players
   where id = p_player_id and room_id = r.id and status = 'active' and not coalesce(is_bot, false);
  if target.id is null then perform app_private.fail('player_not_found'); end if;

  update public.players set role = 'player' where room_id = r.id and role = 'host';
  update public.players set role = 'host' where id = target.id;
  update public.rooms set host_player_id = target.id, host_transferred_at = clock_timestamp() where id = r.id;
  perform app_private.bump(r.id);
end;
$$;
revoke all on function public.transfer_host(uuid, uuid) from public, anon;
grant execute on function public.transfer_host(uuid, uuid) to authenticated;
