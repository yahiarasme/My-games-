-- Slice 2: المتكرر غلط (unique valid answers win).
--
-- * Free-text answers are normalized (digits, case, tashkeel, tatweel, alef/yaa/taa
--   marbuta/hamza seats, a leading "ال", punctuation and spaces) and
--   matched against the round's frozen accepted answers and their aliases.
-- * Each valid canonical answer given by exactly one eligible player scores 1.
--   Duplicates, wrong answers and answers still waiting for the host score 0.
-- * After reveal the host can override the system's verdict on any answer
--   (correct, correct-as-an-existing-answer, wrong, or back to the system's verdict).
--   The round is rescored and the match totals follow. Overrides are kept with
--   the round and logged; they never change the question bank.
-- * The host can only move on once no answer is left waiting for review.

-- ---------------------------------------------------------------------------
-- Normalization
-- ---------------------------------------------------------------------------
create or replace function app_private.normalize_answer(p_raw text)
returns text language plpgsql immutable set search_path = '' as $$
declare v text;
begin
  v := lower(coalesce(p_raw, ''));
  v := translate(v, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  -- Tashkeel (fathatan … sukun, extended marks), superscript alef and tatweel.
  v := regexp_replace(v, '[\u064B-\u065F\u0670\u0640]', '', 'g');
  -- Letter seats that people write interchangeably.
  v := translate(v, 'أإآٱىةؤئ', 'اااايهوي');
  -- Punctuation becomes a word break.
  v := regexp_replace(v, '[.,،؛;:!?؟"''«»()\[\]{}/\\_\-–—]+', ' ', 'g');
  v := btrim(regexp_replace(v, '\s+', ' ', 'g'));
  -- Drop a leading definite article ("المريخ" = "مريخ") when 2+ letters remain.
  v := regexp_replace(v, '^ال(\S\S)', '\1');
  -- Spaces are not meaningful ("عبد الله" = "عبدالله").
  return replace(v, ' ', '');
end;
$$;

-- normalized key → accepted answer, from a round's frozen answer key.
create or replace function app_private.answer_keymap(p_answers jsonb)
returns table (norm text, canonical text) language sql immutable set search_path = '' as $$
  select app_private.normalize_answer(k) as norm, min(a.answer) as canonical
    from (
      select case jsonb_typeof(e) when 'string' then e #>> '{}' else e ->> 'answer' end as answer,
             case jsonb_typeof(e) when 'object' then coalesce(e -> 'aliases', '[]') else '[]' end as aliases
        from jsonb_array_elements(coalesce(p_answers, '[]')) e
    ) a
    cross join lateral (
      select a.answer union all select jsonb_array_elements_text(a.aliases)
    ) ks(k)
   where a.answer is not null and app_private.normalize_answer(k) <> ''
   group by 1;
$$;

-- ---------------------------------------------------------------------------
-- Host reviews and the activity log (plan.md §10 activity_logs)
-- ---------------------------------------------------------------------------
create table public.answer_reviews (
  round_id           uuid not null references public.rounds (id) on delete cascade,
  normalized_answer  text not null,
  verdict            text not null check (verdict in ('correct', 'wrong')),
  same_as            text,     -- accepted answer this counts as (for duplicate detection)
  reviewed_by        uuid references public.players (id) on delete set null,
  reviewed_at        timestamptz not null default now(),
  primary key (round_id, normalized_answer)
);

create table public.activity_logs (
  id         bigint generated always as identity primary key,
  room_id    uuid not null references public.rooms (id) on delete cascade,
  round_id   uuid references public.rounds (id) on delete cascade,
  player_id  uuid references public.players (id) on delete set null,
  action     text not null,
  detail     jsonb not null default '{}',
  at         timestamptz not null default now()
);
create index activity_logs_room_idx on public.activity_logs (room_id, at);

alter table public.answer_reviews enable row level security;
alter table public.activity_logs  enable row level security;
revoke all on public.answer_reviews, public.activity_logs from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Rule module
-- ---------------------------------------------------------------------------
create or replace function app_private.score_unique(p_round public.rounds)
returns void language sql security definer set search_path = '' as $$
  with eligible as (
    select unnest(p_round.eligible_player_ids) as player_id
  ), keymap as (
    select * from app_private.answer_keymap(p_round.answer_snapshot -> 'accepted_answers')
  ), judged as (
    select s.player_id, s.normalized_answer as norm,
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
  ), keyed as (
    select j.*, case when j.status <> 'accepted' then null
                     when j.canonical is not null then 'k:' || j.canonical
                     else 'n:' || j.norm end as group_key
      from judged j
  ), counts as (
    select group_key, count(*) as n from keyed where group_key is not null group by group_key
  )
  insert into public.round_scores (round_id, player_id, points, detail)
  select p_round.id, e.player_id,
         case when k.status = 'accepted' and c.n = 1 then 1 else 0 end,
         case when k.player_id is null then jsonb_build_object('submitted', false, 'status', 'none')
              else jsonb_build_object('submitted', true, 'status', k.status, 'source', k.source,
                                      'canonical', k.canonical, 'matched', k.matched,
                                      'same_count', coalesce(c.n, 0)) end
    from eligible e
    left join keyed k using (player_id)
    left join counts c on c.group_key = k.group_key
  on conflict (round_id, player_id) do nothing;
$$;

-- Recompute a revealed round after a host review. Caller holds lock_round().
create or replace function app_private.rescore_unique(p_round public.rounds)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.round_scores where round_id = p_round.id;
  perform app_private.score_unique(p_round);
end;
$$;

create or replace function app_private.finalize_round(p_round_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare rd public.rounds;
begin
  select * into rd from public.rounds where id = p_round_id for update;
  if rd.state <> 'ANSWERING' then return false; end if;

  case rd.game_type
    when 'closest' then perform app_private.score_closest(rd);
    when 'unique_answer' then perform app_private.score_unique(rd);
    else perform app_private.fail('game_not_supported');
  end case;

  update public.rounds set state = 'REVEAL', revealed_at = clock_timestamp() where id = rd.id;
  update public.rooms set phase = 'REVEAL'
   where id = rd.room_id and phase = 'ANSWERING';
  perform app_private.bump(rd.room_id);
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public API
-- ---------------------------------------------------------------------------
create or replace function public.submit_answer(p_round_id uuid, p_answer text, p_idempotency_key uuid, p_point_pick int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
    when 'unique_answer' then
      v_norm := app_private.normalize_answer(p_answer);
      if v_norm = '' or char_length(btrim(p_answer)) > 60 then perform app_private.fail('invalid_answer'); end if;
    else perform app_private.fail('game_not_supported');
  end case;

  -- Point picks belong to الأقرب صح only. Its single open round per session is
  -- serialized by the round lock.
  if rd.game_type = 'closest' then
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
$$;

-- Host override of the verdict on one or more answers (grouped by normalized text).
--   p_verdict: 'correct' | 'wrong' | 'auto' (back to the system's verdict)
--   p_same_as: with 'correct', the accepted answer it counts as (so it can be a duplicate)
create or replace function public.review_answers(
  p_round_id uuid, p_answers text[], p_verdict text, p_same_as text default null)
returns void language plpgsql security definer set search_path = '' as $$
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
  if rd.game_type <> 'unique_answer' then perform app_private.fail('game_not_supported'); end if;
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
$$;

create or replace function public.next_round(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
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

  if r.current_round_number < cardinality(r.question_ids) then
    perform app_private.start_round(p_room_id, r.current_round_number + 1);
  else
    update public.rooms set phase = 'FINISHED' where id = p_room_id;
    perform app_private.bump(p_room_id);
  end if;
end;
$$;

create or replace function public.get_room_snapshot(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
  if me.id is null then perform app_private.fail('not_a_member'); end if;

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
      'total_rounds', cardinality(r.question_ids),
      'game_type', rd.game_type,
      'state', rd.state,
      'question', rd.question_snapshot,
      'started_at', rd.started_at,
      'deadline_at', rd.deadline_at,
      'eligible_count', cardinality(rd.eligible_player_ids),
      'submitted_count', v_submitted,
      'i_am_eligible', me.id = any (rd.eligible_player_ids),
      'my_used_picks', app_private.used_picks(rd.room_id, rd.session_number, me.id),
      'my_submission', case when v_my_sub.id is null then null else jsonb_build_object(
          'receipt_id', v_my_sub.id, 'answer', v_my_sub.raw_answer, 'point_pick', v_my_sub.point_pick,
          'idempotency_key', v_my_sub.idempotency_key, 'accepted_at', v_my_sub.accepted_at) end);

    -- Answers and the key are only ever exposed after reveal — to everyone, host included.
    if rd.state = 'REVEAL' and rd.game_type = 'unique_answer' then
      v_round := v_round || jsonb_build_object(
        'reveal', jsonb_build_object(
          'numeric_target', null,
          'accepted_answers', (
            select coalesce(jsonb_agg(case jsonb_typeof(e) when 'string' then e #>> '{}' else e ->> 'answer' end), '[]')
              from jsonb_array_elements(coalesce(rd.answer_snapshot -> 'accepted_answers', '[]')) e),
          'results', (
            select coalesce(jsonb_agg(jsonb_build_object(
                     'player_id', sc.player_id,
                     'answer', s.raw_answer,
                     'normalized', s.normalized_answer,
                     'value', null,
                     'point_pick', null,
                     'distance', null,
                     'status', sc.detail ->> 'status',
                     'source', sc.detail ->> 'source',
                     'canonical', sc.detail ->> 'canonical',
                     'matched', sc.detail ->> 'matched',
                     'same_count', (sc.detail ->> 'same_count')::int,
                     'points', sc.points)
                   order by sc.points desc,
                            case sc.detail ->> 'status' when 'unknown' then 0 when 'accepted' then 1
                                                        when 'rejected' then 2 else 3 end,
                            sc.detail ->> 'canonical', s.normalized_answer), '[]')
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
                     'answer', s.raw_answer,
                     'value', s.numeric_answer,
                     'point_pick', sc.point_pick,
                     'distance', sc.detail -> 'distance',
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
      'state_version', r.state_version, 'session_number', r.session_number),
    'me', jsonb_build_object('player_id', me.id, 'role', me.role,
                             'is_host', r.host_player_id = me.id),
    'players', v_players,
    'round', v_round);
end;
$$;

revoke all on function app_private.normalize_answer(text), app_private.answer_keymap(jsonb),
  app_private.score_unique(public.rounds), app_private.rescore_unique(public.rounds)
  from public, anon, authenticated;
revoke all on function public.review_answers(uuid, text[], text, text) from public, anon;
grant execute on function public.review_answers(uuid, text[], text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Enable the game, seed starter questions and a library card.
-- ---------------------------------------------------------------------------
update public.game_types set is_enabled = true where id = 'unique_answer';

do $$
declare
  seed jsonb := $seed$[
    {"prompt": "اذكر دولة عضوًا في جامعة الدول العربية", "difficulty": "easy", "source": "جامعة الدول العربية",
     "accepted_answers": [
       {"answer": "مصر", "aliases": ["جمهورية مصر العربية"]},
       {"answer": "السعودية", "aliases": ["المملكة العربية السعودية", "السعوديه"]},
       {"answer": "الإمارات", "aliases": ["الإمارات العربية المتحدة"]},
       {"answer": "الكويت", "aliases": []}, {"answer": "قطر", "aliases": []},
       {"answer": "البحرين", "aliases": []}, {"answer": "عُمان", "aliases": ["سلطنة عمان"]},
       {"answer": "اليمن", "aliases": []}, {"answer": "العراق", "aliases": []},
       {"answer": "سوريا", "aliases": ["سورية"]}, {"answer": "الأردن", "aliases": []},
       {"answer": "لبنان", "aliases": []}, {"answer": "فلسطين", "aliases": []},
       {"answer": "السودان", "aliases": []}, {"answer": "ليبيا", "aliases": []},
       {"answer": "تونس", "aliases": []}, {"answer": "الجزائر", "aliases": []},
       {"answer": "المغرب", "aliases": ["المملكة المغربية"]}, {"answer": "موريتانيا", "aliases": []},
       {"answer": "الصومال", "aliases": []}, {"answer": "جيبوتي", "aliases": []},
       {"answer": "جزر القمر", "aliases": ["القمر"]}]},
    {"prompt": "اذكر عاصمة دولة عربية", "difficulty": "medium", "source": "جامعة الدول العربية",
     "accepted_answers": [
       {"answer": "القاهرة", "aliases": []}, {"answer": "الرياض", "aliases": []},
       {"answer": "أبوظبي", "aliases": []}, {"answer": "مدينة الكويت", "aliases": ["الكويت"]},
       {"answer": "الدوحة", "aliases": []}, {"answer": "المنامة", "aliases": []},
       {"answer": "مسقط", "aliases": []}, {"answer": "صنعاء", "aliases": []},
       {"answer": "بغداد", "aliases": []}, {"answer": "دمشق", "aliases": []},
       {"answer": "عمّان", "aliases": []}, {"answer": "بيروت", "aliases": []},
       {"answer": "القدس", "aliases": []}, {"answer": "الخرطوم", "aliases": []},
       {"answer": "طرابلس", "aliases": []}, {"answer": "تونس العاصمة", "aliases": ["تونس"]},
       {"answer": "الجزائر العاصمة", "aliases": ["الجزائر"]}, {"answer": "الرباط", "aliases": []},
       {"answer": "نواكشوط", "aliases": []}, {"answer": "مقديشو", "aliases": []},
       {"answer": "مدينة جيبوتي", "aliases": ["جيبوتي"]}, {"answer": "موروني", "aliases": []}]},
    {"prompt": "اذكر كوكبًا من كواكب المجموعة الشمسية", "difficulty": "easy", "source": "IAU 2006",
     "accepted_answers": [
       {"answer": "عطارد", "aliases": []}, {"answer": "الزهرة", "aliases": []},
       {"answer": "الأرض", "aliases": []}, {"answer": "المريخ", "aliases": []},
       {"answer": "المشتري", "aliases": []}, {"answer": "زحل", "aliases": []},
       {"answer": "أورانوس", "aliases": ["يورانوس"]}, {"answer": "نبتون", "aliases": []}]},
    {"prompt": "اذكر لونًا من ألوان قوس قزح", "difficulty": "easy", "source": "طيف الضوء المرئي",
     "accepted_answers": [
       {"answer": "أحمر", "aliases": []}, {"answer": "برتقالي", "aliases": ["برتقاني"]},
       {"answer": "أصفر", "aliases": []}, {"answer": "أخضر", "aliases": []},
       {"answer": "أزرق", "aliases": []}, {"answer": "نيلي", "aliases": []},
       {"answer": "بنفسجي", "aliases": []}]},
    {"prompt": "اذكر قارة من قارات العالم السبع", "difficulty": "easy", "source": "Encyclopaedia Britannica",
     "accepted_answers": [
       {"answer": "آسيا", "aliases": []}, {"answer": "أفريقيا", "aliases": ["إفريقيا"]},
       {"answer": "أوروبا", "aliases": []},
       {"answer": "أمريكا الشمالية", "aliases": ["أميركا الشمالية"]},
       {"answer": "أمريكا الجنوبية", "aliases": ["أميركا الجنوبية"]},
       {"answer": "أستراليا", "aliases": ["أوقيانوسيا"]},
       {"answer": "أنتاركتيكا", "aliases": ["القارة القطبية الجنوبية", "القطبية الجنوبية"]}]},
    {"prompt": "اذكر ركنًا من أركان الإسلام", "difficulty": "easy", "source": "حديث جبريل",
     "accepted_answers": [
       {"answer": "الشهادتان", "aliases": ["الشهادة", "الشهادتين"]}, {"answer": "الصلاة", "aliases": []},
       {"answer": "الزكاة", "aliases": []}, {"answer": "الصوم", "aliases": ["الصيام", "صوم رمضان"]},
       {"answer": "الحج", "aliases": []}]},
    {"prompt": "اذكر يومًا من أيام الأسبوع", "difficulty": "easy", "source": "حساب",
     "accepted_answers": [
       {"answer": "السبت", "aliases": []}, {"answer": "الأحد", "aliases": ["الحد"]},
       {"answer": "الاثنين", "aliases": ["الإثنين", "الاتنين", "التنين"]}, {"answer": "الثلاثاء", "aliases": ["التلات"]},
       {"answer": "الأربعاء", "aliases": ["الأربع", "الاربعا"]}, {"answer": "الخميس", "aliases": []},
       {"answer": "الجمعة", "aliases": []}]},
    {"prompt": "اذكر شهرًا من الأشهر الهجرية", "difficulty": "medium", "source": "التقويم الهجري",
     "accepted_answers": [
       {"answer": "محرم", "aliases": []}, {"answer": "صفر", "aliases": []},
       {"answer": "ربيع الأول", "aliases": []}, {"answer": "ربيع الآخر", "aliases": ["ربيع الثاني"]},
       {"answer": "جمادى الأولى", "aliases": ["جمادى الأول"]},
       {"answer": "جمادى الآخرة", "aliases": ["جمادى الثانية", "جمادى الآخر"]},
       {"answer": "رجب", "aliases": []}, {"answer": "شعبان", "aliases": []},
       {"answer": "رمضان", "aliases": []}, {"answer": "شوال", "aliases": []},
       {"answer": "ذو القعدة", "aliases": ["ذي القعدة"]}, {"answer": "ذو الحجة", "aliases": ["ذي الحجة"]}]},
    {"prompt": "اذكر حاسة من الحواس الخمس", "difficulty": "easy", "source": "ثقافة عامة",
     "accepted_answers": [
       {"answer": "البصر", "aliases": ["النظر", "الرؤية"]}, {"answer": "السمع", "aliases": []},
       {"answer": "الشم", "aliases": []}, {"answer": "التذوق", "aliases": ["الذوق"]},
       {"answer": "اللمس", "aliases": []}]},
    {"prompt": "اذكر غازًا من الغازات النبيلة", "difficulty": "hard", "source": "IUPAC",
     "accepted_answers": [
       {"answer": "الهيليوم", "aliases": ["الهليوم"]}, {"answer": "النيون", "aliases": []},
       {"answer": "الأرجون", "aliases": ["الآرغون", "الأرغون"]}, {"answer": "الكريبتون", "aliases": ["الكربتون"]},
       {"answer": "الزينون", "aliases": ["الزنون"]}, {"answer": "الرادون", "aliases": []},
       {"answer": "الأوغانيسون", "aliases": []}]},
    {"prompt": "اذكر محافظة مصرية", "difficulty": "medium", "source": "الجهاز المركزي للتعبئة العامة والإحصاء",
     "accepted_answers": [
       {"answer": "القاهرة", "aliases": []}, {"answer": "الجيزة", "aliases": []},
       {"answer": "الإسكندرية", "aliases": ["اسكندرية"]}, {"answer": "القليوبية", "aliases": []},
       {"answer": "الشرقية", "aliases": []}, {"answer": "الدقهلية", "aliases": []},
       {"answer": "الغربية", "aliases": []}, {"answer": "المنوفية", "aliases": []},
       {"answer": "البحيرة", "aliases": []}, {"answer": "كفر الشيخ", "aliases": []},
       {"answer": "دمياط", "aliases": []}, {"answer": "بورسعيد", "aliases": []},
       {"answer": "الإسماعيلية", "aliases": []}, {"answer": "السويس", "aliases": []},
       {"answer": "شمال سيناء", "aliases": []}, {"answer": "جنوب سيناء", "aliases": []},
       {"answer": "البحر الأحمر", "aliases": []}, {"answer": "الفيوم", "aliases": []},
       {"answer": "بني سويف", "aliases": []}, {"answer": "المنيا", "aliases": []},
       {"answer": "أسيوط", "aliases": []}, {"answer": "سوهاج", "aliases": []},
       {"answer": "قنا", "aliases": []}, {"answer": "الأقصر", "aliases": []},
       {"answer": "أسوان", "aliases": []}, {"answer": "الوادي الجديد", "aliases": []},
       {"answer": "مطروح", "aliases": ["مرسى مطروح"]}]},
    {"prompt": "اذكر لغة من اللغات الرسمية في الأمم المتحدة", "difficulty": "medium", "source": "United Nations",
     "accepted_answers": [
       {"answer": "العربية", "aliases": ["عربي"]}, {"answer": "الإنجليزية", "aliases": ["إنجليزي", "الإنكليزية"]},
       {"answer": "الفرنسية", "aliases": ["فرنساوي", "فرنسي"]}, {"answer": "الإسبانية", "aliases": ["إسباني", "الأسبانية"]},
       {"answer": "الروسية", "aliases": ["روسي"]}, {"answer": "الصينية", "aliases": ["صيني"]}]}
  ]$seed$;
  q jsonb;
  checked jsonb;
begin
  for q in select value from jsonb_array_elements(seed) loop
    checked := app_private.validate_question(q || '{"game_type": "unique_answer", "status": "published"}');
    if jsonb_array_length(checked -> 'errors') > 0 then
      raise exception 'seed question invalid: % %', q ->> 'prompt', checked -> 'errors';
    end if;
    if not app_private.is_duplicate_question('unique_answer', checked -> 'q' ->> 'prompt', null) then
      perform app_private.save_question(checked -> 'q', null);
    end if;
  end loop;
end;
$$;

insert into app_private.library_games (name, author, description, game_type, status)
values ('المتكرر غلط', 'لَمّة',
        'جاوب إجابة صح محدش غيرك قالها. لو حد كتب نفس إجابتك، الاتنين ما ياخدوش نقط!',
        'unique_answer', 'published')
on conflict (name) do nothing;
