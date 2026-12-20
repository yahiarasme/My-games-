-- امشي مع الأغلبية (game id 'majority'), slice 3. Owner decisions 2026-12-20:
--   * an option needs 2+ votes to win; every option tied for the most votes wins;
--   * nobody sees counts or other players' choices before the reveal;
--   * no host review in this game;
--   * not public yet: only testers (admins, matched by email, or listed testers) can host it.
-- Plan: docs/eshta/majority.md.

-- Testing switch -------------------------------------------------------------------
alter table public.game_types add column if not exists is_testing boolean not null default false;
update public.game_types set name_ar = 'امشي مع الأغلبية', is_enabled = false, is_testing = true
 where id = 'majority';

-- Players who may host games that are still in testing, by their sign-in email (Google).
create table if not exists app_private.game_testers (
  email      text primary key check (email = lower(btrim(email)) and email <> ''),
  created_at timestamptz not null default now()
);
alter table app_private.game_testers enable row level security;
revoke all on app_private.game_testers from public, anon, authenticated;

-- A signed-in (non-guest) player is a tester when they are an admin, when their email is an
-- admin's email (the owner signs in to the admin panel with a password and to the game with
-- Google), or when their email is listed in app_private.game_testers.
create or replace function app_private.is_tester()
returns boolean language sql stable security definer set search_path = '' as $$
  select app_private.is_admin()
      or (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true) = false
          and nullif(lower(btrim(auth.jwt() ->> 'email')), '') is not null
          and (exists (select 1 from app_private.admins a
                        where lower(btrim(a.email)) = lower(btrim(auth.jwt() ->> 'email')))
               or exists (select 1 from app_private.game_testers t
                           where t.email = lower(btrim(auth.jwt() ->> 'email')))));
$$;
revoke all on function app_private.is_tester() from public, anon, authenticated;

-- Library cards of a game in testing count as enabled for testers only, so listing, hosting
-- and the lobby card keep their existing checks.
create or replace view app_private.library_cards as
select g.id, g.name, g.author, g.description, g.cover, g.game_type, g.pack_id, g.status, g.plays, g.updated_at,
  (t.is_enabled or (t.is_testing and app_private.is_tester())) as is_enabled,
  p.name as pack_name, p.status as pack_status,
  (select count(*) from public.questions q join public.private_answer_keys k on k.question_id=q.id
   where q.game_type=g.game_type and q.status='published'
     and q.pack_id is not distinct from g.pack_id
     and (g.pack_id is null or p.status='published')) as questions,
  (t.is_testing and not t.is_enabled) as is_testing
from app_private.library_games g join public.game_types t on t.id=g.game_type
left join public.question_packs p on p.id=g.pack_id;
revoke all on app_private.library_cards from public, anon, authenticated;

-- The library card, tied to the starter pack (docs/eshta/majority.md §7). Its questions arrive
-- as drafts through the admin CSV import; the card shows (to testers) once some are published.
insert into public.question_packs (name, status) values ('امشي مع الأغلبية – الدفعة الأولى', 'published')
on conflict (name) do nothing;
insert into app_private.library_games (name, author, description, game_type, pack_id, status)
select 'امشي مع الأغلبية', 'قِشطة',
       'اختار الإجابة اللي هتختارها أغلب الشلة. لو طلعت مع الأغلبية تكسب نقطك!',
       'majority', k.id, 'published'
  from public.question_packs k where k.name = 'امشي مع الأغلبية – الدفعة الأولى'
on conflict (name) do nothing;

