-- Remove player, host failover, integrity alerts (migration 022). Run with scripts/test-db.sh after closest_wager.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;

create or replace function tests.age(p_player uuid, p_secs int) returns void language sql security definer as $$
  update public.players set last_seen_at = clock_timestamp() - make_interval(secs => p_secs) where id = p_player $$;
grant execute on function tests.age(uuid, int) to authenticated;

create or replace function tests.host_room(p_players int) returns jsonb language plpgsql security definer as $$
declare room jsonb; i int;
begin
  perform tests.login(tests.u(1));
  room := public.create_room('هند', '🦊');
  update public.players set joined_at = now() - interval '1 hour' where room_id = (room ->> 'room_id')::uuid;
  for i in 2..p_players loop
    perform tests.login(tests.u(i));
    perform public.join_room(room ->> 'code', 'لاعب ' || i, '🐼');
  end loop;
  perform tests.login(tests.u(1));
  perform public.update_room_settings((room ->> 'room_id')::uuid, 'closest', 1, 30, array['easy']);
  return room;
end;
$$;
grant execute on function tests.host_room(int) to authenticated;

create or replace function tests.current_round(p_room uuid) returns public.rounds language sql security definer as $$
  select rd.* from public.rounds rd join public.rooms r on r.id = rd.room_id
   where rd.room_id = p_room and rd.session_number = r.session_number and rd.round_number = r.current_round_number $$;
grant execute on function tests.current_round(uuid) to authenticated;

set role authenticated;

-- Remove a player
do $$
declare room jsonb; rid uuid; rcode text; rd public.rounds; snap jsonb;
begin
  room := tests.host_room(3); rid := (room ->> 'room_id')::uuid; rcode := room ->> 'code';
  perform tests.login(tests.u(2));
  perform tests.expect_error(format('select public.remove_player(%L, %L)', rid, tests.pid(3)), 'host_only');
  perform tests.login(tests.u(1));
  perform tests.expect_error(format('select public.remove_player(%L, %L)', rid, tests.pid(1)), 'cannot_remove_self');
  perform tests.expect_error(format('select public.remove_player(%L, %L)', rid, gen_random_uuid()), 'player_not_found');
  perform tests.ok(true, 'remove: only the host can remove, never themselves');

  perform public.start_game(rid);
  rd := tests.current_round(rid);
  perform tests.login(tests.u(1)); perform public.submit_answer(rd.id, '95', gen_random_uuid());
  perform tests.login(tests.u(2)); perform public.submit_answer(rd.id, '99', gen_random_uuid());
  perform tests.ok((tests.current_round(rid)).state = 'ANSWERING', 'remove: round still waits for the third player');

  perform tests.login(tests.u(1));
  perform public.remove_player(rid, tests.pid(3));
  rd := tests.current_round(rid);
  perform tests.ok(rd.state = 'REVEAL' and not (tests.pid(3) = any (rd.eligible_player_ids)),
                   'remove: removing the last player who had not answered closes the round');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(jsonb_array_length(snap -> 'players') = 2, 'remove: removed player leaves the standings');

  perform tests.login(tests.u(3));
  perform tests.expect_error(format('select public.get_room_snapshot(%L)', rcode), 'removed_from_room');
  perform tests.ok(not (snap ? 'blocked'), 'remove: no block list');
  perform tests.ok((public.join_room(rcode, 'تاني', '🐼')->>'player_id')::uuid = tests.pid(3),
                   'rejoin: same membership without host action');
  perform public.join_room(rcode, 'تاني', '🐼');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(jsonb_array_length(snap -> 'players') = 3 and
                   not (tests.pid(3) = any ((tests.current_round(rid)).eligible_player_ids)),
                   'rejoin: no duplicate or restored eligibility');
end;
$$;

-- Remove during the final wager
reset role;
update public.questions set status = 'published' where game_type = 'closest' and prompt like 'سؤال أقرب أخير%';
set role authenticated;
do $$
declare rcode text; rid uuid; snap jsonb;
begin
  rcode := tests.closest_wager_room(3);
  select r.id into rid from public.rooms r where r.code = rcode;
  perform tests.login(tests.u(1)); perform public.vote_final_difficulty(rid, 'easy');
  perform tests.login(tests.u(2)); perform public.vote_final_difficulty(rid, 'easy');
  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{wager,stage}' = 'vote', 'wager remove: vote waits for the third player');
  perform public.remove_player(rid, tests.pid(3));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{wager,stage}' = 'stake' and (snap #>> '{wager,eligible_count}')::int = 2,
                   'wager remove: removing the last voter moves on to stakes');
end;
$$;

