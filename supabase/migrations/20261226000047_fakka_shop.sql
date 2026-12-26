-- فكّة A08/A09/A11 (#102, #103, #104): catalog, permanent purchases and equip.
-- Spec: docs/economy/contracts.md "Static frame purchase" and "Access and verification".
-- Rollout stays off: every client RPC raises shop_disabled until the database operator sets
-- app_private.shop_rollout.enabled. Purchases debit through the existing ledger (migration 42).

create table app_private.shop_rollout (
  singleton boolean primary key default true check (singleton),
  enabled   boolean not null default false
);
insert into app_private.shop_rollout default values;
alter table app_private.shop_rollout enable row level security;
revoke all on app_private.shop_rollout from public, anon, authenticated;

create function app_private.require_shop()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := app_private.require_uid();
begin
  if not exists (select 1 from app_private.shop_rollout where enabled) then perform app_private.fail('shop_disabled'); end if;
  return uid;
end;
$$;

-- Catalog. A price change bumps the version, which is what invalidates an old quote.
create table public.catalog_items (
  sku        text primary key check (sku ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  slot       text not null check (slot in ('frame')),
  name       text not null check (length(name) between 1 and 60),
  tier       text not null check (tier in ('standard', 'premium')),
  price      bigint not null check (price > 0),
  version    integer not null default 1 check (version >= 1),
  active     boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.catalog_items enable row level security;
revoke all on public.catalog_items from public, anon, authenticated;

create function app_private.catalog_bump_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.price is distinct from old.price then new.version := old.version + 1; end if;
  if new.sku <> old.sku or new.slot <> old.slot then raise exception 'catalog_identity_immutable' using errcode = 'P0001'; end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger catalog_items_version before update on public.catalog_items
  for each row execute function app_private.catalog_bump_version();
create function app_private.catalog_no_delete()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'catalog_no_delete' using errcode = 'P0001';
end;
$$;
create trigger catalog_items_no_delete before delete or truncate on public.catalog_items
  for each statement execute function app_private.catalog_no_delete();

-- Approved launch frames: IDs are final, standard 75, premium 200 (docs/economy/rules.md).
insert into public.catalog_items (sku, slot, name, tier, price, sort_order) values
  ('frame-tea',     'frame', 'إطار الشاي',    'standard', 75, 1),
  ('frame-nile',    'frame', 'إطار النيل',    'standard', 75, 2),
  ('frame-falafel', 'frame', 'إطار الطعمية',  'standard', 75, 3),
  ('frame-lantern', 'frame', 'إطار الفانوس',  'standard', 75, 4),
  ('frame-sun',     'frame', 'إطار الشمس',    'premium', 200, 5),
  ('frame-spark',   'frame', 'إطار الشرارة',  'premium', 200, 6);

-- Permanent ownership: one row per profile and SKU, never removed.
create table public.wallet_inventory (
  profile_id  uuid not null references public.player_profiles(id),
  sku         text not null references public.catalog_items(sku),
  request_id  uuid not null,
  acquired_at timestamptz not null default now(),
  primary key (profile_id, sku),
  unique (profile_id, request_id)
);
-- At most one equipped item per slot, and only an owned one.
create table public.wallet_equipped (
  profile_id uuid not null references public.player_profiles(id),
  slot       text not null check (slot in ('frame')),
  sku        text not null,
  updated_at timestamptz not null default now(),
  primary key (profile_id, slot),
  foreign key (profile_id, sku) references public.wallet_inventory(profile_id, sku)
);
alter table public.wallet_inventory enable row level security;
alter table public.wallet_equipped enable row level security;
revoke all on public.wallet_inventory, public.wallet_equipped from public, anon, authenticated;

create function app_private.inventory_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'inventory_immutable' using errcode = 'P0001';
end;
$$;
create trigger wallet_inventory_no_change before update or delete on public.wallet_inventory
  for each row execute function app_private.inventory_immutable();
create trigger wallet_inventory_no_truncate before truncate on public.wallet_inventory
  for each statement execute function app_private.inventory_immutable();

-- Owner snapshot in one statement: balance, active catalog with ownership, and equipped items.
create function public.list_catalog()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := app_private.require_shop();
begin
  return jsonb_build_object(
    'balance', coalesce((select w.balance from public.wallets w where w.profile_id = uid), 0),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'sku', c.sku, 'slot', c.slot, 'name', c.name, 'tier', c.tier, 'price', c.price, 'version', c.version,
        'owned', i.sku is not null,
        'equipped', e.sku is not null) order by c.sort_order, c.sku)
      from public.catalog_items c
      left join public.wallet_inventory i on i.profile_id = uid and i.sku = c.sku
      left join public.wallet_equipped e on e.profile_id = uid and e.slot = c.slot and e.sku = c.sku
      where c.active or i.sku is not null), '[]'::jsonb),
    'equipped', jsonb_build_object('frame',
      (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'frame')));
end;
$$;

