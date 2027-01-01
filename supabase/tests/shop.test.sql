-- فكّة A08/A09/A11 (#102, #103, #104): catalog, purchase, equip, permissions. Run with scripts/test-db.sh.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
reset role;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;
create or replace function tests.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false); $$;
create or replace function tests.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
declare v_msg text;
begin
  begin execute p_sql;
  exception when others then
    v_msg := sqlerrm;
    if v_msg not like p_code || '%' then raise exception 'FAIL: expected "%" from [%], got "%"', p_code, p_sql, v_msg; end if;
    return;
  end;
  raise exception 'FAIL: expected "%" but [%] succeeded', p_code, p_sql;
end; $$;
create or replace function tests.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'FAIL: %', p_label; end if;
  raise notice 'ok - %', p_label;
end; $$;
grant execute on all functions in schema tests to anon, authenticated;
set client_min_messages = notice;

\set ua '''aaaaaaaa-0000-0000-0000-0000000000a1'''
\set ub '''bbbbbbbb-0000-0000-0000-0000000000b1'''
\set r1 '''11111111-0000-0000-0000-000000000001'''
\set r2 '''11111111-0000-0000-0000-000000000002'''
\set r3 '''11111111-0000-0000-0000-000000000003'''
\set r4 '''11111111-0000-0000-0000-000000000004'''
insert into public.player_profiles(id, display_name, avatar) values (:ua, 'أ', '🦊'), (:ub, 'ب', '🐼');

-- Rollout is off by default -------------------------------------------------------------------
select tests.ok(not (select enabled from app_private.shop_rollout), 'shop rollout defaults to off');
set role authenticated;
select tests.login(:ua);
select tests.expect_error($$select public.list_catalog()$$, 'shop_disabled');
select tests.expect_error($$select public.purchase_item('frame-tea', 1, '11111111-0000-0000-0000-000000000001')$$, 'shop_disabled');
select tests.expect_error($$select public.equip_item('frame', null)$$, 'shop_disabled');
reset role;
update app_private.shop_rollout set enabled = true;

-- Catalog ------------------------------------------------------------------------------------
select tests.ok((select count(*) filter (where slot = 'frame') = 6 and count(*) filter (where slot = 'frame' and price = 75) = 4 and count(*) filter (where slot = 'frame' and price = 200) = 2
                      and count(*) filter (where slot = 'title') = 11 and count(*) filter (where slot = 'title' and price = 50 and active) = 7
                      and count(*) filter (where slot = 'reaction' and price = 100) = 6 from public.catalog_items),
                'six approved frames (four at 75, two at 200) and seven titles on sale at 50, four retired');
select tests.ok((select array_agg(sku order by sort_order) = array['frame-tea','frame-nile','frame-falafel','frame-lantern','frame-sun','frame-spark'] from public.catalog_items where slot = 'frame'), 'catalog ids preserved');
select tests.ok((select name = 'إطار الفرح' and price = 200 and version = 1 from public.catalog_items where sku = 'frame-spark'), 'the wedding frame has its new name and old quote');
set role authenticated;
select tests.login(null);
select tests.expect_error($$select public.list_catalog()$$, 'not_authenticated');
select tests.login(:ua);
select tests.ok((public.list_catalog() ->> 'balance')::int = 0 and jsonb_array_length(public.list_catalog() -> 'items') = 28
                and public.list_catalog() -> 'equipped' -> 'frame' = 'null'::jsonb, 'new player: zero balance, twenty-eight items on sale, nothing equipped');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.list_catalog() -> 'items') i where (i ->> 'owned')::boolean), 'nothing owned at start');
reset role;
select tests.ok(not exists (select 1 from public.wallets where profile_id = :ua), 'reading the catalog creates no wallet');

-- Insufficient funds leave no trace ----------------------------------------------------------
select app_private.post_ledger_entry(:ua, 'ad', 'seed', 70) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select tests.expect_error($$select public.purchase_item('frame-tea', 1, '11111111-0000-0000-0000-000000000001')$$, 'insufficient_balance');
reset role;
select tests.ok((select balance = 70 and last_seq = 1 from public.wallets where profile_id = :ua)
                and not exists (select 1 from public.wallet_inventory where profile_id = :ua), 'failed purchase: no debit, no ownership');

-- Successful purchase, receipt, replay --------------------------------------------------------
select app_private.post_ledger_entry(:ua, 'ad', 'seed2', 10) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select public.purchase_item('frame-tea', 1, :r1) as res \gset
select tests.ok((:'res'::jsonb ->> 'balance')::int = 5 and not (:'res'::jsonb ->> 'replayed')::boolean
                and (:'res'::jsonb -> 'receipt' ->> 'delta')::int = -75, 'purchase: 80 - 75 = 5, receipt delta -75');
