-- Engine tests for slice 1 (الأقرب صح). Run with scripts/test-db.sh.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = warning;

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false);
$$;

create or replace function tests.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
declare v_msg text;
begin
  begin
    execute p_sql;
  exception when others then
    v_msg := sqlerrm;
    if v_msg not like p_code || '%' then
      raise exception 'FAIL: expected "%" from [%], got "%"', p_code, p_sql, v_msg;
    end if;
    return;
  end;
  raise exception 'FAIL: expected "%" but [%] succeeded', p_code, p_sql;
end;
$$;

create or replace function tests.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'FAIL: %', p_label; end if;
  raise notice 'ok - %', p_label;
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;
set client_min_messages = notice;

\set host  '''11111111-1111-1111-1111-111111111111'''
\set g1    '''22222222-2222-2222-2222-222222222222'''
\set g2    '''33333333-3333-3333-3333-333333333333'''
\set late  '''44444444-4444-4444-4444-444444444444'''
\set other '''55555555-5555-5555-5555-555555555555'''

set role authenticated;

-- Auth -----------------------------------------------------------------------
select tests.login(null);
select tests.expect_error($$select public.create_room('هند', '🦊')$$, 'not_authenticated');

-- Room creation and joining ---------------------------------------------------
select tests.login(:host);
select tests.expect_error($$select public.create_room('   ', '🦊')$$, 'invalid_name');
select r->>'code' as code, r->>'room_id' as room_id, r->>'player_id' as host_pid
  from (select public.create_room('  هند   علي ', '🦊') r) x \gset
select tests.ok(:'code' ~ '^[A-Z2-9]{6}$', 'room code is 6 unambiguous characters');

select tests.login(:g1);
select tests.expect_error($$select public.join_room('ZZZZZZ', 'سارة', '🐼')$$, 'room_not_found');
select (public.join_room(lower(:'code'), 'سارة', '🐼')) ->> 'player_id' as g1_pid \gset
select tests.ok((public.join_room(:'code', 'اسم جديد', '🐸') ->> 'player_id') = :'g1_pid',
                'rejoining returns the same player (stable identity)');
select tests.ok((public.join_room(:'code', 'اسم جديد', '🐸') ->> 'rejoined')::boolean, 'rejoin is flagged');

select tests.login(:g2);
select (public.join_room(:'code', 'عمر', '🐯')) ->> 'player_id' as g2_pid \gset

-- Direct table access is denied ------------------------------------------------
select tests.expect_error($$select * from public.players$$, 'permission denied');
select tests.expect_error($$select * from public.private_answer_keys$$, 'permission denied');
select tests.expect_error($$select * from public.questions$$, 'permission denied');
select tests.expect_error($$select * from public.submissions$$, 'permission denied');
select tests.expect_error($$update public.rooms set phase = 'FINISHED'$$, 'permission denied');
select tests.expect_error($$select app_private.finalize_round(gen_random_uuid())$$, 'permission denied');
select tests.ok((select count(*) from public.rooms) = 1, 'member sees only their own room row');

select tests.login(:other);
select tests.ok((select count(*) from public.rooms) = 0, 'non-member sees no room rows');
select tests.expect_error(format('select public.get_room_snapshot(%L)', :'code'), 'not_a_member');

-- Host-only controls -------------------------------------------------------------
select tests.login(:g1);
select tests.ok(not has_function_privilege('anon','public.prepare_host_entrance(uuid)','execute'),'anonymous cannot announce opening');
select tests.expect_error(format('select public.prepare_host_entrance(%L)', :'room_id'), 'host_only');
select tests.expect_error(format('select public.start_game(%L)', :'room_id'), 'host_only');
select tests.expect_error(format('select public.update_room_settings(%L, ''closest'', 3, 30)', :'room_id'), 'host_only');

select tests.login(:host);
select tests.expect_error(format('select public.update_room_settings(%L, ''majority'', 3, 30)', :'room_id'), 'game_not_supported');
select tests.expect_error(format('select public.update_room_settings(%L, ''closest'', 50, 30)', :'room_id'), 'invalid_settings');
select public.update_room_settings(:'room_id', 'closest', 3, 30);
select tests.ok(public.prepare_host_entrance(:'room_id') is null, 'ordinary start needs no opening');
select public.start_game(:'room_id');
select tests.expect_error(format('select public.prepare_host_entrance(%L)', :'room_id'), 'invalid_phase');

-- Round 1: answering ------------------------------------------------------------
select s as snap from (select public.get_room_snapshot(:'code') s) x \gset
select tests.ok((:'snap'::jsonb -> 'room' ->> 'phase') = 'ANSWERING', 'game starts in ANSWERING');
select tests.ok((:'snap'::jsonb -> 'round' ->> 'total_rounds')::int = 3, 'three rounds picked');
select tests.ok(position('numeric_target' in :'snap') = 0, 'host snapshot never contains the answer key before reveal');
select (:'snap'::jsonb -> 'round' ->> 'id') as round1 \gset

reset role;
select (answer_snapshot ->> 'numeric_target')::numeric as target1 from public.rounds where id = :'round1' \gset
set role authenticated;

-- Late joiner spectates until the next round.
select tests.login(:late);
select (public.join_room(:'code', 'ليلى', '🐨')) ->> 'player_id' as late_pid \gset
select tests.expect_error(format('select public.submit_answer(%L, ''5'', gen_random_uuid(), 1)', :'round1'), 'not_eligible');

select tests.login(:g1);
select tests.expect_error(format('select public.submit_answer(%L, ''abc'', gen_random_uuid(), 1)', :'round1'), 'invalid_number');
select tests.expect_error(format('select public.submit_answer(%L, ''5'', gen_random_uuid(), 4)', :'round1'), 'invalid_point_pick');
select tests.expect_error(format('select public.submit_answer(%L, ''5'', gen_random_uuid(), 0)', :'round1'), 'invalid_point_pick');
-- g1 answers target - 10 written in Arabic-Indic digits.
select translate((:target1 - 10)::text, '0123456789', '٠١٢٣٤٥٦٧٨٩') as g1_answer \gset
select public.submit_answer(:'round1', :'g1_answer', 'aaaaaaaa-0000-0000-0000-000000000001', 3) ->> 'receipt_id' as g1_receipt \gset
select tests.ok((public.submit_answer(:'round1', :'g1_answer', 'aaaaaaaa-0000-0000-0000-000000000001', 3) ->> 'receipt_id') = :'g1_receipt',
                'retrying with the same idempotency key returns the original receipt');
select tests.expect_error(format('select public.submit_answer(%L, ''1'', gen_random_uuid(), 1)', :'round1'), 'already_submitted');

select tests.login(:g2);
select public.submit_answer(:'round1', (:target1 + 10)::text, gen_random_uuid(), 2);

select tests.login(:host);
select s as snap from (select public.get_room_snapshot(:'code') s) x \gset
select tests.ok((:'snap'::jsonb -> 'round' ->> 'submitted_count')::int = 2, 'submitted count visible, not content');
select tests.ok(position(:'g1_answer' in :'snap') = 0, 'host cannot see other answers before reveal');

select tests.ok(:'snap'::jsonb #> '{round,my_used_picks}' = '[]'::jsonb and position('point_pick' in :'snap') = 0, 'other picks hidden from host');
-- Deadline passes (simulated) → host has not answered; late answers are rejected.
reset role;
update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where id = :'round1';
set role authenticated;
select tests.expect_error(format('select public.submit_answer(%L, ''1'', gen_random_uuid(), 1)', :'round1'), 'round_closed');

-- A non-host member's snapshot reconciles the round (host could be offline).
select tests.login(:g2);
select s as snap from (select public.get_room_snapshot(:'code') s) x \gset
select tests.ok((:'snap'::jsonb -> 'room' ->> 'phase') = 'REVEAL', 'expired round is revealed on read');
select tests.ok((:'snap'::jsonb -> 'round' -> 'reveal' ->> 'numeric_target')::numeric = :target1, 'target revealed after deadline');
select tests.ok((select (e ->> 'points')::int from jsonb_array_elements(:'snap'::jsonb -> 'round' -> 'reveal' -> 'results') e
                  where e ->> 'player_id' = :'g1_pid') = 3, 'tied closest player 1 scores');
select tests.ok((select (e ->> 'points')::int from jsonb_array_elements(:'snap'::jsonb -> 'round' -> 'reveal' -> 'results') e
                  where e ->> 'player_id' = :'g2_pid') = 2, 'tied closest player 2 scores');
select tests.ok((select (e ->> 'points')::int from jsonb_array_elements(:'snap'::jsonb -> 'round' -> 'reveal' -> 'results') e
                  where e ->> 'player_id' = :'host_pid') = 0, 'no submission scores zero');
select tests.ok(jsonb_array_length(:'snap'::jsonb -> 'round' -> 'reveal' -> 'results') = 3, 'late joiner excluded from round 1');

-- Only submitted answers from another player can receive a reaction.
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''pro'')', :'round1', :'g2_pid'), 'invalid_request');
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''pro'')', :'round1', :'host_pid'), 'invalid_request');
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''other'')', :'round1', :'g1_pid'), 'invalid_request');
select public.set_answer_reaction(:'round1', :'g1_pid', 'pro');
select public.set_answer_reaction(:'round1', :'g1_pid', 'pro');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,reveal,results}' @>
 '[{"reactions":[{"kind":"pro","total":1,"mine":true}]}]'::jsonb, 'one reaction after retry');
