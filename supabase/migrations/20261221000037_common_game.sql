-- طلّع المشترك (game id `common`), 4-5 words and the one thing they share. Judged exactly like
-- المتكرر غلط (answer key + aliases, host verdicts) but every accepted answer wins: nobody loses
-- points because someone else wrote the same thing. In testing: testers only, like majority.

insert into public.game_types (id, name_ar, input_type, is_enabled, is_testing)
values ('common', 'طلّع المشترك', 'text', false, true)
on conflict (id) do update set name_ar = excluded.name_ar, is_enabled = false, is_testing = true;

insert into public.question_packs (name, status) values ('طلّع المشترك – الدفعة الأولى', 'published')
on conflict (name) do nothing;
insert into app_private.library_games (name, author, description, game_type, pack_id, status)
select 'طلّع المشترك', 'قِشطة',
       'اتعرضت عليك كام كلمة، والمطلوب تطلّع الحاجة المشتركة بينهم. اللي يعرف يقولها يكسب نقطه!',
       'common', k.id, 'published'
  from public.question_packs k where k.name = 'طلّع المشترك – الدفعة الأولى'
on conflict (name) do nothing;

-- Host review of a group re-scores through the game that was played.
create or replace function app_private.rescore_unique(p_round public.rounds)
returns void language plpgsql security definer set search_path = '' as $$
declare
  overrides public.round_scores[];
begin
  select array_agg(sc) into overrides from public.round_scores sc
    where sc.round_id = p_round.id and sc.detail @> '{"individual_review":true}';
  delete from public.round_scores where round_id = p_round.id;
  if p_round.game_type = 'common' then perform app_private.score_common(p_round);
  else perform app_private.score_unique(p_round); end if;
  update public.round_scores sc set points = o.points, detail = o.detail
    from unnest(overrides) o where sc.round_id = p_round.id and sc.player_id = o.player_id;
end;
$$;

-- Rule module: an accepted answer earns its pick, whoever else wrote it. Wrong or missing = 0.
-- Final wager: stake 20 pays +20 for an accepted answer and -20 otherwise.
create or replace function app_private.score_common(p_round public.rounds)
returns void language sql security definer set search_path = '' as $$
  with eligible as (
    select unnest(p_round.eligible_player_ids) as player_id
  ), keymap as (
    select * from app_private.answer_keymap(p_round.answer_snapshot -> 'accepted_answers')
  ), judged as (
    select s.player_id, s.point_pick,
           case when rv.verdict = 'wrong' then 'rejected'
                when rv.verdict = 'correct' or km.canonical is not null then 'accepted'
                else 'unknown' end as status,
           case when rv.verdict is null then 'system' else 'host' end as source,
           case when rv.verdict = 'wrong' then null else coalesce(rv.same_as, km.canonical) end as canonical,
           km.canonical as matched
      from public.submissions s
      left join keymap km on km.norm = s.normalized_answer
      left join public.answer_reviews rv on rv.round_id = s.round_id and rv.normalized_answer = s.normalized_answer
     where s.round_id = p_round.id
       and s.player_id = any (p_round.eligible_player_ids)
  )
  insert into public.round_scores (round_id, player_id, points, detail, point_pick)
  select p_round.id, e.player_id,
         case when p_round.is_final then
                case when coalesce(w.stake, 0) = 0 then 0
                     when j.status = 'accepted' then w.stake
                     else -w.stake end
              else award.points end,
         (case when j.player_id is null then jsonb_build_object('submitted', false, 'status', 'none')
               else jsonb_build_object('submitted', true, 'status', j.status, 'source', j.source,
                                       'canonical', j.canonical, 'matched', j.matched) end)
           || case when p_round.is_final then jsonb_build_object('stake', coalesce(w.stake, 0)) else '{}'::jsonb end,
         award.spent
    from eligible e
    left join judged j using (player_id)
    cross join lateral app_private.regular_award(
      p_round, e.player_id, j.point_pick, coalesce(j.status = 'accepted', false)) award
    left join public.final_wagers w
           on p_round.is_final and w.room_id = p_round.room_id
          and w.session_number = p_round.session_number and w.player_id = e.player_id
  on conflict (round_id, player_id) do nothing;
