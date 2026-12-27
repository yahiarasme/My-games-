-- فكّة: ألقاب في الكشك بعد الإطارات. A title is a short animated badge under the player's name.
--  * Same wallet, ledger, ownership and equip rules as frames; price 50 (docs/economy/rules.md "Title").
--  * New slot 'title'. One equipped item per slot, so a player wears one frame and one title.
--  * Room snapshots share only the equipped title's SKU (its badge look) and name, the same way they share the frame.
-- Rollout switches are untouched: titles follow the shop switch like frames.

do $slot$
declare c record;
begin
  for c in select conrelid::regclass as t, conname from pg_constraint
            where contype = 'c' and conrelid in ('public.catalog_items'::regclass, 'public.wallet_equipped'::regclass)
              and pg_get_constraintdef(oid) like '%slot%' loop
    execute format('alter table %s drop constraint %I', c.t, c.conname);
  end loop;
end;
$slot$;
alter table public.catalog_items add constraint catalog_items_slot_check check (slot in ('frame', 'title'));
alter table public.wallet_equipped add constraint wallet_equipped_slot_check check (slot in ('frame', 'title'));

insert into public.catalog_items (sku, slot, name, tier, price, sort_order) values
  ('title-mewalaaha', 'title', 'مولّعها', 'standard', 50, 7),
  ('title-mahadesh', 'title', 'محدش قدّي', 'standard', 50, 8),
  ('title-aksab', 'title', 'جاي أكسب', 'standard', 50, 9),
  ('title-basha', 'title', 'الباشا', 'standard', 50, 10),
  ('title-rayes', 'title', 'الريّس', 'standard', 50, 11),
  ('title-prince', 'title', 'برنس الليلة', 'standard', 50, 12),
  ('title-lasaa', 'title', 'دماغه لاسعة', 'standard', 50, 13),
  ('title-ghaltan', 'title', 'غلطان بثقة', 'standard', 50, 14),
  ('title-hazz', 'title', 'بكسب بالحظ', 'standard', 50, 15);

-- Owner snapshot: now also says which title is worn.
create or replace function public.list_catalog()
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
    'equipped', jsonb_build_object(
      'frame', (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'frame'),
      'title', (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'title')));
end;
$$;

-- Equip or remove in either slot. p_sku null removes that slot's item and keeps ownership.
create or replace function public.equip_item(p_slot text, p_sku text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := app_private.require_shop(); r record;
begin
  if p_slot is null or p_slot not in ('frame', 'title') then perform app_private.fail('invalid_request'); end if;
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
  for r in select distinct pl.room_id from public.players pl where pl.auth_user_id = uid and pl.status = 'active' loop
    perform app_private.bump(r.room_id);
  end loop;
  return jsonb_build_object('equipped', jsonb_build_object(
    'frame', (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'frame'),
    'title', (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'title')));
end;
$$;

-- Room snapshot: players also carry `title`, the equipped title's SKU and name (null when none or shop off).
do $patch$
declare
  original text := pg_get_functiondef('public.get_room_snapshot(text)'::regprocedure);
  needle text := $n$(select e.sku from public.wallet_equipped e where e.profile_id = p.auth_user_id and e.slot = 'frame') end) order by p.joined_at), '[]')$n$;
  replacement text := $r$(select e.sku from public.wallet_equipped e where e.profile_id = p.auth_user_id and e.slot = 'frame') end,
           'title', case when exists (select 1 from app_private.shop_rollout where enabled) then
             (select jsonb_build_object('sku', c.sku, 'name', c.name) from public.wallet_equipped e join public.catalog_items c on c.sku = e.sku
               where e.profile_id = p.auth_user_id and e.slot = 'title') end) order by p.joined_at), '[]')$r$;
begin
  if cardinality(string_to_array(original, needle)) <> 2 then raise exception 'Unexpected snapshot players list'; end if;
  execute replace(original, needle, replacement);
end;
$patch$;
