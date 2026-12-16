-- Final wager question (migration 012). Run with scripts/test-db.sh after engine tests.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;

-- Known question pool: two regular questions plus one final question per difficulty.
update public.questions set status = 'draft' where game_type = 'unique_answer';
do $$
declare
  q jsonb := '{"game_type":"unique_answer","status":"published","accepted_answers":[
    {"answer":"مصر","aliases":[]},{"answer":"المغرب","aliases":[]},{"answer":"تونس","aliases":[]},{"answer":"ليبيا","aliases":[]}]}';
  d text;
begin
  perform app_private.save_question(app_private.validate_question(q || '{"prompt":"وجبة عادية أولى","difficulty":"easy"}') -> 'q', null);
  perform app_private.save_question(app_private.validate_question(q || '{"prompt":"وجبة عادية ثانية","difficulty":"easy"}') -> 'q', null);
  foreach d in array array['easy', 'medium', 'hard'] loop
    perform app_private.save_question(
      app_private.validate_question(q || jsonb_build_object('prompt', 'سؤال أخير ' || d, 'difficulty', d)) -> 'q', null);
  end loop;
end;
$$;

-- Plays a 1-round unique_answer match with 4 players until the wager opens.
-- Returns room id; player auth ids are in tests.wager_users.
create table if not exists tests.wager_users (n int primary key, uid uuid not null);
grant all on tests.wager_users to authenticated;
delete from tests.wager_users;
insert into tests.wager_users select n, gen_random_uuid() from generate_series(1, 4) n;

create or replace function tests.pid(n int) returns uuid language sql security definer as $$
  select id from public.players where auth_user_id = (select uid from tests.wager_users where n = $1) order by joined_at desc limit 1 $$;
grant execute on function tests.pid(int) to authenticated;

create or replace function tests.final_round(p_room uuid) returns public.rounds language sql security definer as $$
  select * from public.rounds where room_id = p_room and is_final $$;
grant execute on function tests.final_round(uuid) to authenticated;

create or replace function tests.u(n int) returns uuid language sql as $$ select uid from tests.wager_users where n = $1 $$;
grant execute on function tests.u(int) to authenticated;

create or replace function tests.wager_room(p_players int default 4) returns text language plpgsql security definer as $$
declare room jsonb; rid uuid; rd public.rounds; i int;
begin
  perform tests.login(tests.u(1));
  room := public.create_room('هند', '🦊'); rid := (room ->> 'room_id')::uuid;
  update public.players set joined_at = now() - interval '1 hour' where room_id = rid; -- dodge the rate limit
  for i in 2..p_players loop
    perform tests.login(tests.u(i));
    perform public.join_room(room ->> 'code', 'لاعب ' || i, '🐼');
  end loop;
  perform tests.login(tests.u(1));
  perform public.update_room_settings(rid, 'unique_answer', 1, 30, array['easy']);
  perform public.start_game(rid);
  select * into rd from public.rounds where room_id = rid and round_number = 1;
  -- everybody answers a different correct answer: 1 point each (up to 4 players)
  for i in 1..p_players loop
    perform tests.login(tests.u(i));
    perform public.submit_answer(rd.id, (array['مصر', 'المغرب', 'تونس', 'ليبيا'])[i], gen_random_uuid());
  end loop;
  perform tests.login(tests.u(1));
  perform public.next_round(rid);
  return room ->> 'code';
end;
$$;
grant execute on function tests.wager_room(int) to authenticated;
grant execute on function tests.u(int) to authenticated;

set role authenticated;

do $$
declare
  rcode text; rid uuid; snap jsonb; rd public.rounds; i int; pid uuid;
  pts jsonb; me_pts int;
