-- فكّة E02/E03 (#106, #107): admin-only catalog editor. Rollout stays off.
-- Admins can read the whole catalog with ownership counts and change an existing SKU's name, price,
-- availability and order. They cannot create, delete or re-slot a SKU: the artwork lives in the app,
-- so a new frame ships with code. A price change bumps `version` through the existing trigger, which
-- is what rejects stale quotes. Retiring (active = false) hides the item from the shop but every
-- owner keeps it, can still equip it and still sees it in مقتنياتي (list_catalog already does this).
-- Works whether or not the shop switch is on, so prices can be prepared before launch.

create function public.admin_list_catalog()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'sku', c.sku, 'slot', c.slot, 'name', c.name, 'tier', c.tier, 'price', c.price,
      'version', c.version, 'active', c.active, 'sort_order', c.sort_order, 'updated_at', c.updated_at,
      'owners', (select count(*) from public.wallet_inventory i where i.sku = c.sku),
      'equipped', (select count(*) from public.wallet_equipped e where e.sku = c.sku))
      order by c.sort_order, c.sku) from public.catalog_items c), '[]'::jsonb);
end;
$$;

create function public.admin_update_catalog_item(
  p_sku text, p_name text, p_price bigint, p_active boolean, p_sort_order integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item public.catalog_items;
  nm text := trim(coalesce(p_name, ''));
begin
  perform app_private.require_admin();
  if p_sku is null or p_active is null or p_sort_order is null then perform app_private.fail('invalid_request'); end if;
  if length(nm) < 1 or length(nm) > 60 then perform app_private.fail('invalid_name'); end if;
  if p_price is null or p_price < 1 or p_price > 100000 then perform app_private.fail('invalid_price'); end if;
  if p_sort_order < 0 or p_sort_order > 1000 then perform app_private.fail('invalid_request'); end if;
  -- Catalog row lock first, same as purchase_item's order (wallet -> catalog), so an edit waits
  -- for in-flight purchases and a later purchase sees the new version.
  select * into item from public.catalog_items where sku = p_sku for update;
  if not found then perform app_private.fail('not_found'); end if;
  update public.catalog_items
     set name = nm, price = p_price, active = p_active, sort_order = p_sort_order
   where sku = p_sku
   returning * into item;
  perform app_private.audit('catalog.update', p_sku, jsonb_build_object(
    'price', item.price, 'version', item.version, 'active', item.active, 'name', item.name, 'sort_order', item.sort_order));
  return jsonb_build_object('sku', item.sku, 'price', item.price, 'version', item.version, 'active', item.active);
end;
$$;

revoke all on function public.admin_list_catalog(), public.admin_update_catalog_item(text, text, bigint, boolean, integer) from public, anon;
grant execute on function public.admin_list_catalog(), public.admin_update_catalog_item(text, text, bigint, boolean, integer) to authenticated;
