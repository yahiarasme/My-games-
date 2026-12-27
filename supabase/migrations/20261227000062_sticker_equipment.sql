-- Reaction sticker equipment: every player wears exactly THREE stickers, in ordered slots 1..3.
--  * Free stickers (pro, laugh, doubt) are permanent for everybody and are NOT catalog items: no row, no price,
--    no ledger entry. Premium stickers are the existing slot 'reaction' catalog items (migrations 060/061),
--    bought with purchase_item exactly like frames and titles, and owned forever in wallet_inventory.
--  * Sticker id = the stored reaction kind ('pro', 'chicken', ...). Premium sku = 'reaction-' || kind.
--  * Equipment is stored sparsely: public.sticker_equipped only holds slots that differ from the defaults
--    (slot 1 pro, slot 2 laugh, slot 3 doubt). A player with no rows wears the defaults, so existing and new
--    players, guests and Google accounts, need no initialisation and no write. Restoring a slot's default deletes its row.
--  * replace_sticker is the only writer. It locks the wallet row (the lock every purchase and equip already takes),
--    compares the caller's `expected` sticker with the live one, and validates ownership and uniqueness before writing.
--  * Buying never equips. Selling a sticker off (active = false) never removes it from owners or their equipment.
--  * set_answer_reaction and room snapshots are untouched: this migration adds the data and API only.
-- Everything follows the shop switch (require_shop), like the rest of الكشك.

create table public.sticker_equipped (
  profile_id uuid not null references public.player_profiles(id),
  slot       smallint not null check (slot between 1 and 3),
  kind       text not null check (kind ~ '^[a-z]{2,24}$'),
  updated_at timestamptz not null default now(),
  primary key (profile_id, slot),
  unique (profile_id, kind)
);
alter table public.sticker_equipped enable row level security;
revoke all on public.sticker_equipped from public, anon, authenticated;

-- The three free stickers, in default slot order.
create function app_private.free_stickers()
returns jsonb language sql immutable set search_path = '' as $$
  select '[{"slot":1,"kind":"pro","name":"حرام عليك"},{"slot":2,"kind":"laugh","name":"عفارم عليك"},{"slot":3,"kind":"doubt","name":"أحلى فتي"}]'::jsonb
$$;

-- Does the player own this sticker? Free ones always; premium ones through permanent inventory.
create function app_private.owns_sticker(p_uid uuid, p_kind text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements(app_private.free_stickers()) f where f ->> 'kind' = p_kind)
      or exists (select 1 from public.wallet_inventory i join public.catalog_items c on c.sku = i.sku
                  where i.profile_id = p_uid and c.slot = 'reaction' and i.sku = 'reaction-' || p_kind)
$$;

