-- Serialize capacity checks for new and returning players. Preserve round eligibility.
CREATE OR REPLACE FUNCTION public.join_room(p_code text, p_display_name text, p_avatar text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := app_private.require_uid();
  v_code text := upper(btrim(coalesce(p_code, '')));
  r public.rooms;
  p public.players;
  v_name text;
begin
  if (select count(*) from public.join_attempts a
       where a.auth_user_id = v_uid and a.attempted_at > now() - interval '1 minute') >= 20 then
    perform app_private.fail('rate_limited');
  end if;
  insert into public.join_attempts (auth_user_id) values (v_uid);

  select * into r from public.rooms where code = v_code for update;
  if r.id is null or r.phase = 'EXPIRED' or r.expires_at < now() then
    perform app_private.fail('room_not_found');
  end if;

  select * into p from public.players where room_id = r.id and auth_user_id = v_uid;
  if p.id is not null then
    if p.status = 'removed' then
      if r.phase = 'FINISHED' then perform app_private.fail('game_finished'); end if;
      if (select count(*) from public.players x where x.room_id = r.id and x.status = 'active') >= 20 then
        perform app_private.fail('room_full');
      end if;
      update public.players set status = 'active', last_seen_at = clock_timestamp()
       where id = p.id and auth_user_id = v_uid;
      perform app_private.bump(r.id);
    end if;
    return jsonb_build_object('room_id', r.id, 'code', r.code, 'player_id', p.id, 'rejoined', true);
  end if;

  v_name := app_private.validate_identity(p_display_name, p_avatar);
  if r.phase = 'FINISHED' then perform app_private.fail('game_finished'); end if;
  if (select count(*) from public.players x where x.room_id = r.id and x.status = 'active') >= 20 then
    perform app_private.fail('room_full');
  end if;

  insert into public.players (room_id, auth_user_id, display_name, avatar)
  values (r.id, v_uid, v_name, p_avatar) returning * into p;
  perform app_private.bump(r.id);
  return jsonb_build_object('room_id', r.id, 'code', r.code, 'player_id', p.id, 'rejoined', false);
end;
$function$;

-- Only the returning player can restore membership.
revoke execute on function public.unblock_player(uuid,uuid) from public, anon, authenticated;

-- Remove the obsolete host-only block list without changing other snapshot fields.
do $migration$
declare
  original text := pg_get_functiondef('public.get_room_snapshot(text)'::regprocedure);
  field text := $field$    'blocked', case when r.host_player_id = me.id then (
        select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'avatar', p.avatar)
                                  order by p.joined_at), '[]')
          from public.players p where p.room_id = r.id and p.status = 'removed') end,
$field$;
begin
  if field = '' or strpos(original, field) = 0 then raise exception 'Unexpected room snapshot format'; end if;
  execute replace(original, field, '');
end;
$migration$;
