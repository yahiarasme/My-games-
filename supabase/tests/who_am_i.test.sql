-- Uses the helpers in engine.test.sql on a disposable database.
begin;
do $$
declare
  u uuid := gen_random_uuid(); guest uuid := gen_random_uuid();
  rid uuid; code text; created jsonb; rd public.rounds; snap jsonb; q jsonb; key text;
begin
  insert into app_private.admins(user_id,email) values (u,'who-test@example.org');
  perform tests.login(u);
  perform tests.ok((public.list_library('أنا مين؟')->>'total')::int=1,'admin card');
  perform tests.ok((public.list_library('أنا مين؟',0,true)->>'total')::int=1,'one editor card');
  perform tests.ok((public.list_library('أنا مين؟',0,true)#>>'{rows,0,has_extra_packs}')::boolean,'linked packs');
  created:=public.host_library_game((select id from app_private.library_games where game_type='who_am_i' and status='published'),'يحيى','🦊');
  rid:=(created->>'room_id')::uuid;
  code:=created->>'code';
  perform tests.login(guest);
  perform set_config('request.jwt.claims','{"is_anonymous":true}',true);
  perform tests.ok((public.list_library('أنا مين؟')->>'total')::int=1,'guest can discover');
  perform tests.expect_error('select public.list_library(null,0,true)','admin_only');
  perform tests.expect_error(format('select public.get_room_snapshot(%L)',code),'not_a_member');
  perform public.join_room(code,'ضيف','🐼');
  perform tests.ok(public.get_room_snapshot(code) is not null,'guest joined by code');
  perform tests.expect_error(format('select public.start_game(%L)',rid),'host_only');
  perform set_config('request.jwt.claims','{}',true);
  perform tests.login(u);
  perform public.add_test_bots(rid,2);
  perform public.start_game(rid);
  perform tests.ok(public.bots_play(rid)=2,'admin bot match');
  update public.questions set status='draft' where game_type='who_am_i';
  for i in 1..8 loop
    q := app_private.validate_question(jsonb_build_object(
      'pack',case when i%2=0 then 'أنا مين؟ · عبر التاريخ' else 'أنا مين؟ · شخصيات إسلامية' end,
      'game_type','who_am_i','prompt','معلومة أولى '||i,'difficulty','medium','status','published',
      'options',jsonb_build_array('تصنيف '||(i%3),'ثانية','ثالثة','رابعة','خامسة','سادسة','سابعة','ثامنة','تاسعة'),
      'accepted_answers',jsonb_build_array('اسم '||i)));
    perform tests.ok(q->'errors'='[]'::jsonb,'valid who question');
    perform app_private.save_question(q->'q',null);
  end loop;
  perform tests.login(u);
  perform tests.ok((public.list_library('أنا مين؟')#>>'{rows,0,questions}')::int=8,'combined total');
  update public.question_packs set status='draft' where name='أنا مين؟ · عبر التاريخ';
  perform tests.ok((public.list_library('أنا مين؟')#>>'{rows,0,questions}')::int=4,'draft pack excluded');
  update public.question_packs set status='published' where name='أنا مين؟ · عبر التاريخ';
  u:=gen_random_uuid();
  perform tests.login(u);
  perform set_config('request.jwt.claims','{"is_anonymous":true}',true);
  created:=public.host_library_game((select game_id from app_private.library_extra_packs limit 1),'يحيى','🦊');
  rid:=(created->>'room_id')::uuid;
  code:=created->>'code';
  perform tests.login(guest);
  perform set_config('request.jwt.claims','{"is_anonymous":false}',true);
  perform tests.ok((public.list_library('أنا مين؟')->>'total')::int=1,'signed-in player sees card');
  perform public.join_room(code,'عمر','🐼');
  perform tests.login(u);
  perform set_config('request.jwt.claims','{"is_anonymous":true}',true);
  perform tests.expect_error(format('select public.add_test_bots(%L,2)',rid),'admin_only');
  perform public.update_room_settings(rid,'who_am_i',5,45);
  perform public.change_room_game(rid,(select game_id from app_private.library_extra_packs limit 1),5,45);
  perform public.start_game(rid);
  perform tests.ok((select count(distinct qn.pack_id)=2 from public.rooms rm
    join public.questions qn on qn.id=any(rm.question_ids) where rm.id=rid),'both packs drawn');
  for i in 1..5 loop
    select * into rd from public.rounds where room_id=rid and round_number=i;
    key:=rd.answer_snapshot#>>'{accepted_answers,0,answer}';
    snap:=public.get_room_snapshot(code);
    perform tests.ok(jsonb_array_length(snap#>'{round,question,clues}')=1 and
      snap#>'{round,question,options}' is null and snap#>'{round,reveal}' is null,'first clue only');
    perform public.reveal_clue(rd.id,1);
    perform public.reveal_clue(rd.id,1);
    perform tests.ok(jsonb_array_length(public.get_room_snapshot(code)#>'{round,question,clues}')=2,'retry does not spend a clue');
    perform public.submit_answer(rd.id,key,gen_random_uuid(),20);
    perform tests.expect_error(format('select public.reveal_clue(%L,2)',rd.id),'already_submitted');
    -- Waiting page: answers and chat reach only players who have answered.
    snap:=public.get_room_snapshot(code);
    perform tests.ok(jsonb_array_length(snap#>'{round,live_answers}')=1 and snap#>>'{round,live_answers,0,answer}'=key
      and position('status' in (snap#>'{round,live_answers}')::text)=0 and snap#>'{round,reveal}' is null,'who: live answers after submitting');
    perform tests.ok((public.get_room_chat(rid)->>'open')::boolean,'chat: open on the waiting page');
    perform public.send_chat_message(rid,'هو '||key,gen_random_uuid());
    perform tests.login(guest);
    snap:=public.get_room_snapshot(code);
    perform tests.ok(not (snap->'round' ? 'live_answers') and position(key in snap::text)=0,'who: nothing before submitting');
    perform tests.ok(not (public.get_room_chat(rid)->>'open')::boolean
      and position(key in public.get_room_chat(rid)::text)=0,'chat: a player still answering gets no message from this round');
    perform tests.ok(i=1 or jsonb_array_length(public.get_room_chat(rid)->'messages')=i-1,'chat: earlier messages stay');
    perform tests.expect_error(format('select public.send_chat_message(%L,%L,gen_random_uuid())',rid,'x'),'chat_closed');
    perform tests.ok(jsonb_array_length(public.get_room_snapshot(code)#>'{round,question,clues}')=1,'independent hints');
    perform public.submit_answer(rd.id,key,gen_random_uuid(),null);
    perform tests.ok(position(key in public.get_room_chat(rid)::text)>0,'chat: messages arrive after answering');
    perform tests.login(u);
    perform tests.ok((select sum(points)=5 from public.round_scores where round_id=rd.id),'same answer, different credits');
    perform public.review_player_answer(rd.id,(created->>'player_id')::uuid,false);
    perform public.review_player_answer(rd.id,(created->>'player_id')::uuid,true);
    perform tests.ok((select sum(points)=5 from public.round_scores where round_id=rd.id),'review restores hint value');
    perform public.next_round(rid);
  end loop;
  snap:=public.get_room_snapshot(code);
  perform tests.ok(jsonb_array_length(snap#>'{wager,available}')=3,'reserved categories');
  perform public.vote_final_difficulty(rid,'easy');
  perform tests.login(guest);
  perform public.vote_final_difficulty(rid,'easy');
  perform public.set_final_stake(rid,5);
  perform tests.login(u);
  perform tests.expect_error(format('select public.set_final_stake(%L,20)',rid),'invalid_request');
  perform public.set_final_stake(rid,5);
  select * into rd from public.rounds where room_id=rid and is_final;
  perform tests.ok(rd.question_snapshot->>'prompt'=snap#>>'{wager,categories,easy}','winning category');
  perform tests.ok(jsonb_array_length(rd.answer_snapshot->'hints')=1,'one final hint');
  snap:=public.get_room_snapshot(code);
  perform tests.ok(snap#>>'{round,my_final_stake}'='5','my private final stake');
  perform tests.ok((rd.deadline_at-rd.started_at) between interval '29 seconds' and interval '31 seconds','30 seconds');
  perform tests.ok(exists(select 1 from public.questions q where q.id=rd.question_id
    and rd.answer_snapshot#>>'{hints,0}' in (q.options->>3,q.options->>4,q.options->>5)), 'medium only');
  perform tests.expect_error(format('select public.reveal_clue(%L,1)',rd.id),'round_closed');
  perform tests.login(guest);
  perform tests.ok(public.get_room_snapshot(code)#>'{round,question}'=snap#>'{round,question}', 'one identical question');
  perform tests.login(u);
  perform public.submit_answer(rd.id,rd.answer_snapshot#>>'{accepted_answers,0,answer}',gen_random_uuid(),null);
  perform app_private.finalize_round(rd.id);
  perform tests.ok((select min(points)=-5 and max(points)=5 from public.round_scores where round_id=rd.id),'wager and timeout');
end;
$$;
rollback;
