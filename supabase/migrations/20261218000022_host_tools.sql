-- Host tools (owner decisions, 2026-12-18):
--  * The host can remove a player. Nothing else (no pause or skip).
--  * If the host stops reaching the server for 60 s, a random player who was seen in the
--    last 20 s becomes host. The old host comes back as a normal player.
--  * Screen-exit and paste signals during answering are advisory alerts for the host only.
--    They never change scores.

alter table public.players add column last_seen_at timestamptz not null default now();
alter table public.rooms add column host_transferred_at timestamptz;

create table public.round_incidents (
  round_id   uuid not null references public.rounds (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  kind       text not null check (kind in ('left', 'paste')),
  count      int not null default 1,
  first_at   timestamptz not null default now(),
  last_at    timestamptz not null default now(),
  primary key (round_id, player_id, kind)
);
alter table public.round_incidents enable row level security;
revoke all on public.round_incidents from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Host failover
-- ---------------------------------------------------------------------------
create or replace function app_private.host_present(p_room public.rooms)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.players p
                  where p.id = p_room.host_player_id and p.status = 'active'
                    and p.last_seen_at > clock_timestamp() - interval '60 seconds');
$$;

create or replace function app_private.reconcile_host(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  v_new uuid;
begin
  select * into r from public.rooms where id = p_room_id;
  if r.id is null or r.phase = 'EXPIRED' or app_private.host_present(r) then return; end if;

  select * into r from public.rooms where id = p_room_id for update;
  if app_private.host_present(r) then return; end if;

  select p.id into v_new from public.players p
   where p.room_id = r.id and p.status = 'active' and p.id is distinct from r.host_player_id
     and p.last_seen_at > clock_timestamp() - interval '20 seconds'
   order by random() limit 1;
  if v_new is null then return; end if;

  update public.players set role = 'player' where room_id = r.id and role = 'host';
  update public.players set role = 'host' where id = v_new;
  update public.rooms set host_player_id = v_new, host_transferred_at = clock_timestamp() where id = r.id;
  perform app_private.bump(r.id);
end;
$$;

-- The round and wager checks from migration 012, unchanged.
create or replace function app_private.reconcile_phase(p_room_id uuid)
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

-- Round locks are taken before the room row everywhere, so the host check runs last.
create or replace function app_private.reconcile_room(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.reconcile_phase(p_room_id);
  perform app_private.reconcile_host(p_room_id);
end;
$$;
revoke all on function app_private.host_present(public.rooms), app_private.reconcile_host(uuid),
  app_private.reconcile_phase(uuid), app_private.reconcile_room(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Remove a player (host only)
-- ---------------------------------------------------------------------------
create or replace function public.remove_player(p_room_id uuid, p_player_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  rd public.rounds;
  target public.players;
  v_stage text;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;

  -- Same lock order as submit_answer: round first, then the room row.
  select * into r from public.rooms where id = p_room_id;
  if r.phase = 'ANSWERING' then
    select * into rd from public.rounds
     where room_id = r.id and session_number = r.session_number and round_number = r.current_round_number;
    if rd.id is not null then perform app_private.lock_round(rd.id); end if;
  end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if p_player_id = me.id then perform app_private.fail('cannot_remove_self'); end if;

  select * into target from public.players
   where id = p_player_id and room_id = r.id and status = 'active';
  if target.id is null then perform app_private.fail('player_not_found'); end if;

  update public.players set status = 'removed', role = 'player' where id = target.id;

  -- Nobody waits for a removed player.
  if r.phase = 'ANSWERING' and rd.id is not null and rd.state = 'ANSWERING' then
    update public.rounds set eligible_player_ids = array_remove(eligible_player_ids, target.id)
     where id = rd.id;
  elsif r.phase = 'WAGER' then
    update public.rooms
       set wager = jsonb_set(wager, '{eligible}', (
             select coalesce(jsonb_agg(x), '[]'::jsonb)
               from jsonb_array_elements(wager -> 'eligible') x
              where x #>> '{}' <> target.id::text))
     where id = r.id
    returning * into r;
    v_stage := r.wager ->> 'stage';
    if (select count(*) from public.final_wagers w
         where w.room_id = r.id and w.session_number = r.session_number
           and (r.wager -> 'eligible') ? w.player_id::text
           and case when v_stage = 'vote' then w.difficulty_vote is not null else w.stake is not null end)
       >= jsonb_array_length(r.wager -> 'eligible') then
      perform app_private.advance_wager(r.id);
    end if;
  end if;

  perform app_private.bump(r.id);
  perform app_private.reconcile_phase(r.id);
end;
$$;
revoke all on function public.remove_player(uuid, uuid) from public, anon;
grant execute on function public.remove_player(uuid, uuid) to authenticated;

-- Let a removed player back in. They rejoin as a spectator until the next question.
create or replace function public.unblock_player(p_room_id uuid, p_player_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if not exists (select 1 from public.players where id = p_player_id and room_id = r.id and status = 'removed') then
    perform app_private.fail('player_not_found');
  end if;
  if (select count(*) from public.players x where x.room_id = r.id and x.status = 'active') >= 20 then
    perform app_private.fail('room_full');
  end if;
  update public.players set status = 'active', last_seen_at = now() - interval '1 hour' where id = p_player_id;
  perform app_private.bump(r.id);
end;
$$;
revoke all on function public.unblock_player(uuid, uuid) from public, anon;
grant execute on function public.unblock_player(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Integrity signals (advisory)
-- ---------------------------------------------------------------------------
create or replace function public.report_incident(p_round_id uuid, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  rd public.rounds;
  me public.players;
  v_prev timestamptz;
begin
  perform app_private.require_uid();
  if p_kind is null or p_kind not in ('left', 'paste') then perform app_private.fail('invalid_request'); end if;
  select * into rd from public.rounds where id = p_round_id;
  if rd.id is null then perform app_private.fail('round_not_found'); end if;
  me := app_private.current_player(rd.room_id);
  if me.id is null then perform app_private.fail('not_a_member'); end if;

  -- Only while this player could still answer. A report sent on return may arrive just after the deadline.
  if not (me.id = any (rd.eligible_player_ids))
     or clock_timestamp() > rd.deadline_at + interval '60 seconds'
     or exists (select 1 from public.submissions s where s.round_id = rd.id and s.player_id = me.id
                  and s.accepted_at < clock_timestamp() - interval '2 seconds') then
    return;
  end if;

  select last_at into v_prev from public.round_incidents
   where round_id = rd.id and player_id = me.id and kind = p_kind;
  insert into public.round_incidents (round_id, player_id, kind) values (rd.id, me.id, p_kind)
  on conflict (round_id, player_id, kind) do update
    set count = public.round_incidents.count + 1, last_at = now();
  -- Repeated pastes shouldn't make every phone refetch.
  if v_prev is null or v_prev < clock_timestamp() - interval '3 seconds' then
    perform app_private.bump(rd.room_id);
  end if;
end;
$$;
revoke all on function public.report_incident(uuid, text) from public, anon;
grant execute on function public.report_incident(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Snapshot: heartbeat, removed players, host alerts, host transfer time
-- ---------------------------------------------------------------------------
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
    'blocked', case when r.host_player_id = me.id then (
        select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'avatar', p.avatar)
                                  order by p.joined_at), '[]')
          from public.players p where p.room_id = r.id and p.status = 'removed') end,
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
$$;