select public.purchase_item('frame-tea', 1, :r1) as res2 \gset
select tests.ok((:'res2'::jsonb ->> 'replayed')::boolean and (:'res2'::jsonb -> 'receipt' ->> 'receipt_id') = (:'res'::jsonb -> 'receipt' ->> 'receipt_id')
                and (:'res2'::jsonb ->> 'balance')::int = 5, 'same request id returns the original receipt, no second debit');
select tests.expect_error($$select public.purchase_item('frame-tea', 1, '11111111-0000-0000-0000-000000000002')$$, 'already_owned');
select tests.expect_error($$select public.purchase_item('frame-nile', 1, '11111111-0000-0000-0000-000000000001')$$, 'request_conflict');
select tests.expect_error($$select public.purchase_item('frame-nile', 2, '11111111-0000-0000-0000-000000000001')$$, 'request_conflict');
reset role;
select tests.ok((select count(*) = 1 from public.wallet_inventory where profile_id = :ua)
                and (select balance = 5 from public.wallets where profile_id = :ua), 'duplicate taps and reused ids changed nothing');

-- Validation ----------------------------------------------------------------------------------
set role authenticated;
select tests.login(:ua);
select tests.expect_error($$select public.purchase_item('nope', 1, '11111111-0000-0000-0000-000000000003')$$, 'item_unavailable');
select tests.expect_error($$select public.purchase_item(null, 1, '11111111-0000-0000-0000-000000000003')$$, 'invalid_request');
select tests.expect_error($$select public.purchase_item('frame-nile', 0, '11111111-0000-0000-0000-000000000003')$$, 'invalid_request');
select tests.expect_error($$select public.purchase_item('frame-nile', 1, null)$$, 'invalid_request');
reset role;

-- Repricing and unavailability ---------------------------------------------------------------
select app_private.post_ledger_entry(:ua, 'ad', 'seed3', 300) is not null as x \gset
update public.catalog_items set price = 80 where sku = 'frame-nile';
select tests.ok((select version = 2 from public.catalog_items where sku = 'frame-nile'), 'a price change bumps the version');
set role authenticated;
select tests.login(:ua);
select tests.expect_error($$select public.purchase_item('frame-nile', 1, '11111111-0000-0000-0000-000000000003')$$, 'price_changed');
select tests.ok((select (i ->> 'price')::int = 80 and (i ->> 'version')::int = 2 from jsonb_array_elements(public.list_catalog() -> 'items') i where i ->> 'sku' = 'frame-nile'), 'catalog shows the new quote');
select public.purchase_item('frame-nile', 2, :r3) as res3 \gset
select tests.ok((:'res3'::jsonb ->> 'balance')::int = 225, 'fresh consent at the new price debits 80');
-- Replay after a later price change still returns the original (price 80, version 2).
reset role;
update public.catalog_items set price = 90 where sku = 'frame-nile';
set role authenticated;
select tests.login(:ua);
select tests.ok((public.purchase_item('frame-nile', 2, :r3) ->> 'replayed')::boolean, 'replay after repricing returns the original receipt');
reset role;
update public.catalog_items set active = false where sku = 'frame-sun';
set role authenticated;
select tests.login(:ua);
select tests.expect_error($$select public.purchase_item('frame-sun', 1, '11111111-0000-0000-0000-000000000004')$$, 'item_unavailable');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.list_catalog() -> 'items') i where i ->> 'sku' = 'frame-sun'), 'inactive unowned items are hidden');
reset role;
update public.catalog_items set active = true where sku = 'frame-sun';

-- Equip, switch, remove ------------------------------------------------------------------------
set role authenticated;
select tests.login(:ua);
select tests.expect_error($$select public.equip_item('entrance', 'entrance-tuktuk')$$, 'not_owned');
select tests.expect_error($$select public.equip_item('frame', 'frame-lantern')$$, 'not_owned');
select tests.expect_error($$select public.equip_item('hat', 'frame-tea')$$, 'invalid_request');
select tests.expect_error($$select public.equip_item('title', 'frame-tea')$$, 'not_owned');
select tests.expect_error($$select public.equip_item('frame', 'nope')$$, 'not_owned');
select tests.ok(public.equip_item('frame', 'frame-tea') -> 'equipped' ->> 'frame' = 'frame-tea', 'equip an owned frame');
select tests.ok(public.equip_item('frame', 'frame-nile') -> 'equipped' ->> 'frame' = 'frame-nile', 'switch replaces the single equipped frame');
select tests.ok((select count(*) = 1 from jsonb_array_elements(public.list_catalog() -> 'items') i where (i ->> 'equipped')::boolean), 'exactly one item reports equipped');
select tests.ok(public.equip_item('frame', null) -> 'equipped' -> 'frame' = 'null'::jsonb, 'remove leaves the free avatar');
select tests.ok((select count(*) = 2 from jsonb_array_elements(public.list_catalog() -> 'items') i where (i ->> 'owned')::boolean), 'ownership survives removal');
select public.equip_item('frame', 'frame-tea') is not null as x \gset
reset role;

