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
select tests.expect_error($$select * from public.categories$$, 'permission denied');
select tests.ok(not (public.admin_whoami() ->> 'is_admin')::boolean, 'guest is not admin');

-- An anonymous session can never be admin, even with an allowlisted id.
select tests.as_user(:admin, true);
select tests.expect_error($$select public.admin_overview()$$, 'admin_only');

select tests.as_user(:admin, false, 'owner@example.com');
select tests.ok((public.admin_whoami() ->> 'is_admin')::boolean, 'allowlisted real user is admin');
select tests.ok(jsonb_array_length(public.admin_overview() -> 'games') = 3, 'overview lists the 3 games');

-- Editor validation ---------------------------------------------------------------
select public.admin_upsert_question('{"game_type":"closest","prompt":"x","category":"","difficulty":"nope"}') as r \gset
select tests.ok(not (:'r'::jsonb ->> 'ok')::boolean, 'invalid question is refused');
select tests.ok((select array_agg(e ->> 'field' order by e ->> 'field') from jsonb_array_elements(:'r'::jsonb -> 'errors') e)
                @> array['category', 'difficulty', 'numeric_target', 'prompt'], 'errors name each bad field');

select public.admin_upsert_question('{"game_type":"closest","prompt":"كم طول سور الصين العظيم تقريبًا؟","category":"معالم","difficulty":"صعب","status":"منشور","numeric_target":"٢١١٩٦","numeric_unit":"كيلومتر"}') as r \gset
select tests.ok((:'r'::jsonb ->> 'ok')::boolean, 'valid closest question saved (Arabic difficulty/status/digits)');
select (:'r'::jsonb ->> 'id') as q1 \gset
select public.admin_list_questions(json_build_object('id', :'q1')::jsonb, 1, 0) -> 'rows' -> 0 as row \gset
select tests.ok(:'row'::jsonb ->> 'difficulty' = 'hard' and :'row'::jsonb ->> 'status' = 'published'
                and (:'row'::jsonb ->> 'numeric_target')::numeric = 21196, 'stored normalised values + answer key');
select tests.ok(exists (select 1 from jsonb_array_elements(public.admin_list_categories()) c where c ->> 'name' = 'معالم'),
                'new category created automatically');

select public.admin_upsert_question('{"game_type":"closest","prompt":"كم طول سور الصين العظيم تقريبًا؟","category":"معالم","difficulty":"hard","numeric_target":"1"}') as r \gset
select tests.ok((:'r'::jsonb -> 'errors' -> 0 ->> 'message') like '%بنفس النص%', 'duplicate prompt in the same game is refused');

-- Edit keeps the id.
select public.admin_upsert_question(json_build_object('id', :'q1', 'game_type', 'closest', 'prompt', 'كم طول سور الصين العظيم تقريبًا؟',
  'category', 'معالم', 'difficulty', 'hard', 'status', 'published', 'numeric_target', '21196.18', 'numeric_unit', 'كم')::jsonb) as r \gset
select tests.ok((:'r'::jsonb ->> 'id') = :'q1', 'editing updates the same question');

-- المتكرر غلط: answers + aliases
select public.admin_upsert_question('{"game_type":"unique_answer","prompt":"اذكر دولة عربية","category":"جغرافيا","difficulty":"easy",
  "accepted_answers":[{"answer":"مصر","aliases":["جمهورية مصر العربية"," "]},{"answer":"السعودية","aliases":["المملكة العربية السعودية"]}]}') as r \gset
select tests.ok((:'r'::jsonb ->> 'ok')::boolean, 'unique-answer question with aliases saved');
select tests.ok((public.admin_list_questions(json_build_object('id', :'r'::jsonb ->> 'id')::jsonb, 1, 0)
                 -> 'rows' -> 0 -> 'accepted_answers' -> 0 -> 'aliases') = '["جمهورية مصر العربية"]'::jsonb,
                'blank aliases dropped, aliases stored with their answer');
