-- Remove categories entirely (owner decision 2026-12-16). Questions are grouped by
-- game, difficulty and packs only. Category labels on existing questions are dropped.

drop function public.admin_list_categories();
drop function public.admin_save_category(text, text);
drop function public.admin_delete_category(text);
drop function public.list_categories(text);
drop function public.update_room_settings(uuid, text, int, int, text[], text[]);

alter table public.questions drop constraint questions_category_fk;
drop index public.questions_category_idx;
alter table public.questions drop column category;
drop table public.categories;
update public.rooms set settings = settings - 'categories' where settings ? 'categories';

-- Snapshot of public question fields (no category any more).
create or replace function app_private.public_question(q public.questions)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'prompt', q.prompt, 'difficulty', q.difficulty, 'unit', q.numeric_unit, 'options', q.options));
$$;

create or replace function app_private.validate_question(p jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  errs        jsonb := '[]';
  v_game      text := btrim(coalesce(p ->> 'game_type', ''));
  v_prompt    text := btrim(regexp_replace(coalesce(p ->> 'prompt', ''), '\s+', ' ', 'g'));
  v_diff      text := lower(btrim(coalesce(p ->> 'difficulty', '')));
  v_status    text := lower(btrim(coalesce(nullif(btrim(p ->> 'status'), ''), 'draft')));
  v_unit      text := nullif(btrim(coalesce(p ->> 'numeric_unit', '')), '');
  v_source    text := nullif(btrim(coalesce(p ->> 'source', '')), '');
  v_pack_name text := nullif(btrim(coalesce(p ->> 'pack', '')), '');
  v_pack_id   uuid;
  v_target    numeric;
  v_options   jsonb := '[]';
  v_answers   jsonb := '[]';
  v_seen      text[] := '{}';
  v_aliases   text[];
  v_all_alias text[] := '{}';
  e           jsonb;
  a           jsonb;
  t           text;
begin
  v_game := case v_game when 'الأقرب صح' then 'closest' when 'المتكرر غلط' then 'unique_answer'
                        when 'الأغلبية تكسب' then 'majority' else v_game end;
  if not exists (select 1 from public.game_types g where g.id = v_game) then
    errs := errs || app_private.err('game_type', 'نوع اللعبة غير معروف');
  end if;

  if char_length(v_prompt) < 3 or char_length(v_prompt) > 300 then
    errs := errs || app_private.err('prompt', 'نص السؤال من ٣ إلى ٣٠٠ حرف');
  end if;

  v_diff := case v_diff when 'سهل' then 'easy' when 'متوسط' then 'medium' when 'صعب' then 'hard' else v_diff end;
  if v_diff not in ('easy', 'medium', 'hard') then
    errs := errs || app_private.err('difficulty', 'الصعوبة: سهل أو متوسط أو صعب');
  end if;

  v_status := case v_status when 'مسودة' then 'draft' when 'منشور' then 'published'
                            when 'مؤرشف' then 'archived' else v_status end;
  if v_status not in ('draft', 'published', 'archived') then
    errs := errs || app_private.err('status', 'الحالة: مسودة أو منشور أو مؤرشف');
  end if;

  if char_length(v_unit) > 30 then errs := errs || app_private.err('numeric_unit', 'الوحدة حتى ٣٠ حرفًا'); end if;
  if char_length(v_source) > 200 then errs := errs || app_private.err('source', 'المصدر حتى ٢٠٠ حرف'); end if;

  if nullif(p ->> 'pack_id', '') is not null then
    begin
      v_pack_id := (p ->> 'pack_id')::uuid;
    exception when others then
      v_pack_id := null;
    end;
    if v_pack_id is null or not exists (select 1 from public.question_packs k where k.id = v_pack_id) then
      errs := errs || app_private.err('pack', 'الحزمة غير موجودة');
    end if;
  elsif v_pack_name is not null then
    if char_length(v_pack_name) > 60 then
      errs := errs || app_private.err('pack', 'اسم الحزمة حتى ٦٠ حرفًا');
    end if;
    select k.id into v_pack_id from public.question_packs k where k.name = v_pack_name;
  end if;

  if v_game = 'closest' then
    v_target := app_private.parse_number(p ->> 'numeric_target');
    if v_target is null then
      errs := errs || app_private.err('numeric_target', 'الإجابة الرقمية مطلوبة ويجب أن تكون رقمًا');
    end if;

  elsif v_game = 'unique_answer' then
    if jsonb_typeof(p -> 'accepted_answers') is distinct from 'array'
       or jsonb_array_length(p -> 'accepted_answers') = 0 then
      errs := errs || app_private.err('accepted_answers', 'أضف إجابة مقبولة واحدة على الأقل');
    else
      for e in select value from jsonb_array_elements(p -> 'accepted_answers') loop
        t := btrim(coalesce(case jsonb_typeof(e) when 'string' then e #>> '{}' else e ->> 'answer' end, ''));
        if t = '' or char_length(t) > 60 then
          errs := errs || app_private.err('accepted_answers', 'كل إجابة مقبولة من حرف إلى ٦٠ حرفًا');
          continue;
        end if;
        if t = any (v_seen) then
          errs := errs || app_private.err('accepted_answers', format('الإجابة «%s» مكررة', t));
          continue;
        end if;
        v_seen := v_seen || t;
        v_aliases := '{}';
        if jsonb_typeof(e) = 'object' and jsonb_typeof(e -> 'aliases') = 'array' then
          for a in select value from jsonb_array_elements(e -> 'aliases') loop
            if jsonb_typeof(a) <> 'string' then continue; end if;
            if btrim(a #>> '{}') = '' then continue; end if;
            if char_length(btrim(a #>> '{}')) > 60 then
              errs := errs || app_private.err('aliases', 'كل صيغة بديلة حتى ٦٠ حرفًا');
            elsif btrim(a #>> '{}') <> t and not (btrim(a #>> '{}') = any (v_aliases)) then
              v_aliases := v_aliases || btrim(a #>> '{}');
            end if;
          end loop;
        end if;
        v_all_alias := v_all_alias || v_aliases;
        v_answers := v_answers || jsonb_build_object('answer', t, 'aliases', to_jsonb(v_aliases));
      end loop;
      -- A synonym can't point at two answers, or be another accepted answer.
      for t in select x from unnest(v_all_alias) x group by x having count(*) > 1 or x = any (v_seen) loop
        errs := errs || app_private.err('aliases', format('الصيغة «%s» مستخدمة لأكثر من إجابة', t));
      end loop;
    end if;

  elsif v_game = 'majority' then
    if jsonb_typeof(p -> 'options') is distinct from 'array' then
      errs := errs || app_private.err('options', 'أضف من خيارين إلى ٦ خيارات');
    else
      for e in select value from jsonb_array_elements(p -> 'options') loop
        t := btrim(coalesce(e #>> '{}', ''));
        if t = '' then continue; end if;
        if char_length(t) > 60 then
          errs := errs || app_private.err('options', 'كل خيار حتى ٦٠ حرفًا');
        elsif t = any (v_seen) then
          errs := errs || app_private.err('options', format('الخيار «%s» مكرر', t));
        else
          v_seen := v_seen || t;
          v_options := v_options || to_jsonb(t);
        end if;
      end loop;
      if jsonb_array_length(v_options) not between 2 and 6 then
        errs := errs || app_private.err('options', 'أضف من خيارين إلى ٦ خيارات');
      end if;
    end if;
  end if;

  return jsonb_build_object('errors', errs, 'q', jsonb_build_object(
    'game_type', v_game, 'prompt', v_prompt, 'difficulty', v_diff,
    'status', v_status, 'source', v_source, 'pack_id', v_pack_id, 'pack_name', v_pack_name,
    'numeric_unit', case when v_game = 'closest' then v_unit end,
    'numeric_target', case when v_game = 'closest' then v_target end,
    'accepted_answers', case when v_game = 'unique_answer' then v_answers end,
    'options', case when v_game = 'majority' then v_options end));
end;
$$;

create or replace function app_private.save_question(q jsonb, p_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id   uuid := p_id;
  v_pack uuid := nullif(q ->> 'pack_id', '')::uuid;
begin
  if v_pack is null and nullif(q ->> 'pack_name', '') is not null then
    insert into public.question_packs (name) values (q ->> 'pack_name') on conflict (name) do nothing;
    select k.id into v_pack from public.question_packs k where k.name = q ->> 'pack_name';
  end if;

  if v_id is null then
    insert into public.questions (game_type, prompt, difficulty, numeric_unit, options, source, status, pack_id)
    values (q ->> 'game_type', q ->> 'prompt', q ->> 'difficulty', q ->> 'numeric_unit',
            nullif(q -> 'options', 'null'::jsonb), q ->> 'source', q ->> 'status', v_pack)
    returning id into v_id;
  else
    update public.questions
       set game_type = q ->> 'game_type', prompt = q ->> 'prompt',
           difficulty = q ->> 'difficulty', numeric_unit = q ->> 'numeric_unit',
           options = nullif(q -> 'options', 'null'::jsonb), source = q ->> 'source',
           status = q ->> 'status', pack_id = v_pack, updated_at = now()
     where id = v_id;
  end if;

  insert into public.private_answer_keys (question_id, numeric_target, accepted_answers)
  values (v_id, (q ->> 'numeric_target')::numeric, nullif(q -> 'accepted_answers', 'null'::jsonb))
  on conflict (question_id) do update
    set numeric_target = excluded.numeric_target, accepted_answers = excluded.accepted_answers;
  return v_id;
end;
$$;

create or replace function app_private.question_matches(q public.questions, f jsonb)
returns boolean language sql stable set search_path = '' as $$
  select (nullif(btrim(coalesce(f ->> 'search', '')), '') is null
            or q.prompt ilike '%' || btrim(f ->> 'search') || '%')
     and (nullif(f ->> 'game_type', '') is null or q.game_type = f ->> 'game_type')
     and (nullif(f ->> 'status', '') is null or q.status = f ->> 'status')
     and (nullif(f ->> 'difficulty', '') is null or q.difficulty = f ->> 'difficulty')
     and (nullif(f ->> 'pack_id', '') is null
            or (f ->> 'pack_id' = 'none' and q.pack_id is null)
            or q.pack_id::text = f ->> 'pack_id')
     and (nullif(f ->> 'id', '') is null or q.id::text = f ->> 'id');
$$;

create or replace function app_private.question_rows(p_filters jsonb, p_limit int, p_offset int)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_total int;
  v_rows  jsonb;
begin
  select count(*) into v_total from public.questions q where app_private.question_matches(q, p_filters);

  select coalesce(jsonb_agg(x.r order by x.updated_at desc, x.id), '[]') into v_rows from (
    select q.id, q.updated_at, jsonb_build_object(
      'id', q.id, 'game_type', q.game_type, 'prompt', q.prompt,
      'difficulty', q.difficulty, 'status', q.status, 'numeric_unit', q.numeric_unit,
      'options', q.options, 'source', q.source, 'pack_id', q.pack_id, 'pack_name', k.name,
      'numeric_target', a.numeric_target, 'accepted_answers', a.accepted_answers,
      'times_played', (select count(*) from public.rounds rd where rd.question_id = q.id),
      'created_at', q.created_at, 'updated_at', q.updated_at) as r
      from public.questions q
      left join public.question_packs k on k.id = q.pack_id
      left join public.private_answer_keys a on a.question_id = q.id
     where app_private.question_matches(q, p_filters)
     order by q.updated_at desc, q.id
     limit greatest(1, least(coalesce(p_limit, 50), 5000)) offset greatest(0, coalesce(p_offset, 0))
  ) x;

  return jsonb_build_object('total', v_total, 'rows', v_rows);
end;
$$;

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  return jsonb_build_object(
    'games', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', g.id, 'name', g.name_ar, 'input_type', g.input_type, 'is_enabled', g.is_enabled,
                'published', (select count(*) from public.questions q where q.game_type = g.id and q.status = 'published'),
                'draft', (select count(*) from public.questions q where q.game_type = g.id and q.status = 'draft'),
                'archived', (select count(*) from public.questions q where q.game_type = g.id and q.status = 'archived'))
              order by g.is_enabled desc, g.id), '[]') from public.game_types g),
    'packs', (select count(*) from public.question_packs),
    'rooms_24h', (select count(*) from public.rooms r where r.created_at > now() - interval '24 hours'),
    'players_24h', (select count(*) from public.players p where p.joined_at > now() - interval '24 hours'));
end;
$$;

create or replace function public.admin_import_questions(p_rows jsonb, p_commit boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r          jsonb;
  v          jsonb;
  i          int := 0;
  errs       jsonb := '[]';
  row_errs   jsonb;
  valid      jsonb := '[]';
  seen       text[] := '{}';
  k          text;
  new_packs  text[] := '{}';
  v_imported int := 0;
begin
  perform app_private.require_admin();
  if jsonb_typeof(p_rows) is distinct from 'array' then perform app_private.fail('invalid_request'); end if;
  if jsonb_array_length(p_rows) > 1000 then perform app_private.fail('import_too_large'); end if;

  for r in select value from jsonb_array_elements(p_rows) loop
    i := i + 1;
    v := app_private.validate_question(r);
    row_errs := v -> 'errors';
    k := (v -> 'q' ->> 'game_type') || '|' || lower(v -> 'q' ->> 'prompt');
    if k = any (seen) then
      row_errs := row_errs || app_private.err('prompt', 'السؤال مكرر داخل الملف');
    elsif app_private.is_duplicate_question(v -> 'q' ->> 'game_type', v -> 'q' ->> 'prompt', null) then
      row_errs := row_errs || app_private.err('prompt', 'السؤال موجود بالفعل في بنك الأسئلة');
    end if;
    seen := seen || k;

    if jsonb_array_length(row_errs) > 0 then
      errs := errs || (select jsonb_agg(e || jsonb_build_object('row', i)) from jsonb_array_elements(row_errs) e);
    else
      valid := valid || jsonb_build_array(v -> 'q');
      if v -> 'q' ->> 'pack_name' is not null and v -> 'q' ->> 'pack_id' is null
         and not ((v -> 'q' ->> 'pack_name') = any (new_packs)) then
        new_packs := new_packs || (v -> 'q' ->> 'pack_name');
      end if;
    end if;
  end loop;

  if p_commit and jsonb_array_length(errs) = 0 and i > 0 then
    for r in select value from jsonb_array_elements(valid) loop
      perform app_private.save_question(r, null);
      v_imported := v_imported + 1;
    end loop;
    perform app_private.audit('question.import', null, jsonb_build_object('count', v_imported));
  end if;

  return jsonb_build_object(
    'total', i, 'valid', jsonb_array_length(valid), 'errors', errs,
    'new_packs', to_jsonb(new_packs), 'imported', v_imported);
end;
$$;

create or replace function public.update_room_settings(
  p_room_id uuid, p_game_type text, p_rounds int, p_answer_seconds int,
  p_difficulties text[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase <> 'LOBBY' then perform app_private.fail('invalid_phase'); end if;
  if not exists (select 1 from public.game_types g where g.id = p_game_type and g.is_enabled) then
    perform app_private.fail('game_not_supported');
  end if;
  if p_rounds not between 1 and 20 then perform app_private.fail('invalid_settings'); end if;
  if p_answer_seconds not between 10 and 120 then perform app_private.fail('invalid_settings'); end if;
  if exists (select 1 from unnest(coalesce(p_difficulties, '{}')) d where d not in ('easy', 'medium', 'hard')) then
    perform app_private.fail('invalid_settings');
  end if;

  update public.rooms
     set game_type = p_game_type,
         settings = settings || jsonb_build_object(
           'rounds', p_rounds, 'answer_seconds', p_answer_seconds,
           'difficulties', to_jsonb(coalesce(p_difficulties, '{}')))
   where id = p_room_id;
  perform app_private.bump(p_room_id);
end;
$$;

create or replace function public.start_game(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  v_ids uuid[];
  v_diffs text[];
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase not in ('LOBBY') then perform app_private.fail('invalid_phase'); end if;

  select coalesce(array_agg(x), '{}') into v_diffs from jsonb_array_elements_text(coalesce(r.settings -> 'difficulties', '[]')) x;

  select coalesce(array_agg(id), '{}') into v_ids from (
    select q.id from public.questions q
      join public.private_answer_keys k on k.question_id = q.id
      left join public.question_packs pk on pk.id = q.pack_id
     where q.game_type = r.game_type and q.status = 'published'
       and (q.pack_id is null or pk.status = 'published')
       and (cardinality(v_diffs) = 0 or q.difficulty = any (v_diffs))
     order by random()
     limit (r.settings ->> 'rounds')::int
  ) picked;
  if cardinality(v_ids) = 0 then perform app_private.fail('no_questions'); end if;

  update public.rooms
     set question_ids = v_ids, session_number = session_number + 1, current_round_number = 0
   where id = p_room_id;
  perform app_private.start_round(p_room_id, 1);
end;
$$;

revoke all on all functions in schema app_private from public, anon, authenticated;
grant execute on function app_private.is_room_member(uuid) to authenticated;
revoke all on function public.update_room_settings(uuid, text, int, int, text[]) from public, anon;
grant execute on function public.update_room_settings(uuid, text, int, int, text[]) to authenticated;
