-- A05. A closed interval is represented by a null cutoff. Every opening gets
-- a fresh server time and UUID. Pausing dispatch does not change earning terms.
create table app_private.match_rollout (
  singleton boolean primary key default true check (singleton),
  earning boolean not null default false,
  dispatch boolean not null default false,
  starts_at timestamptz,
  interval_id uuid,
  check (earning = (starts_at is not null) and earning = (interval_id is not null))
);
insert into app_private.match_rollout default values;

create function app_private.rotate_match_interval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.earning and not old.earning then
    new.starts_at := clock_timestamp();
    new.interval_id := gen_random_uuid();
  elsif new.earning then
    new.starts_at := old.starts_at;
    new.interval_id := old.interval_id;
  else
    new.starts_at := null;
    new.interval_id := null;
  end if;
  return new;
end;
$$;
create trigger rotate_match_interval before update on app_private.match_rollout
for each row execute function app_private.rotate_match_interval();

-- Freeze the roster before removal can rewrite eligible_player_ids. A bot
-- disqualifies the whole session even if it never submits. Older rounds stay
-- unknown. Each replay starts with fresh rounds.
alter table public.rounds add column had_bot boolean;
create function app_private.freeze_round_bots() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.had_bot := exists (
    select from public.players p where p.room_id = new.room_id
      and p.is_bot and p.status = 'active'
  );
  return new;
end;
$$;
create trigger freeze_round_bots before insert on public.rounds
  for each row execute function app_private.freeze_round_bots();
revoke all on function app_private.freeze_round_bots() from public, anon, authenticated;

-- Private extension of the immutable result. No room, membership or wallet FK.
-- Null evidence means unresolved, never a positive inference from the rank.
create table app_private.match_participation (
  profile_id uuid not null,
  room_id uuid not null,
  session_number integer not null,
  completed_at timestamptz not null,
  rank bigint not null,
  policy_version text not null,
  interval_id uuid not null,
  bot_free boolean,
  human boolean,
  submitted boolean,
  primary key (profile_id, room_id, session_number)
);
create index match_participation_order on app_private.match_participation
  (profile_id, completed_at, room_id, session_number) where bot_free and human and submitted;
create trigger participation_immutable before update or delete or truncate
  on app_private.match_participation for each statement
  execute function app_private.wallet_ledger_immutable();
alter table app_private.match_participation enable row level security;
alter table app_private.match_rollout enable row level security;
revoke all on app_private.match_participation, app_private.match_rollout
  from public, anon, authenticated;

-- Only inserts that actually won migration 18's ON CONFLICT take this path.
-- The accepted submission survives later changes to eligible_player_ids.
create function app_private.freeze_match_participation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rollout app_private.match_rollout;
begin
  select * into rollout from app_private.match_rollout where earning;
  if not found then return null; end if;

  insert into app_private.match_participation (
    profile_id, room_id, session_number, completed_at, rank, policy_version, interval_id, bot_free, human, submitted)
  select f.player_id, f.room_id, f.session_number, f.completed_at, f.rank,
         'fakka-v1', rollout.interval_id,
         (select bool_and(r.had_bot is false) from public.rounds r
          where r.room_id = f.room_id and r.session_number = f.session_number)
           and not exists (select from public.players b where b.room_id = f.room_id
                           and b.is_bot and b.status = 'active'),
         not p.is_bot,
         case when p.id is not null then exists (
           select from public.rounds r
           join public.submissions s on s.round_id = r.id and s.player_id = p.id
           where r.room_id = f.room_id and r.session_number = f.session_number
         ) end
  from finished_results f
  join public.rooms g on g.id = f.room_id and g.phase = 'FINISHED'
    and g.session_number = f.session_number and g.game_type = f.game_type
  left join public.players p on p.room_id = f.room_id
    and p.auth_user_id = f.player_id and p.status = 'active'
  where f.completed_at >= rollout.starts_at;
  return null;
end;
$$;
create trigger freeze_match_participation after insert on public.player_match_results
  referencing new table as finished_results
  for each statement execute function app_private.freeze_match_participation();
revoke all on function app_private.freeze_match_participation(),
  app_private.rotate_match_interval() from public, anon, authenticated;

create or replace view app_private.eligible_match_rewards as
  select profile_id, room_id, session_number, completed_at, rank, policy_version, interval_id
  from app_private.match_participation where bot_free and human and submitted;

-- Top-level CALL only. Transaction control requires SECURITY INVOKER without
-- a procedure SET clause. Only the database operator can run this worker.
create procedure app_private.deliver_match_rewards()
language plpgsql security invoker as $$
declare
  event record;
  decision app_private.match_reward_decisions;
  failure text;
  oldest timestamptz;
begin
  if not exists (select from app_private.match_rollout where dispatch) then return; end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'match_worker_requires_read_committed';
  end if;
  if exists (select from app_private.match_participation where bot_free is null or human is null or submitted is null)
    then raise warning 'Fakka: unresolved match evidence'; end if;
  select min(completed_at) into oldest from app_private.pending_match_rewards;
  if oldest < clock_timestamp() - interval '5 minutes' then
    raise warning 'Fakka: oldest pending completion %', oldest;
  end if;

  -- The first transaction boundary materializes this read-only cursor.
  -- No claims to expire. A crash or a different returned key leaves work for the next scan.
  for event in select * from app_private.pending_match_rewards
               order by completed_at, room_id, session_number, profile_id
  loop
    for attempt in 1..4 loop
      if not exists (select from app_private.match_rollout where dispatch) then return; end if;
      failure := null;
      begin
        set local lock_timeout = '2s';
        select * into strict decision from app_private.settle_match_reward(
          event.profile_id, event.room_id, event.session_number);
      exception when others then
        failure := sqlstate;
      end;
      if failure is null then
        commit and chain;
        if (decision.profile_id, decision.room_id, decision.session_number)
           <> (event.profile_id, event.room_id, event.session_number) then
          raise notice 'Fakka: older decision committed, revisit requested result next scan';
        end if;
        exit;
      end if;
      rollback and chain;
      if failure in ('40001','40P01') and attempt < 4 then
        perform pg_sleep(random() * 0.05 * (1 << (attempt - 1)));
        commit and chain;
        continue;
      end if;
      if failure = '23505' and exists (
        select from app_private.match_reward_decisions d
        where (d.profile_id,d.room_id,d.session_number,d.completed_at,d.rank,d.policy_version,d.interval_id)
            = (event.profile_id,event.room_id,event.session_number,event.completed_at,event.rank,
               event.policy_version,event.interval_id)
      ) then exit; end if;
      raise warning 'Fakka: pending room %, session %, profile %, SQLSTATE %, attempts %',
        event.room_id, event.session_number, event.profile_id, failure, attempt;
      exit;
    end loop;
  end loop;
end;
$$;
revoke all on procedure app_private.deliver_match_rewards() from public, anon, authenticated;

do $$
begin
  if exists (select from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('fakka-match-delivery', '* * * * *', 'call app_private.deliver_match_rewards()');
  end if;
end;
$$;
