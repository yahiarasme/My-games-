-- Free kiosk claims use inventory receipts. No credit, debit or change to ledger invariants.
alter table public.wallet_inventory add column admin_receipt jsonb;

CREATE OR REPLACE FUNCTION public.get_wallet(p_cursor bigint DEFAULT NULL::bigint, p_limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'unlimited', app_private.is_admin(),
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
$function$;

CREATE OR REPLACE FUNCTION public.list_catalog()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid := app_private.require_shop();
  unlimited boolean := app_private.is_admin();
begin
  return jsonb_build_object(
    'unlimited', unlimited,
    'balance', coalesce((select w.balance from public.wallets w where w.profile_id = uid), 0),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'sku', c.sku, 'slot', c.slot, 'name', c.name, 'tier', c.tier, 'price', case when unlimited then 0 else c.price end,
        'version', case when unlimited then -c.version else c.version end,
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
$function$;

CREATE OR REPLACE FUNCTION public.purchase_item(p_sku text, p_version integer, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := app_private.require_shop();
  hash text;
  prior public.wallet_ledger;
  item public.catalog_items;
  w public.wallets;
  e public.wallet_ledger;
  replay boolean;
  free_receipt jsonb;
  unlimited boolean;
begin
  if p_sku is null or p_version is null or p_request_id is null or p_version = 0 then perform app_private.fail('invalid_request'); end if;
  hash := p_sku || ':' || p_version;
  insert into public.wallets(profile_id) values (uid) on conflict do nothing;
  select * into w from public.wallets where profile_id = uid for update;

  select admin_receipt into free_receipt from public.wallet_inventory
    where profile_id = uid and request_id = p_request_id;
  if free_receipt is not null then
    if free_receipt ->> 'request_hash' is distinct from hash then perform app_private.fail('request_conflict'); end if;
    return jsonb_build_object('replayed', true, 'sku', p_sku, 'receipt', free_receipt, 'balance', w.balance);
  end if;

  select * into prior from public.wallet_ledger where profile_id = uid and kind = 'purchase' and key = p_request_id::text;
  replay := found;
  if replay then
    if prior.request_hash is distinct from hash then perform app_private.fail('request_conflict'); end if;
    e := prior;
  else
    select * into item from public.catalog_items where sku = p_sku for share;
    if not found or not item.active then perform app_private.fail('item_unavailable'); end if;
    -- Signed quotes prevent a stale free confirmation from spending real funds after demotion.
    unlimited := app_private.is_admin();
    if p_version <> (case when unlimited then -item.version else item.version end) then perform app_private.fail('price_changed'); end if;
    if exists (select 1 from public.wallet_inventory where profile_id = uid and sku = p_sku) then perform app_private.fail('already_owned'); end if;
    if unlimited then
      free_receipt := jsonb_build_object('receipt_id', gen_random_uuid(), 'seq', null, 'delta', 0, 'price', 0,
        'balance_after', w.balance, 'posted_at', clock_timestamp(), 'request_hash', hash);
      insert into public.wallet_inventory(profile_id, sku, request_id, admin_receipt)
        values (uid, p_sku, p_request_id, free_receipt);
      return jsonb_build_object('replayed', false, 'sku', p_sku, 'receipt', free_receipt, 'balance', w.balance);
    end if;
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
$function$;