select tests.login(:host);
select public.set_answer_reaction(:'round1', :'g1_pid', 'pro');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,reveal,results}' @>
 '[{"reactions":[{"kind":"pro","total":2}]}]'::jsonb, 'reactions aggregate per answer');
select public.set_answer_reaction(:'round1', :'g1_pid', 'laugh');
select public.set_answer_reaction(:'round1', :'g1_pid', null);
select tests.ok(public.get_room_snapshot(:'code') #> '{round,reveal,results}' @>
 '[{"reactions":[{"kind":"pro","total":1,"mine":false}]}]'::jsonb, 'removal leaves other reactions intact');

-- Premium stickers (migration 060): only an owner can send one, everyone in the room sees it.
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''chicken'')', :'round1', :'g1_pid'), 'not_owned');
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''reaction-chicken'')', :'round1', :'g1_pid'), 'invalid_request');
reset role;
insert into public.wallet_inventory(profile_id, sku, request_id) values (:host, 'reaction-chicken', gen_random_uuid());
set role authenticated;
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''donkey'')', :'round1', :'g1_pid'), 'not_owned');
select public.set_answer_reaction(:'round1', :'g1_pid', 'chicken');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,reveal,results}' @>
 '[{"reactions":[{"kind":"chicken","total":1,"mine":true}]}]'::jsonb, 'an owner sends a premium sticker');
select tests.login(:g2);
select tests.ok(public.get_room_snapshot(:'code') #> '{round,reveal,results}' @>
 '[{"reactions":[{"kind":"chicken","total":1,"mine":false}]}]'::jsonb, 'other players see it without owning it');
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''chicken'')', :'round1', :'g1_pid'), 'not_owned');
select tests.login(:host);
select public.set_answer_reaction(:'round1', :'g1_pid', null);
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''cat'')', :'round1', :'g1_pid'), 'not_owned');
reset role;
insert into public.wallet_inventory(profile_id, sku, request_id) values (:host, 'reaction-rooster', gen_random_uuid());
set role authenticated;
select public.set_answer_reaction(:'round1', :'g1_pid', 'rooster');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,reveal,results}' @>
 '[{"reactions":[{"kind":"rooster","total":1,"mine":true}]}]'::jsonb, 'the second-half stickers work the same way');
select public.set_answer_reaction(:'round1', :'g1_pid', null);

-- Exactly-once scoring.
reset role;
select tests.ok(not app_private.finalize_round(:'round1'), 'finalize is a no-op the second time');
select tests.ok((select count(*) from public.round_scores where round_id = :'round1') = 3, 'one score row per eligible player');
set role authenticated;

