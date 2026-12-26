-- A06. #86 supplies one immutable, eligible row per result, including settled
-- rows. Fail closed until then. No trigger on the game transaction or backfill.
create view app_private.eligible_match_rewards as
  select player_id as profile_id, room_id, session_number, completed_at, rank,
         null::text as policy_version, null::uuid as interval_id
  from public.player_match_results where false;

create table app_private.match_reward_decisions (
  profile_id uuid not null references public.wallets(profile_id),
  room_id uuid not null,
  session_number integer not null check (session_number > 0),
  completed_at timestamptz not null check (isfinite(completed_at)),
  rank bigint not null check (rank > 0),
  policy_version text not null,
  interval_id uuid not null,
  day date not null,
  base integer not null check (base >= 0),
  victory integer not null check (victory >= 0),
  welcome integer not null check (welcome >= 0),
  doubleable integer not null check (doubleable = base + victory),
  total integer not null check (total = doubleable + welcome),
  ledger_seq bigint,
  decided_at timestamptz not null default clock_timestamp(),
  primary key (profile_id, room_id, session_number),
  foreign key (profile_id, day) references public.wallet_daily_usage(profile_id, day),
  unique (profile_id, ledger_seq),
  check ((total > 0) = (ledger_seq is not null))
);
alter table app_private.match_reward_decisions enable row level security;
create unique index match_welcome_once on app_private.match_reward_decisions(profile_id)
  where welcome > 0;
-- Also protect against other internal writers using the generic poster.
create unique index wallet_match_welcome_once on public.wallet_ledger(profile_id)
  where kind = 'match' and (components->>'welcome')::numeric > 0;
create trigger match_decisions_immutable before update or delete or truncate
  on app_private.match_reward_decisions for each statement
  execute function app_private.wallet_ledger_immutable();

create view app_private.pending_match_rewards as
  select e.* from app_private.eligible_match_rewards e
  where not exists (
    select from app_private.match_reward_decisions d
    where (d.profile_id, d.room_id, d.session_number) =
          (e.profile_id, e.room_id, e.session_number)
  );

revoke all on app_private.eligible_match_rewards, app_private.pending_match_rewards,
  app_private.match_reward_decisions from public, anon, authenticated;

-- One call per transaction. The returned key identifies the event actually
-- settled. If older work won priority, commit and revisit the requested key.
create function app_private.settle_match_reward(p_profile uuid, p_room uuid, p_session integer)
returns app_private.match_reward_decisions
language plpgsql security definer set search_path = '' as $$
declare
  requested app_private.eligible_match_rewards;
  event app_private.pending_match_rewards;
  decision app_private.match_reward_decisions;
  wallet public.wallets;
  usage_row public.wallet_daily_usage;
  bucket date;
  reward record;
  entry public.wallet_ledger;
  source_key text;
begin
  select * into requested from app_private.eligible_match_rewards
    where profile_id = p_profile and room_id = p_room and session_number = p_session;
  if not found then perform app_private.fail('invalid_request'); end if;

  insert into public.wallets(profile_id) values (p_profile) on conflict do nothing;
  select * into strict wallet from public.wallets where profile_id = p_profile for update;

  select * into decision from app_private.match_reward_decisions
    where profile_id = p_profile and room_id = p_room and session_number = p_session;
  if found then
    if (decision.completed_at, decision.rank, decision.policy_version, decision.interval_id)
       is distinct from
       (requested.completed_at, requested.rank, requested.policy_version, requested.interval_id)
    then perform app_private.fail('request_conflict'); end if;
    return decision;
  end if;

  -- Stop if the wallet no longer agrees with the append-only ledger head.
  select * into entry from public.wallet_ledger where profile_id = p_profile
    order by seq desc limit 1;
  if (wallet.last_seq, wallet.balance) is distinct from
     (coalesce(entry.seq, 0), coalesce(entry.balance_after, 0)) then
    perform app_private.fail('wallet_inconsistent');
  end if;

  bucket := app_private.cairo_day(requested.completed_at);
  select * into strict event from app_private.pending_match_rewards
    where profile_id = p_profile
      and completed_at >= app_private.cairo_day_start(bucket)
      and completed_at < app_private.cairo_day_start(bucket + 1)
    order by completed_at, room_id, session_number limit 1;
  if event.policy_version is distinct from 'fakka-v1' or event.interval_id is null then
    perform app_private.fail('invalid_request');
  end if;

  insert into public.wallet_daily_usage(profile_id, day) values (p_profile, bucket)
    on conflict do nothing;
  select * into strict usage_row from public.wallet_daily_usage
    where profile_id = p_profile and day = bucket for update;

  source_key := event.room_id::text || ':' || event.session_number::text;
  -- Never adopt a stray posting, even if its delta happens to match.
  if exists (select from public.wallet_ledger where profile_id = p_profile
             and kind = 'match' and key = source_key) then
    perform app_private.fail('request_conflict');
  end if;
  select * into strict reward from app_private.calc_match_reward(
    usage_row.games_used, usage_row.wins_used, event.rank = 1,
    not exists (select from app_private.match_reward_decisions
                where profile_id = p_profile and welcome > 0));

  update public.wallet_daily_usage
    set games_used = games_used + reward.game_slot_consumed::integer,
        wins_used = wins_used + reward.win_slot_consumed::integer,
        updated_at = clock_timestamp()
    where profile_id = p_profile and day = bucket;

  insert into app_private.match_reward_decisions(
    profile_id, room_id, session_number, completed_at, rank, policy_version, interval_id,
    day, base, victory, welcome, doubleable, total, ledger_seq)
  values (p_profile, event.room_id, event.session_number, event.completed_at, event.rank,
    event.policy_version, event.interval_id, bucket, reward.base, reward.victory,
    reward.welcome, reward.doubleable, reward.total,
    case when reward.total > 0 then wallet.last_seq + 1 end)
  returning * into decision;

  if reward.total > 0 then
    entry := app_private.post_ledger_entry(
      p_profile, 'match', source_key, reward.total,
      jsonb_build_object('base', reward.base, 'win', reward.victory, 'welcome', reward.welcome),
      reward.doubleable, event.policy_version, event.completed_at, bucket);
    if entry.seq is distinct from decision.ledger_seq then
      perform app_private.fail('request_conflict');
    end if;
  end if;
  return decision;
end;
$$;
revoke all on function app_private.settle_match_reward(uuid, uuid, integer)
  from public, anon, authenticated;
