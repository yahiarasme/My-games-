-- طلّع المشترك (migration 037). Run with scripts/test-db.sh after the majority tests.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;
select set_config('request.jwt.claims', '', false);

-- Known pool: regular questions are easy; one spare final per level.
update public.questions set status = 'draft' where game_type = 'common';
do $$
declare i int; d text;
begin
  for i in 1..8 loop
    perform app_private.save_question(app_private.validate_question(jsonb_build_object(
      'game_type','common','status','published','prompt','سؤال أغلبية عادي ' || i,'difficulty','easy',
      'options', '["شاي","قهوة","عصير","مية"]'::jsonb,
      'accepted_answers', '[{"answer":"مشروبات","aliases":["مشروب"]}]'::jsonb)) -> 'q', null);
  end loop;
  foreach d in array array['medium','hard'] loop
    perform app_private.save_question(app_private.validate_question(jsonb_build_object(
      'game_type','common','status','published','prompt','سؤال أغلبية أخير ' || d,'difficulty',d,
      'options', '["شاي","قهوة","عصير","مية"]'::jsonb,
      'accepted_answers', '[{"answer":"مشروبات","aliases":["مشروب"]}]'::jsonb)) -> 'q', null);
  end loop;
end;
$$;

-- Testers: the owner's admin email, and one listed tester.
insert into app_private.admins (user_id, email) values (gen_random_uuid(), 'Owner@Example.com')
  on conflict do nothing;
insert into app_private.game_testers (email) values ('friend@example.com') on conflict do nothing;
-- The migration's card uses the starter pack; point it at this test pool.
update app_private.library_games set pack_id = null where game_type = 'common';

create or replace function tests.cm_game() returns uuid language sql security definer as $$
  select id from app_private.library_games where game_type = 'common' order by updated_at desc limit 1 $$;
grant execute on function tests.cm_game() to authenticated;

create table if not exists tests.cm_users (n int primary key, uid uuid not null);
grant all on tests.cm_users to authenticated;

-- Signs in as player n. Player 1 is a Google user with the owner's admin email (a tester).
create or replace function tests.cm_login(n int) returns void language sql security definer as $$
  select tests.login((select uid from tests.cm_users where cm_users.n = $1));
  select set_config('request.jwt.claims', case when $1 = 1
    then json_build_object('is_anonymous', false, 'email', 'owner@example.com')::text
    else json_build_object('is_anonymous', true)::text end, false);
$$;
grant execute on function tests.cm_login(int) to authenticated;

create or replace function tests.cm_pid(n int) returns uuid language sql security definer as $$
  select id from public.players where auth_user_id = (select uid from tests.cm_users where cm_users.n = $1)
   order by joined_at desc limit 1 $$;
grant execute on function tests.cm_pid(int) to authenticated;

create or replace function tests.cm_round(p_room uuid, p_n int) returns public.rounds language sql security definer as $$
  select * from public.rounds where room_id = p_room
   order by session_number desc, round_number desc limit 1 $$;
grant execute on function tests.cm_round(uuid, int) to authenticated;

-- New players every room (join rate limit). Player 1 hosts. Returns the room code.
create or replace function tests.cm_room(p_players int, p_rounds int) returns text language plpgsql security definer as $$
declare room jsonb; rid uuid; i int;
begin
  delete from tests.cm_users;
  insert into tests.cm_users select n, gen_random_uuid() from generate_series(1, p_players) n;
  perform tests.cm_login(1);
  room := public.create_room('هند', '🦊'); rid := (room ->> 'room_id')::uuid;
  update public.players set joined_at = now() - interval '1 hour' where room_id = rid;
  for i in 2..p_players loop
    perform tests.cm_login(i);
    perform public.join_room(room ->> 'code', 'لاعب ' || i, '🐼');
  end loop;
  perform tests.cm_login(1);
  perform public.update_room_settings(rid, 'common', p_rounds, 30, array['easy']);
  perform public.start_game(rid);
  return room ->> 'code';
end;
$$;
grant execute on function tests.cm_room(int, int) to authenticated;