-- Host failover
do $$
declare room jsonb; rid uuid; rcode text; snap jsonb;
begin
  room := tests.host_room(3); rid := (room ->> 'room_id')::uuid; rcode := room ->> 'code';

  perform tests.age(tests.pid(1), 30);
  perform tests.login(tests.u(2));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,host_player_id}' = tests.pid(1)::text, 'failover: host away 30 s keeps the role');

  perform tests.age(tests.pid(1), 120);
  perform tests.age(tests.pid(3), 60);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,host_player_id}' = tests.pid(2)::text and (snap #>> '{me,is_host}')::boolean
                   and snap #>> '{room,host_transferred_at}' is not null,
                   'failover: host away 60 s+ passes to a player seen recently');

  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(not (snap #>> '{me,is_host}')::boolean and snap #>> '{me,role}' = 'player',
                   'failover: old host returns as a normal player');
  perform tests.expect_error(format('select public.start_game(%L)', rid), 'host_only');
  perform tests.login(tests.u(2));
  perform public.start_game(rid);
  perform tests.ok((tests.current_round(rid)).state = 'ANSWERING', 'failover: new host can start the game');

  -- Nobody else recently seen: no transfer.
  perform tests.age(tests.pid(1), 120); perform tests.age(tests.pid(2), 120); perform tests.age(tests.pid(3), 120);
  perform tests.login(tests.u(2));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,host_player_id}' = tests.pid(2)::text, 'failover: the host checking in keeps the role');
end;
$$;

-- Integrity alerts
do $$
declare room jsonb; rid uuid; rcode text; rd public.rounds; snap jsonb; inc jsonb;
begin
  room := tests.host_room(3); rid := (room ->> 'room_id')::uuid; rcode := room ->> 'code';
  perform public.start_game(rid);
  rd := tests.current_round(rid);

  perform tests.login(tests.u(2));
  perform public.report_incident(rd.id, 'left');
  perform public.report_incident(rd.id, 'left');
  perform public.report_incident(rd.id, 'paste');
  perform tests.expect_error(format('select public.report_incident(%L, %L)', rd.id, 'screenshot'), 'invalid_request');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(not (snap -> 'round') ? 'incidents', 'alerts: players never see alerts');

  perform tests.login(tests.u(3));
  perform public.submit_answer(rd.id, '90', gen_random_uuid());
  perform pg_sleep(2.1);
  perform public.report_incident(rd.id, 'left');

  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  select jsonb_object_agg((x ->> 'player_id') || ':' || (x ->> 'kind'), (x ->> 'count')::int) into inc
    from jsonb_array_elements(snap #> '{round,incidents}') x;
  perform tests.ok(inc = jsonb_build_object(tests.pid(2) || ':left', 2, tests.pid(2) || ':paste', 1),
                   'alerts: host sees each kind with a count, nothing after a player answered');
  perform tests.ok((tests.current_round(rid)).state = 'ANSWERING',
                   'alerts: advisory only, the round goes on');
end;
$$;

-- الأقرب صح waiting room: submitters see answers so far, others see none
do $$
declare room jsonb; rid uuid; rcode text; rd public.rounds; snap jsonb;
begin
  room := tests.host_room(3); rid := (room ->> 'room_id')::uuid; rcode := room ->> 'code';
  perform public.start_game(rid);
  rd := tests.current_round(rid);
  perform tests.login(tests.u(2)); perform public.submit_answer(rd.id, '777', gen_random_uuid());
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #> '{round,live_answers}' = jsonb_build_array(jsonb_build_object('player_id', tests.pid(2), 'answer', '777', 'reactions', '[]'::jsonb)),
                   'closest live: a submitter sees answers so far, text and reactions only');
  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #> '{round,live_answers}' is null and position('"answer": "777"' in snap::text) = 0,
                   'closest live: a player who has not answered (host included) sees none');
end;
$$;

reset role;
-- Transfer host (migration 075)
do $$
declare room jsonb; rid uuid; rcode text; snap jsonb;
begin
  room := tests.host_room(2); rid := (room ->> 'room_id')::uuid; rcode := room ->> 'code';
  perform tests.login(tests.u(2));
  perform tests.expect_error(format('select public.transfer_host(%L, %L)', rid, tests.pid(1)), 'host_only');
  perform tests.login(tests.u(1));
  perform tests.expect_error(format('select public.transfer_host(%L, %L)', rid, tests.pid(1)), 'already_host');
  perform tests.expect_error(format('select public.transfer_host(%L, %L)', rid, gen_random_uuid()), 'player_not_found');
  perform public.transfer_host(rid, tests.pid(2));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok((snap -> 'me' ->> 'is_host')::boolean = false and snap -> 'room' ->> 'host_player_id' = tests.pid(2)::text,
                   'transfer: old host is a normal player, new host is set');
  perform tests.login(tests.u(2));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok((snap -> 'me' ->> 'is_host')::boolean, 'transfer: new host sees host powers');
  perform tests.login(tests.u(1));
  perform tests.expect_error(format('select public.transfer_host(%L, %L)', rid, tests.pid(1)), 'host_only');
end $$;

-- Host closes the room (migration 082).
do $$
declare room jsonb; rid uuid; rcode text; snap jsonb;
begin
  room := tests.host_room(2); rid := (room ->> 'room_id')::uuid; rcode := room ->> 'code';
  perform tests.login(tests.u(2));
  perform tests.expect_error(format('select public.close_room(%L)', rid), 'host_only');
  perform tests.login(tests.u(1));
  perform public.close_room(rid);
  perform tests.ok((select phase from public.rooms where id = rid) = 'EXPIRED', 'close: room is expired');
  perform public.close_room(rid);
  perform tests.login(tests.u(3));
  perform tests.expect_error(format('select public.join_room(%L, %L, %L)', rcode, 'متأخر', '🐼'), 'room_not_found');
end $$;

-- Keep the join rate limit from carrying over into the next suite.
reset role;
delete from public.join_attempts;

select 'HOST TOOLS PASSED';