select tests.login(:host);
select public.review_player_answer(:'round1', :'g1_pid', false);
select tests.ok((select (e ->> 'points')::int from jsonb_array_elements(public.get_room_snapshot(:'code') #> '{round,reveal,results}') e
                  where e ->> 'player_id' = :'g1_pid') = 0, 'host can reverse a closest winner');
select public.review_player_answer(:'round1', :'g1_pid', true);

select public.set_scoreboard(:'round1', true);
select public.set_scoreboard(:'round1', true);
select tests.login(:g1);
select tests.expect_error(format('select public.set_answer_reaction(%L,%L,''pro'')', :'round1', :'g2_pid'), 'invalid_phase');
select tests.ok(public.get_room_snapshot(:'code') #>> '{round,showing_scores}' = 'true', 'guest sees the shared board after retry');
select tests.login(:host);
select public.set_scoreboard(:'round1', false);
select tests.ok(public.get_room_snapshot(:'code') #>> '{round,showing_scores}' = 'false', 'host can return to answers');
select public.set_scoreboard(:'round1', true);

-- Round 2: early lock when everyone (now including the late joiner) answers.
select tests.login(:g1);
select tests.expect_error(format('select public.next_round(%L)', :'room_id'), 'host_only');
select tests.login(:host);
select public.next_round(:'room_id');
select tests.expect_error(format('select public.set_scoreboard(%L,true)', :'round1'), 'invalid_phase');
select tests.ok(public.get_room_snapshot(:'code') #>> '{round,showing_scores}' = 'false', 'new round starts without a scoreboard');
select (public.get_room_snapshot(:'code') -> 'round' ->> 'id') as round2 \gset
select tests.ok((public.get_room_snapshot(:'code') -> 'round' ->> 'eligible_count')::int = 4, 'late joiner plays from the next round');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,my_used_picks}' = '[1]'::jsonb, 'missed first round spends 1');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,my_pick_wins}' = '{"1":false}'::jsonb, 'timeout marks the lowest pick as lost');
select tests.expect_error(format('select public.submit_answer(%L, ''10'', gen_random_uuid(), 1)', :'round2'), 'point_pick_used');
select tests.ok(public.submit_answer(:'round2', '10', gen_random_uuid()) ->> 'point_pick' = '2', 'omitting pick uses next lowest');
select tests.login(:g1);
select tests.ok(public.get_room_snapshot(:'code') #> '{round,my_used_picks}' = '[3]'::jsonb, 'own picks survive reconnect');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,my_pick_wins}' = '{"3":true}'::jsonb, 'only the caller’s winning pick is returned');
select tests.expect_error(format('select public.submit_answer(%L, ''5'', gen_random_uuid(), 3)', :'round2'), 'point_pick_used');
select tests.ok(public.submit_answer(:'round2', '20', gen_random_uuid(), null) ->> 'point_pick' = '1', 'null pick fills lowest gap');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,my_pick_wins}' = '{"3":true}'::jsonb, 'current pick has no result yet');
select tests.login(:g2);  select public.submit_answer(:'round2', '30', gen_random_uuid(), 1);
select tests.login(:late);
select tests.ok((public.get_room_snapshot(:'code') -> 'room' ->> 'phase') = 'ANSWERING', 'round stays open until all answer');
select public.submit_answer(:'round2', '٤٠', gen_random_uuid(), 1);
select tests.ok((public.get_room_snapshot(:'code') -> 'room' ->> 'phase') = 'REVEAL', 'early lock reveals when everyone answered');

-- Round 3 then finish; totals and play again.
select tests.login(:host);
select public.next_round(:'room_id');
reset role;
update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds'
 where room_id = :'room_id' and round_number = 3;
set role authenticated;
select tests.ok((public.get_room_snapshot(:'code') -> 'room' ->> 'phase') = 'REVEAL', 'round 3 revealed');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,my_used_picks}' = '[1, 2, 3]'::jsonb, 'two misses and one answer exhaust pool');
select tests.ok((select bool_and(e->>'answer' is null and e->>'points' = '0' and e->>'point_pick' is not null)
  from jsonb_array_elements(public.get_room_snapshot(:'code') #> '{round,reveal,results}') e), 'misses reveal spent values without answers or points');
select public.next_round(:'room_id');
select tests.ok((public.get_room_snapshot(:'code') -> 'room' ->> 'phase') = 'WAGER', 'closest opens the final wager after the last round');
-- Let the vote, the stake and the final question time out (nobody staked, so no score moves).
reset role;
update public.rooms set wager = jsonb_set(wager, '{deadline_at}', to_jsonb(clock_timestamp() - interval '1 second')) where id = :'room_id';
set role authenticated;
select public.get_room_snapshot(:'code') is not null;
reset role;
update public.rooms set wager = jsonb_set(wager, '{deadline_at}', to_jsonb(clock_timestamp() - interval '1 second')) where id = :'room_id';
set role authenticated;
select tests.ok((public.get_room_snapshot(:'code') #>> '{round,is_final}')::boolean, 'final closest question starts');
reset role;
update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where room_id = :'room_id' and is_final;
set role authenticated;
select tests.ok((public.get_room_snapshot(:'code') -> 'room' ->> 'phase') = 'REVEAL', 'final closest question revealed');
select public.next_round(:'room_id');
select s as snap from (select public.get_room_snapshot(:'code') s) x \gset
select tests.ok((:'snap'::jsonb -> 'room' ->> 'phase') = 'FINISHED', 'game finishes after the final question');
reset role;
select tests.ok((select sum((p ->> 'score')::int) from jsonb_array_elements(:'snap'::jsonb -> 'players') p)
                = (select sum(points) from public.round_scores sc join public.rounds r on r.id = sc.round_id where r.room_id = :'room_id'),
                'leaderboard totals equal stored round scores');
set role authenticated;

select tests.login(:other);
select tests.expect_error(format('select public.join_room(%L, ''جديد'', ''🐙'')', :'code'), 'game_finished');

select tests.login(:host);
select public.play_again(:'room_id');
select s as snap from (select public.get_room_snapshot(:'code') s) x \gset
select tests.ok((:'snap'::jsonb -> 'room' ->> 'phase') = 'LOBBY', 'play again returns to lobby');
select tests.ok((select sum((p ->> 'score')::int) from jsonb_array_elements(:'snap'::jsonb -> 'players') p) = 0,
                'new session starts from zero');

select public.update_room_settings(:'room_id','closest',10,60);
select public.start_game(:'room_id');
select tests.login(:g1);
select tests.ok(public.get_room_snapshot(:'code') #> '{round,my_used_picks}' = '[]'::jsonb, 'play again resets picks');
select tests.ok(public.get_room_snapshot(:'code') #> '{round,my_pick_wins}' = '{}'::jsonb, 'new session clears results');
select tests.ok((public.submit_answer((public.get_room_snapshot(:'code') #>> '{round,id}')::uuid, '42', gen_random_uuid(), 10)->>'point_pick')::int = 10, 'ten rounds allow a ten-point pick');
reset role;

-- Ten rounds: the host wins four high-value questions, the guest wins six low ones.
do $$
declare
  h uuid := gen_random_uuid();
  g uuid := gen_random_uuid();
  offline uuid := gen_random_uuid();
  absent_id uuid;
  room jsonb;
  rid uuid;
  rd public.rounds;
  target numeric;
  final jsonb;
begin
  perform tests.login(h);
  room := public.create_room('هند', '🦊');
  rid := (room ->> 'room_id')::uuid;
  perform tests.login(g);
  perform public.join_room(room ->> 'code', 'عمر', '🐼');
  perform tests.login(offline);
  absent_id := (public.join_room(room ->> 'code', 'سارة', '🐸') ->> 'player_id')::uuid;
  perform tests.login(h);
  perform public.update_room_settings(rid, 'closest', 10, 60);
  perform public.start_game(rid);
  for i in 1..10 loop
    select * into strict rd from public.rounds where room_id = rid and round_number = i;
    target := (rd.answer_snapshot ->> 'numeric_target')::numeric;
    if i = 2 then
      perform tests.expect_error(format('select public.submit_answer(%L, ''5'', gen_random_uuid(), 1)', rd.id), 'point_pick_used');
    end if;
    perform public.submit_answer(rd.id, (target + case when i <= 6 then 1 else 0 end)::text, gen_random_uuid(), i);
    perform tests.login(g);
    perform public.submit_answer(rd.id, (target + case when i <= 6 then 0 else 1 end)::text, gen_random_uuid(), i);
    perform tests.login(h);
    -- The third player never reconnects. The host reconciles each deadline.
    update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where id = rd.id;
    perform public.get_room_snapshot(room ->> 'code');
    perform public.next_round(rid);
  end loop;
  final := public.get_room_snapshot(room ->> 'code');
  perform tests.ok((select (p ->> 'score')::int from jsonb_array_elements(final -> 'players') p
                    where p ->> 'role' = 'host') = 34, 'four high picks earn 34');
  perform tests.ok((select (p ->> 'score')::int from jsonb_array_elements(final -> 'players') p
                    where p ->> 'role' = 'player' and p ->> 'id' <> absent_id::text) = 21, 'six low picks earn 21');
  perform tests.ok((select array_agg(sc.point_pick order by r.round_number) = array[1,2,3,4,5,6,7,8,9,10]
                           and sum(sc.points) = 0
                    from public.round_scores sc join public.rounds r on r.id = sc.round_id
                    where sc.player_id = absent_id), 'offline player spends 1 through 10 in order, earns zero');
end;
$$;

-- Creating a configured room is atomic, including the host identity.
select gen_random_uuid() as owner8 \gset
set role authenticated;
select tests.login(:'owner8');
select r->>'id' as game8 from jsonb_array_elements(public.list_library() -> 'rows') r where r->>'game_type'='closest' \gset
select tests.ok(public.library_cover(:'game8') = (select r from jsonb_array_elements(public.list_library() -> 'rows') r where r->>'id'=:'game8'),
                'lobby and host get exactly the same public card');
select tests.ok(public.library_cover(gen_random_uuid()) = '{"cover":null}'::jsonb, 'unknown card reveals no metadata');
select tests.expect_error(format('select public.host_configured_game(%L,''هند'',''🦊'',3,1,''{}'')',:'game8'),'invalid_settings');
reset role;
select tests.ok(not exists(select 1 from public.players where auth_user_id=:'owner8'),'invalid settings roll back host and room');
set role authenticated;
select public.host_configured_game(:'game8','هند','🦊',3,45,array['hard']) as configured \gset
select public.get_room_snapshot(:'configured'::jsonb->>'code') #> '{room,settings}' as initial8 \gset
select tests.ok(:'initial8'::jsonb @> '{"rounds":3,"answer_seconds":45,"difficulties":["hard"]}', 'settings applied before guests join');
select tests.login(gen_random_uuid());
select public.join_room(:'configured'::jsonb->>'code','عمر','🐯');
select tests.expect_error(format('select public.update_room_settings(%L,''closest'',5,20)',:'configured'::jsonb->>'room_id'),'host_only');
reset role;

-- Complete a full 20-question session with each value used once.
do $$
declare
  room_id20 uuid;
  rd public.rounds;
begin
  perform tests.login(gen_random_uuid());
  room_id20 := (public.host_configured_game((select (r->>'id')::uuid from jsonb_array_elements(public.list_library() -> 'rows') r where r->>'game_type'='closest'),
    'هند','🦊',20,30,'{}')->>'room_id')::uuid;
  perform public.start_game(room_id20);
  for i in 1..20 loop
    select * into strict rd from public.rounds where room_id=room_id20 and round_number=i;
    perform public.submit_answer(rd.id, rd.answer_snapshot->>'numeric_target', gen_random_uuid(), i);
    perform public.next_round(room_id20);
  end loop;
  perform tests.ok((select count(distinct r.question_id)=20 and count(distinct sc.point_pick)=20 and sum(sc.points)=210
    from public.round_scores sc join public.rounds r on r.id=sc.round_id where r.room_id=room_id20),
    '20 distinct questions and 20 distinct picks yield 210 points');
end;
$$;
-- المتكرر غلط ----------------------------------------------------------------------
reset role;
select tests.ok(app_private.normalize_answer('  الإمَارَات  العربيّة! ') = app_private.normalize_answer('امارات العربيه'),
                'normalization ignores tashkeel, alef/taa forms, a leading ال, punctuation and spacing');
select tests.ok(app_private.normalize_answer('عبد الله') = app_private.normalize_answer('عبدالله'), 'spaces are not meaningful');
select tests.ok(app_private.normalize_answer('٣ ليبـــيا') = '3ليبيا', 'Arabic digits and tatweel normalize');
select tests.ok(app_private.normalize_answer('مصر') <> app_private.normalize_answer('مصري'), 'distinct words stay distinct');

update public.questions set status = 'draft' where game_type = 'unique_answer';
do $$
declare
  q jsonb := '{"game_type":"unique_answer","difficulty":"easy","status":"published","accepted_answers":[
    {"answer":"مصر","aliases":["جمهورية مصر العربية"]},{"answer":"المغرب","aliases":[]},
    {"answer":"تونس","aliases":[]},{"answer":"ليبيا","aliases":[]}]}';
begin
  perform app_private.save_question((app_private.validate_question(q || '{"prompt":"اختبار فريد أول"}') -> 'q'), null);
  perform app_private.save_question((app_private.validate_question(q || '{"prompt":"اختبار فريد ثان"}') -> 'q'), null);
end;
$$;
select md5(string_agg(k.accepted_answers::text, ',' order by k.question_id)) as keys_before
  from public.private_answer_keys k join public.questions q on q.id = k.question_id
 where q.game_type = 'unique_answer' \gset

do $$
declare
  h uuid := gen_random_uuid(); a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  c uuid := gen_random_uuid(); d uuid := gen_random_uuid(); e uuid := gen_random_uuid();
  room jsonb; rid uuid; code text; rd public.rounds; snap jsonb; pts jsonb; d_norm text; c_norm text; pid uuid;
begin
  perform tests.login(h);
  room := public.create_room('هند', '🦊'); rid := (room ->> 'room_id')::uuid; code := room ->> 'code';
  perform tests.login(a); perform public.join_room(code, 'أحمد', '🐼');
  perform tests.login(b); perform public.join_room(code, 'بسمة', '🐸');
  perform tests.login(c); perform public.join_room(code, 'كريم', '🐯');
  perform tests.login(d); perform public.join_room(code, 'دينا', '🐨');
  perform tests.login(e); perform public.join_room(code, 'عمر', '🐵');
  perform tests.login(h);
  perform public.update_room_settings(rid, 'unique_answer', 2, 30);
  perform public.start_game(rid);
  select * into strict rd from public.rounds where room_id = rid and round_number = 1;

  perform tests.expect_error(format('select public.submit_answer(%L, ''   '', gen_random_uuid())', rd.id), 'invalid_answer');
  perform tests.expect_error(format('select public.submit_answer(%L, ''!!؟'', gen_random_uuid())', rd.id), 'invalid_answer');
  perform tests.expect_error(format('select public.submit_answer(%L, ''مصر'', gen_random_uuid(), 99)',rd.id), 'invalid_point_pick');
  perform tests.ok(public.submit_answer(rd.id, 'مِصْر', gen_random_uuid(), 2) ->> 'point_pick' = '2',
                   'unique answers spend the chosen value');
  perform tests.login(a); perform public.submit_answer(rd.id, 'جمهورية مصر العربية', gen_random_uuid());
  perform tests.login(b); perform public.submit_answer(rd.id, 'المغرب', gen_random_uuid());
  perform tests.login(c); perform public.submit_answer(rd.id, 'ليبـــيا', gen_random_uuid());
  perform tests.login(d); perform public.submit_answer(rd.id, 'الجزائر', gen_random_uuid(), 2);

  perform tests.login(h);
  snap := public.get_room_snapshot(code);
  perform tests.ok(snap -> 'round' -> 'reveal' is null and position('accepted_answers' in snap::text) = 0,
                   'host never sees the key or verdicts before reveal');
  perform tests.ok(jsonb_array_length(snap #> '{round,live_answers}') = 5
                   and position('المغرب' in (snap #> '{round,live_answers}')::text) > 0
                   and position('point_pick' in (snap #> '{round,live_answers}')::text) = 0 and position('verdict' in snap::text) = 0 and position('status' in (snap #> '{round,live_answers}')::text) = 0,
                   'a player who already answered sees the others'' answers so far (text only)');
  perform tests.login(e);
  snap := public.get_room_snapshot(code);
  perform tests.ok(snap #> '{round,live_answers}' is null and position('المغرب' in snap::text) = 0,
                   'a player who has not answered yet sees no one else''s answer');
  -- Reactions on the waiting screen: only after answering, never on yourself.
  perform tests.expect_error(format('select public.set_answer_reaction(%L, %L, ''laugh'')', rd.id,
                             (select id from public.players where auth_user_id = b)), 'invalid_phase');
  perform tests.login(b);
  perform tests.expect_error(format('select public.set_answer_reaction(%L, %L, ''laugh'')', rd.id,
                             (select id from public.players where auth_user_id = b)), 'invalid_request');
  perform public.set_answer_reaction(rd.id, (select id from public.players where auth_user_id = a), 'laugh');
  perform public.set_answer_reaction(rd.id, (select id from public.players where auth_user_id = a), 'laugh');
  snap := public.get_room_snapshot(code);
  perform tests.ok((select e2 -> 'reactions' from jsonb_array_elements(snap #> '{round,live_answers}') e2
                     where e2 ->> 'player_id' = (select id from public.players where auth_user_id = a)::text)
                   = '[{"kind":"laugh","total":1,"mine":true}]'::jsonb,
                   'a player who answered can react on the waiting screen (retry-safe)');
  perform tests.login(h);
  snap := public.get_room_snapshot(code);
  perform tests.ok((select e2 -> 'reactions' from jsonb_array_elements(snap #> '{round,live_answers}') e2
                     where e2 ->> 'player_id' = (select id from public.players where auth_user_id = a)::text)
                   = '[{"kind":"laugh","total":1,"mine":false}]'::jsonb,
                   'other answerers see waiting-screen reactions live');
  perform tests.login(h);

  update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where id = rd.id;
  snap := public.get_room_snapshot(code);
  select jsonb_object_agg(r ->> 'player_id', r) into pts from jsonb_array_elements(snap #> '{round,reveal,results}') r;
  pid := (select id from public.players where auth_user_id = h);
  perform tests.ok((pts -> pid::text ->> 'points')::int = 0 and (pts -> pid::text ->> 'same_count')::int = 2,
                   'an alias of the same answer is a duplicate (0 points each)');
  perform tests.ok((pts -> (select id from public.players where auth_user_id = b)::text ->> 'points')::int = 1,
                   'a unique accepted answer scores 1');
  perform tests.ok((pts -> (select id from public.players where auth_user_id = a)::text -> 'reactions')
                   = '[{"kind":"laugh","total":1,"mine":false}]'::jsonb,
                   'waiting-screen reactions carry over to the reveal');
  perform tests.ok((pts -> (select id from public.players where auth_user_id = c)::text ->> 'points')::int = 1,
                   'tatweel does not stop a match');
  perform tests.ok(pts -> (select id from public.players where auth_user_id = d)::text ->> 'status' = 'unknown',
                   'an answer outside the key waits for the host');
  perform tests.ok(pts -> (select id from public.players where auth_user_id = e)::text ->> 'status' = 'none',
                   'no submission scores 0');
  perform tests.ok(jsonb_array_length(snap #> '{round,reveal,accepted_answers}') = 4, 'reveal lists the accepted answers');
  d_norm := pts -> (select id from public.players where auth_user_id = d)::text ->> 'normalized';
  c_norm := pts -> (select id from public.players where auth_user_id = c)::text ->> 'normalized';

  perform tests.expect_error(format('select public.next_round(%L)', rid), 'review_pending');
  perform tests.expect_error(format('select public.set_scoreboard(%L,true)',rd.id), 'review_pending');
  perform tests.login(b);
  perform tests.expect_error(format('select public.set_scoreboard(%L,true)',rd.id), 'host_only');
  perform tests.expect_error(format('select public.review_answers(%L, array[%L], ''correct'')', rd.id, d_norm), 'host_only');
  perform tests.login(h);
  perform tests.expect_error(format('select public.review_answers(%L, array[''شيء'' ], ''correct'')', rd.id), 'invalid_request');
  perform tests.expect_error(format('select public.review_answers(%L, array[%L], ''maybe'')', rd.id, d_norm), 'invalid_request');
  perform tests.expect_error(format('select public.review_answers(%L, array[%L], ''correct'', ''الجزائر'')', rd.id, d_norm), 'invalid_request');

  perform tests.login(b);
  perform tests.expect_error(format('select public.review_player_answer(%L,%L,true)', rd.id,pid), 'host_only');
  perform tests.login(h);
  perform tests.expect_error(format('select public.review_player_answer(%L,%L,true)', rd.id,
    (select id from public.players where auth_user_id = e)), 'invalid_request');
  perform public.review_player_answer(rd.id,pid,true);
  perform tests.ok((select points=2 from public.round_scores where round_id=rd.id and player_id=pid)
    and (select points=0 from public.round_scores where round_id=rd.id and player_id=(select id from public.players where auth_user_id=a)),
    'only the selected duplicate wins');
  perform public.review_player_answer(rd.id,pid,false);
  perform tests.ok((select points=0 and point_pick=2 from public.round_scores where round_id=rd.id and player_id=pid),
    'reversal preserves the original pick');
  -- Host accepts an unknown answer, then counts it as an existing answer, then reverts it.
  perform public.review_answers(rd.id, array[d_norm], 'correct');
  perform tests.ok((select points from public.round_scores sc join public.players p on p.id = sc.player_id
                     where sc.round_id = rd.id and p.auth_user_id = d) = 2, 'host acceptance pays the chosen value');
  perform public.review_answers(rd.id, array[d_norm], 'correct', 'المغرب');
  perform tests.ok((select sum(points) from public.round_scores sc join public.players p on p.id = sc.player_id
                     where sc.round_id = rd.id and p.auth_user_id in (b, d)) = 0,
                   'accepting it as an existing answer makes both duplicates');
  perform public.review_answers(rd.id, array[d_norm], 'auto');
  perform tests.expect_error(format('select public.next_round(%L)', rid), 'review_pending');
  perform public.review_answers(rd.id, array[d_norm], 'correct');
  -- Host overrides a verdict the system was sure about.
  perform public.review_answers(rd.id, array[c_norm], 'wrong');
  snap := public.get_room_snapshot(code);
  perform tests.ok((select jsonb_object_agg(p ->> 'display_name', (p ->> 'score')::int) from jsonb_array_elements(snap -> 'players') p)
                   = '{"هند":0,"أحمد":0,"بسمة":1,"كريم":0,"دينا":2,"عمر":0}'::jsonb,
                   'match totals follow the host''s verdicts');
  perform tests.ok((select count(*) from public.activity_logs where round_id = rd.id and action = 'answer.review') = 5,
                   'every review is logged');

  perform public.next_round(rid);
  perform tests.expect_error(format('select public.review_player_answer(%L,%L,true)',rd.id,pid), 'invalid_phase');
  perform tests.expect_error(format('select public.review_answers(%L, array[%L], ''correct'')', rd.id, c_norm), 'invalid_phase');

  perform tests.login(e);
  perform tests.ok(public.get_room_snapshot(code) #> '{round,my_used_picks}' = '[1]'::jsonb, 'missing unique answer spends lowest even after reviews');
  perform tests.login(h);
  perform tests.ok(public.get_room_snapshot(code) #> '{round,my_pick_wins}' = '{"2":false}'::jsonb, 'duplicate loses its pick');
  perform tests.login(d);
  perform tests.ok(public.get_room_snapshot(code) #> '{round,my_pick_wins}' = '{"2":true}'::jsonb, 'host approval awards the same pick for another player');
  perform tests.login(c);
  perform tests.ok(public.get_room_snapshot(code) #> '{round,my_pick_wins}' = '{"1":false}'::jsonb, 'host rejection marks the pick lost');
  perform tests.login(h);
  -- Round 2: three identical answers all score zero.
  select * into strict rd from public.rounds where room_id = rid and round_number = 2;
  perform tests.expect_error(format('select public.submit_answer(%L, ''تونس'', gen_random_uuid(), 2)',rd.id), 'point_pick_used');
  perform tests.ok(public.submit_answer(rd.id, 'تونس', gen_random_uuid()) ->> 'point_pick' = '1', 'duplicate spent 2, omitted pick fills 1');
  perform tests.login(a); perform public.submit_answer(rd.id, 'تُونِس', gen_random_uuid());
  perform tests.login(b); perform public.submit_answer(rd.id, ' تونس.', gen_random_uuid());
  perform tests.login(c); perform public.submit_answer(rd.id, 'مصر', gen_random_uuid());
  perform tests.login(d); perform public.submit_answer(rd.id, 'ليبيا', gen_random_uuid());
  perform tests.login(e); perform public.submit_answer(rd.id, 'المغرب', gen_random_uuid());
  perform tests.ok((select state from public.rounds where id = rd.id) = 'REVEAL', 'early lock reveals once everyone answers');
  perform tests.ok((select array_agg(points order by p.joined_at) from public.round_scores sc
                      join public.players p on p.id = sc.player_id where sc.round_id = rd.id) = array[0,0,0,2,1,2],
                   'duplicates score zero, review and timeout preserve spent values');
  perform tests.login(h);
  perform public.next_round(rid);
  perform tests.ok((select phase from public.rooms where id = rid) = 'FINISHED', 'game finishes after the last round');
end;
$$;
select tests.ok((select md5(string_agg(k.accepted_answers::text, ',' order by k.question_id))
                   from public.private_answer_keys k join public.questions q on q.id = k.question_id
                  where q.game_type = 'unique_answer') = :'keys_before',
                'host verdicts never change the question bank');
set role authenticated;
select tests.expect_error($$select * from public.answer_reviews$$, 'permission denied');
select tests.expect_error($$select * from public.activity_logs$$, 'permission denied');
reset role;
-- The payout depends only on the round kind and verdict, including future game types.
select tests.ok((select bool_and(a.points = case when won then 8 else 0 end and a.spent = 8)
  from public.game_types g cross join (values (true), (false)) verdict(won)
  cross join lateral app_private.regular_award(
    jsonb_populate_record(null::public.rounds, jsonb_build_object('game_type', g.id, 'is_final', false)),
    gen_random_uuid(), 8, won) a), 'every registered game uses the same regular payout');
select tests.ok((select spent is null and points = 0 from app_private.regular_award(
  jsonb_populate_record(null::public.rounds, '{"is_final":true}'), gen_random_uuid(), 8, true)),
  'final wager cannot spend or award a regular pick');
\echo 'ALL ENGINE TESTS PASSED'

-- Player Identity Phase 1 ------------------------------------------------------
reset role;
\set profile_a '''90909090-0000-4000-8000-000000000001'''
\set profile_b '''90909090-0000-4000-8000-000000000002'''
\set profile_c '''90909090-0000-4000-8000-000000000003'''
select id as identity_game from app_private.library_cards where game_type='closest' and status='published' and questions>0 limit 1 \gset
set role anon;
select tests.expect_error('select public.get_player_profile()', 'permission denied');
select tests.expect_error('select * from public.player_profiles', 'permission denied');
set role authenticated;
select tests.login(:profile_a);
select tests.ok(public.get_player_profile() is null, 'new user has no profile');
select tests.expect_error($$select public.join_profile_room('ZZZZZZ')$$, 'profile_required');
select tests.expect_error($$select public.save_player_profile('   ','cream')$$, 'invalid_name');
select tests.expect_error($$select public.save_player_profile('يحيى','bad-path')$$, 'invalid_avatar');
select tests.ok(public.save_player_profile('  يحيى   علي  ','cream')->>'display_name'='يحيى علي', 'save normalized profile');
select tests.ok(public.get_player_profile()->>'id'=:profile_a, 'stable profile id is auth uid');
select tests.expect_error($$update public.player_profiles set display_name='forged'$$, 'permission denied');
select tests.expect_error($$insert into public.player_match_results(player_id,room_id,session_number,game_type,score,rank,player_count) values(gen_random_uuid(),gen_random_uuid(),1,'closest',999,1,1)$$, 'permission denied');
select r->>'code' as identity_code,r->>'room_id' as identity_room,r->>'player_id' as identity_member
 from (select public.host_profile_game(:'identity_game',1,30,'{}') r) x \gset

select tests.login(:profile_b);
select tests.ok(public.get_player_profile() is null and (select count(*) from public.player_profiles)=0, 'no access to another profile');
select public.save_player_profile('سارة','falafel');
select public.join_profile_room(:'identity_code')->>'player_id' as identity_guest \gset
select tests.ok(public.join_profile_room(:'identity_code')->>'player_id'=:'identity_guest','profile join retry reuses member');
select public.save_player_profile('سارة الجديدة','tea');
select tests.ok((public.get_room_snapshot(:'identity_code')->'players' @> '[{"display_name":"سارة","avatar":"falafel"}]') ,'profile changes do not rename active membership');

select tests.login(:profile_c);
select public.save_player_profile('عمر','mango');
select public.join_profile_room(:'identity_code');
select tests.login(:profile_a);
select public.start_game(:'identity_room');
select public.get_room_snapshot(:'identity_code')#>>'{round,id}' as identity_round \gset
reset role;
set role authenticated;
select tests.login(:profile_a);
select public.submit_answer(:'identity_round', '123',gen_random_uuid(),1);
select tests.login(:profile_b);
select public.submit_answer(:'identity_round', '123',gen_random_uuid(),1);
select tests.login(:profile_c);
select public.submit_answer(:'identity_round', '999999999',gen_random_uuid(),1);
select tests.login(:profile_a);
select tests.ok((select count(*) from public.player_match_results)=0,'no history before final state');
select public.next_round(:'identity_room');
-- Closest now has a final wager: let each stage time out, then finish.
select tests.ok((select count(*) from public.player_match_results)=0,'no history during the final wager');
reset role;
update public.rooms set wager = jsonb_set(wager, '{deadline_at}', to_jsonb(clock_timestamp() - interval '1 second')) where id = :'identity_room';
set role authenticated;
select public.get_room_snapshot(:'identity_code') is not null;
reset role;
update public.rooms set wager = jsonb_set(wager, '{deadline_at}', to_jsonb(clock_timestamp() - interval '1 second')) where id = :'identity_room';
set role authenticated;
select public.get_room_snapshot(:'identity_code') is not null;
reset role;
update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where room_id = :'identity_room' and is_final;
set role authenticated;
select public.get_room_snapshot(:'identity_code') is not null;
select public.next_round(:'identity_room');
select tests.ok((select count(*) from public.player_match_results where room_id=:'identity_room')=1,'caller sees only their result');
reset role;
select tests.ok((select count(*) from public.player_match_results where room_id=:'identity_room')=3,'one result per active player');
select tests.ok((select bool_and(m.score=(select coalesce(sum(sc.points),0) from public.round_scores sc join public.rounds r on r.id=sc.round_id join public.players p on p.id=sc.player_id where r.room_id=m.room_id and r.session_number=m.session_number and p.auth_user_id=m.player_id)) from public.player_match_results m where room_id=:'identity_room'),'history equals authoritative match totals');
select tests.ok((select bool_and(rank=expected_rank) from (select rank,rank() over(order by score desc) as expected_rank from public.player_match_results where room_id=:'identity_room') ranked),'competition ranks including ties');
set role authenticated;
select tests.login(:profile_b);
select tests.ok((select count(*) from public.player_match_results where room_id=:'identity_room' and player_id=:profile_a)=0,'RLS hides another player result');
select set_config('request.jwt.claims','{"is_anonymous":false}',false);
select tests.ok(public.get_player_profile()->>'id'=:profile_b and (select count(*) from public.player_match_results where room_id=:'identity_room')=1,'linked account with same uid retains profile and results');
select tests.login(:profile_a);
select public.play_again(:'identity_room');
select tests.ok((select count(*) from public.player_match_results where room_id=:'identity_room')=1,'replay retains completed history');
select public.start_game(:'identity_room');
select public.get_room_snapshot(:'identity_code')#>>'{round,id}' as second_round \gset
reset role;
update public.rounds set deadline_at=clock_timestamp()-interval '5 seconds' where id=:'second_round';
set role authenticated;
select public.get_room_snapshot(:'identity_code');
select public.next_round(:'identity_room');
reset role;
update public.rooms set wager = jsonb_set(wager, '{deadline_at}', to_jsonb(clock_timestamp() - interval '1 second')) where id = :'identity_room';
set role authenticated;
select public.get_room_snapshot(:'identity_code') is not null;
reset role;
update public.rooms set wager = jsonb_set(wager, '{deadline_at}', to_jsonb(clock_timestamp() - interval '1 second')) where id = :'identity_room';
set role authenticated;
select public.get_room_snapshot(:'identity_code') is not null;
reset role;
update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where room_id = :'identity_room' and is_final and session_number = 2;
set role authenticated;
select public.get_room_snapshot(:'identity_code') is not null;
select public.next_round(:'identity_room');
select tests.ok((select count(*) from public.player_match_results where room_id=:'identity_room')=2,'second session records a separate match');
select tests.expect_error(format('select public.next_round(%L)', :'identity_room'), 'invalid_phase');
select tests.ok((select count(*) from public.player_match_results where room_id=:'identity_room')=2,'repeat finish cannot duplicate match history');
select public.create_room('ignored legacy name','🐼')->>'code' as legacy_room_code \gset
select tests.ok(public.get_room_snapshot(:'legacy_room_code')->'players' @> '[{"display_name":"يحيى علي","avatar":"cream"}]','legacy create cannot overwrite profile');
reset role;
delete from public.rooms where id=:'identity_room';
select tests.ok((select count(*) from public.player_match_results where room_id=:'identity_room')=6,'room cleanup retains match history');
\echo 'ALL PLAYER IDENTITY TESTS PASSED'

-- Profile stats ---------------------------------------------------------------
reset role;
\set stats_p '''90909090-0000-4000-8000-0000000000a1'''
\set stats_q '''90909090-0000-4000-8000-0000000000a2'''
\set stats_empty '''90909090-0000-4000-8000-0000000000a3'''
insert into public.player_profiles(id,display_name,avatar) values (:stats_p,'إحصائيات','cream'),(:stats_q,'تاني','cream');
insert into public.player_match_results(player_id,room_id,session_number,game_type,score,rank,player_count,completed_at) values
  (:stats_p,gen_random_uuid(),1,'closest',10,1,4,now()-interval '5 days'),
  (:stats_p,gen_random_uuid(),1,'closest',12,1,3,now()-interval '4 days'),
  (:stats_p,gen_random_uuid(),1,'closest',3,3,3,now()-interval '3 days'),
  (:stats_p,gen_random_uuid(),1,'closest',20,1,1,now()-interval '2 days'),
  (:stats_p,gen_random_uuid(),1,'closest',7,2,6,now()-interval '1 day'),
  (:stats_q,gen_random_uuid(),1,'closest',99,1,2,now());
set role anon;
select tests.expect_error('select public.get_my_profile_stats()', 'permission denied');
set role authenticated;
select tests.login(:stats_p);
select tests.ok((public.get_my_profile_stats()->>'matches')::int=5,'stats count every completed match');
select tests.ok((public.get_my_profile_stats()->>'wins')::int=2,'a solo room is never a win');
select tests.ok((public.get_my_profile_stats()->>'podiums')::int=4,'podiums need an opponent');
select tests.ok((public.get_my_profile_stats()->>'best_score')::int=20 and (public.get_my_profile_stats()->>'total_score')::int=52,'best and total score');
select tests.ok((public.get_my_profile_stats()->>'biggest_room')::int=6,'biggest room played');
select tests.ok((public.get_my_profile_stats()->>'best_win_streak')::int=2,'win streak breaks on a non-win');
select tests.ok(public.get_my_profile_stats()->'by_game'->0->>'game_type'='closest' and (public.get_my_profile_stats()->'by_game'->0->>'matches')::int=5,'per-game split');
select tests.ok(public.get_my_profile_stats()->'by_game'->0 = jsonb_build_object('game_type','closest','matches',5,'wins',2,'podiums',4,'best_score',20,'avg_score',10),
  'per-game podiums, best and average score (no per-game timing)');
select tests.ok(not (public.get_my_profile_stats() ? 'rooms') and not (public.get_my_profile_stats()::text ~* 'room_id'),'stats expose no match list or room ids');
select tests.login(:stats_q);
select tests.ok((public.get_my_profile_stats()->>'matches')::int=1,'stats are scoped to the caller');
select tests.login(:stats_empty);
select tests.ok((public.get_my_profile_stats()->>'matches')::int=0 and public.get_my_profile_stats()->'by_game'='[]'::jsonb and (public.get_my_profile_stats()->>'best_win_streak')::int=0,'new player gets zeros');
reset role;
\echo 'ALL PROFILE STATS TESTS PASSED'

-- Room player profile (migration 027) ------------------------------------------
-- stats_p has 5 finished matches (above). Put stats_p, stats_q in one room; stats_empty outside it.
reset role;
\set outsider '''90909090-0000-4000-8000-0000000000a4'''
set role authenticated;
select tests.login(:stats_p);
select r->>'code' as pp_code, r->>'room_id' as pp_room, r->>'player_id' as pp_host
  from (select public.host_profile_game(:'identity_game',1,30,'{}') r) x \gset
select tests.login(:stats_q);
select public.join_profile_room(:'pp_code')->>'player_id' as pp_guest \gset
select tests.login(:outsider);
select public.save_player_profile('غريب','cat');
select r->>'code' as pp_other_code, r->>'player_id' as pp_other_member
  from (select public.host_profile_game(:'identity_game',1,30,'{}') r) x \gset

set role anon;
select tests.expect_error(format('select public.get_room_player_profile(%L,%L)', :'pp_room', :'pp_host'), 'permission denied');
set role authenticated;

select tests.login(:stats_q);
select public.get_room_player_profile(:'pp_room', :'pp_host') as pp \gset
select tests.ok((:'pp'::jsonb->>'display_name')='إحصائيات' and (:'pp'::jsonb->>'is_me')::boolean = false,
  'room-mate sees name and is_me=false');
select tests.ok((:'pp'::jsonb#>>'{stats,matches}')::int=5 and (:'pp'::jsonb#>>'{stats,wins}')::int=2
  and (:'pp'::jsonb#>>'{stats,best_win_streak}')::int=2, 'room-mate sees the same aggregates as the owner');
select tests.ok(not (:'pp'::jsonb ? 'id') and not (:'pp'::jsonb::text ~* :'stats_p') and not (:'pp'::jsonb::text ~* 'room_id'),
  'public profile never exposes the auth id or room ids');
select tests.ok(not (:'pp'::jsonb->'stats' ? 'last_played_at'), 'public profile hides last played time');
select tests.ok((public.get_room_player_profile(:'pp_room', :'pp_guest')->>'is_me')::boolean, 'own membership is_me=true');

select tests.login(:outsider);
select tests.expect_error(format('select public.get_room_player_profile(%L,%L)', :'pp_room', :'pp_host'), 'not_a_member');
select tests.login(:stats_q);
select tests.expect_error(format('select public.get_room_player_profile(%L,%L)', :'pp_room', :'pp_other_member'), 'player_not_found');
select tests.expect_error(format('select public.get_room_player_profile(%L,%L)', :'pp_room', gen_random_uuid()), 'player_not_found');

-- Access ends when the room expires, lazily (past expires_at) or after cleanup marks it.
reset role;
update public.rooms set expires_at = now() - interval '1 minute' where id = :'pp_room';
set role authenticated;
select tests.login(:stats_q);
select tests.expect_error(format('select public.get_room_player_profile(%L,%L)', :'pp_room', :'pp_host'), 'room_not_found');
reset role;
update public.rooms set phase = 'EXPIRED', expires_at = now() + interval '1 hour' where id = :'pp_room';
set role authenticated;
select tests.expect_error(format('select public.get_room_player_profile(%L,%L)', :'pp_room', :'pp_host'), 'room_not_found');
reset role;
update public.rooms set phase = 'LOBBY', expires_at = now() + interval '24 hours' where id = :'pp_room';
set role authenticated;
select tests.ok((public.get_room_player_profile(:'pp_room', :'pp_host')->>'display_name')='إحصائيات', 'live room still allows lookups');

-- A removed player can no longer look anyone up, and can no longer be looked up.
select tests.login(:stats_p);
select public.remove_player(:'pp_room', :'pp_guest');
select tests.expect_error(format('select public.get_room_player_profile(%L,%L)', :'pp_room', :'pp_guest'), 'player_not_found');
select tests.login(:stats_q);
select tests.expect_error(format('select public.get_room_player_profile(%L,%L)', :'pp_room', :'pp_host'), 'not_a_member');

-- Own stats are unchanged by the refactor.
select tests.login(:stats_p);
select tests.ok((public.get_my_profile_stats()->>'matches')::int=5 and public.get_my_profile_stats() ? 'last_played_at',
  'own stats still include everything');
reset role;
\echo 'ALL ROOM PLAYER PROFILE TESTS PASSED'

-- Room chat (migration 032) ----------------------------------------------------
\set ch_host  '''c0000000-0000-0000-0000-000000000001'''
\set ch_p1    '''c0000000-0000-0000-0000-000000000002'''
\set ch_p2    '''c0000000-0000-0000-0000-000000000003'''
\set ch_out   '''c0000000-0000-0000-0000-000000000004'''
set role authenticated;
select tests.login(:ch_host);
select r->>'code' as ch_code, r->>'room_id' as ch_room, r->>'player_id' as ch_host_pid
  from (select public.create_room('مضيف الشات', '🦊') r) x \gset
select tests.login(:ch_p1);
select public.join_room(:'ch_code', 'لاعب ١', '🐼') ->> 'player_id' as ch_p1_pid \gset
select tests.login(:ch_p2);
select public.join_room(:'ch_code', 'لاعب ٢', '🐯') ->> 'player_id' as ch_p2_pid \gset

select tests.expect_error($$select * from public.chat_messages$$, 'permission denied');

-- Lobby: send, normalize, idempotent retry.
select tests.login(:ch_p1);
select (public.send_chat_message(:'ch_room', E'  أهلاً\n  يا   جماعة  ', 'd0000000-0000-0000-0000-000000000001')->>'id') as ch_m1 \gset
select tests.ok((public.send_chat_message(:'ch_room', 'تاني', 'd0000000-0000-0000-0000-000000000001')->>'id') = :'ch_m1',
  'chat: retry with the same client id returns the original message');
select tests.ok(jsonb_array_length(public.get_room_chat(:'ch_room')->'messages') = 1
  and public.get_room_chat(:'ch_room')#>>'{messages,0,body}' = 'أهلاً يا جماعة'
  and public.get_room_chat(:'ch_room')#>>'{messages,0,display_name}' = 'لاعب ١',
  'chat: one message, control characters and extra spaces collapsed, sender name attached');
select tests.ok((public.get_room_chat(:'ch_room')->>'version')::int = 1, 'chat: version moves once per message');
select tests.ok(public.get_room_chat(:'ch_room')->'muted_players' = 'null'::jsonb, 'chat: players do not get the muted list');

select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', '   '), 'invalid_message');
select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', repeat('ا', 201)), 'invalid_message');
select tests.ok(public.send_chat_message(:'ch_room', repeat('ا', 200), gen_random_uuid()) ? 'id', 'chat: 200 characters allowed');
select tests.expect_error(format('select public.send_chat_message(%L, %L, null)', :'ch_room', 'x'), 'invalid_request');
select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', E'\u200B\u200F \u2066\u200D'), 'invalid_message');
select (public.send_chat_message(:'ch_room', E'\u202Eمرحبا\u200B abc\u2069', gen_random_uuid())->>'id') as ch_bidi \gset
reset role;
select tests.ok((select body from public.chat_messages where id = :'ch_bidi') = 'مرحبا abc',
  'chat: direction overrides, isolates and zero-width spaces are stripped; invisible-only messages refused');
set role authenticated;

-- Rate limit: 5 per 10 seconds (three already sent).
select public.send_chat_message(:'ch_room', 'أربعة', gen_random_uuid());
select public.send_chat_message(:'ch_room', 'خمسة', gen_random_uuid());
select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', 'ستة'), 'chat_rate_limited');
reset role;
update public.chat_messages set created_at = created_at - interval '11 seconds' where room_id = :'ch_room';
update public.players set chat_since = chat_since - interval '1 hour' where room_id = :'ch_room';  -- keep "joined before" true
set role authenticated;
select tests.ok(public.send_chat_message(:'ch_room', 'رجعت', gen_random_uuid()) ? 'id', 'chat: rate limit resets after 10 seconds');

-- A late joiner sees only what is sent after they join.
\set ch_late '''c0000000-0000-0000-0000-000000000005'''
select tests.login(:ch_late);
select public.join_room(:'ch_code', 'متأخر', '🐸') ->> 'player_id' as ch_late_pid \gset
select tests.ok(jsonb_array_length(public.get_room_chat(:'ch_room')->'messages') = 0, 'chat: a late joiner sees no earlier messages');
select tests.login(:ch_p1);
select (public.send_chat_message(:'ch_room', 'بعد ما دخل', gen_random_uuid())->>'id') as ch_after \gset
select tests.login(:ch_late);
select tests.ok(jsonb_array_length(public.get_room_chat(:'ch_room')->'messages') = 1
  and public.get_room_chat(:'ch_room')#>>'{messages,0,body}' = 'بعد ما دخل', 'chat: a late joiner sees messages sent after joining');
select tests.ok(jsonb_array_length(public.join_room(:'ch_code', 'متأخر', '🐸') -> 'x') is null
  and jsonb_array_length(public.get_room_chat(:'ch_room')->'messages') = 1, 'chat: rejoining with the same identity keeps the history since first joining');
select tests.login(:ch_p1);
select tests.ok(jsonb_array_length(public.get_room_chat(:'ch_room')->'messages') >= 6, 'chat: earlier members still see everything');

-- Removed, talked about, back again: nothing from while they were out.
select tests.login(:ch_host);
select public.remove_player(:'ch_room', :'ch_late_pid');
reset role;
update public.chat_messages set created_at = created_at - interval '11 seconds' where room_id = :'ch_room';
set role authenticated;
select public.send_chat_message(:'ch_room', 'وهو برّه', gen_random_uuid());
select tests.login(:ch_late);
select public.join_room(:'ch_code', 'متأخر', '🐸');
select tests.ok(jsonb_array_length(public.get_room_chat(:'ch_room')->'messages') = 0,
  'chat: a removed player who returns sees nothing from before their return');
-- Profile join (the path the app uses) resets it too.
select tests.login(:ch_host);
select public.remove_player(:'ch_room', :'ch_late_pid');
reset role;
update public.chat_messages set created_at = created_at - interval '11 seconds' where room_id = :'ch_room';
set role authenticated;
select public.send_chat_message(:'ch_room', 'تاني برّه', gen_random_uuid());
select tests.login(:ch_late);
select public.save_player_profile('متأخر', 'cat');
select public.join_profile_room(:'ch_code');
select tests.ok(jsonb_array_length(public.get_room_chat(:'ch_room')->'messages') = 0,
  'chat: same when they come back through the profile join');
select tests.login(:ch_host);
select public.remove_player(:'ch_room', :'ch_late_pid');
reset role;
update public.chat_messages set created_at = created_at - interval '11 seconds' where room_id = :'ch_room';
set role authenticated;

-- Outsiders and players can't use host tools.
select tests.login(:ch_out);
select tests.expect_error(format('select public.get_room_chat(%L)', :'ch_room'), 'not_a_member');
select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', 'x'), 'not_a_member');
select tests.login(:ch_p2);
select tests.expect_error(format('select public.delete_chat_message(%L, %s)', :'ch_room', :'ch_m1'), 'host_only');
select tests.expect_error(format('select public.set_chat_muted(%L, %L, true)', :'ch_room', :'ch_p1_pid'), 'host_only');
select tests.expect_error(format('select public.set_chat_enabled(%L, false)', :'ch_room'), 'host_only');

-- Host deletes, mutes and closes.
select tests.login(:ch_host);
select public.delete_chat_message(:'ch_room', :'ch_m1');
select public.delete_chat_message(:'ch_room', :'ch_m1');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.get_room_chat(:'ch_room')->'messages') e
  where (e->>'id')::bigint = :'ch_m1'), 'chat: deleted message is gone for everyone (deleting twice is fine)');
reset role;
select tests.ok((select body is null from public.chat_messages where id = :'ch_m1'), 'chat: a deleted message keeps no text in the database');
set role authenticated;
select tests.login(:ch_p1);
select tests.ok((public.send_chat_message(:'ch_room', 'أهلاً يا جماعة', 'd0000000-0000-0000-0000-000000000001')->>'id') = :'ch_m1',
  'chat: retrying a deleted message does not post it again');
select tests.login(:ch_host);
select tests.expect_error(format('select public.delete_chat_message(%L, -1)', :'ch_room'), 'message_not_found');
select tests.expect_error(format('select public.set_chat_muted(%L, %L, true)', :'ch_room', :'ch_host_pid'), 'invalid_request');
select tests.expect_error(format('select public.set_chat_muted(%L, gen_random_uuid(), true)', :'ch_room'), 'player_not_found');
select public.set_chat_muted(:'ch_room', :'ch_p1_pid', true);
select tests.ok(public.get_room_chat(:'ch_room')#>>'{muted_players,0,id}' = :'ch_p1_pid', 'chat: host sees the muted list');
select tests.login(:ch_p1);
select tests.ok((public.get_room_chat(:'ch_room')->>'muted')::boolean, 'chat: muted player is told');
select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', 'x'), 'chat_muted');
select tests.login(:ch_host);
select public.set_chat_muted(:'ch_room', :'ch_p1_pid', false);
select public.set_chat_enabled(:'ch_room', false);
select tests.login(:ch_p2);
select tests.ok(not (public.get_room_chat(:'ch_room')->>'enabled')::boolean, 'chat: closed for everyone');
select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', 'x'), 'chat_disabled');
select tests.login(:ch_host);
select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', 'x'), 'chat_disabled');
select public.set_chat_enabled(:'ch_room', true);
reset role;
select tests.ok((select count(*) from public.activity_logs where room_id = :'ch_room' and action like 'chat_%') = 5,
  'chat: one delete, mute, unmute, close and open are logged once each');
set role authenticated;

-- Chat never bumps the game state version.
select tests.login(:ch_p2);
select (public.get_room_snapshot(:'ch_code')#>>'{room,state_version}')::int as ch_sv \gset
select public.send_chat_message(:'ch_room', 'مش بيغيّر حاجة', gen_random_uuid());
select tests.ok((public.get_room_snapshot(:'ch_code')#>>'{room,state_version}')::int = :ch_sv,
  'chat: a message does not bump state_version, so nobody refetches the snapshot');

-- Closed while answering, open again on the reveal; a direct call can't slip through.
select tests.login(:ch_host);
select public.update_room_settings(:'ch_room', 'closest', 1, 60);
select public.start_game(:'ch_room');
select tests.login(:ch_p2);
select tests.ok(not (public.get_room_chat(:'ch_room')->>'open')::boolean, 'chat: reported closed during a question');
select tests.expect_error(format('select public.send_chat_message(%L, %L, gen_random_uuid())', :'ch_room', 'الإجابة ٥٠'), 'chat_closed');
reset role;
select id as ch_round from public.rounds where room_id = :'ch_room' \gset
set role authenticated;
select tests.login(:ch_p2);
select public.submit_answer(:'ch_round', '10', gen_random_uuid(), 1);
select tests.login(:ch_p1);
select public.submit_answer(:'ch_round', '20', gen_random_uuid(), 1);
select tests.login(:ch_host);
select public.submit_answer(:'ch_round', '30', gen_random_uuid(), 1);
select tests.ok(public.get_room_snapshot(:'ch_code')#>>'{room,phase}' = 'REVEAL', 'chat: round revealed');
select tests.ok(public.send_chat_message(:'ch_room', 'برافو', gen_random_uuid()) ? 'id', 'chat: open on the reveal');

-- A removed player loses access; expired rooms refuse.
select public.remove_player(:'ch_room', :'ch_p2_pid');
select tests.login(:ch_p2);
select tests.expect_error(format('select public.get_room_chat(%L)', :'ch_room'), 'not_a_member');
reset role;
update public.rooms set expires_at = now() - interval '1 minute' where id = :'ch_room';
set role authenticated;
select tests.login(:ch_p1);
select tests.expect_error(format('select public.get_room_chat(%L)', :'ch_room'), 'room_not_found');
reset role;
\echo 'ALL CHAT TESTS PASSED'

-- Typed but not sent (owner decision 2026-12-19): the app sends the draft just before the
-- deadline without a pick. The server must accept it inside the 1 s grace and spend the
-- lowest unused value; a later one is still refused.
\set as_host '''e0000000-0000-0000-0000-000000000001'''
\set as_p1   '''e0000000-0000-0000-0000-000000000002'''
\set as_p2   '''e0000000-0000-0000-0000-000000000003'''
set role authenticated;
select tests.login(:as_host);
select r->>'code' as as_code, r->>'room_id' as as_room from (select public.create_room('مضيف', '🦊') r) x \gset
select tests.login(:as_p1);
select public.join_room(:'as_code', 'لاعب ١', '🐼');
select tests.login(:as_p2);
select public.join_room(:'as_code', 'لاعب ٢', '🐯');
select tests.login(:as_host);
select public.update_room_settings(:'as_room', 'closest', 3, 30);
select public.start_game(:'as_room');
reset role;
select id as as_round from public.rounds where room_id = :'as_room' \gset
update public.rounds set deadline_at = now() - interval '400 milliseconds' where id = :'as_round';
set role authenticated;
select tests.login(:as_p1);
select tests.ok(public.submit_answer(:'as_round', '1950', gen_random_uuid(), null) ->> 'point_pick' = '1',
  'auto-sent draft: accepted inside the grace and spends the lowest value');
reset role;
update public.rounds set deadline_at = now() - interval '2 seconds' where id = :'as_round';
set role authenticated;
select tests.login(:as_p2);
select tests.expect_error(format('select public.submit_answer(%L, %L, gen_random_uuid(), null)', :'as_round', '1960'), 'round_closed');
reset role;
\echo 'ALL AUTO-SUBMIT TESTS PASSED'

\ir who_am_i.test.sql
