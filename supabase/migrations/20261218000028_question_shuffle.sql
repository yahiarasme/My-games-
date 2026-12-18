-- Better question shuffling (owner report 2026-12-18: similar questions came back to back,
-- and questions came back when the same group played several matches in one evening).
--
-- 1. Recency by match, not by day. A view is now stamped with the start of the match it
--    was played in, and pickers compare exact match times for anything seen in the last
--    24 hours (older views still tie by day so old questions shuffle). Before, every
--    question seen "today" tied, so a third match in one evening could replay the second.
-- 2. Similar questions are spread out. Each question gets a "kind": its unit for الأقرب صح
--    (سنة, متر, ...) or else the first two words of its prompt (اذكر دولة, كم عدد, ...),
--    after Arabic normalization. start_game samples kinds in proportion to the pool
--    (stratified, so no kind floods a match or gets starved for later matches) and then
--    orders the match so two questions of the same kind are never adjacent when that
--    can be avoided.
-- Freshness still comes first: unseen by the room > seen by fewer players > seen longest ago.

-- Normalized Arabic text: no tashkeel or tatweel, unified alef/yaa/taa marbuta, single spaces.
create or replace function app_private.norm_ar(p text)
returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(
           translate(regexp_replace(lower(coalesce(p, '')), '[ًٌٍَُِّْٰـ]', '', 'g'), 'أإآٱىة', 'اااايه'),
           '[^[:alnum:]]+', ' ', 'g'))
$$;
revoke all on function app_private.norm_ar(text) from public, anon, authenticated;

create or replace function app_private.question_kind(p_unit text, p_prompt text)
returns text language sql immutable set search_path = '' as $$
  select case when app_private.norm_ar(p_unit) <> '' then 'u:' || app_private.norm_ar(p_unit)
              else 'p:' || array_to_string((string_to_array(app_private.norm_ar(p_prompt), ' '))[1:2], ' ')
         end
$$;
revoke all on function app_private.question_kind(text, text) from public, anon, authenticated;

-- Exact time for recent views (separates matches played the same evening), day for older ones.
create or replace function app_private.recency_key(p_seen timestamptz)
returns timestamptz language sql stable set search_path = '' as $$
  select case when p_seen > now() - interval '1 day' then p_seen else date_trunc('day', p_seen) end
$$;
revoke all on function app_private.recency_key(timestamptz) from public, anon, authenticated;

-- Stamp views with the match start so a whole match shares one recency.
create or replace function app_private.record_question_views()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_match_start timestamptz;
begin
  select min(rd.started_at) into v_match_start
    from public.rounds rd
   where rd.room_id = new.room_id and rd.session_number = new.session_number;
  v_match_start := coalesce(v_match_start, new.started_at);

  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select distinct p.auth_user_id, new.question_id, v_match_start
    from public.players p
   where p.room_id = new.room_id
     and (p.id = any (new.eligible_player_ids) or p.status = 'active')
  on conflict (auth_user_id, question_id) do update
    set times_seen = app_private.question_views.times_seen + 1,
        last_seen_at = greatest(app_private.question_views.last_seen_at, excluded.last_seen_at);
  return new;
end;
$$;
revoke all on function app_private.record_question_views() from public, anon, authenticated;

-- Orders questions so neighbours differ in kind whenever possible.
-- Greedy: never repeat the previous kind; a kind holding at least half of what is left
-- must go now (or it could not be spread later); otherwise pick a kind at random,
-- weighted by how many questions it still has.
create or replace function app_private.spread_by_kind(p_ids uuid[])
returns uuid[] language plpgsql volatile set search_path = '' as $$
declare
  v_ids uuid[];
  v_kinds text[];
  v_out uuid[] := '{}';
  v_prev text;
  v_kind text;
  v_i int;
begin
  if cardinality(coalesce(p_ids, '{}')) = 0 then return '{}'; end if;
  -- Shuffle first so questions of one kind come out in random order.
  select array_agg(id order by r), array_agg(kind order by r) into v_ids, v_kinds
    from (select q.id, app_private.question_kind(q.numeric_unit, q.prompt) as kind, random() as r
            from unnest(p_ids) x(id) join public.questions q on q.id = x.id) s;

  while cardinality(v_ids) > 0 loop
    with items as (
      select k as kind from unnest(v_kinds) k
    ), counts as (
      select kind, count(*) as n from items group by kind
    )
    select kind into v_kind from (
      select kind, 0 as pri, 0::double precision as w
        from counts where kind is distinct from v_prev and 2 * n >= cardinality(v_ids) + 1
      union all
      select kind, 1, -ln(1 - random()) / n                  -- weighted random (exponential race)
        from counts where kind is distinct from v_prev
      union all
      select kind, 2, 0 from counts where kind = v_prev      -- only the previous kind is left
    ) c order by pri, w limit 1;

    v_i := array_position(v_kinds, v_kind);
    v_out := v_out || v_ids[v_i];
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
  v_ids uuid[];
  v_diffs text[];
  v_users uuid[];
  v_seed text := random()::text;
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

  select coalesce(array_agg(x), '{}') into v_diffs from jsonb_array_elements_text(coalesce(r.settings -> 'difficulties', '[]')) x;
  select coalesce(array_agg(distinct p.auth_user_id), '{}') into v_users
    from public.players p where p.room_id = p_room_id and p.status = 'active';

  with pool as (
    select q.id,
           coalesce(seen.viewers, 0) as viewers,
           app_private.recency_key(seen.last_seen) as rkey,
           app_private.question_kind(q.numeric_unit, q.prompt) as kind,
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
  ), strata as (
    -- Stratified sampling inside each freshness tier: a kind with n questions gets its
    -- i-th pick at (i - 1 + offset) / n, so every kind is drawn in proportion to its size.
    select id, viewers, rkey, u,
           (row_number() over w - 1
             + (abs(hashtext(kind || v_seed)) % 1000000) / 1000000.0)
           / count(*) over (partition by viewers, rkey, kind) as share
      from pool
    window w as (partition by viewers, rkey, kind order by u)
  )
  select coalesce(array_agg(id), '{}') into v_ids from (
    select id from strata
     order by viewers,               -- seen by fewest players in the room
              rkey nulls first,      -- then seen longest ago (by match, or by day if older)
              share, u               -- then proportional across kinds, random within
     limit (r.settings ->> 'rounds')::int
  ) picked;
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

-- Final question: same recency rule.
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
   order by seen.viewers, seen.views, app_private.recency_key(seen.last_seen) nulls first, random()
   limit 1;
  return v_id;
end;
$$;
