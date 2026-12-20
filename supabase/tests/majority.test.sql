-- امشي مع الأغلبية (migration 034). Run with scripts/test-db.sh after closest_wager.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;
select set_config('request.jwt.claims', '', false);

-- Known pool: regular questions are easy; one spare final per level.
update public.questions set status = 'draft' where game_type = 'majority';
do $$
declare i int; d text;
begin
  for i in 1..8 loop
    perform app_private.save_question(app_private.validate_question(jsonb_build_object(
      'game_type','majority','status','published','prompt','سؤال أغلبية عادي ' || i,'difficulty','easy',
      'options', '["شاي","قهوة","عصير","مية"]'::jsonb)) -> 'q', null);
  end loop;
  foreach d in array array['medium','hard'] loop
    perform app_private.save_question(app_private.validate_question(jsonb_build_object(
      'game_type','majority','status','published','prompt','سؤال أغلبية أخير ' || d,'difficulty',d,
      'options', '["شاي","قهوة","عصير","مية"]'::jsonb)) -> 'q', null);
  end loop;
end;
$$;

-- Testers: the owner's admin email, and one listed tester.
insert into app_private.admins (user_id, email) values (gen_random_uuid(), 'Owner@Example.com')
  on conflict do nothing;
insert into app_private.game_testers (email) values ('friend@example.com') on conflict do nothing;
-- The migration's card uses the starter pack; point it at this test pool.
update app_private.library_games set pack_id = null where game_type = 'majority';

create or replace function tests.maj_game() returns uuid language sql security definer as $$
  select id from app_private.library_games where game_type = 'majority' order by updated_at desc limit 1 $$;
grant execute on function tests.maj_game() to authenticated;

create table if not exists tests.maj_users (n int primary key, uid uuid not null);
grant all on tests.maj_users to authenticated;

-- Signs in as player n. Player 1 is a Google user with the owner's admin email (a tester).
create or replace function tests.maj_login(n int) returns void language sql security definer as $$
  select tests.login((select uid from tests.maj_users where maj_users.n = $1));
  select set_config('request.jwt.claims', case when $1 = 1
    then json_build_object('is_anonymous', false, 'email', 'owner@example.com')::text
    else json_build_object('is_anonymous', true)::text end, false);
$$;
grant execute on function tests.maj_login(int) to authenticated;

create or replace function tests.maj_pid(n int) returns uuid language sql security definer as $$
  select id from public.players where auth_user_id = (select uid from tests.maj_users where maj_users.n = $1)
   order by joined_at desc limit 1 $$;
grant execute on function tests.maj_pid(int) to authenticated;

create or replace function tests.maj_round(p_room uuid, p_n int) returns public.rounds language sql security definer as $$
  select * from public.rounds where room_id = p_room
   order by session_number desc, round_number desc limit 1 $$;
grant execute on function tests.maj_round(uuid, int) to authenticated;

-- New players every room (join rate limit). Player 1 hosts. Returns the room code.
create or replace function tests.maj_room(p_players int, p_rounds int) returns text language plpgsql security definer as $$
declare room jsonb; rid uuid; i int;
begin
  delete from tests.maj_users;
  insert into tests.maj_users select n, gen_random_uuid() from generate_series(1, p_players) n;
  perform tests.maj_login(1);
  room := public.create_room('هند', '🦊'); rid := (room ->> 'room_id')::uuid;
  update public.players set joined_at = now() - interval '1 hour' where room_id = rid;
  for i in 2..p_players loop
    perform tests.maj_login(i);
    perform public.join_room(room ->> 'code', 'لاعب ' || i, '🐼');
  end loop;
  perform tests.maj_login(1);
  perform public.update_room_settings(rid, 'majority', p_rounds, 30, array['easy']);
  perform public.start_game(rid);
  return room ->> 'code';
end;
$$;
grant execute on function tests.maj_room(int, int) to authenticated;

