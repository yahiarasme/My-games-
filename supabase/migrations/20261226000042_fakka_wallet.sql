-- فكّة A03 (#82): private wallet and append-only ledger.
-- Spec: docs/economy/contracts.md "Wallet and ledger invariants". Rollout stays off:
-- nothing here posts an entry. #85 (grants), #86 (results), #102 (purchases) and #113 (ads)
-- will call app_private.post_ledger_entry; no client RPC writes.

create table public.wallets (
  profile_id uuid primary key references public.player_profiles(id),
  balance    bigint not null default 0 check (balance >= 0),
  last_seq   bigint not null default 0 check (last_seq >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wallet_ledger (
  profile_id     uuid   not null references public.wallets(profile_id),
  seq            bigint not null check (seq > 0),
  receipt_id     uuid   not null default gen_random_uuid() unique,
  kind           text   not null check (kind in ('match', 'ad', 'purchase', 'correction')),
  key            text   not null check (length(key) between 1 and 200),
  delta          bigint not null check (delta <> 0),
  components     jsonb  not null default '{}'::jsonb check (jsonb_typeof(components) = 'object'),
  doubleable     bigint not null default 0 check (doubleable >= 0),
  parent_receipt uuid   unique,
  policy_version text,
  sku            text,
  price          bigint check (price is null or price >= 0),
  request_hash   text,
  event_at       timestamptz not null default now(),
  day            date,
  posted_at      timestamptz not null default clock_timestamp(),
  balance_after  bigint not null check (balance_after >= 0),
  primary key (profile_id, seq),
  unique (profile_id, receipt_id),
  foreign key (profile_id, parent_receipt) references public.wallet_ledger(profile_id, receipt_id),
  check (parent_receipt is null or (kind = 'ad' and delta > 0)),
  unique (profile_id, kind, key)
);

alter table public.wallets enable row level security;
alter table public.wallet_ledger enable row level security;
-- No client privileges at all: the owner reads only through get_wallet.
revoke all on public.wallets, public.wallet_ledger from public, anon, authenticated;

-- The ledger trigger is the only code that assigns seq / balance_after or touches the wallet,
-- so the invariants hold for every insert path, not only for post_ledger_entry.
create or replace function app_private.wallet_ledger_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare w public.wallets;
begin
  insert into public.wallets(profile_id) values (new.profile_id) on conflict do nothing;
  select * into w from public.wallets where profile_id = new.profile_id for update;
  if w.balance + new.delta < 0 then perform app_private.fail('insufficient_balance'); end if;
  new.seq := w.last_seq + 1;
  new.balance_after := w.balance + new.delta;
  new.posted_at := clock_timestamp();
  if new.parent_receipt is not null and not exists (
    select 1 from public.wallet_ledger l where l.profile_id = new.profile_id
      and l.receipt_id = new.parent_receipt and l.kind = 'match' and l.doubleable = new.delta
  ) then perform app_private.fail('invalid_request'); end if;
  return new;
end;
$$;
create trigger wallet_ledger_before_insert before insert on public.wallet_ledger
  for each row execute function app_private.wallet_ledger_before_insert();

-- A skipped ON CONFLICT row must never advance the wallet.
create function app_private.wallet_ledger_posted()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.wallets set balance = new.balance_after, last_seq = new.seq, updated_at = now()
    where profile_id = new.profile_id;
  return new;
end;
$$;
create trigger wallet_ledger_posted after insert on public.wallet_ledger
  for each row execute function app_private.wallet_ledger_posted();

create or replace function app_private.wallet_ledger_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'wallet_ledger_immutable' using errcode = 'P0001';
end;
$$;
create trigger wallet_ledger_no_change before update or delete on public.wallet_ledger
  for each row execute function app_private.wallet_ledger_immutable();
create trigger wallet_ledger_no_truncate before truncate on public.wallet_ledger
  for each statement execute function app_private.wallet_ledger_immutable();

-- A wallet row may only change through a ledger insert (same transaction, trigger depth 2).
create or replace function app_private.wallet_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or tg_op = 'TRUNCATE' then
    raise exception 'wallet_immutable' using errcode = 'P0001';
  elsif tg_op = 'UPDATE' and pg_trigger_depth() < 2 then
    raise exception 'wallet_immutable' using errcode = 'P0001';
  elsif tg_op = 'INSERT' and (new.balance <> 0 or new.last_seq <> 0) then
    raise exception 'wallet_nonzero_start' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger wallet_guard_row before insert or update or delete on public.wallets
  for each row execute function app_private.wallet_guard();
create trigger wallet_guard_truncate before truncate on public.wallets
  for each statement execute function app_private.wallet_guard();

-- Internal poster. Idempotent per (profile, kind, key) and bound to its inputs: the same key with
-- the same request_hash returns the original receipt, any other reuse fails. Callers hold the
-- wallet lock order from the contract (this function takes the wallet lock first via the trigger).
create or replace function app_private.post_ledger_entry(
  p_profile uuid, p_kind text, p_key text, p_delta bigint,
  p_components jsonb default '{}'::jsonb, p_doubleable bigint default 0,
  p_policy_version text default null, p_event_at timestamptz default null, p_day date default null,
  p_sku text default null, p_price bigint default null,
  p_parent uuid default null, p_request_hash text default null)
returns public.wallet_ledger language plpgsql security definer set search_path = '' as $$
declare e public.wallet_ledger;
begin
  insert into public.wallets(profile_id) values (p_profile) on conflict do nothing;
  perform 1 from public.wallets where profile_id = p_profile for update;
  select * into e from public.wallet_ledger where profile_id = p_profile and kind = p_kind and key = p_key;
  if found then
    if e.delta = p_delta and e.request_hash is not distinct from p_request_hash then return e; end if;
    perform app_private.fail('request_conflict');
  end if;
  insert into public.wallet_ledger(profile_id, kind, key, delta, components, doubleable, parent_receipt,
                                   policy_version, sku, price, request_hash, event_at, day)
  values (p_profile, p_kind, p_key, p_delta, coalesce(p_components, '{}'::jsonb), coalesce(p_doubleable, 0), p_parent,
          p_policy_version, p_sku, p_price, p_request_hash, coalesce(p_event_at, now()), p_day)
  returning * into e;
  return e;
end;
$$;

-- Reconciliation: rows returned are mismatches (empty = consistent). Wallet balance must equal
-- the sum of deltas, last_seq the entry count, and every running sum its balance_after.
create or replace function app_private.reconcile_wallets()
returns table(profile_id uuid, problem text) language sql stable security definer set search_path = '' as $$
  select w.profile_id, 'wallet_total'
    from public.wallets w
    left join (select l.profile_id, sum(l.delta) s, count(*) c, max(l.seq) m
                 from public.wallet_ledger l group by l.profile_id) t on t.profile_id = w.profile_id
   where w.balance <> coalesce(t.s, 0) or w.last_seq <> coalesce(t.m, 0) or coalesce(t.c, 0) <> coalesce(t.m, 0)
  union all
  select r.profile_id, 'running_balance'
    from (select l.profile_id, l.balance_after,
                 sum(l.delta) over (partition by l.profile_id order by l.seq) as running
            from public.wallet_ledger l) r
   where r.running <> r.balance_after;
$$;

-- Owner snapshot: balance plus a newest-first keyset page (exclusive cursor = last seq seen).
-- One statement, so balance and page share a snapshot. A missing wallet reads as zero / empty
-- and nothing is created by reading.
create or replace function public.get_wallet(p_cursor bigint default null, p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_uid();
  lim integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  res jsonb;
begin
  if p_cursor is not null and p_cursor < 1 then perform app_private.fail('invalid_request'); end if;
  with page as (
    select l.* from public.wallet_ledger l
     where l.profile_id = uid and (p_cursor is null or l.seq < p_cursor)
     order by l.seq desc limit lim + 1
  ), shown as (select * from page order by seq desc limit lim)
  select jsonb_build_object(
    'balance', coalesce((select w.balance from public.wallets w where w.profile_id = uid), 0),
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
        'receipt_id', s.receipt_id, 'seq', s.seq, 'kind', s.kind, 'delta', s.delta,
        'components', s.components, 'doubleable', s.doubleable,
        'doubled', exists (select 1 from public.wallet_ledger d where d.parent_receipt = s.receipt_id),
        'balance_after', s.balance_after, 'policy_version', s.policy_version, 'sku', s.sku,
        'price', s.price, 'event_at', s.event_at, 'day', s.day, 'posted_at', s.posted_at)
        order by s.seq desc) from shown s), '[]'::jsonb),
    'next_cursor', case when (select count(*) from page) > lim then (select min(seq) from shown) end)
  into res;
  return res;
end;
$$;

revoke all on function app_private.wallet_ledger_posted(), app_private.wallet_ledger_before_insert(), app_private.wallet_ledger_immutable(),
  app_private.wallet_guard(), app_private.reconcile_wallets(),
  app_private.post_ledger_entry(uuid, text, text, bigint, jsonb, bigint, text, timestamptz, date, text, bigint, uuid, text)
  from public, anon, authenticated;
revoke all on function public.get_wallet(bigint, integer) from public, anon;
grant execute on function public.get_wallet(bigint, integer) to authenticated;
