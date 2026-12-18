-- Final wager for الأقرب صح (migration 019). Run with scripts/test-db.sh after final_wager.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;

-- Known pool: one regular question and one final per difficulty. No answer-count bands for closest.
update public.questions set status = 'draft' where game_type = 'closest';
do $$
declare d text;
begin
  perform app_private.save_question(app_private.validate_question(
    '{"game_type":"closest","status":"published","prompt":"سؤال أقرب عادي","difficulty":"easy","numeric_target":100}') -> 'q', null);
  foreach d in array array['easy','medium','hard'] loop
    perform app_private.save_question(app_private.validate_question(jsonb_build_object(
      'game_type','closest','status','published','prompt','سؤال أقرب أخير ' || d,'difficulty',d,'numeric_target',-13)) -> 'q', null);
  end loop;
end;
$$;

create or replace function tests.closest_wager_room(p_players int) returns text language plpgsql security definer as $$
declare room jsonb; rid uuid; rd public.rounds; i int;
begin
  perform tests.login(tests.u(1));
  room := public.create_room('هند', '🦊'); rid := (room ->> 'room_id')::uuid;
  update public.players set joined_at = now() - interval '1 hour' where room_id = rid;
  for i in 2..p_players loop
    perform tests.login(tests.u(i));
    perform public.join_room(room ->> 'code', 'لاعب ' || i, '🐼');
  end loop;
  perform tests.login(tests.u(1));
  perform public.update_room_settings(rid, 'closest', 1, 30, array['easy']);
  perform public.start_game(rid);
  select * into rd from public.rounds where room_id = rid and round_number = 1;
  for i in 1..p_players loop
    perform tests.login(tests.u(i));
    perform public.submit_answer(rd.id, (90 + i)::text, gen_random_uuid());
  end loop;
  perform tests.login(tests.u(1));
  perform public.next_round(rid);
  return room ->> 'code';
end;
$$;
grant execute on function tests.closest_wager_room(int) to authenticated;

set role authenticated;

