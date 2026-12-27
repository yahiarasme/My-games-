-- فكّة D06 (#113): opt-in rewarded ads, direct (20) and doubling a match receipt.
-- Spec: docs/economy/contracts.md "Ads". Rollout stays off: begin_ad raises ads_disabled until the
-- database operator picks a provider and sets app_private.ad_rollout.enabled.
--
-- An attempt reserves one of the five shared daily slots, then either becomes used exactly once
-- (with its ledger credit) or is released exactly once. The day is the Cairo day of the reservation.

create table app_private.ad_rollout (
  singleton     boolean primary key default true check (singleton),
  enabled       boolean not null default false,
  -- 'test' is the simulated ad used before a real provider account exists.
  provider      text check (provider ~ '^[a-z0-9][a-z0-9-]{0,31}$'),
  -- callback: only a server-verified provider proof credits. client: the player's browser reports
  -- completion, so the quota is the only protection against a forged report.
  confirm       text not null default 'callback' check (confirm in ('callback', 'client')),
  min_watch     interval not null default '5 seconds' check (min_watch >= interval '0'),
  lifetime      interval not null default '10 minutes' check (lifetime between interval '1 minute' and interval '1 hour'),
  check (not enabled or provider is not null)
);
insert into app_private.ad_rollout default values;
alter table app_private.ad_rollout enable row level security;

create table app_private.ad_attempts (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references public.wallets(profile_id),
  placement      text not null check (placement in ('direct', 'double')),
  -- No foreign key: the ledger's own truncate guard must stay the error callers see. begin_ad checks
  -- the receipt and the credit's parent_receipt is a real reference.
  target_receipt uuid,
  amount         bigint not null check (amount > 0),
  provider       text not null,
  confirm        text not null check (confirm in ('callback', 'client')),
  policy_version text not null default 'fakka-v1',
  day            date not null,
  started_at     timestamptz not null default clock_timestamp(),
  claimable_at   timestamptz not null,
  expires_at     timestamptz not null,
  status         text not null default 'reserved' check (status in ('reserved', 'credited', 'canceled', 'expired')),
  finished_at    timestamptz,
  foreign key (profile_id, day) references public.wallet_daily_usage(profile_id, day),
  check ((placement = 'double') = (target_receipt is not null)),
  check ((status = 'reserved') = (finished_at is null))
);
alter table app_private.ad_attempts enable row level security;
-- One live direct attempt per profile and one live attempt per doubled receipt.
create unique index ad_attempts_live_direct on app_private.ad_attempts(profile_id)
  where status = 'reserved' and placement = 'direct';
create unique index ad_attempts_live_double on app_private.ad_attempts(target_receipt)
  where status = 'reserved' and placement = 'double';
create index ad_attempts_owner on app_private.ad_attempts(profile_id, started_at desc);

-- Every accepted provider event, once. 'late' proofs arrived after the slot was released: kept for
-- reconciliation, never credited.
create table app_private.ad_proofs (
  provider    text not null,
  event_id    text not null check (length(event_id) between 1 and 200),
  attempt_id  uuid not null references app_private.ad_attempts(id),
  outcome     text not null check (outcome in ('credited', 'duplicate', 'late')),
  received_at timestamptz not null default clock_timestamp(),
  primary key (provider, event_id)
);
alter table app_private.ad_proofs enable row level security;
revoke all on app_private.ad_rollout, app_private.ad_attempts, app_private.ad_proofs from public, anon, authenticated;

-- Caller holds the wallet lock. Locks the attempt day's usage row before the attempt itself.
create function app_private.release_ad(p_attempt uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare a app_private.ad_attempts;
begin
  select * into strict a from app_private.ad_attempts where id = p_attempt;
  perform 1 from public.wallet_daily_usage where profile_id = a.profile_id and day = a.day for update;
  update app_private.ad_attempts set status = p_status, finished_at = clock_timestamp()
    where id = p_attempt and status = 'reserved';
  if found then
    update public.wallet_daily_usage set ads_reserved = ads_reserved - 1, updated_at = clock_timestamp()
      where profile_id = a.profile_id and day = a.day;
  end if;
end;
$$;

create function app_private.ad_json(a app_private.ad_attempts)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'attempt_id', a.id, 'placement', a.placement, 'receipt_id', a.target_receipt, 'amount', a.amount,
    'provider', a.provider, 'confirm', a.confirm,
    'status', case when a.status = 'reserved' and a.expires_at <= clock_timestamp() then 'expired' else a.status end,
    'expires_at', a.expires_at,
    'balance', coalesce((select w.balance from public.wallets w where w.profile_id = a.profile_id), 0))
$$;

-- What the client may offer right now. Reading changes nothing.
create function public.get_ads()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := app_private.require_uid(); at timestamptz := clock_timestamp(); used integer;
  today date := app_private.cairo_day(at);
begin
  if not exists (select 1 from app_private.ad_rollout where enabled) then return jsonb_build_object('enabled', false); end if;
  -- An expired reservation no longer counts, even before begin_ad releases it.
  select coalesce((select u.ads_used from public.wallet_daily_usage u where u.profile_id = uid and u.day = today), 0)
       + (select count(*) from app_private.ad_attempts a
           where a.profile_id = uid and a.day = today and a.status = 'reserved' and a.expires_at > at)
    into used;
  return jsonb_build_object('enabled', true, 'amount', 20, 'limit', 5, 'remaining', greatest(5 - used, 0),
    'open', coalesce((select jsonb_agg(app_private.ad_json(a) order by a.started_at)
      from app_private.ad_attempts a where a.profile_id = uid and a.status = 'reserved' and a.expires_at > at), '[]'::jsonb));
end;
$$;

-- Reserves a slot. Asking again for the same offer returns the same live attempt.
create function public.begin_ad(p_placement text, p_receipt uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_uid();
  cfg app_private.ad_rollout;
  a app_private.ad_attempts;
  target public.wallet_ledger;
  stale uuid;
  started timestamptz;
  today date;
  pay bigint := 20;
begin
  select * into cfg from app_private.ad_rollout where enabled;
  if not found then perform app_private.fail('ads_disabled'); end if;
  if p_placement is null or p_placement not in ('direct', 'double') or (p_placement = 'double') <> (p_receipt is not null) then
    perform app_private.fail('invalid_request');
  end if;
  if not exists (select 1 from public.player_profiles where id = uid) then perform app_private.fail('invalid_request'); end if;

  insert into public.wallets(profile_id) values (uid) on conflict do nothing;
  perform 1 from public.wallets where profile_id = uid for update;
  -- Clock and day are read after the lock, so waiting across midnight uses the new day.
  started := clock_timestamp();
  today := app_private.cairo_day(started);
  for stale in select id from app_private.ad_attempts
    where profile_id = uid and status = 'reserved' and expires_at <= started order by day, id loop
    perform app_private.release_ad(stale, 'expired');
  end loop;

  if p_placement = 'double' then
    select * into target from public.wallet_ledger where receipt_id = p_receipt and profile_id = uid and kind = 'match';
    if not found or target.doubleable <= 0 then perform app_private.fail('invalid_request'); end if;
    if exists (select 1 from public.wallet_ledger where parent_receipt = p_receipt) then perform app_private.fail('already_doubled'); end if;
    pay := target.doubleable;
  end if;

  select * into a from app_private.ad_attempts
    where profile_id = uid and status = 'reserved' and placement = p_placement
      and target_receipt is not distinct from p_receipt;
  if found then return app_private.ad_json(a); end if;

  insert into public.wallet_daily_usage(profile_id, day) values (uid, today) on conflict do nothing;
  update public.wallet_daily_usage set ads_reserved = ads_reserved + 1, updated_at = started
    where profile_id = uid and day = today and ads_used + ads_reserved < 5;
  if not found then perform app_private.fail('ad_limit'); end if;
  insert into app_private.ad_attempts(profile_id, placement, target_receipt, amount, provider, confirm, day,
                                      started_at, claimable_at, expires_at)
    values (uid, p_placement, p_receipt, pay, cfg.provider, cfg.confirm, today,
            started, started + cfg.min_watch, started + cfg.lifetime)
    returning * into a;
  return app_private.ad_json(a);
end;
$$;

-- The one place an ad pays. Called by confirm_ad, or by a provider adapter AFTER it verified the
-- provider's signature. Never granted to clients. Works while rollout is off, so an ad that was
-- already watched is still honoured.
create function app_private.settle_ad(p_provider text, p_event_id text, p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a app_private.ad_attempts;
  proof app_private.ad_proofs;
begin
  select * into a from app_private.ad_attempts where id = p_attempt;
  if not found or a.provider is distinct from p_provider or p_event_id is null then perform app_private.fail('invalid_request'); end if;
  perform 1 from public.wallets where profile_id = a.profile_id for update;
  perform 1 from public.wallet_daily_usage where profile_id = a.profile_id and day = a.day for update;
  select * into strict a from app_private.ad_attempts where id = p_attempt for update;

  -- The insert waits for a concurrent use of the same event under another wallet.
  insert into app_private.ad_proofs(provider, event_id, attempt_id, outcome)
    values (p_provider, p_event_id, p_attempt,
      case when a.status = 'credited' then 'duplicate'
           when a.status = 'reserved' and a.expires_at > clock_timestamp() then 'credited' else 'late' end)
    on conflict do nothing returning * into proof;
  if not found then
    select * into strict proof from app_private.ad_proofs where provider = p_provider and event_id = p_event_id;
    if proof.attempt_id <> p_attempt then perform app_private.fail('request_conflict'); end if;
    return app_private.ad_json(a);
  end if;

  if proof.outcome = 'late' then
    if a.status = 'reserved' then perform app_private.release_ad(a.id, 'expired'); end if;
  elsif proof.outcome = 'credited' then
    update public.wallet_daily_usage
      set ads_reserved = ads_reserved - 1, ads_used = ads_used + 1, updated_at = clock_timestamp()
      where profile_id = a.profile_id and day = a.day;
    perform app_private.post_ledger_entry(a.profile_id, 'ad', a.id::text, a.amount,
      jsonb_build_object(a.placement, a.amount), 0, a.policy_version, a.started_at, a.day,
      p_parent => a.target_receipt);
    update app_private.ad_attempts set status = 'credited', finished_at = clock_timestamp() where id = a.id;
  end if;
  select * into strict a from app_private.ad_attempts where id = p_attempt;
  return app_private.ad_json(a);
end;
$$;

create function app_private.own_ad(p_attempt uuid)
returns app_private.ad_attempts language plpgsql stable security definer set search_path = '' as $$
declare a app_private.ad_attempts; uid uuid := app_private.require_uid();
begin
  select * into a from app_private.ad_attempts where id = p_attempt and profile_id = uid;
  if not found then perform app_private.fail('invalid_request'); end if;
  return a;
end;
$$;

create function public.get_ad_attempt(p_attempt uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select app_private.ad_json(app_private.own_ad(p_attempt))
$$;

-- Browser-reported completion. Refused for attempts that need a provider callback.
create function public.confirm_ad(p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a app_private.ad_attempts := app_private.own_ad(p_attempt);
begin
  if a.confirm <> 'client' then perform app_private.fail('ad_unverified'); end if;
  if a.status = 'reserved' and clock_timestamp() < a.claimable_at then perform app_private.fail('ad_unverified'); end if;
  return app_private.settle_ad(a.provider, a.id::text, a.id);
end;
$$;

-- Closed early, no fill or failed to load: gives the slot back. Never touches a finished attempt.
create function public.cancel_ad(p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a app_private.ad_attempts := app_private.own_ad(p_attempt);
begin
  perform 1 from public.wallets where profile_id = a.profile_id for update;
  perform app_private.release_ad(a.id, 'canceled');
  return app_private.ad_json(app_private.own_ad(p_attempt));
end;
$$;

-- Rows returned are mismatches: counters must equal the attempts, and every credit has one entry.
create function app_private.reconcile_ads()
returns table(profile_id uuid, problem text) language sql stable security definer set search_path = '' as $$
  select u.profile_id, 'ad_counters' from public.wallet_daily_usage u
    cross join lateral (select count(*) filter (where a.status = 'credited') as used,
                               count(*) filter (where a.status = 'reserved') as live
                          from app_private.ad_attempts a where a.profile_id = u.profile_id and a.day = u.day) t
    where u.ads_used <> t.used or u.ads_reserved <> t.live
  union all
  select a.profile_id, 'ad_credit' from app_private.ad_attempts a
    left join public.wallet_ledger l on l.profile_id = a.profile_id and l.kind = 'ad' and l.key = a.id::text
    where (a.status = 'credited') is distinct from (l.seq is not null) or l.delta <> a.amount;
$$;

-- get_match_reward (48) plus whether the receipt was already doubled.
alter function public.get_match_reward(uuid) set schema app_private;
alter function app_private.get_match_reward(uuid) rename to match_reward_receipt;
revoke all on function app_private.match_reward_receipt(uuid) from public, anon, authenticated;
create function public.get_match_reward(p_room_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when r ->> 'state' = 'settled' then r || jsonb_build_object('doubled',
      exists (select 1 from public.wallet_ledger l where l.parent_receipt = (r ->> 'receipt_id')::uuid)) else r end
    from (select app_private.match_reward_receipt(p_room_id) r) x
$$;

revoke all on function app_private.release_ad(uuid, text), app_private.ad_json(app_private.ad_attempts),
  app_private.settle_ad(text, text, uuid), app_private.own_ad(uuid), app_private.reconcile_ads()
  from public, anon, authenticated;
revoke all on function public.get_ads(), public.begin_ad(text, uuid), public.get_ad_attempt(uuid),
  public.confirm_ad(uuid), public.cancel_ad(uuid), public.get_match_reward(uuid) from public, anon;
grant execute on function public.get_ads(), public.begin_ad(text, uuid), public.get_ad_attempt(uuid),
  public.confirm_ad(uuid), public.cancel_ad(uuid), public.get_match_reward(uuid) to authenticated;
