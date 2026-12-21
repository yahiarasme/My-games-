-- Admin panel tests. Run with scripts/test-db.sh (after engine.test.sql, which creates tests.*).
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;

\set admin '''aaaaaaaa-1111-1111-1111-111111111111'''
\set guest '''bbbbbbbb-2222-2222-2222-222222222222'''
\set hostp '''cccccccc-3333-3333-3333-333333333333'''

create or replace function tests.as_user(p_uid uuid, p_anon boolean default false, p_email text default null)
returns void language sql as $$
  select set_config('request.jwt.claim.sub', '', false),
         set_config('request.jwt.claims',
           json_build_object('sub', p_uid, 'role', 'authenticated', 'is_anonymous', p_anon, 'email', p_email)::text, false);
$$;
grant execute on function tests.as_user(uuid, boolean, text) to authenticated;

insert into app_private.admins (user_id, email) values (:admin, 'owner@example.com');

set role authenticated;

-- Access control ------------------------------------------------------------------
select tests.as_user(:guest, true);
select tests.expect_error($$select public.admin_overview()$$, 'admin_only');
select tests.expect_error($$select public.admin_list_questions('{}', 10, 0)$$, 'admin_only');
select tests.expect_error($$select public.admin_upsert_question('{}')$$, 'admin_only');
select tests.expect_error($$select public.admin_import_questions('[]', false)$$, 'admin_only');
select tests.expect_error($$select * from app_private.admins$$, 'permission denied');
select tests.expect_error($$select * from public.question_packs$$, 'permission denied');
select tests.ok(not (public.admin_whoami() ->> 'is_admin')::boolean, 'guest is not admin');

-- An anonymous session can never be admin, even with an allowlisted id.
select tests.as_user(:admin, true);
select tests.expect_error($$select public.admin_overview()$$, 'admin_only');

select tests.as_user(:admin, false, 'owner@example.com');
select tests.ok((public.admin_whoami() ->> 'is_admin')::boolean, 'allowlisted real user is admin');
select tests.ok(jsonb_array_length(public.admin_overview() -> 'games') = 4, 'overview lists the 4 games');

-- Editor validation ---------------------------------------------------------------
select public.admin_upsert_question('{"game_type":"closest","prompt":"x","difficulty":"nope"}') as r \gset
select tests.ok(not (:'r'::jsonb ->> 'ok')::boolean, 'invalid question is refused');
select tests.ok((select array_agg(e ->> 'field' order by e ->> 'field') from jsonb_array_elements(:'r'::jsonb -> 'errors') e)
                @> array['difficulty', 'numeric_target', 'prompt'], 'errors name each bad field');

select public.admin_upsert_question('{"game_type":"closest","prompt":"كم طول سور الصين العظيم تقريبًا؟","difficulty":"صعب","status":"منشور","numeric_target":"٢١١٩٦","numeric_unit":"كيلومتر"}') as r \gset
select tests.ok((:'r'::jsonb ->> 'ok')::boolean, 'valid closest question saved (Arabic difficulty/status/digits)');
select (:'r'::jsonb ->> 'id') as q1 \gset
select public.admin_list_questions(json_build_object('id', :'q1')::jsonb, 1, 0) -> 'rows' -> 0 as row \gset
select tests.ok(:'row'::jsonb ->> 'difficulty' = 'hard' and :'row'::jsonb ->> 'status' = 'published'
                and (:'row'::jsonb ->> 'numeric_target')::numeric = 21196, 'stored normalised values + answer key');

select public.admin_upsert_question('{"game_type":"closest","prompt":"كم طول سور الصين العظيم تقريبًا؟","difficulty":"hard","numeric_target":"1"}') as r \gset
select tests.ok((:'r'::jsonb -> 'errors' -> 0 ->> 'message') like '%بنفس النص%', 'duplicate prompt in the same game is refused');

-- Edit keeps the id.
select public.admin_upsert_question(json_build_object('id', :'q1', 'game_type', 'closest', 'prompt', 'كم طول سور الصين العظيم تقريبًا؟',
  'difficulty', 'hard', 'status', 'published', 'numeric_target', '21196.18', 'numeric_unit', 'كم')::jsonb) as r \gset
select tests.ok((:'r'::jsonb ->> 'id') = :'q1', 'editing updates the same question');

-- المتكرر غلط: answers + aliases
select public.admin_upsert_question('{"game_type":"unique_answer","prompt":"اذكر دولة عربية","difficulty":"easy",
  "accepted_answers":[{"answer":"مصر","aliases":["جمهورية مصر العربية"," "]},{"answer":"السعودية","aliases":["المملكة العربية السعودية"]}]}') as r \gset
select tests.ok((:'r'::jsonb ->> 'ok')::boolean, 'unique-answer question with aliases saved');
select tests.ok((public.admin_list_questions(json_build_object('id', :'r'::jsonb ->> 'id')::jsonb, 1, 0)
                 -> 'rows' -> 0 -> 'accepted_answers' -> 0 -> 'aliases') = '["جمهورية مصر العربية"]'::jsonb,
                'blank aliases dropped, aliases stored with their answer');