$$;
revoke all on function app_private.score_common(public.rounds) from public, anon, authenticated;


CREATE OR REPLACE FUNCTION app_private.validate_question(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  elsif v_game in ('unique_answer', 'common') then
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

  end if;

  if v_game in ('majority', 'common') then
    v_seen := '{}';
    if jsonb_typeof(p -> 'options') is distinct from 'array' then
      errs := errs || app_private.err('options', case when v_game = 'common' then 'أضف من ٤ إلى ٥ كلمات' else 'أضف من خيارين إلى ٦ خيارات' end);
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
      if jsonb_array_length(v_options) not between (case when v_game = 'common' then 4 else 2 end) and (case when v_game = 'common' then 5 else 6 end) then
        errs := errs || app_private.err('options', case when v_game = 'common' then 'أضف من ٤ إلى ٥ كلمات' else 'أضف من خيارين إلى ٦ خيارات' end);
      end if;
    end if;
  end if;

  return jsonb_build_object('errors', errs, 'q', jsonb_build_object(
    'game_type', v_game, 'prompt', v_prompt, 'difficulty', v_diff,
    'status', v_status, 'source', v_source, 'pack_id', v_pack_id, 'pack_name', v_pack_name,
    'numeric_unit', case when v_game = 'closest' then v_unit end,
    'numeric_target', case when v_game = 'closest' then v_target end,
    'accepted_answers', case when v_game in ('unique_answer', 'common') then v_answers end,
    'options', case when v_game in ('majority', 'common') then v_options end));
end;
$function$

;

CREATE OR REPLACE FUNCTION app_private.question_signature(p_id uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case when q.game_type = 'common'
              then array(select distinct 'w:' || app_private.norm_ar(x)
                           from jsonb_array_elements_text(coalesce(q.options, '[]')) x)
              when q.game_type = 'unique_answer'
              then array(select distinct 'a:' || app_private.norm_ar(x)
                           from jsonb_array_elements_text(coalesce(k.accepted_answers, '[]')) x)
              else app_private.topic_words(q.prompt) end
    from public.questions q left join public.private_answer_keys k on k.question_id = q.id
   where q.id = p_id
$function$

;

CREATE OR REPLACE FUNCTION public.submit_answer(p_round_id uuid, p_answer text, p_idempotency_key uuid, p_point_pick integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  rd public.rounds;
  r public.rooms;
  me public.players;
  s public.submissions;
  v_num numeric;
  v_norm text;
  v_submitted int;
begin
  perform app_private.require_uid();
  if p_idempotency_key is null then perform app_private.fail('invalid_request'); end if;
  perform app_private.lock_round(p_round_id);

  select * into rd from public.rounds where id = p_round_id;
  if rd.id is null then perform app_private.fail('round_not_found'); end if;
  me := app_private.current_player(rd.room_id);
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  if not (me.id = any (rd.eligible_player_ids)) then perform app_private.fail('not_eligible'); end if;

  -- Lost acknowledgement: the same request returns the original receipt, even after the deadline.
  select * into s from public.submissions where round_id = rd.id and player_id = me.id;
  if s.id is not null then
    if s.idempotency_key = p_idempotency_key then
      return jsonb_build_object('status', 'confirmed', 'receipt_id', s.id,
                                'answer', s.raw_answer, 'point_pick', s.point_pick, 'accepted_at', s.accepted_at);
    end if;
    perform app_private.fail('already_submitted');
  end if;

  select * into r from public.rooms where id = rd.room_id;
  if rd.state <> 'ANSWERING'
     or clock_timestamp() > rd.deadline_at
          + make_interval(secs => coalesce((r.settings ->> 'submit_grace_ms')::numeric, 1000) / 1000.0) then
    perform app_private.fail('round_closed');
  end if;

  case rd.game_type
    when 'closest' then
      v_num := app_private.parse_number(p_answer);
      if v_num is null then perform app_private.fail('invalid_number'); end if;
      v_norm := v_num::text;
    when 'unique_answer', 'common' then
      v_norm := app_private.normalize_answer(p_answer);
      if v_norm = '' or char_length(btrim(p_answer)) > 60 then perform app_private.fail('invalid_answer'); end if;
    when 'majority' then
      -- Exactly one of this round's frozen options.
      v_norm := btrim(coalesce(p_answer, ''));
      if not exists (select 1 from jsonb_array_elements_text(coalesce(rd.question_snapshot -> 'options', '[]')) o
                      where o = v_norm) then
        perform app_private.fail('invalid_choice');
      end if;
    else perform app_private.fail('game_not_supported');
  end case;

  -- All regular rounds spend one value. The final uses its independent stake.
  if not rd.is_final then
    p_point_pick := coalesce(p_point_pick, app_private.lowest_pick(rd, me.id));
    if p_point_pick is null or p_point_pick not between 1 and (r.settings ->> 'rounds')::int then
      perform app_private.fail('invalid_point_pick');
    end if;
    if p_point_pick = any(app_private.used_picks(rd.room_id, rd.session_number, me.id)) then
      perform app_private.fail('point_pick_used');
    end if;
  else
    p_point_pick := null;
  end if;

  insert into public.submissions (round_id, player_id, idempotency_key, raw_answer, numeric_answer, normalized_answer, point_pick)
  values (rd.id, me.id, p_idempotency_key, left(btrim(p_answer), 80), v_num, v_norm, p_point_pick)
  returning * into s;
  perform app_private.bump(rd.room_id);

  select count(*) into v_submitted from public.submissions x
   where x.round_id = rd.id and x.player_id = any (rd.eligible_player_ids);
  if coalesce((r.settings ->> 'early_lock')::boolean, true)
     and v_submitted >= cardinality(rd.eligible_player_ids) then
    perform app_private.finalize_round(rd.id);
  end if;

  return jsonb_build_object('status', 'confirmed', 'receipt_id', s.id,
                            'answer', s.raw_answer, 'point_pick', s.point_pick, 'accepted_at', s.accepted_at);
end;
$function$

;

CREATE OR REPLACE FUNCTION app_private.finalize_round(p_round_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare rd public.rounds;
begin
  select * into rd from public.rounds where id = p_round_id for update;
  if rd.state <> 'ANSWERING' then return false; end if;

  case rd.game_type
    when 'closest' then perform app_private.score_closest(rd);
    when 'unique_answer' then perform app_private.score_unique(rd);
    when 'common' then perform app_private.score_common(rd);
    when 'majority' then perform app_private.score_majority(rd);
    else perform app_private.fail('game_not_supported');
  end case;

  update public.rounds set state = 'REVEAL', revealed_at = clock_timestamp() where id = rd.id;
  update public.rooms set phase = 'REVEAL'
   where id = rd.room_id and phase = 'ANSWERING';
  perform app_private.bump(rd.room_id);
  return true;
end;
$function$

;

CREATE OR REPLACE FUNCTION app_private.start_wager(p_room_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.rooms;
  v_eligible uuid[];
  v_available text[];
begin
  select * into r from public.rooms where id = p_room_id;
  select coalesce(array_agg(p.id order by p.joined_at), '{}') into v_eligible
    from public.players p where p.room_id = p_room_id and p.status = 'active';

  -- Check availability now, draw again after stakes so edits to the bank are respected.
  v_available := array(select d from unnest(array['easy','medium','hard']) d
                       where app_private.pick_final_question(p_room_id, d) is not null);
  if r.game_type not in ('unique_answer', 'closest', 'majority', 'common') or cardinality(v_eligible) = 0 or cardinality(v_available) = 0 then
    update public.rooms set phase = 'FINISHED', wager = null where id = p_room_id;
  else
    delete from public.final_wagers where room_id = p_room_id and session_number = r.session_number;
    update public.rooms
       set phase = 'WAGER',
           wager = jsonb_build_object(
             'stage', 'vote', 'available', v_available,
             'deadline_at', clock_timestamp() + make_interval(secs => coalesce((r.settings ->> 'wager_seconds')::int, 20)),
             'eligible', to_jsonb(v_eligible))
     where id = p_room_id;
  end if;
  perform app_private.bump(p_room_id);
end;
$function$

;

CREATE OR REPLACE FUNCTION public.next_round(p_room_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  rd public.rounds;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase <> 'REVEAL' then perform app_private.fail('invalid_phase'); end if;

  select * into rd from public.rounds
   where room_id = r.id and session_number = r.session_number and round_number = r.current_round_number;
  if exists (select 1 from public.round_scores sc
              where sc.round_id = rd.id and sc.detail ->> 'status' = 'unknown') then
    perform app_private.fail('review_pending');
  end if;

  if rd.is_final then
    update public.rooms set phase = 'FINISHED' where id = p_room_id;
    perform app_private.bump(p_room_id);
  elsif r.current_round_number < cardinality(r.question_ids) then
    perform app_private.start_round(p_room_id, r.current_round_number + 1);
  elsif r.game_type in ('unique_answer', 'closest', 'majority', 'common') then
    perform app_private.start_wager(p_room_id);
  else
    update public.rooms set phase = 'FINISHED' where id = p_room_id;
    perform app_private.bump(p_room_id);
  end if;
end;
$function$

;

CREATE OR REPLACE FUNCTION public.review_answers(p_round_id uuid, p_answers text[], p_verdict text, p_same_as text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  rd public.rounds;
  r public.rooms;
  me public.players;
begin
  perform app_private.require_uid();
  perform app_private.lock_round(p_round_id);
  select * into rd from public.rounds where id = p_round_id;
  if rd.id is null then perform app_private.fail('round_not_found'); end if;
  me := app_private.current_player(rd.room_id);
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = rd.room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if rd.game_type not in ('unique_answer', 'common') then perform app_private.fail('game_not_supported'); end if;
  -- Only the round currently on the reveal screen can be changed.
  if rd.state <> 'REVEAL' or r.phase <> 'REVEAL'
     or r.session_number <> rd.session_number or r.current_round_number <> rd.round_number then
    perform app_private.fail('invalid_phase');
  end if;

  if p_verdict is null or p_verdict not in ('correct', 'wrong', 'auto')
     or coalesce(cardinality(p_answers), 0) = 0
     or (p_same_as is not null and p_verdict <> 'correct')
     or (p_same_as is not null and not exists (
           select 1 from app_private.answer_keymap(rd.answer_snapshot -> 'accepted_answers') km
            where km.canonical = p_same_as))
     or exists (
           select 1 from unnest(p_answers) a
            where not exists (select 1 from public.submissions s
                               where s.round_id = rd.id and s.normalized_answer = a)) then
    perform app_private.fail('invalid_request');
  end if;

  if p_verdict = 'auto' then
    delete from public.answer_reviews where round_id = rd.id and normalized_answer = any (p_answers);
  else
    insert into public.answer_reviews (round_id, normalized_answer, verdict, same_as, reviewed_by)
    select rd.id, a, p_verdict, p_same_as, me.id from (select distinct unnest(p_answers) a) x
    on conflict (round_id, normalized_answer) do update
      set verdict = excluded.verdict, same_as = excluded.same_as,
          reviewed_by = excluded.reviewed_by, reviewed_at = now();
  end if;

  insert into public.activity_logs (room_id, round_id, player_id, action, detail)
  values (rd.room_id, rd.id, me.id, 'answer.review',
          jsonb_build_object('answers', to_jsonb(p_answers), 'verdict', p_verdict, 'same_as', p_same_as));

  perform app_private.rescore_unique(rd);
  perform app_private.bump(rd.room_id);
end;
$function$

;

CREATE OR REPLACE FUNCTION public.review_player_answer(p_round_id uuid, p_player_id uuid, p_correct boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  rd public.rounds;
  r public.rooms;
  me public.players;
begin
  perform app_private.require_uid();
  perform app_private.lock_round(p_round_id);
  select * into rd from public.rounds where id = p_round_id;
  if rd.id is null then perform app_private.fail('round_not_found'); end if;
  me := app_private.current_player(rd.room_id);
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = rd.room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if rd.state <> 'REVEAL' or r.phase <> 'REVEAL'
     or r.session_number is distinct from rd.session_number
     or r.current_round_number is distinct from rd.round_number then
    perform app_private.fail('invalid_phase');
  end if;
  if rd.game_type not in ('closest','unique_answer','common') or p_correct is null
     or (p_player_id is null and p_correct) then
    perform app_private.fail('invalid_request');
  end if;

  update public.round_scores sc
     set points = case when rd.is_final then
                         (sc.detail ->> 'stake')::int * (case when p_correct then 1 else -1 end)
                       when p_correct then coalesce(sc.point_pick, 1) else 0 end,
         detail = sc.detail || jsonb_build_object(
           'individual_review', true, 'source', 'host',
           'status', case when p_correct then 'accepted' else 'rejected' end,
           'same_count', case when p_correct then 1 else 0 end)
   where sc.round_id = rd.id and sc.player_id = any(rd.eligible_player_ids)
     and (sc.player_id = p_player_id or (p_player_id is null and sc.detail ->> 'status' = 'unknown'))
     and exists (select 1 from public.submissions s
                  where s.round_id = rd.id and s.player_id = sc.player_id);
  if not found then perform app_private.fail('invalid_request'); end if;

  insert into public.activity_logs (room_id, round_id, player_id, action, detail)
  values (rd.room_id, rd.id, me.id, 'answer.player_review',
          jsonb_build_object('target', p_player_id, 'correct', p_correct));
  perform app_private.bump(rd.room_id);
end;
$function$

;

CREATE OR REPLACE FUNCTION public.set_answer_reaction(p_round_id uuid, p_target_id uuid, p_kind text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  rd public.rounds;
  r public.rooms;
  me public.players;
  v_live boolean;
begin
  perform app_private.require_uid();
  perform app_private.lock_round(p_round_id);
  select * into rd from public.rounds where id = p_round_id;
  if rd.id is null then perform app_private.fail('round_not_found'); end if;
  me := app_private.current_player(rd.room_id);
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = rd.room_id for update;
  if r.session_number is distinct from rd.session_number
     or r.current_round_number is distinct from rd.round_number then
    perform app_private.fail('invalid_phase');
  end if;
  -- While answering, only someone who has answered sees (and can react to) the others' answers.
  v_live := rd.state = 'ANSWERING' and r.phase = 'ANSWERING'
            and rd.game_type in ('unique_answer', 'closest', 'common')
            and exists (select 1 from public.submissions s where s.round_id = rd.id and s.player_id = me.id);
  if not v_live and (rd.state <> 'REVEAL' or rd.showing_scores or r.phase <> 'REVEAL') then
    perform app_private.fail('invalid_phase');
  end if;
  if p_target_id = me.id or p_kind not in ('pro','laugh','doubt')
     or not exists (select 1 from public.submissions s
       where s.round_id = rd.id and s.player_id = p_target_id
         and (not v_live or s.player_id = any (rd.eligible_player_ids))) then
    perform app_private.fail('invalid_request');
  end if;
  if p_kind is null then
    delete from app_private.answer_reactions
      where round_id = rd.id and target_id = p_target_id and reactor_id = me.id;
  else
    insert into app_private.answer_reactions as ar(round_id,target_id,reactor_id,kind)
    values(rd.id,p_target_id,me.id,p_kind)
    on conflict (round_id,target_id,reactor_id) do update
      set kind = excluded.kind where ar.kind <> excluded.kind;
  end if;
  if found then perform app_private.bump(rd.room_id); end if;
end;
$function$

;

CREATE OR REPLACE FUNCTION public.get_room_snapshot(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.rooms;
  me public.players;
  rd public.rounds;
  v_round jsonb;
  v_players jsonb;
  v_my_sub public.submissions;
  v_submitted int := 0;
begin
  perform app_private.require_uid();
  select * into r from public.rooms where code = upper(btrim(coalesce(p_code, '')));
  if r.id is null then perform app_private.fail('room_not_found'); end if;
  me := app_private.current_player(r.id);
  if me.id is null then
    if exists (select 1 from public.players p
                where p.room_id = r.id and p.auth_user_id = auth.uid() and p.status = 'removed') then
      perform app_private.fail('removed_from_room');
    end if;
    perform app_private.fail('not_a_member');
  end if;

  -- Heartbeat for host failover. Throttled so polling doesn't rewrite the row every call.
  update public.players set last_seen_at = clock_timestamp()
   where id = me.id and last_seen_at < clock_timestamp() - interval '5 seconds';

  perform app_private.reconcile_room(r.id);
  select * into r from public.rooms where id = r.id;

  -- Totals for the current game session only.
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id, 'display_name', p.display_name, 'avatar', p.avatar, 'role', p.role,
           'score', coalesce(t.total, 0)) order by p.joined_at), '[]')
    into v_players
    from public.players p
    left join lateral (
      select sum(sc.points) as total from public.round_scores sc
        join public.rounds x on x.id = sc.round_id
       where sc.player_id = p.id and x.room_id = r.id and x.session_number = r.session_number
         and r.phase <> 'LOBBY'  -- the lobby before "play again" starts everyone from zero
    ) t on true
   where p.room_id = r.id and p.status = 'active';

  if r.current_round_number > 0 then
    select * into rd from public.rounds
     where room_id = r.id and session_number = r.session_number and round_number = r.current_round_number;
  end if;

  if rd.id is not null then
    select * into v_my_sub from public.submissions where round_id = rd.id and player_id = me.id;
    select count(*) into v_submitted from public.submissions s
     where s.round_id = rd.id and s.player_id = any (rd.eligible_player_ids);

    v_round := jsonb_build_object(
      'id', rd.id,
      'round_number', rd.round_number,
      'showing_scores', rd.showing_scores,
      'total_rounds', cardinality(r.question_ids),
      'is_final', rd.is_final,
      'next_is_final', (not rd.is_final and rd.round_number >= cardinality(r.question_ids)
                        and rd.game_type in ('unique_answer', 'closest', 'majority', 'common')),
      'game_type', rd.game_type,
      'state', rd.state,
      'question', rd.question_snapshot,
      'started_at', rd.started_at,
      'deadline_at', rd.deadline_at,
      'eligible_count', cardinality(rd.eligible_player_ids),
      'submitted_count', v_submitted,
      'i_am_eligible', me.id = any (rd.eligible_player_ids),
      'my_used_picks', app_private.used_picks(rd.room_id, rd.session_number, me.id),
      -- Only this player's completed regular rounds in this match.
      -- Keep the current submission neutral until the next question.
      'my_pick_wins', (
        select coalesce(jsonb_object_agg(sc.point_pick::text, sc.points > 0), '{}'::jsonb)
          from public.round_scores sc
          join public.rounds prev on prev.id = sc.round_id
         where sc.player_id = me.id and sc.point_pick is not null
           and prev.room_id = rd.room_id and prev.session_number = rd.session_number
           and prev.round_number < rd.round_number and prev.state = 'REVEAL' and not prev.is_final),
      'my_submission', case when v_my_sub.id is null then null else jsonb_build_object(
          'receipt_id', v_my_sub.id, 'answer', v_my_sub.raw_answer, 'point_pick', v_my_sub.point_pick,
          'idempotency_key', v_my_sub.idempotency_key, 'accepted_at', v_my_sub.accepted_at) end);

    -- Owner decisions: once you've submitted you see what the others have submitted so far
    -- (المتكرر غلط 2026-12-16, الأقرب صح 2026-12-18, امشي مع الأغلبية 2026-12-20). Text only, no verdicts, no key. Players who
    -- haven't answered yet see nothing, so nobody can copy; the key and the verdicts wait for the reveal.
    if rd.state = 'ANSWERING' and rd.game_type in ('unique_answer', 'closest', 'majority', 'common') and v_my_sub.id is not null then
      v_round := v_round || jsonb_build_object('live_answers', (
        select coalesce(jsonb_agg(jsonb_build_object('player_id', s.player_id, 'answer', s.raw_answer,
                                  'reactions', app_private.reaction_summary(rd.id, s.player_id, me.id))
                                  order by s.accepted_at), '[]')
          from public.submissions s
         where s.round_id = rd.id and s.player_id = any (rd.eligible_player_ids)));
    end if;

    -- Screen-exit and paste signals are advisory and only for the host.
    if r.host_player_id = me.id then
      v_round := v_round || jsonb_build_object('incidents', (
        select coalesce(jsonb_agg(jsonb_build_object('player_id', i.player_id, 'kind', i.kind, 'count', i.count)
                                  order by i.first_at), '[]')
          from public.round_incidents i
          join public.players p on p.id = i.player_id and p.status = 'active'
         where i.round_id = rd.id));
    end if;

    -- Answers and the key are only ever exposed after reveal — to everyone, host included.
    if rd.state = 'REVEAL' and rd.game_type in ('unique_answer', 'common') then
      v_round := v_round || jsonb_build_object(
        'reveal', jsonb_build_object(
          'numeric_target', null,
          'accepted_answers', (
            select coalesce(jsonb_agg(case jsonb_typeof(e) when 'string' then e #>> '{}' else e ->> 'answer' end), '[]')
              from jsonb_array_elements(coalesce(rd.answer_snapshot -> 'accepted_answers', '[]')) e),
          'results', (
            select coalesce(jsonb_agg(jsonb_build_object(
                     'player_id', sc.player_id,
                     'reactions', app_private.reaction_summary(rd.id,sc.player_id,me.id),
                     'answer', s.raw_answer,
                     'normalized', s.normalized_answer,
                     'value', null,
                     'point_pick', sc.point_pick,
                     'distance', null,
                     'status', sc.detail ->> 'status',
                     'source', sc.detail ->> 'source',
                     'canonical', sc.detail ->> 'canonical',
                     'matched', sc.detail ->> 'matched',
                     'same_count', case when rd.game_type = 'unique_answer' then (sc.detail ->> 'same_count')::int end,
                     'stake', (sc.detail ->> 'stake')::int,
                     'points', sc.points)
                   -- Arrival order, same as the live board: a row never jumps when the host changes a verdict.
                   order by s.accepted_at nulls last, sc.player_id), '[]')
              from public.round_scores sc
              left join public.submissions s on s.round_id = sc.round_id and s.player_id = sc.player_id
             where sc.round_id = rd.id)));
    elsif rd.state = 'REVEAL' and rd.game_type = 'majority' then
      -- No live counts while answering: the crowd only shows here, after the reveal.
      v_round := v_round || jsonb_build_object(
        'reveal', jsonb_build_object(
          'numeric_target', null,
          'options', (
            select coalesce(jsonb_agg(jsonb_build_object('text', o.text, 'votes', coalesce(v.n, 0))
                                      order by o.ord), '[]')
              from jsonb_array_elements_text(coalesce(rd.question_snapshot -> 'options', '[]'))
                   with ordinality o(text, ord)
              left join (select s.normalized_answer as text, count(*)::int as n
                           from public.submissions s
                          where s.round_id = rd.id and s.player_id = any (rd.eligible_player_ids)
                          group by s.normalized_answer) v using (text)),
          'results', (
            select coalesce(jsonb_agg(jsonb_build_object(
                     'player_id', sc.player_id,
                     'reactions', app_private.reaction_summary(rd.id,sc.player_id,me.id),
                     'answer', s.raw_answer,
                     'value', null,
                     'point_pick', sc.point_pick,
                     'distance', null,
                     'votes', (sc.detail ->> 'votes')::int,
                     'outcome', sc.detail ->> 'outcome',
                     'stake', (sc.detail ->> 'stake')::int,
                     'points', sc.points)
                   order by (sc.detail ->> 'votes')::int desc nulls last, s.accepted_at nulls last, sc.player_id), '[]')
              from public.round_scores sc
              left join public.submissions s on s.round_id = sc.round_id and s.player_id = sc.player_id
             where sc.round_id = rd.id)));
    elsif rd.state = 'REVEAL' then
      v_round := v_round || jsonb_build_object(
        'reveal', jsonb_build_object(
          'numeric_target', rd.answer_snapshot -> 'numeric_target',
          'results', (
            select coalesce(jsonb_agg(jsonb_build_object(
                     'player_id', sc.player_id,
                     'reactions', app_private.reaction_summary(rd.id,sc.player_id,me.id),
                     'answer', s.raw_answer,
                     'value', s.numeric_answer,
                     'point_pick', sc.point_pick,
                     'distance', sc.detail -> 'distance',
                     'stake', (sc.detail ->> 'stake')::int,
                     'points', sc.points)
                   order by (sc.detail ->> 'distance')::numeric nulls last), '[]')
              from public.round_scores sc
              left join public.submissions s on s.round_id = sc.round_id and s.player_id = sc.player_id
             where sc.round_id = rd.id)));
    end if;
  end if;

  return jsonb_build_object(
    'server_now', clock_timestamp(),
    'room', jsonb_build_object(
      'id', r.id, 'code', r.code, 'phase', r.phase, 'game_type', r.game_type,
      'settings', r.settings, 'host_player_id', r.host_player_id,
      'host_transferred_at', r.host_transferred_at,
      'state_version', r.state_version, 'session_number', r.session_number),
    'me', jsonb_build_object('player_id', me.id, 'role', me.role,
                             'is_host', r.host_player_id = me.id),
    'players', v_players,
    -- Removed players, so the host can let them back in.
    'round', v_round,
    'wager', case when r.phase = 'WAGER' then jsonb_build_object(
        'stage', r.wager ->> 'stage',
        'available', r.wager -> 'available',
        'deadline_at', r.wager ->> 'deadline_at',
        'difficulty', r.wager ->> 'difficulty',
        'votes', r.wager -> 'votes',
        'eligible_count', jsonb_array_length(r.wager -> 'eligible'),
        'done_count', (select count(*) from public.final_wagers w
                        where w.room_id = r.id and w.session_number = r.session_number
                          and w.player_id::text in (select jsonb_array_elements_text(r.wager -> 'eligible'))
                          and case when r.wager ->> 'stage' = 'vote' then w.difficulty_vote is not null
                                   else w.stake is not null end),
        'i_am_eligible', (r.wager -> 'eligible') ? me.id::text,
        'eligible_ids', case when r.wager ->> 'stage' = 'stake' then r.wager -> 'eligible' end,
        'locked_ids', case when r.wager ->> 'stage' = 'stake' then
          (select coalesce(jsonb_agg(w.player_id order by w.player_id), '[]'::jsonb)
             from public.final_wagers w
            where w.room_id = r.id and w.session_number = r.session_number and w.stake is not null
              and (r.wager -> 'eligible') ? w.player_id::text) end,
        'my_vote', (select w.difficulty_vote from public.final_wagers w
                     where w.room_id = r.id and w.session_number = r.session_number and w.player_id = me.id),
        'my_stake', (select w.stake from public.final_wagers w
                      where w.room_id = r.id and w.session_number = r.session_number and w.player_id = me.id))
      else null end);
end;
$function$

;