select public.admin_upsert_question('{"game_type":"unique_answer","prompt":"اذكر عاصمة عربية","category":"جغرافيا","difficulty":"easy",
  "accepted_answers":[{"answer":"الرياض","aliases":["القاهرة"]},{"answer":"القاهرة","aliases":[]}]}') as r \gset
select tests.ok((:'r'::jsonb -> 'errors' -> 0 ->> 'field') = 'aliases', 'an alias equal to another answer is refused');

-- الأغلبية تكسب: options
select public.admin_upsert_question('{"game_type":"majority","prompt":"شاي ولا قهوة؟","category":"رأي","difficulty":"easy","options":["شاي"]}') as r \gset
select tests.ok((:'r'::jsonb -> 'errors' -> 0 ->> 'field') = 'options', 'majority needs at least 2 options');
select public.admin_upsert_question('{"game_type":"majority","prompt":"شاي ولا قهوة؟","category":"رأي","difficulty":"easy","options":["شاي","قهوة","ولا حاجة"]}') as r \gset
select tests.ok((:'r'::jsonb ->> 'ok')::boolean, 'majority question saved');

-- Categories ----------------------------------------------------------------------
select public.admin_save_category(null, 'تاريخ إسلامي');
select tests.expect_error($$select public.admin_save_category(null, 'تاريخ إسلامي')$$, 'already_exists');
select public.admin_save_category('معالم', 'معالم سياحية');
select tests.ok((public.admin_list_questions(json_build_object('id', :'q1')::jsonb, 1, 0) -> 'rows' -> 0 ->> 'category') = 'معالم سياحية',
                'renaming a category updates its questions');
select public.admin_save_category('معالم سياحية', 'جغرافيا');
select tests.ok((public.admin_list_questions(json_build_object('id', :'q1')::jsonb, 1, 0) -> 'rows' -> 0 ->> 'category') = 'جغرافيا'
                and not exists (select 1 from jsonb_array_elements(public.admin_list_categories()) c where c ->> 'name' = 'معالم سياحية'),
                'renaming onto an existing category merges them');
select tests.expect_error($$select public.admin_delete_category('جغرافيا')$$, 'category_in_use');
select public.admin_delete_category('تاريخ إسلامي');

-- Packs control what is playable ---------------------------------------------------
select public.admin_save_pack('{"name":"رمضان","status":"draft"}') as pack \gset
select public.admin_upsert_question(json_build_object('game_type', 'closest', 'prompt', 'كم عدد أيام شهر رمضان عادة؟',
  'category', 'رمضانيات', 'difficulty', 'easy', 'status', 'published', 'numeric_target', '30', 'pack_id', :'pack')::jsonb) ->> 'id' as qpack \gset
select tests.as_user(:guest, true);
select tests.ok(not exists (select 1 from jsonb_array_elements(public.list_categories('closest')) c where c ->> 'name' = 'رمضانيات'),
                'published question in a draft pack is not playable');
select tests.ok(position('numeric_target' in public.list_categories('closest')::text) = 0, 'lobby category list has no answers');
select tests.as_user(:admin, false, 'owner@example.com');
select public.admin_save_pack(json_build_object('id', :'pack', 'name', 'رمضان', 'status', 'published')::jsonb);
select tests.as_user(:guest, true);
select tests.ok(exists (select 1 from jsonb_array_elements(public.list_categories('closest')) c where c ->> 'name' = 'رمضانيات'),
                'publishing the pack makes its questions playable');

-- Lobby filters drive question selection.
select tests.as_user(:hostp, true);
select (public.create_room('مضيف', '🦊')) as room \gset
select public.update_room_settings((:'room'::jsonb ->> 'room_id')::uuid, 'closest', 5, 30, array['رمضانيات'], '{}');
select public.start_game((:'room'::jsonb ->> 'room_id')::uuid);
select tests.ok((public.get_room_snapshot(:'room'::jsonb ->> 'code') -> 'round' ->> 'total_rounds')::int = 1
                and (public.get_room_snapshot(:'room'::jsonb ->> 'code') -> 'round' -> 'question' ->> 'category') = 'رمضانيات',
                'category filter picks only that category');
