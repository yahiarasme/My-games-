-- Test bots (migration 036). Run after majority.test.sql: reuses its tests.maj_* helpers.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;
set role authenticated;

do $$
declare rid uuid; v_code text; v_room jsonb; snap jsonb; v_n int; before text;
begin
  delete from tests.maj_users;
  insert into tests.maj_users select g, gen_random_uuid() from generate_series(1, 2) g;

  -- Only a tester host can add bots.
  perform tests.maj_login(2);
  rid := (public.create_room('ضيف', '🐼') ->> 'room_id')::uuid;
  perform tests.expect_error(format('select public.add_test_bots(%L, 3)', rid), 'admin_only');

  perform tests.maj_login(1);
  v_room := public.create_room('هند', '🦊'); rid := (v_room ->> 'room_id')::uuid; v_code := v_room ->> 'code';
  perform public.update_room_settings(rid, 'majority', 3, 30, array['easy']);
  perform tests.ok(public.can_use_test_bots(), 'bots: the admin may use them');
  perform tests.ok(public.add_test_bots(rid, 7) = 7, 'bots: added 7');

  -- A room holds 20 players in total.
  perform public.add_test_bots(rid, 10);
  perform tests.expect_error(format('select public.add_test_bots(%L, 10)', rid), 'room_full');

  perform public.start_game(rid);
  before := current_setting('request.jwt.claims', true);
  v_n := public.bots_play(rid);
  perform tests.ok(v_n = 17, 'bots: all 17 answered (' || v_n || ')');
  perform tests.ok(current_setting('request.jwt.claims', true) = before, 'bots: host identity restored');
  perform tests.ok(public.bots_play(rid) = 0, 'bots: nothing left to do twice');
  snap := public.get_room_snapshot(v_code);
  perform tests.ok(snap #>> '{round,state}' = 'ANSWERING' and (snap #>> '{round,submitted_count}')::int = 17, 'bots: waits for the host');

  perform public.submit_answer((snap #>> '{round,id}')::uuid, snap #>> '{round,question,options,0}', gen_random_uuid(), null);
  snap := public.get_room_snapshot(v_code);
  perform tests.ok(snap #>> '{round,state}' = 'REVEAL', 'bots: round reveals once the host answers');

  raise notice 'bots: PASSED';
end;
$$;

-- Bots never take over as host: they look absent.
reset role;
do $$ begin
  if exists (select 1 from public.players where is_bot and last_seen_at > now() - interval '1 minute') then
    raise exception 'FAIL: a bot looks present';
  end if;
  raise notice 'ok - bots: never look present';
end; $$;