select public.admin_upsert_question('{"game_type":"unique_answer","prompt":"اذكر عاصمة عربية","difficulty":"easy",
  "accepted_answers":[{"answer":"الرياض","aliases":["القاهرة"]},{"answer":"القاهرة","aliases":[]}]}') as r \gset
select tests.ok((:'r'::jsonb -> 'errors' -> 0 ->> 'field') = 'aliases', 'an alias equal to another answer is refused');

-- الأغلبية تكسب: options
select public.admin_upsert_question('{"game_type":"majority","prompt":"شاي ولا قهوة؟","difficulty":"easy","options":["شاي"]}') as r \gset
select tests.ok((:'r'::jsonb -> 'errors' -> 0 ->> 'field') = 'options', 'majority needs at least 2 options');
select public.admin_upsert_question('{"game_type":"majority","prompt":"شاي ولا قهوة؟","difficulty":"easy","options":["شاي","قهوة","ولا حاجة"]}') as r \gset
select tests.ok((:'r'::jsonb ->> 'ok')::boolean, 'majority question saved');

-- Packs control what is playable; difficulty filter drives selection --------------
select public.admin_save_pack('{"name":"رمضان","status":"draft"}') as pack \gset
select public.admin_upsert_question(json_build_object('game_type', 'closest', 'prompt', 'كم عدد أيام شهر رمضان عادة؟',
  'difficulty', 'hard', 'status', 'published', 'numeric_target', '30', 'pack_id', :'pack')::jsonb) ->> 'id' as qpack \gset

select tests.as_user(:hostp, true);
select (public.create_room('مضيف', '🦊')) as room \gset
select public.update_room_settings((:'room'::jsonb ->> 'room_id')::uuid, 'closest', 20, 30, array['hard']);
select public.start_game((:'room'::jsonb ->> 'room_id')::uuid);
reset role;
select tests.ok(not (:'qpack'::uuid = any (question_ids)), 'published question in a draft pack is not playable')
  from public.rooms where id = (:'room'::jsonb ->> 'room_id')::uuid;
select tests.ok((select bool_and(q.difficulty = 'hard') from public.questions q where q.id = any (r.question_ids)),
                'difficulty filter picks only that difficulty')
  from public.rooms r where r.id = (:'room'::jsonb ->> 'room_id')::uuid;
set role authenticated;

select tests.as_user(:admin, false, 'owner@example.com');
select public.admin_save_pack(json_build_object('id', :'pack', 'name', 'رمضان', 'status', 'published')::jsonb);
select tests.as_user(:hostp, true);
select (public.create_room('مضيف', '🦊')) as room2 \gset
select public.update_room_settings((:'room2'::jsonb ->> 'room_id')::uuid, 'closest', 20, 30, array['hard']);
select public.start_game((:'room2'::jsonb ->> 'room_id')::uuid);
reset role;
select tests.ok(:'qpack'::uuid = any (question_ids), 'publishing the pack makes its questions playable')
  from public.rooms where id = (:'room2'::jsonb ->> 'room_id')::uuid;
set role authenticated;
select (public.create_room('مضيف', '🦊')) as room3 \gset
select tests.expect_error(format('select public.update_room_settings(%L, ''closest'', 5, 30, array[''extreme''])',
                                 :'room3'::jsonb ->> 'room_id'), 'invalid_settings');
select tests.ok(position('category' in public.get_room_snapshot(:'room2'::jsonb ->> 'code')::text) = 0,
                'question snapshots no longer carry a category');

-- Status, delete protection -------------------------------------------------------
select tests.as_user(:admin, false, 'owner@example.com');
select tests.ok(public.admin_set_question_status(array[:'q1'::uuid], 'archived') = 1, 'bulk status change');
reset role;
select question_id as played_q from public.rounds where room_id = (:'room2'::jsonb ->> 'room_id')::uuid limit 1 \gset
set role authenticated;
select tests.as_user(:admin, false, 'owner@example.com');
select tests.expect_error(format('select public.admin_delete_question(%L)', :'played_q'), 'question_in_use');
select public.admin_upsert_question('{"game_type":"closest","prompt":"سؤال مؤقت للحذف","difficulty":"easy","numeric_target":"1"}') ->> 'id' as tmpq \gset
select public.admin_delete_question(:'tmpq');
select tests.ok((public.admin_list_questions(json_build_object('id', :'tmpq')::jsonb, 1, 0) ->> 'total')::int = 0,
                'never-played question can be deleted');

-- CSV import ----------------------------------------------------------------------
select public.admin_import_questions('[
  {"game_type":"closest","prompt":"كم عدد أرجل العنكبوت؟","difficulty":"easy","numeric_target":"8","pack":"حيوانات"},
  {"game_type":"closest","prompt":"كم عدد أرجل العنكبوت؟","difficulty":"easy","numeric_target":"8"},
  {"game_type":"closest","prompt":"سؤال بلا إجابة","difficulty":"easy"},
  {"game_type":"closest","prompt":"كم عدد سور القرآن الكريم؟","difficulty":"easy","numeric_target":"114"}
]', true) as imp \gset
select tests.ok((:'imp'::jsonb ->> 'imported')::int = 0, 'nothing imported while any row has errors');
select tests.ok((select array_agg(distinct (e ->> 'row')::int order by (e ->> 'row')::int) from jsonb_array_elements(:'imp'::jsonb -> 'errors') e)
                = array[2, 3, 4], 'row-level errors: in-file duplicate, missing answer, already in bank');