-- Submits choices[i] for player i (null = no answer) with picks[i] (null = default).
create or replace function tests.cm_play(p_code text, p_choices text[], p_picks int[] default '{}')
returns jsonb language plpgsql security definer as $$
declare rid uuid; rd public.rounds; i int;
begin
  select id into rid from public.rooms where code = p_code;
  rd := tests.cm_round(rid, 0);
  for i in 1..cardinality(p_choices) loop
    if p_choices[i] is not null then
      perform tests.cm_login(i);
      perform public.submit_answer(rd.id, p_choices[i], gen_random_uuid(), p_picks[i]);
    end if;
  end loop;
  if exists (select 1 from public.rounds where id = rd.id and state = 'ANSWERING') then
    perform app_private.finalize_round(rd.id);  -- deadline passed for the missing players
  end if;
  perform tests.cm_login(1);
  return public.get_room_snapshot(p_code);
end;
$$;
grant execute on function tests.cm_play(text, text[], int[]) to authenticated;

create or replace function tests.cm_results(snap jsonb) returns jsonb language sql as $$
  select jsonb_object_agg(x ->> 'player_id', x) from jsonb_array_elements(snap #> '{round,reveal,results}') x $$;
grant execute on function tests.cm_results(jsonb) to authenticated;

-- Validation -----------------------------------------------------------------------------
do $$
declare v jsonb;
begin
  v := app_private.validate_question(jsonb_build_object('game_type','common','prompt','إيه المشترك؟','difficulty','easy',
    'status','draft','options','["أ","ب","ج"]'::jsonb,'accepted_answers','["س"]'::jsonb));
  perform tests.ok(v -> 'errors' @> '[{"field":"options"}]', 'common: 3 words are refused');
  v := app_private.validate_question(jsonb_build_object('game_type','common','prompt','إيه المشترك؟','difficulty','easy',
    'status','draft','options','["أ","ب","ج","د","هـ","و"]'::jsonb,'accepted_answers','["س"]'::jsonb));
  perform tests.ok(v -> 'errors' @> '[{"field":"options"}]', 'common: 6 words are refused');
  v := app_private.validate_question(jsonb_build_object('game_type','common','prompt','إيه المشترك؟','difficulty','easy',
    'status','draft','options','["أ","ب","ج","د"]'::jsonb));
  perform tests.ok(v -> 'errors' @> '[{"field":"accepted_answers"}]', 'common: needs an accepted answer');
  v := app_private.validate_question(jsonb_build_object('game_type','common','prompt','إيه المشترك؟','difficulty','easy',
    'status','draft','options','["أ","ب","ج","د","هـ"]'::jsonb,'accepted_answers','[{"answer":"س","aliases":["ص"]}]'::jsonb));
  perform tests.ok(jsonb_array_length(v -> 'errors') = 0 and jsonb_array_length(v #> '{q,options}') = 5
                   and jsonb_array_length(v #> '{q,accepted_answers}') = 1, 'common: 5 words and an answer are valid');
end;
$$;

set role authenticated;

-- Testing switch ---------------------------------------------------------------------------
do $$
declare rid uuid;
begin
  delete from tests.cm_users;
  insert into tests.cm_users select n, gen_random_uuid() from generate_series(1, 2) n;
  perform tests.cm_login(2);
  rid := (public.create_room('ضيف', '🐼') ->> 'room_id')::uuid;
  perform tests.expect_error(format('select public.update_room_settings(%L, ''common'', 3, 30)', rid), 'game_not_supported');
  perform tests.cm_login(1);
  perform tests.ok((public.host_library_game(tests.cm_game(), 'هند', '🦊') ->> 'room_id') is not null,
                   'common: the owner can host it from the library');
end;
$$;

-- Regular round: every accepted answer wins; host judges the unknown ------------------------------
do $$
declare rcode text; rid uuid; snap jsonb; pts jsonb; rd public.rounds;
begin
  rcode := tests.cm_room(5, 2);
  select id into rid from public.rooms where code = rcode;
  rd := tests.cm_round(rid, 0);
  perform tests.ok(jsonb_array_length(rd.question_snapshot -> 'options') = 4
                   and position('مشروبات' in rd.question_snapshot::text) = 0, 'common: round shows the words, never the key');

  perform tests.cm_login(1); perform public.submit_answer(rd.id, 'مشروبات', gen_random_uuid(), 2);
  perform tests.cm_login(2); perform public.submit_answer(rd.id, 'مشروب', gen_random_uuid());
  snap := public.get_room_snapshot(rcode);
  perform tests.ok(snap #> '{round,live_answers}' @> '[{"answer":"مشروب"}]' and not (snap -> 'round' ? 'reveal'),
                   'common: live answers after answering, no verdicts');
  perform tests.cm_login(3); perform public.submit_answer(rd.id, 'اكل', gen_random_uuid(), 1);
  perform tests.cm_login(4); perform public.submit_answer(rd.id, 'حاجة سخنة', gen_random_uuid());
  snap := tests.cm_play(rcode, array[null,null,null,null]);
  pts := tests.cm_results(snap);
  perform tests.ok((pts -> tests.cm_pid(1)::text ->> 'points')::int = 2
                   and (pts -> tests.cm_pid(2)::text ->> 'points')::int = 1
                   and (pts -> tests.cm_pid(1)::text ->> 'same_count') is null,
                   'common: two players with the same accepted answer both win their picks');
  perform tests.ok((pts -> tests.cm_pid(3)::text ->> 'points')::int = 0 and pts -> tests.cm_pid(3)::text ->> 'status' = 'unknown'
                   and pts -> tests.cm_pid(5)::text ->> 'status' = 'none', 'common: unknown answers wait; no answer scores zero');
  perform tests.expect_error(format('select public.next_round(%L)', rid), 'review_pending');

  -- A group verdict re-scores through the common rule module.
  perform public.review_answers(rd.id, array[tests.cm_results(public.get_room_snapshot(rcode)) -> tests.cm_pid(3)::text ->> 'normalized'], 'correct', null);
  pts := tests.cm_results(public.get_room_snapshot(rcode));
  perform tests.ok((pts -> tests.cm_pid(3)::text ->> 'points')::int = 1 and pts -> tests.cm_pid(3)::text ->> 'status' = 'accepted',
                   'common: a group verdict re-scores the answer');
  perform public.review_player_answer(rd.id, tests.cm_pid(4), false);
  pts := tests.cm_results(public.get_room_snapshot(rcode));
  perform tests.ok((pts -> tests.cm_pid(4)::text ->> 'points')::int = 0 and (pts -> tests.cm_pid(3)::text ->> 'points')::int = 1,
                   'common: an individual verdict changes only that player');
  perform public.next_round(rid);
end;
$$;

-- Final wager -------------------------------------------------------------------------------
do $$
declare rcode text; rid uuid; snap jsonb; pts jsonb;
begin
  rcode := tests.cm_room(3, 1);
  select id into rid from public.rooms where code = rcode;
  perform tests.cm_play(rcode, array['مشروبات','مشروب','غلط']);
  perform tests.cm_login(1);
  perform public.review_player_answer((tests.cm_round(rid, 0)).id, tests.cm_pid(3), false);
  perform public.next_round(rid);
  perform tests.ok(public.get_room_snapshot(rcode) #>> '{room,phase}' = 'WAGER', 'common: the final wager opens');
  perform tests.cm_login(1); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.cm_login(2); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.cm_login(3); perform public.vote_final_difficulty(rid, 'hard');
  perform tests.cm_login(1); perform public.set_final_stake(rid, 20);
  perform tests.cm_login(2); perform public.set_final_stake(rid, 20);
  perform tests.cm_login(3); perform public.set_final_stake(rid, 20);
  snap := tests.cm_play(rcode, array['مشروبات','مشروب','غلط']);
  pts := tests.cm_results(snap);
  perform tests.ok((pts -> tests.cm_pid(1)::text ->> 'points')::int = 20 and (pts -> tests.cm_pid(2)::text ->> 'points')::int = 20
                   and (pts -> tests.cm_pid(3)::text ->> 'points')::int = -20, 'common: final pays +20 to everyone right, -20 otherwise');
end;
$$;

reset role;
select set_config('request.jwt.claims', '', false);
select 'COMMON PASSED';