begin
  rcode := tests.wager_room();
  select r.id into rid from public.rooms r where r.code = rcode;
  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'WAGER' and snap #>> '{wager,stage}' = 'vote',
                   'after the last round the room moves to the final wager, not the leaderboard');
  perform tests.ok((snap #>> '{wager,eligible_count}')::int = 4 and (snap #>> '{wager,done_count}')::int = 0, 'nobody has voted yet');
  perform tests.ok(snap #>> '{round,next_is_final}' = 'true', 'the last regular round announces the final question');

  perform tests.expect_error(format('select public.vote_final_difficulty(%L, ''extreme'')', rid), 'invalid_request');
  perform tests.expect_error(format('select public.set_final_stake(%L, 20)', rid), 'invalid_phase');
  perform tests.expect_error(format('select public.next_round(%L)', rid), 'invalid_phase');

  -- 3 votes for hard, 1 for easy: hard wins.
  perform public.vote_final_difficulty(rid, 'easy');
  perform public.vote_final_difficulty(rid, 'hard');             -- changing a vote is allowed
  perform tests.login(tests.u(2)); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.login(tests.u(3)); perform public.vote_final_difficulty(rid, 'hard');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{wager,stage}' = 'vote' and (snap #>> '{wager,done_count}')::int = 3 and snap #>> '{wager,my_vote}' = 'hard',
                   'vote stage waits for the last player');
  perform tests.login(tests.u(4)); perform public.vote_final_difficulty(rid, 'hard');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{wager,stage}' = 'stake' and snap #>> '{wager,difficulty}' = 'hard'
                   and (snap #>> '{wager,votes,hard}')::int = 4, 'majority picks the difficulty and opens the stake stage');
  perform tests.expect_error(format('select public.vote_final_difficulty(%L, ''easy'')', rid), 'invalid_phase');
  perform tests.expect_error(format('select public.set_final_stake(%L, 10)', rid), 'invalid_request');

  -- p1 stakes 20 and answers correctly+uniquely (+20); p2 stakes 20 and answers wrong (-20);
  -- p3 stakes 20 and duplicates p1's answer... p4 stakes 0 and answers correctly.
  perform tests.login(tests.u(1)); perform public.set_final_stake(rid, 20);
  perform tests.login(tests.u(2)); perform public.set_final_stake(rid, 20);
  perform tests.login(tests.u(3)); perform public.set_final_stake(rid, 20);
  perform tests.login(tests.u(4)); perform public.set_final_stake(rid, 0);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'ANSWERING' and (snap #>> '{round,is_final}')::boolean
                   and snap #>> '{round,question,difficulty}' = 'hard', 'all stakes in: the final hard question starts');
  perform tests.ok((snap #>> '{round,round_number}')::int = 2 and (snap #>> '{round,eligible_count}')::int = 4, 'final round is round 2 with all four players');

  rd := tests.final_round(rid);
  -- answers: p1 مصر (unique), p2 فرنسا (wrong, host will keep it wrong), p3 المغرب + p4 المغرب (duplicate)
  perform tests.login(tests.u(1)); perform public.submit_answer(rd.id, 'مصر', gen_random_uuid());
  perform tests.login(tests.u(2)); perform public.submit_answer(rd.id, 'فرنسا', gen_random_uuid());
  perform tests.login(tests.u(3)); perform public.submit_answer(rd.id, 'المغرب', gen_random_uuid());
  perform tests.login(tests.u(4)); perform public.submit_answer(rd.id, 'المغرب', gen_random_uuid());

  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  select jsonb_object_agg(x ->> 'player_id', x) into pts from jsonb_array_elements(snap #> '{round,reveal,results}') x;
  perform tests.ok((pts -> tests.pid(1)::text ->> 'points')::int = 20,
                   'stake 20 + unique correct answer = +20');
  perform tests.ok((pts -> tests.pid(3)::text ->> 'points')::int = -20,
                   'stake 20 + duplicated answer = -20');
  perform tests.ok((pts -> tests.pid(4)::text ->> 'points')::int = 0
                   and (pts -> tests.pid(4)::text ->> 'stake')::int = 0,
                   'stake 0 never changes the score');
  perform tests.ok((pts -> tests.pid(2)::text ->> 'status') = 'unknown',
                   'an unknown answer waits for the host');
  perform tests.expect_error(format('select public.next_round(%L)', rid), 'review_pending');

  -- Host override works exactly like a normal round: accept it as unique → +20.
  perform public.review_answers(rd.id, array[(pts -> tests.pid(2)::text ->> 'normalized')], 'correct');
  snap := public.get_room_snapshot(rcode);
  select jsonb_object_agg(x ->> 'player_id', x) into pts from jsonb_array_elements(snap #> '{round,reveal,results}') x;
  perform tests.ok((pts -> tests.pid(2)::text ->> 'points')::int = 20,
                   'host override to correct turns a lost wager into +20');
  perform public.review_answers(rd.id, array[(pts -> tests.pid(2)::text ->> 'normalized')], 'wrong');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok((select (x ->> 'score')::int from jsonb_array_elements(snap -> 'players') x
                     where x ->> 'id' = tests.pid(2)::text) = 1 - 20,
                   'totals include the wager: 1 (round 1) - 20');

  perform tests.login(tests.u(2));
  perform tests.expect_error(format('select public.next_round(%L)', rid), 'host_only');
  perform tests.login(tests.u(1));
  perform public.next_round(rid);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'FINISHED', 'after the final question the leaderboard shows');
  perform tests.ok((select (x ->> 'score')::int from jsonb_array_elements(snap -> 'players') x
                     where x ->> 'id' = tests.pid(1)::text) = 21,
                   'winner total: 1 + 20');
  perform public.play_again(rid);
  perform tests.ok((select wager is null from public.rooms where id = rid), 'play again clears the wager');
end;
$$;

-- Timeouts: no votes → random difficulty; no stake → stake 0; late calls rejected.
do $$
declare rcode text; rid uuid; snap jsonb; rd public.rounds;
begin
  rcode := tests.wager_room(3);
  select r.id into rid from public.rooms r where r.code = rcode;
  perform tests.login(tests.u(2));
  perform public.vote_final_difficulty(rid, 'medium');
  reset role;
  update public.rooms set wager = jsonb_set(wager, '{deadline_at}', to_jsonb(clock_timestamp() - interval '1 second')) where id = rid;
  set role authenticated;
  perform tests.expect_error(format('select public.vote_final_difficulty(%L, ''easy'')', rid), 'wager_closed');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{wager,stage}' = 'stake' and snap #>> '{wager,difficulty}' = 'medium',
                   'vote deadline: players who did not vote count for nothing');

  reset role;
  update public.rooms set wager = jsonb_set(wager, '{deadline_at}', to_jsonb(clock_timestamp() - interval '1 second')) where id = rid;
  set role authenticated;
  perform tests.login(tests.u(1));
  perform tests.expect_error(format('select public.set_final_stake(%L, 20)', rid), 'wager_closed');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'ANSWERING' and (snap #>> '{round,is_final}')::boolean, 'stake deadline starts the final question');
  rd := tests.final_round(rid);
  perform tests.login(tests.u(1)); perform public.submit_answer(rd.id, 'مصر', gen_random_uuid());
  reset role;
  update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where id = rd.id;
  set role authenticated;
  perform tests.login(tests.u(1));
  snap := public.get_room_snapshot(rcode);
  perform tests.ok((select bool_and((x ->> 'points')::int = 0) from jsonb_array_elements(snap #> '{round,reveal,results}') x),
                   'nobody staked in time: everyone plays at stake 0 and no score moves');
end;
$$;

-- Nothing left to ask: straight to the leaderboard. Spectators who joined during the wager don't play.
do $$
declare rcode text; rid uuid; snap jsonb; late uuid := gen_random_uuid();
begin
  rcode := tests.wager_room(2);
  select r.id into rid from public.rooms r where r.code = rcode;
  perform tests.login(late); perform public.join_room(rcode, 'متأخر', '🐸');
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{wager,i_am_eligible}' = 'false', 'a player who joins during the wager spectates the final');
  perform tests.expect_error(format('select public.vote_final_difficulty(%L, ''easy'')', rid), 'not_eligible');
  perform tests.login(tests.u(1)); perform public.vote_final_difficulty(rid, 'easy');
  perform tests.login(tests.u(2)); perform public.vote_final_difficulty(rid, 'easy');
  perform tests.login(tests.u(1)); perform public.set_final_stake(rid, 0);
  perform tests.login(tests.u(2)); perform public.set_final_stake(rid, 0);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok((snap #>> '{round,eligible_count}')::int = 2, 'final round is frozen to the wager players');
end;
$$;

-- No spare question left: straight to the leaderboard, the match never fails.
reset role;
update public.questions set status = 'draft' where game_type = 'unique_answer' and prompt <> 'وجبة عادية أولى';
do $$
declare rcode text; snap jsonb;
begin
  rcode := tests.wager_room(2);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'FINISHED', 'no spare question: the leaderboard shows right after the last round');
end;
$$;

reset role;
select 'final wager tests PASSED';
