-- Host switches the lobby to another library game; guests cannot; players stay.
do $$
declare
  h uuid := '00000000-0000-0000-0000-0000000000a1';
  g uuid := '00000000-0000-0000-0000-0000000000a2';
  v_code text; rid uuid; lib uuid; ok boolean;
begin
  perform set_config('request.jwt.claim.sub', h::text, true);
  set local role authenticated;
  select (public.create_room('مضيف','🦊')->>'code') into v_code;
  reset role;
  select id into rid from public.rooms where rooms.code = v_code;
  select id into lib from app_private.library_games where game_type = 'closest' limit 1;
  update public.rooms set game_type='unique_answer' where id = rid;
  perform set_config('request.jwt.claim.sub', g::text, true);
  set local role authenticated;
  perform public.join_room(v_code, 'ضيف', '🐼');
  begin perform public.change_room_game(rid, lib, 1, 30); ok := false;
  exception when others then ok := true; end;
  if not ok then raise exception 'guest could switch game'; end if;
  perform set_config('request.jwt.claim.sub', h::text, true);
  perform public.change_room_game(rid, lib, 1, 45);
  reset role;
  if (select game_type from public.rooms where id = rid) <> 'closest' then raise exception 'game not switched'; end if;
  if (select (settings->>'answer_seconds')::int from public.rooms where id = rid) <> 45 then raise exception 'seconds'; end if;
  if (select count(*) from public.players where room_id = rid) <> 2 then raise exception 'players lost'; end if;
  raise notice 'change game PASSED';
end $$;