-- Isolation and permissions (#104) ------------------------------------------------------------
select app_private.post_ledger_entry(:ub, 'ad', 'seed', 500) is not null as x \gset
set role authenticated;
select tests.login(:ub);
select tests.ok((select count(*) = 0 from jsonb_array_elements(public.list_catalog() -> 'items') i where (i ->> 'owned')::boolean)
                and public.list_catalog() -> 'equipped' -> 'frame' = 'null'::jsonb, 'another user sees none of the first user''s inventory');
select tests.expect_error($$select public.equip_item('frame', 'frame-tea')$$, 'not_owned');
-- Request ids are scoped to the caller: reusing another user's id buys for the caller only.
select public.purchase_item('frame-tea', 1, '11111111-0000-0000-0000-000000000001') as resb \gset
select tests.ok((:'resb'::jsonb ->> 'balance')::int = 425 and not (:'resb'::jsonb ->> 'replayed')::boolean,
                'another user''s request id is just their own purchase');
select tests.expect_error($$select * from public.catalog_items$$, 'permission denied');
select tests.expect_error($$select * from public.wallet_inventory$$, 'permission denied');
select tests.expect_error($$select * from public.wallet_equipped$$, 'permission denied');
select tests.expect_error($$insert into public.wallet_inventory(profile_id, sku, request_id) values ('bbbbbbbb-0000-0000-0000-0000000000b1', 'frame-sun', gen_random_uuid())$$, 'permission denied');
select tests.expect_error($$update public.catalog_items set price = 1$$, 'permission denied');
select tests.expect_error($$select * from app_private.reconcile_inventory()$$, 'permission denied');
select tests.expect_error($$update app_private.shop_rollout set enabled = false$$, 'permission denied');
set role anon;
select tests.expect_error($$select public.list_catalog()$$, 'permission denied');
select tests.expect_error($$select public.purchase_item('frame-tea', 1, gen_random_uuid())$$, 'permission denied');
select tests.expect_error($$select public.equip_item('frame', null)$$, 'permission denied');
reset role;
select tests.ok((select balance = 425 from public.wallets where profile_id = :ub) and (select balance = 225 - 0 from public.wallets where profile_id = :ua), 'each wallet debited only by its own purchase');
select tests.ok(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('list_catalog', 'purchase_item', 'equip_item')
     and (not p.prosecdef or p.proconfig is null or not ('search_path=""' = any (p.proconfig)))),
  'shop RPCs are SECURITY DEFINER with an empty search_path');
select tests.ok(not exists (
  select 1 from information_schema.role_table_grants
   where table_name in ('catalog_items', 'wallet_inventory', 'wallet_equipped') and grantee in ('anon', 'authenticated', 'public')),
  'no direct table privileges for clients');

-- Immutability and reconciliation -------------------------------------------------------------
select tests.expect_error($$update public.wallet_inventory set sku = 'frame-sun'$$, 'inventory_immutable');
select tests.expect_error($$delete from public.wallet_inventory$$, 'inventory_immutable');
select tests.expect_error($$truncate public.wallet_inventory$$, 'cannot truncate');
select tests.expect_error($$delete from public.catalog_items$$, 'catalog_no_delete');
select tests.expect_error($$update public.catalog_items set sku = 'x-1' where sku = 'frame-tea'$$, 'catalog_identity_immutable');
select tests.expect_error($$delete from public.wallet_inventory$$, 'inventory_immutable');
select tests.ok(not exists (select 1 from app_private.reconcile_wallets() where profile_id in (:ua, :ub)) and not exists (select 1 from app_private.reconcile_inventory() where profile_id in (:ua, :ub)),
                'wallets, ledger prefixes, ownership and equipped items reconcile');
alter table public.wallet_inventory disable trigger wallet_inventory_no_change;
alter table public.wallet_equipped disable trigger all;
update public.wallet_inventory set request_id = gen_random_uuid() where profile_id = :ua and sku = 'frame-tea';
select tests.ok((select count(*) from app_private.reconcile_inventory() where profile_id = :ua) = 2, 'reconciliation detects a purchase and an ownership that no longer match');
update public.wallet_inventory set request_id = :r1 where profile_id = :ua and sku = 'frame-tea';
alter table public.wallet_inventory enable trigger wallet_inventory_no_change;
alter table public.wallet_equipped enable trigger all;
select tests.ok(not exists (select 1 from app_private.reconcile_inventory() where profile_id in (:ua, :ub)), 'reconciliation clean again');
select 'SHOP TESTS PASSED' as result;
