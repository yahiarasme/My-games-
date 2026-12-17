-- المتكرر غلط: final wager question.
-- After the last regular round and before the leaderboard, players vote on the
-- difficulty of one last question (easy / medium / hard; majority wins, ties are
-- broken at random, no votes = random). Then each player stakes 20 or 0:
--   stake 20 : correct (unique, per the normal rules incl. host verdicts) = +20, otherwise -20
--   stake 0  : plays only to block others (duplicates); the score cannot change
-- Phase flow: ... REVEAL (last round) -> WAGER (vote, then stake) -> ANSWERING (final round) -> REVEAL -> FINISHED.
-- A player who doesn't vote counts for no difficulty; one who doesn't stake plays with stake 0.

alter table public.rooms drop constraint rooms_phase_check;
alter table public.rooms add constraint rooms_phase_check
  check (phase in ('LOBBY', 'ANSWERING', 'REVEAL', 'WAGER', 'FINISHED', 'EXPIRED'));

-- {stage: 'vote'|'stake', deadline_at, eligible: [player ids], difficulty, votes: {easy, medium, hard}}; null outside WAGER.
alter table public.rooms add column wager jsonb;
alter table public.rounds add column is_final boolean not null default false;

create table public.final_wagers (
  room_id         uuid not null references public.rooms (id) on delete cascade,
  session_number  int  not null,
  player_id       uuid not null references public.players (id) on delete cascade,
  difficulty_vote text check (difficulty_vote in ('easy', 'medium', 'hard')),
  stake           int  check (stake in (0, 20)),
  updated_at      timestamptz not null default now(),
  primary key (room_id, session_number, player_id)
);
alter table public.final_wagers enable row level security;
revoke all on public.final_wagers from anon, authenticated;