-- Submits choices[i] for player i (null = no answer) with picks[i] (null = default).
create or replace function tests.maj_play(p_code text, p_choices text[], p_picks int[] default '{}')
returns jsonb language plpgsql security definer as $$
declare rid uuid; rd public.rounds; i int;
begin
  select id into rid from public.rooms where code = p_code;
  rd := tests.maj_round(rid, 0);
  for i in 1..cardinality(p_choices) loop
    if p_choices[i] is not null then
      perform tests.maj_login(i);
      perform public.submit_answer(rd.id, p_choices[i], gen_random_uuid(), p_picks[i]);
    end if;
  end loop;
  if exists (select 1 from public.rounds where id = rd.id and state = 'ANSWERING') then
    perform app_private.finalize_round(rd.id);  -- deadline passed for the missing players
  end if;
  perform tests.maj_login(1);
  return public.get_room_snapshot(p_code);
end;
$$;
grant execute on function tests.maj_play(text, text[], int[]) to authenticated;

create or replace function tests.maj_results(snap jsonb) returns jsonb language sql as $$
  select jsonb_object_agg(x ->> 'player_id', x) from jsonb_array_elements(snap #> '{round,reveal,results}') x $$;
grant execute on function tests.maj_results(jsonb) to authenticated;

set role authenticated;

-- Testing switch -------------------------------------------------------------------
do $$
declare rid uuid; lib jsonb;
begin
  delete from tests.maj_users;
  insert into tests.maj_users select n, gen_random_uuid() from generate_series(1, 3) n;

  -- A guest can't pick the game, nor can a Google user who isn't a tester.
  perform tests.maj_login(2);
  rid := (public.create_room('ضيف', '🐼') ->> 'room_id')::uuid;
  perform tests.expect_error(format('select public.update_room_settings(%L, ''majority'', 3, 30)', rid), 'game_not_supported');
  perform tests.ok((public.list_library('', 0) -> 'rows') @> '[]'::jsonb
                   and not exists (select 1 from jsonb_array_elements(public.list_library('', 0) -> 'rows') c
                                    where c ->> 'game_type' = 'majority'), 'majority: hidden from guests in the library');
  perform set_config('request.jwt.claims', '{"is_anonymous":false,"email":"stranger@example.com"}', false);
  perform tests.expect_error(format('select public.update_room_settings(%L, ''majority'', 3, 30)', rid), 'game_not_supported');
  perform tests.expect_error(format('select public.host_library_game(%L, ''ضيف'', ''🐼'')',
    tests.maj_game()), 'game_unavailable');

  -- A listed tester (any letter case) can.
  perform set_config('request.jwt.claims', '{"is_anonymous":false,"email":"Friend@Example.com"}', false);
  perform public.update_room_settings(rid, 'majority', 3, 30);
  lib := (select c from jsonb_array_elements(public.list_library('', 0) -> 'rows') c where c ->> 'game_type' = 'majority');
  perform tests.ok(lib is not null and (lib ->> 'is_testing')::boolean, 'majority: a tester sees the card, marked as testing');

  -- The owner (admin email, signed in with Google) can host from the library.
  perform tests.maj_login(1);
  perform tests.ok((public.host_library_game(
    tests.maj_game(), 'هند', '🦊') ->> 'room_id') is not null,
    'majority: the owner can host it from the library');
end;
$$;

-- Clear majority, picks, and «alone» ------------------------------------------------------
do $$
declare rcode text; rid uuid; snap jsonb; pts jsonb; rd public.rounds; opts jsonb;
begin
  rcode := tests.maj_room(5, 2);
  select id into rid from public.rooms where code = rcode;
  rd := tests.maj_round(rid, 0);

  -- Options are the question's, in a frozen order; editing the question doesn't change the round.
  opts := rd.question_snapshot -> 'options';
  perform tests.ok(jsonb_array_length(opts) = 4 and opts @> '["شاي","قهوة","عصير","مية"]', 'majority: round freezes all options');
  reset role;
  update public.questions set options = '["أ","ب"]' where id = rd.question_id;
  set role authenticated;
  perform tests.ok((tests.maj_round(rid, 0)).question_snapshot -> 'options' = opts, 'majority: editing the question keeps the round');
  reset role;
  update public.questions set options = '["شاي","قهوة","عصير","مية"]' where id = rd.question_id;
  set role authenticated;

  perform tests.maj_login(2);
  perform tests.expect_error(format('select public.submit_answer(%L, ''كاكاو'', gen_random_uuid())', rd.id), 'invalid_choice');
  perform public.submit_answer(rd.id, 'شاي', gen_random_uuid());
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #> '{round,live_answers}' @> '[{"answer":"شاي"}]' and not (snap -> 'round' ? 'reveal')
                   and position('votes' in snap::text) = 0, 'majority: a player who answered sees live choices, no counts');
  perform tests.maj_login(1);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(not (snap -> 'round' ? 'live_answers') and (snap #>> '{round,submitted_count}')::int = 1
                   and position('"شاي"' in coalesce(snap #>> '{round,my_submission}', '')) = 0,
                   'majority: a player who has not answered sees only how many answered');

  -- p1, p2, p3 tea (p1 stakes 2); p4 coffee; p5 juice.
  perform tests.maj_login(1); perform public.submit_answer(rd.id, 'شاي', gen_random_uuid(), 2);
  perform tests.maj_login(3); perform public.submit_answer(rd.id, 'شاي', gen_random_uuid());
  perform tests.maj_login(4); perform public.submit_answer(rd.id, 'قهوة', gen_random_uuid());
  perform tests.maj_login(5); perform public.submit_answer(rd.id, 'عصير', gen_random_uuid());
  perform tests.maj_login(1);
  snap := public.get_room_snapshot(rcode);
  pts := tests.maj_results(snap);
  perform tests.ok(snap #>> '{round,state}' = 'REVEAL', 'majority: early lock reveals when everyone answered');
  perform tests.ok((pts -> tests.maj_pid(1)::text ->> 'points')::int = 2
                   and (pts -> tests.maj_pid(2)::text ->> 'points')::int = 1
                   and (pts -> tests.maj_pid(3)::text ->> 'points')::int = 1, 'majority: the crowd wins its own picks');
  perform tests.ok((pts -> tests.maj_pid(4)::text ->> 'points')::int = 0
                   and (pts -> tests.maj_pid(4)::text ->> 'point_pick')::int = 1
                   and pts -> tests.maj_pid(4)::text ->> 'outcome' = 'alone'
                   and pts -> tests.maj_pid(1)::text ->> 'outcome' = 'majority', 'majority: a lone pick loses, spends its value, is «alone»');
  perform tests.ok((select (o ->> 'votes')::int from jsonb_array_elements(snap #> '{round,reveal,options}') o where o ->> 'text' = 'شاي') = 3
                   and (select (o ->> 'votes')::int from jsonb_array_elements(snap #> '{round,reveal,options}') o where o ->> 'text' = 'مية') = 0
                   and jsonb_array_length(snap #> '{round,reveal,options}') = 4, 'majority: reveal counts every option, zero included');

  perform tests.expect_error(format('select public.review_player_answer(%L, %L, true)', rd.id, tests.maj_pid(4)), 'invalid_request');
  perform tests.maj_login(4);
  perform public.set_answer_reaction(rd.id, tests.maj_pid(1), 'laugh');
  perform tests.ok(true, 'majority: reactions work on the reveal; the host cannot review');
end;
$$;

-- Ties, everyone alone, unanimous, two players -------------------------------------------
do $$
declare snap jsonb; pts jsonb;
begin
  pts := tests.maj_results(tests.maj_play(tests.maj_room(5, 1), array['شاي','شاي','قهوة','قهوة','عصير']));
  perform tests.ok((pts -> tests.maj_pid(1)::text ->> 'points')::int = 1 and (pts -> tests.maj_pid(4)::text ->> 'points')::int = 1
                   and (pts -> tests.maj_pid(5)::text ->> 'points')::int = 0, 'majority: 2–2–1, both tied leaders win');

  pts := tests.maj_results(tests.maj_play(tests.maj_room(4, 1), array['شاي','قهوة','عصير','مية']));
  perform tests.ok(not exists (select 1 from jsonb_each(pts) e where (e.value ->> 'points')::int <> 0)
                   and pts -> tests.maj_pid(1)::text ->> 'outcome' = 'minority', 'majority: everyone alone, nobody wins');

  pts := tests.maj_results(tests.maj_play(tests.maj_room(3, 1), array['مية','مية','مية']));
  perform tests.ok(not exists (select 1 from jsonb_each(pts) e where (e.value ->> 'points')::int <> 1), 'majority: unanimous, everyone wins');

  pts := tests.maj_results(tests.maj_play(tests.maj_room(2, 1), array['شاي','قهوة']));
  perform tests.ok(not exists (select 1 from jsonb_each(pts) e where (e.value ->> 'points')::int <> 0), 'majority: two players apart, nobody wins');
  pts := tests.maj_results(tests.maj_play(tests.maj_room(2, 1), array['شاي','شاي']));
  perform tests.ok(not exists (select 1 from jsonb_each(pts) e where (e.value ->> 'points')::int <> 1), 'majority: two players together, both win');

  -- p3 doesn't answer: not counted, scores 0, spends the lowest value. p1 p2 tea win.
  snap := tests.maj_play(tests.maj_room(4, 2), array['شاي','شاي',null,'قهوة']);
  pts := tests.maj_results(snap);
  perform tests.ok((pts -> tests.maj_pid(1)::text ->> 'points')::int = 1 and (pts -> tests.maj_pid(3)::text ->> 'points')::int = 0
                   and (pts -> tests.maj_pid(3)::text ->> 'point_pick')::int = 1 and pts -> tests.maj_pid(3)::text ->> 'outcome' = 'no_answer'
                   and (select sum((o ->> 'votes')::int) from jsonb_array_elements(snap #> '{round,reveal,options}') o) = 3,
                   'majority: a timeout spends the lowest value and is not counted');
end;
$$;

-- Final wager -------------------------------------------------------------------------
do $$
declare rcode text; rid uuid; snap jsonb; pts jsonb; rd public.rounds;
begin
  rcode := tests.maj_room(4, 1);
  select id into rid from public.rooms where code = rcode;
  perform tests.maj_play(rcode, array['شاي','شاي','قهوة','عصير']);
  perform tests.maj_login(1);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok((snap #>> '{round,next_is_final}')::boolean, 'majority: last regular round announces the final');
  perform public.next_round(rid);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #>> '{room,phase}' = 'WAGER', 'majority: the final wager opens');

  perform tests.maj_login(1); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.maj_login(2); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.maj_login(3); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.maj_login(4); perform public.vote_final_difficulty(rid, 'medium');
  perform tests.maj_login(1); perform public.set_final_stake(rid, 20);
  perform tests.maj_login(2); perform public.set_final_stake(rid, 20);
  perform tests.maj_login(3); perform public.set_final_stake(rid, 20);
  perform tests.maj_login(4); perform public.set_final_stake(rid, 0);
  perform tests.maj_login(1);
  snap := public.get_room_snapshot(rcode);
  perform tests.ok((snap #>> '{round,is_final}')::boolean and snap #>> '{round,question,difficulty}' = 'hard', 'majority: the voted final starts');

  -- p1 and p4 (stake 0) pick water: water has 2 votes and wins. p2, p3 lose their stake.
  snap := tests.maj_play(rcode, array['مية','قهوة','عصير','مية']);
  pts := tests.maj_results(snap);
  perform tests.ok((pts -> tests.maj_pid(1)::text ->> 'points')::int = 20 and (pts -> tests.maj_pid(2)::text ->> 'points')::int = -20
                   and (pts -> tests.maj_pid(3)::text ->> 'points')::int = -20 and (pts -> tests.maj_pid(4)::text ->> 'points')::int = 0
                   and pts -> tests.maj_pid(1)::text ->> 'point_pick' is null, 'majority: final pays ±20; a stake-0 vote still counts');
  perform public.next_round(rid);
  perform tests.ok(public.get_room_snapshot(rcode) #>> '{room,phase}' = 'FINISHED', 'majority: leaderboard after the final');
end;
$$;

reset role;
select set_config('request.jwt.claims', '', false);
select 'MAJORITY PASSED';
