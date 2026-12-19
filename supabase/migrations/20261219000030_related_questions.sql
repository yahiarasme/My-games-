-- Related questions stay apart (owner request 2026-12-19). Kinds (028) only see the unit or the
-- opening words, and in production every الأقرب صح question asks for a year, so questions about
-- the same event could share a match: «بُعث الرسول ﷺ» in Gregorian and Hijri years, the Suez
-- Canal and the New Suez Canal, the start and end of World War I.
--
-- Relatedness is decided per game from a server-side signature (never sent to clients):
-- * المتكرر غلط: the accepted answers. Two questions are related when they share at least 3
--   normalized answers and at least 40% of the smaller list («محافظة مصرية» / «محافظة مصرية
--   بيعدي فيها النيل», «عاصمة دولة عربية» / «... في أفريقيا»). Prompt words were too noisy
--   here: short prompts share words like «دولة» or «مصرية» without being alike.
-- * الأقرب صح and any other game: the content words of the prompt (without scaffolding such
--   as «في أي عام ميلادي», leading «ال» dropped). Related when they share at least two words
--   and at least half of the shorter list.
--
-- start_game walks the usual freshness order and skips a question related to one already
-- picked. Skipped questions only come back once their own freshness tier is used up, so
-- avoiding a near-duplicate never brings back a question from the match just played.
-- spread_by_kind also avoids placing related questions next to each other, and the final
-- question prefers one unrelated to the match.

create or replace function app_private.topic_words(p_prompt text)
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct w order by w), '{}')
    from (
      select case when length(t) >= 5 and left(t, 2) = 'ال' then substr(t, 3) else t end as w
        from unnest(string_to_array(app_private.norm_ar(p_prompt), ' ')) t
       where length(t) >= 2
         and t <> all (array[
           'في','اي','ايه','ايش','عام','سنه','سنة','ميلادي','هجري','كم','عدد','ما','ماذا','ماهو','هو','هي',
           'من','مين','الى','الي','على','علي','عن','مع','اذكر','قول','قولي','سمي','اول','لاول','مره',
           'كان','كانت','تم','هل','بين','او','ولا','اللي','التي','الذي','دي','ده','حاجه','واحد','واحده'])
    ) x
$$;
revoke all on function app_private.topic_words(text) from public, anon, authenticated;

create or replace function app_private.question_signature(p_id uuid)
returns text[] language sql stable set search_path = '' as $$
  select case when q.game_type = 'unique_answer'
              then array(select distinct 'a:' || app_private.norm_ar(x)
                           from jsonb_array_elements_text(coalesce(k.accepted_answers, '[]')) x)
              else app_private.topic_words(q.prompt) end
    from public.questions q left join public.private_answer_keys k on k.question_id = q.id
   where q.id = p_id
$$;
revoke all on function app_private.question_signature(uuid) from public, anon, authenticated;