-- The three equipped stickers in slot order: stored rows over the defaults.
create function app_private.sticker_equipment(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_agg(jsonb_build_object(
           'slot', f.slot, 'kind', coalesce(e.kind, f.kind), 'free', c.sku is null,
           'sku', c.sku, 'name', coalesce(c.name, d.name)) order by f.slot)
    from (select (x ->> 'slot')::smallint as slot, x ->> 'kind' as kind from jsonb_array_elements(app_private.free_stickers()) x) f
    left join public.sticker_equipped e on e.profile_id = p_uid and e.slot = f.slot
    left join public.catalog_items c on c.slot = 'reaction' and c.sku = 'reaction-' || coalesce(e.kind, f.kind)
    left join (select x ->> 'kind' as kind, x ->> 'name' as name from jsonb_array_elements(app_private.free_stickers()) x) d
           on d.kind = coalesce(e.kind, f.kind)
$$;

create function public.get_stickers()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_shop();
  unlimited boolean := app_private.is_admin();
  eq jsonb := app_private.sticker_equipment(uid);
begin
  return jsonb_build_object(
    'slots', 3,
    'equipped', eq,
    'owned', (
      select jsonb_agg(o order by ord) from (
        select (f ->> 'slot')::int - 10 as ord, jsonb_build_object('kind', f ->> 'kind', 'sku', null, 'name', f ->> 'name', 'free', true, 'active', true,
                 'equipped_slot', (select (q ->> 'slot')::int from jsonb_array_elements(eq) q where q ->> 'kind' = f ->> 'kind')) as o
          from jsonb_array_elements(app_private.free_stickers()) f
        union all
        select 1 + c.sort_order, jsonb_build_object('kind', substr(c.sku, 10), 'sku', c.sku, 'name', c.name, 'free', false, 'active', c.active,
                 'equipped_slot', (select (q ->> 'slot')::int from jsonb_array_elements(eq) q where q ->> 'kind' = substr(c.sku, 10)))
          from public.catalog_items c join public.wallet_inventory i on i.sku = c.sku and i.profile_id = uid
         where c.slot = 'reaction') s),
    'available', coalesce((
      select jsonb_agg(jsonb_build_object('kind', substr(c.sku, 10), 'sku', c.sku, 'name', c.name, 'tier', c.tier,
               'price', case when unlimited then 0 else c.price end,
               'version', case when unlimited then -c.version else c.version end) order by c.sort_order, c.sku)
        from public.catalog_items c
       where c.slot = 'reaction' and c.active
         and not exists (select 1 from public.wallet_inventory i where i.profile_id = uid and i.sku = c.sku)), '[]'::jsonb));
end;
$$;

-- Replace the sticker in one slot. p_expected is the kind the caller believes is in that slot now.
--  invalid_request  null arguments or an unknown kind shape
--  invalid_slot     slot outside 1..3
--  not_owned        the sticker is not free and not owned (also: non-sticker SKUs never qualify)
--  equipment_changed the slot holds something else than p_expected (a stale selection): nothing is written
--  duplicate_sticker the sticker already sits in another slot
-- Repeating a call that already took effect (slot already holds p_kind) succeeds without writing.
create function public.replace_sticker(p_slot integer, p_kind text, p_expected text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_shop();
  cur jsonb;
  cur_kind text;
  dflt text;
begin
  if p_slot is null or p_kind is null or p_expected is null or p_kind !~ '^[a-z]{2,24}$' then perform app_private.fail('invalid_request'); end if;
  if p_slot not between 1 and 3 then perform app_private.fail('invalid_slot'); end if;
  insert into public.wallets(profile_id) values (uid) on conflict do nothing;
  perform 1 from public.wallets where profile_id = uid for update;

  cur := app_private.sticker_equipment(uid);
  cur_kind := (select q ->> 'kind' from jsonb_array_elements(cur) q where (q ->> 'slot')::int = p_slot);
  if cur_kind = p_kind then return jsonb_build_object('equipped', cur, 'changed', false); end if;
  if cur_kind is distinct from p_expected then perform app_private.fail('equipment_changed'); end if;
  if not app_private.owns_sticker(uid, p_kind) then perform app_private.fail('not_owned'); end if;
  if exists (select 1 from jsonb_array_elements(cur) q where q ->> 'kind' = p_kind) then perform app_private.fail('duplicate_sticker'); end if;

  dflt := (select f ->> 'kind' from jsonb_array_elements(app_private.free_stickers()) f where (f ->> 'slot')::int = p_slot);
  if p_kind = dflt then
    delete from public.sticker_equipped where profile_id = uid and slot = p_slot;
  else
    insert into public.sticker_equipped(profile_id, slot, kind) values (uid, p_slot, p_kind)
      on conflict (profile_id, slot) do update set kind = excluded.kind, updated_at = now();
  end if;
  return jsonb_build_object('equipped', app_private.sticker_equipment(uid), 'changed', true);
end;
$$;

-- Reconciliation: rows are problems (empty = consistent). Stored rows must be owned and must not duplicate a default
-- that is still worn.
create function app_private.reconcile_stickers()
returns table(profile_id uuid, problem text) language sql stable security definer set search_path = '' as $$
  select e.profile_id, 'sticker_not_owned' from public.sticker_equipped e
    where not app_private.owns_sticker(e.profile_id, e.kind)
  union all
  select p.id, 'sticker_not_three' from public.player_profiles p
    where jsonb_array_length(app_private.sticker_equipment(p.id)) <> 3
       or (select count(distinct q ->> 'kind') from jsonb_array_elements(app_private.sticker_equipment(p.id)) q) <> 3
$$;

-- Admin catalog: sticker rows also report how many players wear each premium sticker in each of the three slots.
-- `equipped` stays the total. Counts only, never identities.
create or replace function public.admin_list_catalog()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'sku', c.sku, 'slot', c.slot, 'name', c.name, 'tier', c.tier, 'price', c.price,
      'version', c.version, 'active', c.active, 'sort_order', c.sort_order, 'updated_at', c.updated_at,
      'owners', (select count(*) from public.wallet_inventory i where i.sku = c.sku),
      'equipped', case when c.slot = 'reaction'
                    then (select count(*) from public.sticker_equipped s where 'reaction-' || s.kind = c.sku)
                    else (select count(*) from public.wallet_equipped e where e.sku = c.sku) end,
      'equipped_slots', case when c.slot = 'reaction' then jsonb_build_object(
          '1', (select count(*) from public.sticker_equipped s where s.slot = 1 and 'reaction-' || s.kind = c.sku),
          '2', (select count(*) from public.sticker_equipped s where s.slot = 2 and 'reaction-' || s.kind = c.sku),
          '3', (select count(*) from public.sticker_equipped s where s.slot = 3 and 'reaction-' || s.kind = c.sku)) end)
      order by c.sort_order, c.sku) from public.catalog_items c), '[]'::jsonb);
end;
$$;

revoke all on function app_private.free_stickers(), app_private.owns_sticker(uuid, text), app_private.sticker_equipment(uuid),
  app_private.reconcile_stickers() from public, anon, authenticated;
revoke all on function public.get_stickers(), public.replace_sticker(integer, text, text) from public, anon;
grant execute on function public.get_stickers(), public.replace_sticker(integer, text, text) to authenticated;