-- Permanent purchase. Lock order: wallet -> catalog row -> inventory -> ledger append.
-- Retrying an uncertain outcome with the same request id and payload returns the original receipt,
-- even after a price change. Any other reuse of the id fails.
create function public.purchase_item(p_sku text, p_version integer, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_shop();
  hash text;
  prior public.wallet_ledger;
  item public.catalog_items;
  w public.wallets;
  e public.wallet_ledger;
  replay boolean;
begin
  if p_sku is null or p_version is null or p_request_id is null or p_version < 1 then perform app_private.fail('invalid_request'); end if;
  hash := p_sku || ':' || p_version;
  insert into public.wallets(profile_id) values (uid) on conflict do nothing;
  select * into w from public.wallets where profile_id = uid for update;

  select * into prior from public.wallet_ledger where profile_id = uid and kind = 'purchase' and key = p_request_id::text;
  replay := found;
  if replay then
    if prior.request_hash is distinct from hash then perform app_private.fail('request_conflict'); end if;
    e := prior;
  else
    select * into item from public.catalog_items where sku = p_sku for share;
    if not found or not item.active then perform app_private.fail('item_unavailable'); end if;
    if item.version <> p_version then perform app_private.fail('price_changed'); end if;
    if exists (select 1 from public.wallet_inventory where profile_id = uid and sku = p_sku) then perform app_private.fail('already_owned'); end if;
    if w.balance < item.price then perform app_private.fail('insufficient_balance'); end if;
    insert into public.wallet_inventory(profile_id, sku, request_id) values (uid, p_sku, p_request_id);
    e := app_private.post_ledger_entry(uid, 'purchase', p_request_id::text, -item.price,
           jsonb_build_object('sku', item.sku), 0, 'catalog-v' || item.version, null, null,
           item.sku, item.price, null, hash);
  end if;
  return jsonb_build_object(
    'replayed', replay,
    'sku', e.sku,
    'receipt', jsonb_build_object('receipt_id', e.receipt_id, 'seq', e.seq, 'delta', e.delta, 'price', e.price,
                                  'balance_after', e.balance_after, 'posted_at', e.posted_at),
    'balance', (select balance from public.wallets where profile_id = uid));
end;
$$;

-- Equip or remove. p_sku null removes the frame and keeps ownership. One item per slot.
create function public.equip_item(p_slot text, p_sku text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := app_private.require_shop();
begin
  if p_slot is distinct from 'frame' then perform app_private.fail('invalid_request'); end if;
  insert into public.wallets(profile_id) values (uid) on conflict do nothing;
  perform 1 from public.wallets where profile_id = uid for update;
  if p_sku is null then
    delete from public.wallet_equipped where profile_id = uid and slot = p_slot;
  else
    if not exists (select 1 from public.wallet_inventory where profile_id = uid and sku = p_sku)
       or not exists (select 1 from public.catalog_items where sku = p_sku and slot = p_slot) then
      perform app_private.fail('not_owned');
    end if;
    insert into public.wallet_equipped(profile_id, slot, sku) values (uid, p_slot, p_sku)
      on conflict (profile_id, slot) do update set sku = excluded.sku, updated_at = now();
  end if;
  return jsonb_build_object('equipped', jsonb_build_object('frame',
    (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'frame')));
end;
$$;

-- Reconciliation: rows are problems (empty = consistent). Purchases and ownership must match 1:1,
-- amounts must equal the catalog price recorded on the receipt, equipped items must be owned.
create function app_private.reconcile_inventory()
returns table(profile_id uuid, problem text) language sql stable security definer set search_path = '' as $$
  select l.profile_id, 'purchase_without_ownership' from public.wallet_ledger l
    where l.kind = 'purchase' and not exists (select 1 from public.wallet_inventory i
      where i.profile_id = l.profile_id and i.sku = l.sku and i.request_id::text = l.key)
  union all
  select i.profile_id, 'ownership_without_purchase' from public.wallet_inventory i
    where not exists (select 1 from public.wallet_ledger l
      where l.profile_id = i.profile_id and l.kind = 'purchase' and l.key = i.request_id::text and l.sku = i.sku)
  union all
  select l.profile_id, 'amount_mismatch' from public.wallet_ledger l
    where l.kind = 'purchase' and l.delta <> -l.price
  union all
  select e.profile_id, 'equipped_not_owned' from public.wallet_equipped e
    where not exists (select 1 from public.wallet_inventory i where i.profile_id = e.profile_id and i.sku = e.sku)
$$;

revoke all on function app_private.require_shop(), app_private.catalog_bump_version(), app_private.catalog_no_delete(),
  app_private.inventory_immutable(), app_private.reconcile_inventory() from public, anon, authenticated;
revoke all on function public.list_catalog(), public.purchase_item(text, integer, uuid), public.equip_item(text, text) from public, anon;
grant execute on function public.list_catalog(), public.purchase_item(text, integer, uuid), public.equip_item(text, text) to authenticated;
