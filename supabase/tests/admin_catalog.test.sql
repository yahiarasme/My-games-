-- فكّة E02/E03 (#106, #107): admin catalog editor. Run with scripts/test-db.sh.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
reset role;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;
create or replace function tests.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false); $$;
create or replace function tests.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'FAIL: %', p_label; end if;
  raise notice 'ok - %', p_label;
end; $$;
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
grant execute on all functions in schema tests to anon, authenticated;
set client_min_messages = notice;

\set adm '''a1000000-0000-0000-0000-0000000000a1'''
\set own '''a2000000-0000-0000-0000-0000000000a2'''
\set new '''a3000000-0000-0000-0000-0000000000a3'''
insert into public.player_profiles(id, display_name, avatar) values (:adm,'مشرف','🦊'),(:own,'مالك','🐼'),(:new,'جديد','🐸');
insert into app_private.admins(user_id, email) values (:adm, 'catalog-admin@example.com');
select app_private.post_ledger_entry(:own, 'ad', 'cat-fund', 300) is not null as x \gset
select app_private.post_ledger_entry(:new, 'ad', 'cat-fund', 300) is not null as x \gset
update app_private.shop_rollout set enabled = true;

-- Non-admins are denied, signed in or not ----------------------------------------------------------
set role authenticated;
select tests.login(:own);
select tests.expect_error($$select public.admin_list_catalog()$$, 'admin_only');
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea','x',10,true,1)$$, 'admin_only');
select tests.login(null);
select tests.expect_error($$select public.admin_list_catalog()$$, 'not_authenticated');
reset role;
set role anon;
select tests.expect_error($$select public.admin_list_catalog()$$, 'permission denied');
reset role;

select count(*) as owners0 from public.wallet_inventory where sku = 'frame-tea' \gset
select count(*) as equipped0 from public.wallet_equipped where sku = 'frame-tea' \gset
select version as v_tea, price as p_tea, name as n_tea, sort_order as o_tea, active as a_tea from public.catalog_items where sku = 'frame-tea' \gset
select version as v_nile, price as p_nile, name as n_nile, sort_order as o_nile from public.catalog_items where sku = 'frame-nile' \gset
set role authenticated;
-- An owner buys and equips ------------------------------------------------------------------------
select tests.login(:own);
select public.purchase_item('frame-tea', :v_tea, gen_random_uuid()) is not null as x \gset
select public.equip_item('frame', 'frame-tea') is not null as x \gset

-- Admin reads the catalog with ownership counts ----------------------------------------------------
select tests.login(:adm);
select public.admin_list_catalog() as cat \gset
select tests.ok(jsonb_array_length(:'cat'::jsonb) = 34, 'admin sees all six frames, eleven titles, six reactions, five entrances and six celebrations');
select tests.ok((select (e ->> 'owners')::int from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'sku' = 'frame-tea') = :owners0 + 1
            and (select (e ->> 'equipped')::int from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'sku' = 'frame-tea') = :equipped0 + 1,
  'ownership and equipped counts are reported');
select tests.ok(not (:'cat'::jsonb::text ~ 'profile|receipt|request'), 'the admin list exposes no player ids or receipts');

-- Validation ---------------------------------------------------------------------------------------
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea','إطار الشاي',0,true,1)$$, 'invalid_price');
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea','إطار الشاي',-5,true,1)$$, 'invalid_price');
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea','إطار الشاي',100001,true,1)$$, 'invalid_price');
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea','إطار الشاي',null,true,1)$$, 'invalid_price');
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea','   ',75,true,1)$$, 'invalid_name');
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea',repeat('x',61),75,true,1)$$, 'invalid_name');
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea','إطار الشاي',75,null,1)$$, 'invalid_request');
select tests.expect_error($$select public.admin_update_catalog_item('frame-tea','إطار الشاي',75,true,-1)$$, 'invalid_request');
select tests.expect_error($$select public.admin_update_catalog_item('frame-nope','x',75,true,1)$$, 'not_found');
reset role;
select tests.ok((select price from public.catalog_items where sku = 'frame-tea') = :p_tea
            and (select version from public.catalog_items where sku = 'frame-tea') = :v_tea, 'rejected edits leave the item untouched');

-- A price change bumps the version, is audited, and stale quotes fail ------------------------------
set role authenticated;
select tests.login(:adm);
select public.admin_update_catalog_item('frame-nile', :'n_nile', :p_nile + 5, true, :o_nile) ->> 'version' as v \gset
select tests.ok(:'v'::int = :v_nile + 1, 'a price change bumps the version');
select public.admin_update_catalog_item('frame-nile', :'n_nile' || ' 2', :p_nile + 5, true, :o_nile) ->> 'version' as v2 \gset
select tests.ok(:'v2'::int = :v_nile + 1, 'a name-only edit keeps the version');
reset role;
select tests.ok(exists (select 1 from app_private.admin_audit where action = 'catalog.update' and target = 'frame-nile'
                          and admin_id = :adm::uuid), 'the edit is audited with the admin id');
