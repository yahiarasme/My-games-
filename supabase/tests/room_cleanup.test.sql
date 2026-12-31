-- Room cleanup and API surface (migration 025). Run with scripts/test-db.sh after host_tools.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;

do $$
declare
  a jsonb; b jsonb; c jsonb; res jsonb; n int; v_attempts_before int;
begin
  a := tests.host_room(3); -- idle 2 days: expires, kept
  b := tests.host_room(3); -- idle 10 days: deleted
  c := tests.host_room(3); -- active: untouched
  reset role;
  perform tests.login(tests.u(1));
  reset role;
  update public.rooms set expires_at = now() - interval '2 days'  where id = (a ->> 'room_id')::uuid;
  update public.rooms set expires_at = now() - interval '10 days' where id = (b ->> 'room_id')::uuid;
  insert into public.join_attempts (auth_user_id, attempted_at) values (tests.u(1), now() - interval '2 days'), (tests.u(1), now());
  select count(*) into v_attempts_before from public.join_attempts;

  res := app_private.cleanup_rooms();
  perform tests.ok((select phase from public.rooms where id = (a ->> 'room_id')::uuid) = 'EXPIRED',
                   'cleanup: idle room is marked EXPIRED');
  perform tests.ok(exists (select 1 from public.players where room_id = (a ->> 'room_id')::uuid),
                   'cleanup: expired room is kept during the grace period');
  perform tests.ok(not exists (select 1 from public.rooms where id = (b ->> 'room_id')::uuid)
                   and not exists (select 1 from public.players where room_id = (b ->> 'room_id')::uuid),
                   'cleanup: long-expired room and its players are deleted');
  perform tests.ok((select phase from public.rooms where id = (c ->> 'room_id')::uuid) <> 'EXPIRED',
                   'cleanup: active room is untouched');
  perform tests.ok((select count(*) from public.join_attempts) = v_attempts_before - 1,
                   'cleanup: old join attempts are pruned, recent ones stay');
  perform tests.ok((res ->> 'deleted')::int >= 1, 'cleanup: returns counts');

  -- a second run changes nothing
  res := app_private.cleanup_rooms();
  perform tests.ok((res ->> 'expired')::int = 0 and (res ->> 'deleted')::int = 0, 'cleanup: idempotent');
end;
$$;

-- Rooms end 15 minutes after their last activity (migration 033)
do $$
declare
  a jsonb; ra uuid; v_exp timestamptz; res jsonb;
begin
  a := tests.host_room(1);  -- no joins: keeps the join rate limit free for later tests
  reset role;
  ra := (a ->> 'room_id')::uuid;
  select expires_at into v_exp from public.rooms where id = ra;
  perform tests.ok(v_exp between now() + interval '14 minutes' and now() + interval '15 minutes 1 second',
                   'idle: a new room lives 15 minutes');

  update public.rooms set expires_at = now() + interval '1 minute' where id = ra;
  perform app_private.bump(ra);
  perform tests.ok((select expires_at from public.rooms where id = ra) > now() + interval '14 minutes',
                   'idle: any state change gives it 15 minutes again');

  update public.rooms set expires_at = now() + interval '1 minute' where id = ra;
  perform app_private.chat_touch(ra);
  perform tests.ok((select expires_at from public.rooms where id = ra) > now() + interval '14 minutes',
                   'idle: chat activity keeps the room alive too');
  update public.rooms set expires_at = now() + interval '1 hour' where id = ra;
  perform app_private.chat_touch(ra);
  perform tests.ok((select expires_at from public.rooms where id = ra) > now() + interval '59 minutes',
                   'idle: chat never shortens a room''s window');

  update public.rooms set expires_at = now() - interval '1 minute' where id = ra;  -- 16 minutes idle
  res := app_private.cleanup_rooms();
  perform tests.ok((select phase from public.rooms where id = ra) = 'EXPIRED', 'idle: 16 minutes idle ends the room');
end;
$$;

-- Chat never outlives its room (migration 032)
do $$
declare
  a jsonb; b jsonb; c jsonb; res jsonb;
  ra uuid; rb uuid; rc uuid;