do $$
declare rcode text; rid uuid; snap jsonb; rd public.rounds; pts jsonb; regular int;
begin
  rcode := tests.closest_wager_room(4);
  select r.id into rid from public.rooms r where r.code = rcode;
  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'WAGER' and snap #> '{wager,available}' = '["easy","medium","hard"]'::jsonb,
                   'closest: last round opens the wager with every level that has a spare question');
  regular := (select (x ->> 'score')::int from jsonb_array_elements(snap -> 'players') x where x ->> 'id' = tests.pid(3)::text);

  perform tests.login(tests.u(1)); perform public.vote_final_difficulty(rid, 'medium');
  perform tests.login(tests.u(2)); perform public.vote_final_difficulty(rid, 'medium');
  perform tests.login(tests.u(3)); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.login(tests.u(4)); perform public.vote_final_difficulty(rid, 'medium');
  -- p1, p2, p3 stake 20; p4 stakes 0.
  perform tests.login(tests.u(1)); perform public.set_final_stake(rid, 20);
  perform tests.login(tests.u(2)); perform public.set_final_stake(rid, 20);
  perform tests.login(tests.u(3)); perform public.set_final_stake(rid, 20);
  perform tests.login(tests.u(4)); perform public.set_final_stake(rid, 0);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'ANSWERING' and (snap #>> '{round,is_final}')::boolean
                   and snap #>> '{round,question,difficulty}' = 'medium', 'closest: the voted final starts');

  -- target -13: p1 and p2 tie at distance 2 (win), p3 is further (lose), p4 is exact but staked 0.
  rd := tests.final_round(rid);
  perform tests.login(tests.u(1)); perform public.submit_answer(rd.id, '-15', gen_random_uuid());
  perform tests.login(tests.u(2)); perform public.submit_answer(rd.id, '-11', gen_random_uuid());
  perform tests.login(tests.u(3)); perform public.submit_answer(rd.id, '600', gen_random_uuid());
  perform tests.login(tests.u(4)); perform public.submit_answer(rd.id, '-13', gen_random_uuid());

  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  select jsonb_object_agg(x ->> 'player_id', x) into pts from jsonb_array_elements(snap #> '{round,reveal,results}') x;
  -- p4 is exact, so only p4 is closest: p1 and p2 lose too.
  perform tests.ok((pts -> tests.pid(4)::text ->> 'points')::int = 0 and (pts -> tests.pid(4)::text ->> 'stake')::int = 0,
                   'closest: exact answer with stake 0 scores nothing');
  perform tests.ok((pts -> tests.pid(1)::text ->> 'points')::int = -20 and (pts -> tests.pid(3)::text ->> 'points')::int = -20
                   and (pts -> tests.pid(1)::text ->> 'stake')::int = 20,
                   'closest: stake 20 and not the closest = -20 (a stake-0 player still counts as closest)');
  perform tests.ok(pts -> tests.pid(1)::text ->> 'point_pick' is null, 'closest: the final spends no regular pick');

  perform public.review_player_answer(rd.id, tests.pid(1), true);
  snap := public.get_room_snapshot(rcode);
  select jsonb_object_agg(x ->> 'player_id', x) into pts from jsonb_array_elements(snap #> '{round,reveal,results}') x;
  perform tests.ok((pts -> tests.pid(1)::text ->> 'points')::int = 20, 'closest: host can award a final wager');
  perform public.review_player_answer(rd.id, tests.pid(1), false);

  perform public.next_round(rid);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'FINISHED', 'closest: leaderboard after the final');
  perform tests.ok((select (x ->> 'score')::int from jsonb_array_elements(snap -> 'players') x
                     where x ->> 'id' = tests.pid(3)::text) = regular - 20, 'closest: totals include the lost wager');
end;
$$;

-- Ties all win, and a player who did not answer loses a 20 stake.
-- Vote hard: the easy regular round can draw an easy final question, which made this flaky.
do $$
declare rcode text; rid uuid; snap jsonb; rd public.rounds; pts jsonb;
begin
  rcode := tests.closest_wager_room(3);
  select r.id into rid from public.rooms r where r.code = rcode;
  perform tests.login(tests.u(1)); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.login(tests.u(2)); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.login(tests.u(3)); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.login(tests.u(1)); perform public.set_final_stake(rid, 20);
  perform tests.login(tests.u(2)); perform public.set_final_stake(rid, 20);
  perform tests.login(tests.u(3)); perform public.set_final_stake(rid, 20);
  rd := tests.final_round(rid);
  perform tests.login(tests.u(1)); perform public.submit_answer(rd.id, '-15', gen_random_uuid());
  perform tests.login(tests.u(2)); perform public.submit_answer(rd.id, '-11', gen_random_uuid());
  reset role;
  update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where id = rd.id;
  set role authenticated;
  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  select jsonb_object_agg(x ->> 'player_id', x) into pts from jsonb_array_elements(snap #> '{round,reveal,results}') x;
  perform tests.ok((pts -> tests.pid(1)::text ->> 'points')::int = 20 and (pts -> tests.pid(2)::text ->> 'points')::int = 20,
                   'closest: tied closest answers both win +20');
  perform tests.ok((pts -> tests.pid(3)::text ->> 'points')::int = -20, 'closest: no answer with stake 20 = -20');
end;
$$;

-- No spare closest question: straight to the leaderboard.
reset role;
update public.questions set status = 'draft' where game_type = 'closest' and prompt like 'سؤال أقرب أخير%';
set role authenticated;
do $$
declare rcode text;
begin
  rcode := tests.closest_wager_room(2);
  perform tests.ok(public.get_room_snapshot(rcode) #>> '{room,phase}' = 'FINISHED', 'closest: no spare question skips the wager');
end;
$$;

reset role;
select 'closest wager tests PASSED';
