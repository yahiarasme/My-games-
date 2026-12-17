-- Final wager for الأقرب صح (owner decision 2026-12-17).
-- Same flow as المتكرر غلط: vote on difficulty, stake 20 or 0, one extra question.
-- The closest answer wins (ties all win): stake 20 pays +20, anyone else who staked 20 loses 20.
-- Closest questions have no answer-count bands, so the final draws by stored difficulty only.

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
         case when p_round.is_final then
                case when coalesce(w.stake, 0) = 0 then 0
                     when s.distance = (select d from best) then w.stake
                     else -w.stake end
              else award.points end,
         jsonb_build_object('distance', s.distance, 'submitted', s.player_id is not null)
           || case when p_round.is_final then jsonb_build_object('stake', coalesce(w.stake, 0)) else '{}'::jsonb end,
         award.spent
    from eligible e left join subs s using (player_id)
    cross join lateral app_private.regular_award(
      p_round, e.player_id, s.point_pick, s.distance = (select d from best)) award
    left join public.final_wagers w
           on p_round.is_final and w.room_id = p_round.room_id
          and w.session_number = p_round.session_number and w.player_id = e.player_id
  on conflict (round_id, player_id) do nothing;
$$;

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
   order by seen.viewers, seen.views, date_trunc('day', seen.last_seen) nulls first, random()
   limit 1;
  return v_id;
end;
$$;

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
  if r.game_type not in ('unique_answer', 'closest') or cardinality(v_eligible) = 0 or cardinality(v_available) = 0 then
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
  elsif r.game_type in ('unique_answer', 'closest') then
    perform app_private.start_wager(p_room_id);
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
      'showing_scores', rd.showing_scores,
      'total_rounds', cardinality(r.question_ids),
      'is_final', rd.is_final,
      'next_is_final', (not rd.is_final and rd.round_number >= cardinality(r.question_ids)
                        and rd.game_type in ('unique_answer', 'closest')),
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
