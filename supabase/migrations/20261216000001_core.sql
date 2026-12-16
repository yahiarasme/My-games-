-- لَمّة — core schema, security and game engine (slice 1: الأقرب صح)
--
-- Design rules (see context.md §7, plan.md §5–7):
--   * The server is authoritative. Clients never write tables directly; every
--     write goes through a SECURITY DEFINER function below that checks identity,
--     membership, role, phase and server time.
--   * Clients read game state only through get_room_snapshot(), which never
--     returns answer keys or other players' answers before reveal.
--   * Realtime: clients subscribe to their `rooms` row. Every state change bumps
--     rooms.state_version; clients then fetch a fresh snapshot.

-- ---------------------------------------------------------------------------
-- Schemas
-- ---------------------------------------------------------------------------
create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.game_types (
  id          text primary key,                -- 'closest' | 'unique_answer' | 'majority'
  name_ar     text not null,
  input_type  text not null check (input_type in ('text', 'number', 'choice')),
  is_enabled  boolean not null default false
);

create table public.questions (
  id            uuid primary key default gen_random_uuid(),
  game_type     text not null references public.game_types (id),
  prompt        text not null check (char_length(prompt) between 3 and 300),
  category      text not null check (char_length(category) between 1 and 40),
  difficulty    text not null check (difficulty in ('easy', 'medium', 'hard')),
  numeric_unit  text check (char_length(numeric_unit) <= 30),
  options       jsonb,                           -- majority game choices
  source        text,
  status        text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at    timestamptz not null default now()
);
create index questions_pick_idx on public.questions (game_type, status);

-- Answer keys live apart from public question data and are never readable by clients.
create table public.private_answer_keys (
  question_id       uuid primary key references public.questions (id) on delete cascade,
  numeric_target    numeric,
  accepted_answers  jsonb
);

create table public.rooms (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  host_player_id        uuid,
  phase                 text not null default 'LOBBY'
                          check (phase in ('LOBBY', 'ANSWERING', 'REVEAL', 'FINISHED', 'EXPIRED')),
  game_type             text not null default 'closest' references public.game_types (id),
  settings              jsonb not null default
                          '{"rounds": 5, "answer_seconds": 30, "early_lock": true, "submit_grace_ms": 1000}',
  session_number        int not null default 0,
  question_ids          uuid[] not null default '{}',
  current_round_number  int not null default 0,
  state_version         bigint not null default 1,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  expires_at            timestamptz not null default now() + interval '24 hours'
);

create table public.players (
  id            uuid primary key default gen_random_uuid(),
  room_id       uuid not null references public.rooms (id) on delete cascade,
  auth_user_id  uuid not null,
  display_name  text not null check (char_length(display_name) between 1 and 24),
  avatar        text not null,
  role          text not null default 'player' check (role in ('host', 'player')),
  status        text not null default 'active' check (status in ('active', 'removed')),
  joined_at     timestamptz not null default now(),
  unique (room_id, auth_user_id)
);
create index players_auth_idx on public.players (auth_user_id);

alter table public.rooms
  add constraint rooms_host_fk foreign key (host_player_id)
  references public.players (id) on delete set null deferrable initially deferred;

create table public.rounds (
  id                   uuid primary key default gen_random_uuid(),
  room_id              uuid not null references public.rooms (id) on delete cascade,
  session_number       int not null,
  round_number         int not null,
  question_id          uuid not null references public.questions (id),
  game_type            text not null references public.game_types (id),
  question_snapshot    jsonb not null,  -- public fields only, frozen at round start
  answer_snapshot      jsonb not null,  -- private answer key, frozen at round start
  state                text not null default 'ANSWERING' check (state in ('ANSWERING', 'REVEAL', 'SKIPPED')),
  started_at           timestamptz not null default now(),
  deadline_at          timestamptz not null,
  revealed_at          timestamptz,
  eligible_player_ids  uuid[] not null,
  unique (room_id, session_number, round_number)
);