-- ---------------------------------------------------------------------------
-- start_round: optional explicit question / eligible list / final flag.
-- ---------------------------------------------------------------------------
drop function app_private.start_round(uuid, int);
create or replace function app_private.start_round(
  p_room_id uuid, p_round_number int,
  p_question_id uuid default null, p_eligible uuid[] default null, p_final boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  q public.questions;
  k public.private_answer_keys;
  v_eligible uuid[];
begin
  select * into r from public.rooms where id = p_room_id for update;
  select * into q from public.questions where id = coalesce(p_question_id, r.question_ids[p_round_number]);
  select * into k from public.private_answer_keys where question_id = q.id;
  if q.id is null or k.question_id is null then perform app_private.fail('question_unavailable'); end if;

  select coalesce(array_agg(p.id order by p.joined_at), '{}') into v_eligible
    from public.players p
   where p.room_id = p_room_id and p.status = 'active'
     and (p_eligible is null or p.id = any (p_eligible));

  insert into public.rounds (room_id, session_number, round_number, question_id, game_type,
                             question_snapshot, answer_snapshot, started_at, deadline_at, eligible_player_ids, is_final)
  values (p_room_id, r.session_number, p_round_number, q.id, q.game_type,
          app_private.public_question(q),
          jsonb_build_object('numeric_target', k.numeric_target, 'accepted_answers', k.accepted_answers),
          clock_timestamp(),
          clock_timestamp() + make_interval(secs => (r.settings ->> 'answer_seconds')::int),
          v_eligible, p_final);

  update public.rooms set phase = 'ANSWERING', current_round_number = p_round_number, wager = null where id = p_room_id;
  perform app_private.bump(p_room_id);
end;
$$;
revoke all on function app_private.start_round(uuid, int, uuid, uuid[], boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Scoring: same rule module; the final round pays the stake instead of 1 point.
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
         case when p_round.is_final then
                case when coalesce(w.stake, 0) = 0 then 0
                     when k.status = 'accepted' and c.n = 1 then w.stake
                     else -w.stake end
              when k.status = 'accepted' and c.n = 1 then 1 else 0 end,
         (case when k.player_id is null then jsonb_build_object('submitted', false, 'status', 'none')
               else jsonb_build_object('submitted', true, 'status', k.status, 'source', k.source,
                                       'canonical', k.canonical, 'matched', k.matched,
                                       'same_count', coalesce(c.n, 0)) end)
           || case when p_round.is_final then jsonb_build_object('stake', coalesce(w.stake, 0)) else '{}'::jsonb end
    from eligible e
    left join keyed k using (player_id)
    left join counts c on c.group_key = k.group_key
    left join public.final_wagers w
           on p_round.is_final and w.room_id = p_round.room_id
          and w.session_number = p_round.session_number and w.player_id = e.player_id
  on conflict (round_id, player_id) do nothing;
$$;

-- ---------------------------------------------------------------------------
-- Final question: pick, start, advance
-- ---------------------------------------------------------------------------
-- Count canonical answers only. Aliases and the number of players never affect eligibility.
create function app_private.final_matches(d text, n int)
returns boolean language sql immutable strict set search_path = '' as $$
  select case d when 'hard' then n between 3 and 7
                when 'medium' then n between 7 and 15
                when 'easy' then n >= 16 else false end
$$;
revoke all on function app_private.final_matches(text, int) from public, anon, authenticated;

-- Prefer fresh questions and shuffle within each tier. Never substitute another difficulty.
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
     and app_private.final_matches(q.difficulty, jsonb_array_length(k.accepted_answers))
   order by seen.viewers, seen.views, date_trunc('day', seen.last_seen) nulls first, random()
   limit 1;
  return v_id;
end;
$$;

-- Opens the vote, or goes straight to the leaderboard when no question is left.
-- Caller holds the room row lock.
create or replace function app_private.start_wager(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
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
  if r.game_type <> 'unique_answer' or cardinality(v_eligible) = 0 or cardinality(v_available) = 0 then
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
$$;

-- Moves the wager on one step: vote -> stake -> final question. Caller holds the room row lock.
create or replace function app_private.advance_wager(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  v_votes jsonb;
  v_max int;
  v_diff text;
  v_qid uuid;
begin
  select * into r from public.rooms where id = p_room_id;
  if r.phase <> 'WAGER' then return; end if;

  if r.wager ->> 'stage' = 'vote' then
    select jsonb_build_object(
             'easy',   count(*) filter (where difficulty_vote = 'easy'),
             'medium', count(*) filter (where difficulty_vote = 'medium'),
             'hard',   count(*) filter (where difficulty_vote = 'hard'))
      into v_votes
      from public.final_wagers w
     where w.room_id = r.id and w.session_number = r.session_number
       and w.player_id::text in (select jsonb_array_elements_text(r.wager -> 'eligible'));
    select max(v::int) into v_max from jsonb_each_text(v_votes) e(k, v);
    select e.k into v_diff from jsonb_each_text(v_votes) e(k, v)
     where e.v::int = v_max and (r.wager -> 'available') ? e.k order by random() limit 1;

    update public.rooms
       set wager = r.wager || jsonb_build_object(
             'stage', 'stake', 'difficulty', v_diff, 'votes', v_votes,
             'deadline_at', clock_timestamp() + make_interval(secs => coalesce((r.settings ->> 'wager_seconds')::int, 20)))
     where id = r.id;
    perform app_private.bump(r.id);
  else
    v_qid := app_private.pick_final_question(r.id, r.wager ->> 'difficulty');
    if v_qid is null then
      update public.rooms set phase = 'FINISHED', wager = null where id = r.id;
      perform app_private.bump(r.id);
    else
      perform app_private.start_round(
        r.id, r.current_round_number + 1, v_qid,
        (select array_agg(x::uuid) from jsonb_array_elements_text(r.wager -> 'eligible') x), true);
    end if;
  end if;
end;
$$;
revoke all on function app_private.pick_final_question(uuid, text), app_private.start_wager(uuid),
  app_private.advance_wager(uuid) from public, anon, authenticated;

-- Lazy reconciliation also closes an expired wager stage.
create or replace function app_private.reconcile_room(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  rd public.rounds;
  v_grace interval;
  v_submitted int;
begin
  select * into r from public.rooms where id = p_room_id;

  if r.phase = 'WAGER' then
    if clock_timestamp() > (r.wager ->> 'deadline_at')::timestamptz then
      select * into r from public.rooms where id = p_room_id for update;
      if r.phase = 'WAGER' and clock_timestamp() > (r.wager ->> 'deadline_at')::timestamptz then
        perform app_private.advance_wager(p_room_id);
      end if;
    end if;
    return;
  end if;

  if r.phase <> 'ANSWERING' then return; end if;

  select * into rd from public.rounds
   where room_id = r.id and session_number = r.session_number and round_number = r.current_round_number;
  if rd.id is null or rd.state <> 'ANSWERING' then return; end if;

  v_grace := make_interval(secs => coalesce((r.settings ->> 'submit_grace_ms')::numeric, 1000) / 1000.0);
  select count(*) into v_submitted from public.submissions s
   where s.round_id = rd.id and s.player_id = any (rd.eligible_player_ids);

  if clock_timestamp() > rd.deadline_at + v_grace
     or (coalesce((r.settings ->> 'early_lock')::boolean, true)
         and v_submitted >= cardinality(rd.eligible_player_ids)) then
    perform app_private.lock_round(rd.id);
    perform app_private.finalize_round(rd.id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public API
-- ---------------------------------------------------------------------------
create or replace function public.vote_final_difficulty(p_room_id uuid, p_difficulty text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  if p_difficulty is null or p_difficulty not in ('easy', 'medium', 'hard') then perform app_private.fail('invalid_request'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.phase <> 'WAGER' or r.wager ->> 'stage' <> 'vote' then perform app_private.fail('invalid_phase'); end if;
  if clock_timestamp() > (r.wager ->> 'deadline_at')::timestamptz then perform app_private.fail('wager_closed'); end if;
  if not (r.wager -> 'eligible') ? me.id::text then perform app_private.fail('not_eligible'); end if;

  if not (r.wager -> 'available') ? p_difficulty then perform app_private.fail('invalid_request'); end if;
  insert into public.final_wagers (room_id, session_number, player_id, difficulty_vote)
  values (r.id, r.session_number, me.id, p_difficulty)
  on conflict (room_id, session_number, player_id) do update
    set difficulty_vote = excluded.difficulty_vote, updated_at = now();
  perform app_private.bump(r.id);

  if (select count(*) from public.final_wagers w
       where w.room_id = r.id and w.session_number = r.session_number and w.difficulty_vote is not null
         and w.player_id::text in (select jsonb_array_elements_text(r.wager -> 'eligible')))
     >= jsonb_array_length(r.wager -> 'eligible') then
    perform app_private.advance_wager(r.id);
  end if;
end;
$$;

create or replace function public.set_final_stake(p_room_id uuid, p_stake int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  if p_stake is null or p_stake not in (0, 20) then perform app_private.fail('invalid_request'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.phase <> 'WAGER' or r.wager ->> 'stage' <> 'stake' then perform app_private.fail('invalid_phase'); end if;
  if clock_timestamp() > (r.wager ->> 'deadline_at')::timestamptz then perform app_private.fail('wager_closed'); end if;
  if not (r.wager -> 'eligible') ? me.id::text then perform app_private.fail('not_eligible'); end if;

  insert into public.final_wagers (room_id, session_number, player_id, stake)
  values (r.id, r.session_number, me.id, p_stake)
  on conflict (room_id, session_number, player_id) do update
    set stake = excluded.stake, updated_at = now();
  perform app_private.bump(r.id);

  if (select count(*) from public.final_wagers w
       where w.room_id = r.id and w.session_number = r.session_number and w.stake is not null
         and w.player_id::text in (select jsonb_array_elements_text(r.wager -> 'eligible')))
     >= jsonb_array_length(r.wager -> 'eligible') then
    perform app_private.advance_wager(r.id);
  end if;
end;
$$;
revoke all on function public.vote_final_difficulty(uuid, text), public.set_final_stake(uuid, int) from public, anon;
grant execute on function public.vote_final_difficulty(uuid, text), public.set_final_stake(uuid, int) to authenticated;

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

  if rd.is_final then
    update public.rooms set phase = 'FINISHED' where id = p_room_id;
    perform app_private.bump(p_room_id);
  elsif r.current_round_number < cardinality(r.question_ids) then
    perform app_private.start_round(p_room_id, r.current_round_number + 1);
  elsif r.game_type = 'unique_answer' then
    perform app_private.start_wager(p_room_id);
  else
    update public.rooms set phase = 'FINISHED' where id = p_room_id;
    perform app_private.bump(p_room_id);
  end if;
end;
$$;

-- Snapshot: final-round flags, stakes in the reveal, and the wager state.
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
      'is_final', rd.is_final,
      'next_is_final', (not rd.is_final and rd.round_number >= cardinality(r.question_ids)
                        and rd.game_type = 'unique_answer'),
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
                     'stake', (sc.detail ->> 'stake')::int,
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
        'my_vote', (select w.difficulty_vote from public.final_wagers w
                     where w.room_id = r.id and w.session_number = r.session_number and w.player_id = me.id),
        'my_stake', (select w.stake from public.final_wagers w
                      where w.room_id = r.id and w.session_number = r.session_number and w.player_id = me.id))
      else null end);
end;
$$;