create or replace function app_private.related_signatures(a text[], b text[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce((
    select case when a[1] like 'a:%'
                then count(*) >= 3 and 10 * count(*) >= 4 * least(cardinality(a), cardinality(b))
                else count(*) >= 2 and 2 * count(*) >= least(cardinality(a), cardinality(b)) end
      from (select unnest(a) intersect select unnest(b)) shared
  ), false)
$$;
revoke all on function app_private.related_signatures(text[], text[]) from public, anon, authenticated;

create or replace function app_private.related_questions(p_a uuid, p_b uuid)
returns boolean language sql stable set search_path = '' as $$
  select app_private.related_signatures(app_private.question_signature(p_a), app_private.question_signature(p_b))
$$;
revoke all on function app_private.related_questions(uuid, uuid) from public, anon, authenticated;

-- Kind spreading as in 028, plus: prefer a kind that has a question unrelated to the previous
-- one, and within the kind take such a question.
create or replace function app_private.spread_by_kind(p_ids uuid[])
returns uuid[] language plpgsql volatile set search_path = '' as $$
declare
  v_ids uuid[];
  v_kinds text[];
  v_out uuid[] := '{}';
  v_prev text;
  v_prev_id uuid;
  v_kind text;
  v_i int;
begin
  if cardinality(coalesce(p_ids, '{}')) = 0 then return '{}'; end if;
  select array_agg(id order by r), array_agg(kind order by r) into v_ids, v_kinds
    from (select q.id, app_private.question_kind(q.numeric_unit, q.prompt) as kind, random() as r
            from unnest(p_ids) x(id) join public.questions q on q.id = x.id) s;

  while cardinality(v_ids) > 0 loop
    with items as (
      select i, v_kinds[i] as kind,
             (v_prev_id is not null and app_private.related_questions(v_prev_id, v_ids[i])) as rel
        from generate_subscripts(v_ids, 1) i
    ), counts as (
      select kind, count(*) as n, bool_and(rel) as all_rel from items group by kind
    )
    select kind into v_kind from (
      select kind, 0 as pri, 0::double precision as w      -- must go now to stay spreadable
        from counts where kind is distinct from v_prev and 2 * n >= cardinality(v_ids) + 1
      union all
      select kind, case when all_rel then 2 else 1 end,     -- prefer a kind with an unrelated question
             -ln(1 - random()) / n                          -- weighted random (exponential race)
        from counts where kind is distinct from v_prev
      union all
      select kind, 3, 0 from counts where kind = v_prev     -- only the previous kind is left
    ) c order by pri, w limit 1;

    select i into v_i
      from generate_subscripts(v_ids, 1) i
     where v_kinds[i] = v_kind
     order by (v_prev_id is not null and app_private.related_questions(v_prev_id, v_ids[i])), i
     limit 1;
    v_out := v_out || v_ids[v_i];
    v_prev_id := v_ids[v_i];
    v_ids := v_ids[:v_i - 1] || v_ids[v_i + 1:];
    v_kinds := v_kinds[:v_i - 1] || v_kinds[v_i + 1:];
    v_prev := v_kind;
  end loop;
  return v_out;
end;
$$;
revoke all on function app_private.spread_by_kind(uuid[]) from public, anon, authenticated;

create or replace function public.start_game(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  game app_private.library_games;
  v_ids uuid[] := '{}';
  v_skipped uuid[] := '{}';
  v_diffs text[];
  v_users uuid[];
  v_seed text := random()::text;
  v_rounds int;
  v_tier text;
  c record;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase not in ('LOBBY') then perform app_private.fail('invalid_phase'); end if;

  if r.settings ? 'library_id' then
    select * into game from app_private.library_games
     where id=(r.settings->>'library_id')::uuid and status='published' and game_type=r.game_type for update;
    if not found then perform app_private.fail('game_unavailable'); end if;
  end if;
  v_rounds := (r.settings ->> 'rounds')::int;

  select coalesce(array_agg(x), '{}') into v_diffs from jsonb_array_elements_text(coalesce(r.settings -> 'difficulties', '[]')) x;
  select coalesce(array_agg(distinct p.auth_user_id), '{}') into v_users
    from public.players p where p.room_id = p_room_id and p.status = 'active';

  for c in
    with pool as (
      select q.id,
             coalesce(seen.viewers, 0) as viewers,
             app_private.recency_key(seen.last_seen) as rkey,
             app_private.question_kind(q.numeric_unit, q.prompt) as kind,
             app_private.question_signature(q.id) as topics,
             random() as u
        from public.questions q
        join public.private_answer_keys k on k.question_id = q.id
        left join public.question_packs pk on pk.id = q.pack_id
        left join lateral (
          select count(*) as viewers, max(v.last_seen_at) as last_seen
            from app_private.question_views v
           where v.question_id = q.id and v.auth_user_id = any (v_users)
        ) seen on true
       where q.game_type = r.game_type and q.status = 'published'
         and (game.id is null or q.pack_id is not distinct from game.pack_id)
         and (q.pack_id is null or pk.status = 'published')
         and (cardinality(v_diffs) = 0 or q.difficulty = any (v_diffs))
    )
    select id, topics, viewers::text || '|' || coalesce(rkey::text, '') as tier,
           (row_number() over w - 1
             + (abs(hashtext(kind || v_seed)) % 1000000) / 1000000.0)
           / count(*) over (partition by viewers, rkey, kind) as share, viewers, rkey, u
      from pool
    window w as (partition by viewers, rkey, kind order by u)
    order by viewers,               -- seen by fewest players in the room
             rkey nulls first,      -- then seen longest ago (by match, or by day if older)
             share, u               -- then proportional across kinds, random within
  loop
    exit when cardinality(v_ids) >= v_rounds;
    -- A new freshness tier: questions skipped in the previous one go first.
    if v_tier is distinct from c.tier then
      v_ids := v_ids || v_skipped[1:greatest(v_rounds - cardinality(v_ids), 0)];
      v_skipped := '{}';
      v_tier := c.tier;
      exit when cardinality(v_ids) >= v_rounds;
    end if;
    if exists (select 1 from unnest(v_ids) p(id)
                where app_private.related_signatures(app_private.question_signature(p.id), c.topics)) then
      v_skipped := v_skipped || c.id;
    else
      v_ids := v_ids || c.id;
    end if;
  end loop;
  v_ids := v_ids || v_skipped[1:greatest(v_rounds - cardinality(v_ids), 0)];

  if cardinality(v_ids) = 0 then perform app_private.fail('no_questions'); end if;
  v_ids := app_private.spread_by_kind(v_ids);

  update public.rooms
     set settings = case when game.id is null then settings else settings ||
           jsonb_build_object('rounds',cardinality(v_ids),'library_name',game.name) end,
         question_ids = v_ids, session_number = session_number + 1, current_round_number = 0
   where id = p_room_id;
  update app_private.library_games set plays=plays+1 where id=game.id;
  perform app_private.start_round(p_room_id, 1);
end;
$$;

-- Final question: among equally fresh ones, prefer one unrelated to the match's questions.
create or replace function app_private.pick_final_question(p_room_id uuid, p_difficulty text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  game app_private.library_games;
  v_users uuid[];
  v_id uuid;
begin
  select * into r from public.rooms where id = p_room_id;
  if r.settings ? 'library_id' then
    select * into game from app_private.library_games where id = (r.settings ->> 'library_id')::uuid;
  end if;
  select coalesce(array_agg(distinct p.auth_user_id), '{}') into v_users
    from public.players p where p.room_id = p_room_id and p.status = 'active';

  select q.id into v_id
    from public.questions q
    join public.private_answer_keys k on k.question_id = q.id
    left join public.question_packs pk on pk.id = q.pack_id
    left join lateral (
      select count(*) as viewers, sum(v.times_seen) as views, max(v.last_seen_at) as last_seen
        from app_private.question_views v
       where v.question_id = q.id and v.auth_user_id = any (v_users)
    ) seen on true
   where q.game_type = r.game_type and q.status = 'published'
     and not (q.id = any (r.question_ids))
     and (game.id is null or q.pack_id is not distinct from game.pack_id)
     and (q.pack_id is null or pk.status = 'published')
     and q.difficulty = p_difficulty
     and (q.game_type <> 'unique_answer'
          or app_private.final_matches(q.difficulty, jsonb_array_length(k.accepted_answers)))
   order by seen.viewers,
            exists (select 1 from unnest(r.question_ids) m(id) where app_private.related_questions(m.id, q.id)),
            seen.views, app_private.recency_key(seen.last_seen) nulls first, random()
   limit 1;
  return v_id;
end;
$$;