begin
  a := tests.host_room(2); -- expires now: room kept for the grace period, chat gone
  b := tests.host_room(2); -- long expired: room deleted, chat with it
  c := tests.host_room(2); -- active: chat stays
  reset role;
  ra := (a ->> 'room_id')::uuid; rb := (b ->> 'room_id')::uuid; rc := (c ->> 'room_id')::uuid;
  insert into public.chat_messages (room_id, player_id, client_id, body)
  select p.room_id, p.id, gen_random_uuid(), 'رسالة ' || g
    from public.players p cross join generate_series(1, 3) g
   where p.room_id in (ra, rb, rc);
  update public.rooms set expires_at = now() - interval '1 hour'  where id = ra;
  update public.rooms set expires_at = now() - interval '10 days' where id = rb;

  res := app_private.cleanup_rooms();
  perform tests.ok(exists (select 1 from public.rooms where id = ra and phase = 'EXPIRED')
                   and not exists (select 1 from public.chat_messages where room_id = ra),
                   'cleanup: an expired room keeps no chat, even during the grace period');
  perform tests.ok(not exists (select 1 from public.rooms where id = rb)
                   and not exists (select 1 from public.chat_messages where room_id = rb),
                   'cleanup: a deleted room takes its chat with it');
  perform tests.ok((select count(*) from public.chat_messages where room_id = rc) = 6,
                   'cleanup: an active room keeps its chat');
  perform tests.ok((res ->> 'chat_messages')::int = 12, 'cleanup: reports deleted chat messages');

  -- Deleting a room directly (any path, not only cleanup) cascades too.
  delete from public.rooms where id = rc;
  perform tests.ok(not exists (select 1 from public.chat_messages where room_id = rc),
                   'cleanup: deleting a room row deletes its messages');
  perform tests.ok(not exists (select 1 from public.chat_messages m
                                where not exists (select 1 from public.rooms r where r.id = m.room_id)),
                   'cleanup: no orphan chat message anywhere');
end;
$$;

-- An expired room can no longer be joined
do $$
declare a jsonb; v_code text;
begin
  a := tests.host_room(2); v_code := a ->> 'code';
  reset role;
  update public.rooms set expires_at = now() - interval '1 hour' where rooms.code = v_code;
  perform app_private.cleanup_rooms();
  set role authenticated;
  perform tests.login(tests.u(3));
  perform tests.expect_error(format('select public.join_room(%L, %L, %L)', v_code, 'x', '🐼'), 'room_not_found');
end;
$$;

-- API surface: signed-out users reach nothing, signed-in users reach no table and no internal function
reset role;
do $$
declare bad text;
begin
  select string_agg(p.oid::regprocedure::text, ', ') into bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app_private') and has_function_privilege('anon', p.oid, 'EXECUTE')
     and p.proname <> 'log_client_error'; -- on purpose: a sign-in that fails must still be reported
  perform tests.ok(bad is null, 'surface: anon executes no function (' || coalesce(bad, 'none') || ')');

  select string_agg(p.oid::regprocedure::text, ', ') into bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'app_private' and has_function_privilege('authenticated', p.oid, 'EXECUTE')
     and p.proname <> 'is_room_member';
  perform tests.ok(bad is null, 'surface: authenticated executes no internal function (' || coalesce(bad, 'none') || ')');

  select string_agg(c.oid::regclass::text, ', ') into bad
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'app_private') and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
          or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE'));
  perform tests.ok(bad is null, 'surface: no table is writable or anon-readable via the API (' || coalesce(bad, 'none') || ')');

  select string_agg(c.oid::regclass::text, ', ') into bad
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'app_private') and c.relkind = 'r' and not c.relrowsecurity;
  perform tests.ok(bad is null, 'surface: row level security is on for every table (' || coalesce(bad, 'none') || ')');

  perform tests.ok(not exists (select 1 from pg_namespace where nspname = 'lamma_private'),
                   'surface: legacy lamma_private schema is gone');
end;
$$;

select 'ROOM CLEANUP PASSED';