select (public.create_room('مضيف', '🦊')) as room2 \gset
select tests.expect_error(format('select public.update_room_settings(%L, ''closest'', 5, 30, array[''لا يوجد''], ''{}'')',
                                 :'room2'::jsonb ->> 'room_id'), 'invalid_settings');
select public.update_room_settings((:'room2'::jsonb ->> 'room_id')::uuid, 'closest', 5, 30, array['رمضانيات'], array['hard']);
select tests.expect_error(format('select public.start_game(%L)', :'room2'::jsonb ->> 'room_id'), 'no_questions');

-- Status, delete protection -------------------------------------------------------
select tests.as_user(:admin, false, 'owner@example.com');
select tests.ok(public.admin_set_question_status(array[:'q1'::uuid], 'archived') = 1, 'bulk status change');
select tests.expect_error(format('select public.admin_delete_question(%L)', :'qpack'), 'question_in_use');
select public.admin_delete_question(:'q1');
select tests.ok((public.admin_list_questions(json_build_object('id', :'q1')::jsonb, 1, 0) ->> 'total')::int = 0,
                'unused question can be deleted');

-- CSV import ----------------------------------------------------------------------
select public.admin_import_questions('[
  {"game_type":"closest","prompt":"كم عدد أرجل العنكبوت؟","category":"حيوانات","difficulty":"easy","numeric_target":"8","pack":"حيوانات"},
  {"game_type":"closest","prompt":"كم عدد أرجل العنكبوت؟","category":"حيوانات","difficulty":"easy","numeric_target":"8"},
  {"game_type":"closest","prompt":"سؤال بلا إجابة","category":"حيوانات","difficulty":"easy"},
  {"game_type":"closest","prompt":"كم عدد سور القرآن الكريم؟","category":"ثقافة عامة","difficulty":"easy","numeric_target":"114"}
]', true) as imp \gset
select tests.ok((:'imp'::jsonb ->> 'imported')::int = 0, 'nothing imported while any row has errors');
select tests.ok((select array_agg(distinct (e ->> 'row')::int order by (e ->> 'row')::int) from jsonb_array_elements(:'imp'::jsonb -> 'errors') e)
                = array[2, 3, 4], 'row-level errors: in-file duplicate, missing answer, already in bank');
select public.admin_import_questions('[
  {"game_type":"closest","prompt":"كم عدد أرجل العنكبوت؟","category":"حيوانات","difficulty":"easy","numeric_target":"8","pack":"حيوانات","status":"published"},
  {"game_type":"الأغلبية تكسب","prompt":"أفضل وجبة؟","category":"رأي","difficulty":"سهل","options":["فطار","غدا","عشا"]}
]', false) as dry \gset
select tests.ok((:'dry'::jsonb ->> 'valid')::int = 2 and (:'dry'::jsonb ->> 'imported')::int = 0
                and :'dry'::jsonb -> 'new_categories' = '["حيوانات"]'::jsonb and :'dry'::jsonb -> 'new_packs' = '["حيوانات"]'::jsonb,
                'dry run reports valid rows and what will be created, writes nothing');
select (public.admin_import_questions('[
  {"game_type":"closest","prompt":"كم عدد أرجل العنكبوت؟","category":"حيوانات","difficulty":"easy","numeric_target":"8","pack":"حيوانات","status":"published"},
  {"game_type":"الأغلبية تكسب","prompt":"أفضل وجبة؟","category":"رأي","difficulty":"سهل","options":["فطار","غدا","عشا"]}
]', true) ->> 'imported')::int as imported \gset
select tests.ok(:imported = 2, 'commit imports all rows');
select tests.ok((public.admin_list_questions('{"search":"العنكبوت"}', 10, 0) -> 'rows' -> 0 ->> 'pack_name') = 'حيوانات',
                'imported row linked to its new pack');
reset role;
select tests.ok((select count(*) from app_private.admin_audit) >= 10, 'admin actions are audited');
\echo 'ALL ADMIN TESTS PASSED'
