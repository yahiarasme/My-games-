-- One optional cosmetic cue per host and lobby. No question, timer or game state is created here.
create table app_private.lobby_openings (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  session_number integer not null,
  host_id uuid not null,
  started_at timestamptz not null
);
revoke all on app_private.lobby_openings from public, anon, authenticated;

create function public.prepare_host_entrance(p_room_id uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  cue timestamptz;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id=p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase <> 'LOBBY' then perform app_private.fail('invalid_phase'); end if;
  if not exists (select from app_private.shop_rollout where enabled)
     or not exists (select from public.wallet_equipped where profile_id=auth.uid()
                    and slot='entrance' and sku='entrance-tuktuk') then return null; end if;

  insert into app_private.lobby_openings as old (room_id,session_number,host_id,started_at)
    values (r.id,r.session_number,me.id,clock_timestamp())
    on conflict (room_id) do update set session_number=excluded.session_number,
      host_id=excluded.host_id, started_at=excluded.started_at
    where old.session_number <> excluded.session_number or old.host_id <> excluded.host_id
    returning started_at into cue;
  if cue is not null then
    perform app_private.bump(r.id);
  else
    select started_at into cue from app_private.lobby_openings where room_id=r.id;
  end if;
  return cue;
end $$;
revoke all on function public.prepare_host_entrance(uuid) from public, anon;
grant execute on function public.prepare_host_entrance(uuid) to authenticated;

-- Keep the short-lived join signal separate from the persistent lobby badge and local replay.
do $patch$
declare
  original text := pg_get_functiondef('public.get_room_snapshot(text)'::regprocedure);
  player_key text := $n$'entrance', case when r.phase = 'LOBBY'$n$;
  room_key text := $n$'host_player_id', r.host_player_id,$n$;
begin
  if cardinality(string_to_array(original,player_key)) <> 2 or
     cardinality(string_to_array(original,room_key)) <> 2 then raise exception 'Unexpected room snapshot'; end if;
  original := replace(original, player_key, $n$'lobby_entrance', case when r.phase='LOBBY'
      and exists (select from app_private.shop_rollout where enabled) then
        (select e.sku from public.wallet_equipped e where e.profile_id=p.auth_user_id and e.slot='entrance') end,
      $n$ || player_key);
  execute replace(original, room_key, room_key || $n$
      'host_intro_at', case when r.phase='LOBBY' and exists (select from app_private.shop_rollout where enabled)
        then (select o.started_at from app_private.lobby_openings o where o.room_id=r.id
          and o.host_id=r.host_player_id and o.session_number=r.session_number
          and o.started_at > now() - interval '6 seconds') end,$n$);
end $patch$;
