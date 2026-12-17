-- Regular unique answers use the same per-player pool as closest.
-- Reuse the submission pick on host review. Older submissions without picks
-- keep their original one-point payout. Only reveal exposes other players' picks.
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
$$;

-- Each game supplies its own win condition. A missed answer also spends a value.
-- A final wager has no regular pick and is settled separately.
create or replace function app_private.regular_award(
  rd public.rounds, player uuid, chosen int, won boolean)
returns table (points int, spent int)
language sql stable set search_path = '' as $$
  select case when not rd.is_final and won then coalesce(chosen, 1) else 0 end,
         case when not rd.is_final then coalesce(chosen, app_private.lowest_pick(rd, player)) end
$$;
revoke all on function app_private.regular_award(public.rounds, uuid, int, boolean) from public, anon, authenticated;

create or replace function app_private.score_closest(p_round public.rounds)
returns void language sql security definer set search_path = '' as $$
  with eligible as (
    select unnest(p_round.eligible_player_ids) as player_id
  ), subs as (
    select s.player_id, s.point_pick,
           abs(s.numeric_answer - (p_round.answer_snapshot ->> 'numeric_target')::numeric) as distance
      from public.submissions s
     where s.round_id = p_round.id
       and s.numeric_answer is not null
       and s.player_id = any (p_round.eligible_player_ids)
  ), best as (
    select min(distance) as d from subs
  )
  insert into public.round_scores (round_id, player_id, points, detail, point_pick)
  select p_round.id, e.player_id,
         award.points,
         jsonb_build_object('distance', s.distance, 'submitted', s.player_id is not null),
         award.spent
    from eligible e left join subs s using (player_id)
    cross join lateral app_private.regular_award(
      p_round, e.player_id, s.point_pick, s.distance = (select d from best)) award
  on conflict (round_id, player_id) do nothing;
$$;

create or replace function app_private.score_unique(p_round public.rounds)
returns void language sql security definer set search_path = '' as $$
  with eligible as (
    select unnest(p_round.eligible_player_ids) as player_id
  ), keymap as (
    select * from app_private.answer_keymap(p_round.answer_snapshot -> 'accepted_answers')
  ), judged as (
    select s.player_id, s.point_pick, s.normalized_answer as norm,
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
  insert into public.round_scores (round_id, player_id, points, detail, point_pick)
  select p_round.id, e.player_id,
         case when p_round.is_final then
                case when coalesce(w.stake, 0) = 0 then 0
                     when k.status = 'accepted' and c.n = 1 then w.stake
                     else -w.stake end
              else award.points end,
         (case when k.player_id is null then jsonb_build_object('submitted', false, 'status', 'none')
               else jsonb_build_object('submitted', true, 'status', k.status, 'source', k.source,
                                       'canonical', k.canonical, 'matched', k.matched,
                                       'same_count', coalesce(c.n, 0)) end)
           || case when p_round.is_final then jsonb_build_object('stake', coalesce(w.stake, 0)) else '{}'::jsonb end,
         award.spent
    from eligible e
    left join keyed k using (player_id)
    left join counts c on c.group_key = k.group_key
    cross join lateral app_private.regular_award(
      p_round, e.player_id, k.point_pick, k.status = 'accepted' and c.n = 1) award
    left join public.final_wagers w
           on p_round.is_final and w.room_id = p_round.room_id
          and w.session_number = p_round.session_number and w.player_id = e.player_id
  on conflict (round_id, player_id) do nothing;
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

    -- Owner decision: once you've submitted in المتكرر غلط you see what the others have submitted so
    -- far (text only, no verdicts, no key). Players who haven't answered yet see nothing, so nobody
    -- can copy; the key and the verdicts still wait for the reveal.
    if rd.state = 'ANSWERING' and rd.game_type = 'unique_answer' and v_my_sub.id is not null then
      v_round := v_round || jsonb_build_object('live_answers', (
        select coalesce(jsonb_agg(jsonb_build_object('player_id', s.player_id, 'answer', s.raw_answer)
                                  order by s.accepted_at), '[]')
          from public.submissions s
         where s.round_id = rd.id and s.player_id = any (rd.eligible_player_ids)));
    end if;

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
                     'point_pick', sc.point_pick,
                     'distance', null,
                     'status', sc.detail ->> 'status',
                     'source', sc.detail ->> 'source',
                     'canonical', sc.detail ->> 'canonical',
                     'matched', sc.detail ->> 'matched',
                     'same_count', (sc.detail ->> 'same_count')::int,
                     'stake', (sc.detail ->> 'stake')::int,
                     'points', sc.points)
                   -- Arrival order, same as the live board: a row never jumps when the host changes a verdict.
                   order by s.accepted_at nulls last, sc.player_id), '[]')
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