select public.admin_import_questions('[
  {"game_type":"closest","prompt":"كم عدد أرجل العنكبوت؟","difficulty":"easy","numeric_target":"8","pack":"حيوانات","status":"published"},
  {"game_type":"الأغلبية تكسب","prompt":"أفضل وجبة؟","difficulty":"سهل","options":["فطار","غدا","عشا"]}
]', false) as dry \gset
select tests.ok((:'dry'::jsonb ->> 'valid')::int = 2 and (:'dry'::jsonb ->> 'imported')::int = 0
                and :'dry'::jsonb -> 'new_packs' = '["حيوانات"]'::jsonb,
                'dry run reports valid rows and what will be created, writes nothing');
select (public.admin_import_questions('[
  {"game_type":"closest","prompt":"كم عدد أرجل العنكبوت؟","difficulty":"easy","numeric_target":"8","pack":"حيوانات","status":"published"},
  {"game_type":"الأغلبية تكسب","prompt":"أفضل وجبة؟","difficulty":"سهل","options":["فطار","غدا","عشا"]}
]', true) ->> 'imported')::int as imported \gset
select tests.ok(:imported = 2, 'commit imports all rows');
select tests.ok((public.admin_list_questions('{"search":"العنكبوت"}', 10, 0) -> 'rows' -> 0 ->> 'pack_name') = 'حيوانات',
                'imported row linked to its new pack');
reset role;
select tests.ok((select count(*) from app_private.admin_audit) >= 10, 'admin actions are audited');
-- Library permissions, question isolation and counting starts.
set role authenticated;
select tests.as_user(:guest, true);
select tests.ok(public.list_library('الاقرب') #>> '{rows,0,name}'='الأقرب صح', 'Arabic search accepts plain alef');
select tests.expect_error($$select public.list_library('',0,true)$$,'admin_only');
select tests.expect_error($$select public.admin_save_game('{}')$$,'admin_only');
select tests.expect_error($$select * from app_private.library_games$$,'permission denied');
select tests.as_user(:admin,false,'owner@example.com');
select public.admin_save_game('{"name":"اختبار جديد","author":"يحيى","description":"أسئلة خاصة","game_type":"closest","pack_id":"new","status":"draft"}') as gid \gset
select public.list_library('اختبار جديد',0,true) #> '{rows,0}' as card \gset
select tests.ok(:'card'::jsonb->>'pack_name'='اختبار جديد','game creates a dedicated pack');
select tests.ok(public.list_library('اختبار جديد')->>'total'='0','draft hidden');
select tests.ok(public.library_cover(:'gid') = '{"cover":null}'::jsonb,'draft card hidden by ID');
select public.admin_save_game(:'card'::jsonb || '{"status":"published"}');
select tests.ok(public.list_library('اختبار جديد')->>'total'='0','empty game hidden');
select public.admin_upsert_question(jsonb_build_object('game_type','closest','prompt','كم عدد أسئلة هذه اللعبة؟','difficulty','easy',
  'status','published','numeric_target','1','pack_id',:'card'::jsonb->>'pack_id')) ->> 'id' as onlyq \gset
select tests.as_user(:guest,true);
select tests.ok(public.list_library('يحيى') #>> '{rows,0,questions}'='1','published count and author search');
select public.host_library_game(:'gid','مضيف','🦊')->>'room_id' as libroom \gset
select tests.ok(public.list_library('اختبار جديد') #>> '{rows,0,plays}'='0','opening a lobby does not count');
select public.update_room_settings(:'libroom','closest',10,30,array['hard']);
select tests.expect_error(format('select public.start_game(%L)',:'libroom'),'no_questions');
select public.update_room_settings(:'libroom','closest',10,30);
select public.start_game(:'libroom');
select tests.ok(public.list_library('اختبار جديد') #>> '{rows,0,plays}'='1','only a successful start counts');
reset role;
select tests.ok(question_ids=array[:'onlyq'::uuid] and settings->>'rounds'='1','play is isolated to the game and actual round count')
  from public.rooms where id=:'libroom';
set role authenticated;
select tests.as_user(:admin,false,'owner@example.com');
select public.admin_save_game(:'card'::jsonb || '{"status":"archived","name":"أرشيف"}');
select tests.ok(public.list_library('أرشيف',0,true) #>> '{rows,0,plays}'='1','editing preserves plays');
select tests.expect_error(format('select public.host_library_game(%L,''مضيف'',''🦊'')',:'gid'),'game_unavailable');
reset role;
\echo 'ALL ADMIN TESTS PASSED'