-- Settings: games in testing for testers, or for a room that already has that game.
CREATE OR REPLACE FUNCTION public.update_room_settings(p_room_id uuid, p_game_type text, p_rounds integer, p_answer_seconds integer, p_difficulties text[] DEFAULT '{}'::text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase <> 'LOBBY' then perform app_private.fail('invalid_phase'); end if;
  -- A game in testing stays playable in a room a tester already set up (e.g. after host failover).
  if not exists (select 1 from public.game_types g
                  where g.id = p_game_type
                    and (g.is_enabled
                         or (g.is_testing and (app_private.is_tester() or p_game_type = r.game_type)))) then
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
$function$;

-- Majority rounds freeze a shuffled option order.
CREATE OR REPLACE FUNCTION app_private.start_round(p_room_id uuid, p_round_number integer, p_question_id uuid DEFAULT NULL::uuid, p_eligible uuid[] DEFAULT NULL::uuid[], p_final boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
          case when q.game_type = 'majority' then
            -- One shuffled order per round, frozen and shared by everyone (less first-option bias).
            app_private.public_question(q) || jsonb_build_object('options',
              (select jsonb_agg(o order by random()) from jsonb_array_elements(coalesce(q.options, '[]')) o))
          else app_private.public_question(q) end,
          jsonb_build_object('numeric_target', k.numeric_target, 'accepted_answers', k.accepted_answers),
          clock_timestamp(),
          clock_timestamp() + make_interval(secs => (r.settings ->> 'answer_seconds')::int),
          v_eligible, p_final);

  update public.rooms set phase = 'ANSWERING', current_round_number = p_round_number, wager = null where id = p_room_id;
  perform app_private.bump(p_room_id);
end;
$function$;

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
    when 'unique_answer' then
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
$function$;

-- Rule module: everyone whose option is among the most chosen wins, when that option has
-- at least 2 votes. Only accepted submissions from eligible players count.
create or replace function app_private.score_majority(p_round public.rounds)
returns void language sql security definer set search_path = '' as $$
  with eligible as (
    select unnest(p_round.eligible_player_ids) as player_id
  ), subs as (
    select s.player_id, s.point_pick, s.normalized_answer as choice
      from public.submissions s
     where s.round_id = p_round.id
       and s.player_id = any (p_round.eligible_player_ids)
       and s.normalized_answer is not null
  ), votes as (
    select choice, count(*)::int as n from subs group by choice
  ), top as (
    select max(n) as n from votes
  ), judged as (
    select e.player_id, s.point_pick, s.choice, v.n as votes,
           coalesce(s.choice is not null and v.n = (select n from top) and v.n >= 2, false) as won
      from eligible e left join subs s using (player_id) left join votes v using (choice)
  )
  insert into public.round_scores (round_id, player_id, points, detail, point_pick)
  select p_round.id, j.player_id,
         case when p_round.is_final then
                case when coalesce(w.stake, 0) = 0 then 0 when j.won then w.stake else -w.stake end
              else award.points end,
         jsonb_build_object(
           'submitted', j.choice is not null,
           'votes', j.votes,
           'outcome', case when j.choice is null then 'no_answer'
                           when j.won then 'majority'
                           when j.votes = 1 and (select n from top) >= 2 then 'alone'
                           else 'minority' end)
           || case when p_round.is_final then jsonb_build_object('stake', coalesce(w.stake, 0)) else '{}'::jsonb end,
         award.spent
    from judged j
    cross join lateral app_private.regular_award(p_round, j.player_id, j.point_pick, j.won) award
    left join public.final_wagers w
           on p_round.is_final and w.room_id = p_round.room_id
          and w.session_number = p_round.session_number and w.player_id = j.player_id
  on conflict (round_id, player_id) do nothing;
$$;
revoke all on function app_private.score_majority(public.rounds) from public, anon, authenticated;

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
    when 'majority' then perform app_private.score_majority(rd);
    else perform app_private.fail('game_not_supported');
  end case;

  update public.rounds set state = 'REVEAL', revealed_at = clock_timestamp() where id = rd.id;
  update public.rooms set phase = 'REVEAL'
   where id = rd.room_id and phase = 'ANSWERING';
  perform app_private.bump(rd.room_id);
  return true;
end;
$function$;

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
  if r.game_type not in ('unique_answer', 'closest', 'majority') or cardinality(v_eligible) = 0 or cardinality(v_available) = 0 then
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
$function$;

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
  elsif r.game_type in ('unique_answer', 'closest', 'majority') then
    perform app_private.start_wager(p_room_id);
  else
    update public.rooms set phase = 'FINISHED' where id = p_room_id;
    perform app_private.bump(p_room_id);
  end if;
end;
$function$;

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
                        and rd.game_type in ('unique_answer', 'closest', 'majority')),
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
    -- (المتكرر غلط 2026-12-16, الأقرب صح 2026-12-18). Text only, no verdicts, no key. Players who
    -- haven't answered yet see nothing, so nobody can copy; the key and the verdicts wait for the reveal.
    if rd.state = 'ANSWERING' and rd.game_type in ('unique_answer', 'closest') and v_my_sub.id is not null then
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
$function$;

-- Cards carry is_testing (true only on a testing game a tester can see) so the picker and the
-- lobby can label them. list_library passes card columns through; the lobby card matches it.
create or replace function public.library_cover(p_game_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_uid();
  return coalesce((
    select jsonb_build_object(
      'id', c.id, 'name', c.name, 'author', c.author, 'description', c.description,
      'cover', c.cover, 'game_type', c.game_type, 'questions', c.questions,
      'plays', c.plays, 'updated_at', c.updated_at, 'is_testing', c.is_testing
    )
    from app_private.library_cards c
    where c.id=p_game_id and c.status='published' and c.is_enabled and c.questions>0
  ), '{"cover":null}'::jsonb);
end;
$$;