set role authenticated;
select tests.login(:new);
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'frame-nile', :v_nile), 'price_changed');
select public.purchase_item('frame-nile', :v_nile + 1, gen_random_uuid()) -> 'receipt' ->> 'price' as paid \gset
select tests.ok(:'paid'::int = :p_nile + 5, 'the new price is what is charged');

-- Retiring keeps ownership; only the shop listing and new purchases change -------------------------
select tests.login(:adm);
select public.admin_update_catalog_item('frame-tea', :'n_tea', :p_tea, false, :o_tea) is not null as x \gset
select tests.login(:new);
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'frame-tea', :v_tea), 'item_unavailable');
select public.list_catalog() as shop_new \gset
select tests.ok(not exists (select 1 from jsonb_array_elements(:'shop_new'::jsonb -> 'items') i where i ->> 'sku' = 'frame-tea'),
  'a retired item disappears from the shop for non-owners');
select tests.login(:own);
select public.list_catalog() as shop_own \gset
select tests.ok((select (i ->> 'owned')::boolean and (i ->> 'equipped')::boolean from jsonb_array_elements(:'shop_own'::jsonb -> 'items') i where i ->> 'sku' = 'frame-tea'),
  'the owner still sees the retired item as owned and equipped');
select public.equip_item('frame', null) is not null as x \gset
select public.equip_item('frame', 'frame-tea') is not null as x \gset
select tests.ok(true, 'the owner can still equip a retired item');
-- Reinstating works and nothing was ever debited or removed by the edits.
select tests.login(:adm);
select public.admin_update_catalog_item('frame-tea', :'n_tea', :p_tea, true, :o_tea) is not null as x \gset
reset role;
select tests.ok((select count(*) from public.wallet_inventory where profile_id = :own::uuid) = 1, 'ownership rows were never touched');
select tests.ok(not exists (select 1 from app_private.reconcile_wallets() where profile_id in (:own::uuid, :new::uuid))
            and not exists (select 1 from app_private.reconcile_inventory() where profile_id in (:own::uuid, :new::uuid)),
  'wallets and inventory still reconcile');
select tests.expect_error($$delete from public.catalog_items where sku = 'frame-tea'$$, 'catalog_no_delete');
select tests.expect_error($$update public.catalog_items set slot = 'frame', sku = 'frame-other' where sku = 'frame-tea'$$, 'catalog_identity_immutable');
-- Put the edited item back for later suites (versions only ever go up).
update public.catalog_items set price = :p_nile, name = :'n_nile', sort_order = :o_nile where sku = 'frame-nile';

-- Shop statistics: admin only, totals match the ledger, no player ids or receipts ------------------
set role authenticated;
select tests.login(:own);
select tests.expect_error($$select public.admin_shop_stats(30)$$, 'admin_only');
select tests.login(null);
select tests.expect_error($$select public.admin_shop_stats(30)$$, 'not_authenticated');
reset role;
set role anon;
select tests.expect_error($$select public.admin_shop_stats(30)$$, 'permission denied');
reset role;
set role authenticated;
select tests.login(:adm);
select public.admin_shop_stats(30) as st \gset
reset role;
select tests.ok((:'st'::jsonb -> 'totals' ->> 'paid_sales')::int = (select count(*) from public.wallet_ledger where kind = 'purchase' and delta < 0)
            and (:'st'::jsonb -> 'totals' ->> 'revenue')::bigint = (select coalesce(sum(-delta), 0) from public.wallet_ledger where kind = 'purchase' and delta < 0),
  'shop totals match the ledger');
select tests.ok((select (e ->> 'paid_sales')::int from jsonb_array_elements(:'st'::jsonb -> 'items') e where e ->> 'sku' = 'frame-nile')
              = (select count(*) from public.wallet_ledger where kind = 'purchase' and delta < 0 and sku = 'frame-nile')
            and (select (e ->> 'revenue')::bigint from jsonb_array_elements(:'st'::jsonb -> 'items') e where e ->> 'sku' = 'frame-nile')
              = (select coalesce(sum(-delta), 0) from public.wallet_ledger where kind = 'purchase' and delta < 0 and sku = 'frame-nile'),
  'per-item sales and revenue match the ledger');
select tests.ok(jsonb_array_length(:'st'::jsonb -> 'items') = 34 and jsonb_array_length(:'st'::jsonb -> 'daily') = 14,
  'every catalog item and fourteen days are reported');
select tests.ok((select sum((e ->> 'sales')::int) from jsonb_array_elements(:'st'::jsonb -> 'daily') e)
              = (select count(*) from public.wallet_ledger where kind = 'purchase' and delta < 0 and (event_at at time zone 'Africa/Cairo')::date >= (now() at time zone 'Africa/Cairo')::date - 13),
  'the daily series covers the paid purchases of the last fourteen days');
select tests.ok(not (:'st'::jsonb::text ~ 'profile|receipt|request'), 'shop statistics expose no player ids or receipts');
select 'ADMIN CATALOG TESTS PASSED' as result;