create table public.submissions (
  id                 uuid primary key default gen_random_uuid(),
  round_id           uuid not null references public.rounds (id) on delete cascade,
  player_id          uuid not null references public.players (id) on delete cascade,
  idempotency_key    uuid not null,
  raw_answer         text not null check (char_length(raw_answer) <= 80),
  numeric_answer     numeric,
  normalized_answer  text,
  accepted_at        timestamptz not null default clock_timestamp(),
  unique (round_id, player_id)
);

create table public.round_scores (
  round_id   uuid not null references public.rounds (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  points     int not null,
  detail     jsonb not null default '{}',
  primary key (round_id, player_id)
);

create table public.join_attempts (
  auth_user_id  uuid not null,
  attempted_at  timestamptz not null default now()
);
create index join_attempts_idx on public.join_attempts (auth_user_id, attempted_at);

-- ---------------------------------------------------------------------------
-- Row level security: deny all direct access except reading your own room row
-- (needed for Realtime change notifications).
-- ---------------------------------------------------------------------------
alter table public.game_types          enable row level security;
alter table public.questions           enable row level security;
alter table public.private_answer_keys enable row level security;
alter table public.rooms               enable row level security;
alter table public.players             enable row level security;
alter table public.rounds              enable row level security;
alter table public.submissions         enable row level security;
alter table public.round_scores        enable row level security;
alter table public.join_attempts       enable row level security;

revoke all on public.game_types, public.questions, public.private_answer_keys, public.rooms,
  public.players, public.rounds, public.submissions, public.round_scores, public.join_attempts
  from anon, authenticated;

grant select on public.rooms to authenticated;  -- rows filtered by the policy below; no secrets in this table

create or replace function app_private.is_room_member(p_room_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.players p
    where p.room_id = p_room_id and p.auth_user_id = auth.uid() and p.status = 'active'
  );
$$;
revoke all on function app_private.is_room_member(uuid) from public;
grant execute on function app_private.is_room_member(uuid) to authenticated;

create policy rooms_member_read on public.rooms
  for select to authenticated
  using (app_private.is_room_member(id));

-- ---------------------------------------------------------------------------
-- Internal helpers (not exposed through the API)
-- ---------------------------------------------------------------------------
create or replace function app_private.fail(p_code text)
returns void language plpgsql as $$
begin
  raise exception using errcode = 'P0001', message = p_code;
end;
$$;

create or replace function app_private.require_uid()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then perform app_private.fail('not_authenticated'); end if;
  return v;
end;
$$;

create or replace function app_private.current_player(p_room_id uuid)
returns public.players language sql stable security definer set search_path = '' as $$
  select p.* from public.players p
  where p.room_id = p_room_id and p.auth_user_id = auth.uid() and p.status = 'active';
$$;

create or replace function app_private.bump(p_room_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.rooms
     set state_version = state_version + 1,
         updated_at = now(),
         expires_at = now() + interval '24 hours'
   where id = p_room_id;
$$;

-- Serialises every write that touches one round (submissions vs. scoring).
create or replace function app_private.lock_round(p_round_id uuid)
returns void language sql as $$
  select pg_advisory_xact_lock(hashtextextended('round:' || p_round_id::text, 0));
$$;

create or replace function app_private.gen_room_code()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';  -- no 0/O, 1/I/L
  v_bytes bytea;
  v_code text;
  i int;
begin
  loop
    v_bytes := uuid_send(gen_random_uuid());
    v_code := '';
    for i in 0..5 loop
      v_code := v_code || substr(alphabet, (get_byte(v_bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.rooms r where r.code = v_code);
  end loop;
  return v_code;
end;
$$;

create or replace function app_private.validate_identity(p_display_name text, p_avatar text)
returns text language plpgsql immutable as $$
declare v_name text := btrim(regexp_replace(coalesce(p_display_name, ''), '\s+', ' ', 'g'));
begin
  if char_length(v_name) < 1 or char_length(v_name) > 24 then perform app_private.fail('invalid_name'); end if;
  if p_avatar is null or char_length(p_avatar) < 1 or char_length(p_avatar) > 16 then
    perform app_private.fail('invalid_avatar');
  end if;
  return v_name;
end;
$$;

-- Arabic-Indic / Persian digits, Arabic decimal and thousands separators → plain numeric.
create or replace function app_private.parse_number(p_raw text)
returns numeric language plpgsql immutable as $$
declare v text;
begin
  v := translate(coalesce(p_raw, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫', '01234567890123456789.');
  v := regexp_replace(v, '[\s,٬_]', '', 'g');
  v := replace(v, '−', '-');
  if v !~ '^-?[0-9]{1,15}(\.[0-9]{1,6})?$' then return null; end if;
  return v::numeric;
end;
$$;

-- Public question fields only: never include answer keys here.
create or replace function app_private.public_question(q public.questions)
returns jsonb language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'prompt', q.prompt, 'category', q.category, 'difficulty', q.difficulty,
    'unit', q.numeric_unit, 'options', q.options));
$$;

create or replace function app_private.start_round(p_room_id uuid, p_round_number int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  q public.questions;
  k public.private_answer_keys;
  v_eligible uuid[];
begin
  select * into r from public.rooms where id = p_room_id for update;
  select * into q from public.questions where id = r.question_ids[p_round_number];
  select * into k from public.private_answer_keys where question_id = q.id;
  if q.id is null or k.question_id is null then perform app_private.fail('question_unavailable'); end if;

  select coalesce(array_agg(p.id order by p.joined_at), '{}') into v_eligible
    from public.players p where p.room_id = p_room_id and p.status = 'active';

  insert into public.rounds (room_id, session_number, round_number, question_id, game_type,
                             question_snapshot, answer_snapshot, started_at, deadline_at, eligible_player_ids)
  values (p_room_id, r.session_number, p_round_number, q.id, q.game_type,
          app_private.public_question(q),
          jsonb_build_object('numeric_target', k.numeric_target, 'accepted_answers', k.accepted_answers),
          clock_timestamp(),
          clock_timestamp() + make_interval(secs => (r.settings ->> 'answer_seconds')::int),
          v_eligible);

  update public.rooms set phase = 'ANSWERING', current_round_number = p_round_number where id = p_room_id;
  perform app_private.bump(p_room_id);
end;
$$;

-- Game rule module: الأقرب صح. All eligible players tied for the smallest
-- absolute distance score 1; everyone else (including no submission) scores 0.
create or replace function app_private.score_closest(p_round public.rounds)
returns void language sql security definer set search_path = '' as $$
  with eligible as (
    select unnest(p_round.eligible_player_ids) as player_id
  ), subs as (
    select s.player_id,
           abs(s.numeric_answer - (p_round.answer_snapshot ->> 'numeric_target')::numeric) as distance
      from public.submissions s
     where s.round_id = p_round.id
       and s.numeric_answer is not null
       and s.player_id = any (p_round.eligible_player_ids)
  ), best as (
    select min(distance) as d from subs
  )
  insert into public.round_scores (round_id, player_id, points, detail)
  select p_round.id, e.player_id,
         case when s.distance is not null and s.distance = (select d from best) then 1 else 0 end,
         jsonb_build_object('distance', s.distance, 'submitted', s.player_id is not null)
    from eligible e left join subs s using (player_id)
  on conflict (round_id, player_id) do nothing;
$$;

-- Finalises a round exactly once. Caller must hold lock_round(p_round_id).
create or replace function app_private.finalize_round(p_round_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare rd public.rounds;
begin
  select * into rd from public.rounds where id = p_round_id for update;
  if rd.state <> 'ANSWERING' then return false; end if;

  case rd.game_type
    when 'closest' then perform app_private.score_closest(rd);
    else perform app_private.fail('game_not_supported');
  end case;

  update public.rounds set state = 'REVEAL', revealed_at = clock_timestamp() where id = rd.id;
  update public.rooms set phase = 'REVEAL'
   where id = rd.room_id and phase = 'ANSWERING';
  perform app_private.bump(rd.room_id);
  return true;
end;
$$;

-- Lazy deadline reconciliation: closes the current round once the server
-- deadline (+ in-flight grace) has passed or everyone eligible has answered.
-- Runs on every snapshot read, so any connected client advances the game even
-- if the host is offline. Late submissions are rejected independently.
create or replace function app_private.reconcile_room(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  rd public.rounds;
  v_grace interval;
  v_submitted int;
begin
  select * into r from public.rooms where id = p_room_id;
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
-- Public API (RPC). Errors are raised as stable snake_case codes the client
-- maps to Arabic messages.
-- ---------------------------------------------------------------------------
create or replace function public.create_room(p_display_name text, p_avatar text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := app_private.require_uid();
  v_name text := app_private.validate_identity(p_display_name, p_avatar);
  v_room_id uuid;
  v_player_id uuid;
  v_code text;
begin
  if (select count(*) from public.players p
       where p.auth_user_id = v_uid and p.role = 'host' and p.joined_at > now() - interval '10 minutes') >= 5 then
    perform app_private.fail('rate_limited');
  end if;

  v_code := app_private.gen_room_code();
  insert into public.rooms (code) values (v_code) returning id into v_room_id;
  insert into public.players (room_id, auth_user_id, display_name, avatar, role)
  values (v_room_id, v_uid, v_name, p_avatar, 'host') returning id into v_player_id;
  update public.rooms set host_player_id = v_player_id where id = v_room_id;

  return jsonb_build_object('room_id', v_room_id, 'code', v_code, 'player_id', v_player_id);
end;
$$;

create or replace function public.join_room(p_code text, p_display_name text, p_avatar text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := app_private.require_uid();
  v_code text := upper(btrim(coalesce(p_code, '')));
  r public.rooms;
  p public.players;
  v_name text;
begin
  if (select count(*) from public.join_attempts a
       where a.auth_user_id = v_uid and a.attempted_at > now() - interval '1 minute') >= 20 then
    perform app_private.fail('rate_limited');
  end if;
  insert into public.join_attempts (auth_user_id) values (v_uid);

  select * into r from public.rooms where code = v_code;
  if r.id is null or r.phase = 'EXPIRED' or r.expires_at < now() then
    perform app_private.fail('room_not_found');
  end if;

  -- Same authenticated guest → same player, whatever name they type now.
  select * into p from public.players where room_id = r.id and auth_user_id = v_uid;
  if p.id is not null then
    if p.status = 'removed' then perform app_private.fail('removed_from_room'); end if;
    return jsonb_build_object('room_id', r.id, 'code', r.code, 'player_id', p.id, 'rejoined', true);
  end if;

  v_name := app_private.validate_identity(p_display_name, p_avatar);
  if r.phase = 'FINISHED' then perform app_private.fail('game_finished'); end if;
  if (select count(*) from public.players x where x.room_id = r.id and x.status = 'active') >= 20 then
    perform app_private.fail('room_full');
  end if;

  insert into public.players (room_id, auth_user_id, display_name, avatar)
  values (r.id, v_uid, v_name, p_avatar) returning * into p;
  perform app_private.bump(r.id);
  return jsonb_build_object('room_id', r.id, 'code', r.code, 'player_id', p.id, 'rejoined', false);
end;
$$;

create or replace function public.update_room_settings(
  p_room_id uuid, p_game_type text, p_rounds int, p_answer_seconds int)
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

  update public.rooms
     set game_type = p_game_type,
         settings = settings || jsonb_build_object('rounds', p_rounds, 'answer_seconds', p_answer_seconds)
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
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase not in ('LOBBY') then perform app_private.fail('invalid_phase'); end if;

  select coalesce(array_agg(id), '{}') into v_ids from (
    select q.id from public.questions q
      join public.private_answer_keys k on k.question_id = q.id
     where q.game_type = r.game_type and q.status = 'published'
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

create or replace function public.submit_answer(p_round_id uuid, p_answer text, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  rd public.rounds;
  r public.rooms;
  me public.players;
  s public.submissions;
  v_num numeric;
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
                                'answer', s.raw_answer, 'accepted_at', s.accepted_at);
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
    else perform app_private.fail('game_not_supported');
  end case;

  insert into public.submissions (round_id, player_id, idempotency_key, raw_answer, numeric_answer, normalized_answer)
  values (rd.id, me.id, p_idempotency_key, left(btrim(p_answer), 80), v_num, v_num::text)
  returning * into s;
  perform app_private.bump(rd.room_id);

  select count(*) into v_submitted from public.submissions x
   where x.round_id = rd.id and x.player_id = any (rd.eligible_player_ids);
  if coalesce((r.settings ->> 'early_lock')::boolean, true)
     and v_submitted >= cardinality(rd.eligible_player_ids) then
    perform app_private.finalize_round(rd.id);
  end if;

  return jsonb_build_object('status', 'confirmed', 'receipt_id', s.id,
                            'answer', s.raw_answer, 'accepted_at', s.accepted_at);
end;
$$;

create or replace function public.next_round(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase <> 'REVEAL' then perform app_private.fail('invalid_phase'); end if;

  if r.current_round_number < cardinality(r.question_ids) then
    perform app_private.start_round(p_room_id, r.current_round_number + 1);
  else
    update public.rooms set phase = 'FINISHED' where id = p_room_id;
    perform app_private.bump(p_room_id);
  end if;
end;
$$;

create or replace function public.play_again(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase <> 'FINISHED' then perform app_private.fail('invalid_phase'); end if;
  update public.rooms set phase = 'LOBBY', question_ids = '{}', current_round_number = 0 where id = p_room_id;
  perform app_private.bump(p_room_id);
end;
$$;

-- The only read API. Reconciles deadlines first, then returns the caller's view.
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
      'my_submission', case when v_my_sub.id is null then null else jsonb_build_object(
          'receipt_id', v_my_sub.id, 'answer', v_my_sub.raw_answer,
          'idempotency_key', v_my_sub.idempotency_key, 'accepted_at', v_my_sub.accepted_at) end);

    -- Answers and the key are only ever exposed after reveal — to everyone, host included.
    if rd.state = 'REVEAL' then
      v_round := v_round || jsonb_build_object(
        'reveal', jsonb_build_object(
          'numeric_target', rd.answer_snapshot -> 'numeric_target',
          'results', (
            select coalesce(jsonb_agg(jsonb_build_object(
                     'player_id', sc.player_id,
                     'answer', s.raw_answer,
                     'value', s.numeric_answer,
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

-- ---------------------------------------------------------------------------
-- Function privileges: only the public API is callable, and only when signed in
-- (anonymous guests are `authenticated`).
-- ---------------------------------------------------------------------------
revoke all on all functions in schema app_private from public, anon, authenticated;
grant execute on function app_private.is_room_member(uuid) to authenticated;

revoke all on function public.create_room(text, text) from public, anon;
revoke all on function public.join_room(text, text, text) from public, anon;
revoke all on function public.update_room_settings(uuid, text, int, int) from public, anon;
revoke all on function public.start_game(uuid) from public, anon;
revoke all on function public.submit_answer(uuid, text, uuid) from public, anon;
revoke all on function public.next_round(uuid) from public, anon;
revoke all on function public.play_again(uuid) from public, anon;
revoke all on function public.get_room_snapshot(text) from public, anon;

grant execute on function public.create_room(text, text) to authenticated;
grant execute on function public.join_room(text, text, text) to authenticated;
grant execute on function public.update_room_settings(uuid, text, int, int) to authenticated;
grant execute on function public.start_game(uuid) to authenticated;
grant execute on function public.submit_answer(uuid, text, uuid) to authenticated;
grant execute on function public.next_round(uuid) to authenticated;
grant execute on function public.play_again(uuid) to authenticated;
grant execute on function public.get_room_snapshot(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: members get a notification when their room's state_version changes.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.rooms;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Game types
-- ---------------------------------------------------------------------------
insert into public.game_types (id, name_ar, input_type, is_enabled) values
  ('closest',       'الأقرب صح',     'number', true),
  ('unique_answer', 'المتكرر غلط',   'text',   false),
  ('majority',      'الأغلبية تكسب', 'choice', false);
