-- Reaction sticker equipment, purchases and admin counts. Run with scripts/test-db.sh (after the shop suites).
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
-- The three equipped kinds of the caller, in slot order, as 'a,b,c'.
create or replace function tests.worn() returns text language sql as $$
  select string_agg(q ->> 'kind', ',' order by (q ->> 'slot')::int) from jsonb_array_elements(public.get_stickers() -> 'equipped') q $$;
grant execute on all functions in schema tests to anon, authenticated;
set client_min_messages = notice;

\set adm '''b1000000-0000-0000-0000-0000000000a1'''
\set ann '''b2000000-0000-0000-0000-0000000000a2'''
\set bob '''b3000000-0000-0000-0000-0000000000a3'''
\set kat '''b4000000-0000-0000-0000-0000000000a4'''
\set poor '''b5000000-0000-0000-0000-0000000000a5'''
insert into public.player_profiles(id, display_name, avatar) values (:adm,'مشرف','🦊'),(:ann,'آنا','🐼'),(:bob,'بوب','🐸'),(:kat,'كات','🐱'),(:poor,'فقير','🐻');
insert into app_private.admins(user_id, email) values (:adm, 'sticker-admin@example.com');
select app_private.post_ledger_entry(:ann, 'ad', 'st-fund', 500) is not null as x \gset
select app_private.post_ledger_entry(:bob, 'ad', 'st-fund', 150) is not null as x \gset
select app_private.post_ledger_entry(:kat, 'ad', 'st-fund', 60) is not null as x \gset
update app_private.shop_rollout set enabled = true;
select price as price_chicken, version as v_chicken from public.catalog_items where sku = 'reaction-chicken' \gset
select version as v_cat from public.catalog_items where sku = 'reaction-cat' \gset
select version as v_donkey from public.catalog_items where sku = 'reaction-donkey' \gset
select version as v_frog from public.catalog_items where sku = 'reaction-frog' \gset
select version as v_croc from public.catalog_items where sku = 'reaction-croc' \gset
select count(*) as own_chicken0 from public.wallet_inventory where sku = 'reaction-chicken' \gset
select version as v_tea from public.catalog_items where sku = 'frame-tea' \gset

-- 1-3. Defaults need no initialisation and no rows: new, existing, guest and Google accounts alike --------
set role authenticated;
select tests.login(:poor);
select tests.ok(tests.worn() = 'pro,laugh,doubt', 'a brand-new player wears the three free stickers');
select tests.ok(jsonb_array_length(public.get_stickers() -> 'owned') = 3, 'a new player owns exactly the three free stickers');
select tests.ok((public.get_stickers() -> 'available') @> '[{"kind":"chicken"}]' and jsonb_array_length(public.get_stickers() -> 'available') = 6,
  'six premium stickers are available to buy');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.get_stickers() -> 'available') a where a ->> 'kind' in ('pro','laugh','doubt')),
  'free stickers are never offered for sale');
reset role;
select tests.ok(not exists (select 1 from public.sticker_equipped where profile_id = :poor::uuid), 'default equipment writes no rows');
select tests.ok(not exists (select 1 from public.catalog_items where sku in ('reaction-pro','reaction-laugh','reaction-doubt')
                              or slot = 'reaction' and sku !~ '^reaction-(chicken|donkey|croc|cat|frog|rooster)$'),
  'free stickers are not catalog items; the catalog holds only the six premium stickers');
-- Guest -> Google linking keeps auth.uid(), so profile, inventory and equipment are the same rows (the e2e covers linkIdentity itself).
select tests.ok((select count(*) from public.player_profiles where id = :ann::uuid) = 1, 'one profile per auth id is what ownership hangs on');

-- 5. Purchase: owned, charged once, never auto-equipped ------------------------------------------------
set role authenticated;
select tests.login(:ann);
select public.purchase_item('reaction-chicken', :v_chicken, 'b0000000-0000-0000-0000-000000000001') -> 'receipt' ->> 'price' as paid \gset
select tests.ok(:'paid'::int = 100, 'a premium sticker costs 100 فكّة');
select tests.ok(tests.worn() = 'pro,laugh,doubt', 'buying does not equip');
select tests.ok((public.get_stickers() -> 'owned') @> '[{"kind":"chicken","equipped_slot":null}]', 'the purchase shows up as owned and unequipped');
select tests.ok(not ((public.get_stickers() -> 'available') @> '[{"kind":"chicken"}]'), 'an owned sticker is no longer offered');
-- 9. Idempotent retry returns the original receipt, no second charge.
select public.purchase_item('reaction-chicken', :v_chicken, 'b0000000-0000-0000-0000-000000000001') ->> 'replayed' as rp \gset
select tests.ok(:'rp' = 'true', 'a retry with the same request id replays the receipt');
-- 7. Duplicate purchase with a new request id.
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'reaction-chicken', :v_chicken), 'already_owned');
select tests.expect_error(format('select public.purchase_item(%L, %s, %L)', 'reaction-donkey', :v_chicken, 'b0000000-0000-0000-0000-000000000001'), 'request_conflict');
reset role;
select tests.ok((select balance from public.wallets where profile_id = :ann::uuid) = 400, 'exactly one 100 debit');
select tests.ok(not exists (select 1 from public.wallet_ledger where profile_id = :ann::uuid and sku in ('pro','laugh','doubt')), 'no ledger entry for free stickers');

-- 6. Insufficient balance and 16. disabled sticker -----------------------------------------------------
set role authenticated;
select tests.login(:poor);
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'reaction-chicken', :v_chicken), 'insufficient_balance');
select tests.ok(tests.worn() = 'pro,laugh,doubt', 'a failed purchase changes nothing');
select tests.login(:adm);
select public.admin_update_catalog_item('reaction-donkey', 'أستاذ ورئيس قسم', 100, false, 17) is not null as x \gset
select tests.login(:bob);
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'reaction-donkey', :v_donkey), 'item_unavailable');
select tests.ok(not ((public.get_stickers() -> 'available') @> '[{"kind":"donkey"}]'), 'a disabled sticker is not offered');
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'pro', 1), 'item_unavailable');
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'reaction-pro', 1), 'item_unavailable');

-- 10. Replacement; slot order preserved ----------------------------------------------------------------
select tests.login(:ann);
select tests.ok(public.replace_sticker(2, 'chicken', 'laugh') ->> 'changed' = 'true', 'an owned premium sticker replaces slot 2');
select tests.ok(tests.worn() = 'pro,chicken,doubt', 'slot order is kept (pro, chicken, doubt)');
select tests.ok((select count(*) from jsonb_array_elements(public.get_stickers() -> 'equipped')) = 3, 'still exactly three');
-- 11. unowned, 12. duplicate, 13. invalid slot, stale and malformed requests
select tests.expect_error($$select public.replace_sticker(1, 'donkey', 'pro')$$, 'not_owned');
select tests.expect_error($$select public.replace_sticker(1, 'nonsense', 'pro')$$, 'not_owned');
select tests.expect_error($$select public.replace_sticker(1, 'reaction-chicken', 'pro')$$, 'invalid_request');
select tests.expect_error($$select public.replace_sticker(1, 'Pro', 'pro')$$, 'invalid_request');
select tests.expect_error($$select public.replace_sticker(1, 'doubt', 'pro')$$, 'duplicate_sticker');
select tests.expect_error($$select public.replace_sticker(1, 'chicken', 'pro')$$, 'duplicate_sticker');
select tests.expect_error($$select public.replace_sticker(0, 'laugh', 'pro')$$, 'invalid_slot');
select tests.expect_error($$select public.replace_sticker(4, 'laugh', 'pro')$$, 'invalid_slot');
select tests.expect_error($$select public.replace_sticker(-1, 'laugh', 'pro')$$, 'invalid_slot');
select tests.expect_error($$select public.replace_sticker(null, 'laugh', 'pro')$$, 'invalid_request');
select tests.expect_error($$select public.replace_sticker(1, null, 'pro')$$, 'invalid_request');
select tests.expect_error($$select public.replace_sticker(1, 'laugh', null)$$, 'invalid_request');
select tests.expect_error($$select public.replace_sticker(3, 'laugh', 'pro')$$, 'equipment_changed');
select tests.ok(tests.worn() = 'pro,chicken,doubt', 'every rejected request left the equipment intact');
-- Non-sticker catalog items never equip, and the old equip RPC does not take stickers.
select tests.expect_error($$select public.replace_sticker(1, 'tea', 'pro')$$, 'not_owned');
select tests.expect_error($$select public.equip_item('reaction', 'reaction-chicken')$$, 'invalid_request');
-- Retrying an applied replacement is harmless.
select tests.ok(public.replace_sticker(2, 'chicken', 'laugh') ->> 'changed' = 'false', 'a repeated replacement is a no-op');
-- 15. Restoring a free sticker; free stickers stay available after being replaced.
select tests.ok((public.get_stickers() -> 'owned') @> '[{"kind":"laugh","free":true,"equipped_slot":null}]', 'a replaced free sticker is still owned');
select tests.ok(public.replace_sticker(2, 'laugh', 'chicken') ->> 'changed' = 'true' and tests.worn() = 'pro,laugh,doubt', 'restoring the free sticker works');
reset role;
select tests.ok(not exists (select 1 from public.sticker_equipped where profile_id = :ann::uuid), 'restoring defaults deletes the row again (sparse storage)');
set role authenticated;
select tests.login(:ann);
-- A premium sticker can take the slot of a free one that was displaced elsewhere.
select public.replace_sticker(3, 'chicken', 'doubt') is not null as x \gset
select public.replace_sticker(1, 'doubt', 'pro') is not null as x \gset
select tests.ok(tests.worn() = 'doubt,laugh,chicken', 'free stickers can move between slots once freed');
select tests.expect_error($$select public.replace_sticker(3, 'doubt', 'chicken')$$, 'duplicate_sticker');
select public.replace_sticker(3, 'pro', 'chicken') is not null as x \gset
select tests.ok(tests.worn() = 'doubt,laugh,pro', 'swapping through a free slot always keeps three distinct stickers');
select public.replace_sticker(1, 'chicken', 'doubt') is not null as x \gset
select public.replace_sticker(3, 'doubt', 'pro') is not null as x \gset
select tests.ok(tests.worn() = 'chicken,laugh,doubt', 'ends on chicken in slot 1 with the other two free stickers back');

-- 18. Persistence across sessions and devices (equipment lives on the server, keyed by the account) -------
select tests.login(null);
select tests.expect_error($$select public.get_stickers()$$, 'not_authenticated');
select tests.expect_error($$select public.replace_sticker(1, 'laugh', 'chicken')$$, 'not_authenticated');
select tests.login(:ann);
select tests.ok(tests.worn() = 'chicken,laugh,doubt', 'a new session of the same account sees the same equipment');
-- Frames and titles keep working next to stickers.
select public.purchase_item('frame-tea', :v_tea, gen_random_uuid()) is not null as x \gset
select public.equip_item('frame', 'frame-tea') is not null as x \gset
select tests.ok(tests.worn() = 'chicken,laugh,doubt', 'equipping a frame does not touch stickers');
select tests.ok((public.list_catalog() -> 'equipped' ->> 'frame') = 'frame-tea', 'the frame stayed equipped');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.list_catalog() -> 'items') i where i ->> 'sku' like 'reaction-%' and (i ->> 'equipped')::boolean),
  'list_catalog never reports a sticker as equipped by the old slot mechanism');

-- 17. A sticker taken off sale stays usable for its owners ------------------------------------------------
select tests.login(:bob);
select public.purchase_item('reaction-frog', :v_frog, gen_random_uuid()) is not null as x \gset
select public.replace_sticker(3, 'frog', 'doubt') is not null as x \gset
select tests.login(:adm);
select public.admin_update_catalog_item('reaction-frog', 'إنت بتقول إيه؟', 100, false, 20) is not null as x \gset
select tests.login(:bob);
select tests.ok(tests.worn() = 'pro,laugh,frog', 'an equipped sticker stays equipped after it is retired');
select public.replace_sticker(3, 'doubt', 'frog') is not null as x \gset
select public.replace_sticker(3, 'frog', 'doubt') is not null as x \gset
select tests.ok(tests.worn() = 'pro,laugh,frog', 'a retired sticker can still be equipped by its owner');
select tests.ok((public.get_stickers() -> 'owned') @> '[{"kind":"frog","active":false}]', 'it is listed as owned and no longer on sale');
select tests.ok(not ((public.get_stickers() -> 'available') @> '[{"kind":"frog"}]'), 'but it is not offered to buy');
select tests.login(:poor);
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'reaction-frog', :v_frog), 'item_unavailable');
-- Re-enable for the later suites.
select tests.login(:adm);
select public.admin_update_catalog_item('reaction-frog', 'إنت بتقول إيه؟', 100, true, 20) is not null as x \gset
select public.admin_update_catalog_item('reaction-donkey', 'أستاذ ورئيس قسم', 100, true, 17) is not null as x \gset

-- 23. Cross-account isolation -------------------------------------------------------------------------------
select tests.login(:ann);
select tests.ok(tests.worn() = 'chicken,laugh,doubt', 'another account''s changes never touch mine');
select tests.expect_error($$select * from public.sticker_equipped$$, 'permission denied');
select tests.expect_error($$insert into public.sticker_equipped(profile_id, slot, kind) values (gen_random_uuid(), 1, 'cat')$$, 'permission denied');
select tests.expect_error($$select app_private.sticker_equipment(gen_random_uuid())$$, 'permission denied');
reset role;
set role anon;
select tests.expect_error($$select public.get_stickers()$$, 'permission denied');
select tests.expect_error($$select public.replace_sticker(1, 'laugh', 'pro')$$, 'permission denied');
reset role;

-- Admin purchase privilege: free, no ledger, still never equips ---------------------------------------------
set role authenticated;
select tests.login(:adm);
select (a ->> 'version')::int as v_admin_quote from jsonb_array_elements(public.get_stickers() -> 'available') a where a ->> 'kind' = 'croc' \gset
select tests.ok(:v_admin_quote < 0 and (select (a ->> 'price')::int from jsonb_array_elements(public.get_stickers() -> 'available') a where a ->> 'kind' = 'croc') = 0,
  'an admin gets a free signed quote');
select public.purchase_item('reaction-croc', :v_admin_quote, gen_random_uuid()) -> 'receipt' ->> 'price' as admin_paid \gset
select tests.ok(:'admin_paid'::int = 0 and tests.worn() = 'pro,laugh,doubt', 'an admin claims a sticker for free and it is not equipped');
reset role;
select tests.ok(not exists (select 1 from public.wallet_ledger where profile_id = :adm::uuid and kind = 'purchase'), 'no ledger entry for the free claim');
set role authenticated;
select tests.login(:ann);
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'reaction-croc', -:v_croc), 'price_changed');

-- 19/20. Admin operations --------------------------------------------------------------------------------------
select tests.expect_error($$select public.admin_list_catalog()$$, 'admin_only');
select tests.expect_error($$select public.admin_update_catalog_item('reaction-cat','x',50,true,19)$$, 'admin_only');
select tests.login(:adm);
select public.admin_list_catalog() as cat \gset
select tests.ok((select count(*) from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'slot' = 'reaction') = 6, 'the admin sees all six premium stickers');
select tests.ok((select (e ->> 'owners')::int from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'sku' = 'reaction-chicken') = :own_chicken0 + 1
            and (select (e ->> 'equipped')::int from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'sku' = 'reaction-chicken') = 1
            and (select e -> 'equipped_slots' from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'sku' = 'reaction-chicken') = '{"1":1,"2":0,"3":0}',
  'ownership and per-slot equipped counts are reported');
select tests.ok((select (e ->> 'equipped')::int from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'sku' = 'reaction-frog') = 1
            and (select e -> 'equipped_slots' from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'sku' = 'reaction-frog') = '{"1":0,"2":0,"3":1}',
  'slot 3 counts are separate');
select tests.ok(not (:'cat'::jsonb::text ~ 'profile|receipt|request|b[0-9]000000'), 'the list exposes no player identities');
select tests.ok(not exists (select 1 from jsonb_array_elements(:'cat'::jsonb) e where e ->> 'slot' <> 'reaction' and e ->> 'equipped_slots' is not null), 'frames and titles keep their old shape');
select tests.expect_error($$select public.admin_update_catalog_item('reaction-cat','قفشتك',0,true,19)$$, 'invalid_price');
select tests.expect_error($$select public.admin_update_catalog_item('reaction-cat','قفشتك',-1,true,19)$$, 'invalid_price');
select tests.expect_error($$select public.admin_update_catalog_item('reaction-cat','قفشتك',100001,true,19)$$, 'invalid_price');
select tests.expect_error($$select public.admin_update_catalog_item('reaction-cat','  ',100,true,19)$$, 'invalid_name');
select tests.expect_error($$select public.admin_update_catalog_item('reaction-new','جديد',100,true,19)$$, 'not_found');
select tests.expect_error($$select public.admin_update_catalog_item('pro','حرام عليك',100,true,1)$$, 'not_found');
select tests.expect_error($$select public.admin_update_catalog_item('laugh','x',100,false,1)$$, 'not_found');
select public.admin_update_catalog_item('reaction-cat', 'قفشتك', 120, true, 19) ->> 'version' as v_cat2 \gset
select tests.ok(:'v_cat2'::int = :v_cat + 1, 'a price change bumps the sticker version');
reset role;
select tests.ok(exists (select 1 from app_private.admin_audit where action = 'catalog.update' and target = 'reaction-cat' and admin_id = :adm::uuid),
  'the sticker edit is audited with the admin id');
set role authenticated;
select tests.expect_error($$insert into public.catalog_items(sku, slot, name, tier, price) values ('reaction-new', 'reaction', 'x', 'standard', 10)$$, 'permission denied');
reset role;
select tests.expect_error($$delete from public.catalog_items where sku = 'reaction-cat'$$, 'catalog_no_delete');
select tests.expect_error($$update public.catalog_items set sku = 'reaction-feline' where sku = 'reaction-cat'$$, 'catalog_identity_immutable');
set role authenticated;
select tests.login(:kat);
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'reaction-cat', :v_cat), 'price_changed');
select tests.expect_error(format('select public.purchase_item(%L, %s, gen_random_uuid())', 'reaction-cat', :v_cat2), 'insufficient_balance');
reset role;
update public.catalog_items set price = 100 where sku = 'reaction-cat';

-- 24. Fuzz: random replacements from two accounts never break the invariants -------------------------------------
set role authenticated;
do $fuzz$
declare
  u uuid; i int; kinds text[] := array['pro','laugh','doubt','chicken','donkey','croc','cat','frog','rooster','bogus'];
  cur jsonb; ok boolean; n int := 0;
begin
  perform set_config('request.jwt.claim.sub', 'b2000000-0000-0000-0000-0000000000a2', false);
  perform public.purchase_item('reaction-cat', (select (a ->> 'version')::int from jsonb_array_elements(public.get_stickers() -> 'available') a where a ->> 'kind' = 'cat'), gen_random_uuid());
  for i in 1..400 loop
    u := case when i % 2 = 0 then 'b2000000-0000-0000-0000-0000000000a2' else 'b1000000-0000-0000-0000-0000000000a1' end;
    perform set_config('request.jwt.claim.sub', u::text, false);
    cur := public.get_stickers() -> 'equipped';
    begin
      perform public.replace_sticker(1 + floor(random() * 3)::int, kinds[1 + floor(random() * 10)::int],
        case when random() < 0.8 then cur -> floor(random() * 3)::int ->> 'kind' else 'pro' end);
      n := n + 1;
    exception when others then null;
    end;
    cur := public.get_stickers() -> 'equipped';
    if jsonb_array_length(cur) <> 3 or (select count(distinct q ->> 'kind') from jsonb_array_elements(cur) q) <> 3
       or exists (select 1 from jsonb_array_elements(cur) q where not (public.get_stickers() -> 'owned') @> jsonb_build_array(jsonb_build_object('kind', q ->> 'kind'))) then
      raise exception 'FAIL: invariants broken after step % for %: %', i, u, cur;
    end if;
  end loop;
  raise notice 'ok - 400 random replacements (% accepted) always left three distinct owned stickers', n;
end;
$fuzz$;
reset role;
select tests.ok(not exists (select 1 from app_private.reconcile_stickers() where profile_id in (:adm::uuid, :ann::uuid, :bob::uuid, :kat::uuid, :poor::uuid)), 'sticker reconciliation is clean');
-- The admin's free claim (migration 059) has no ledger row by design, so reconcile_inventory reports it; every paying player must be clean.
select tests.ok(not exists (select 1 from app_private.reconcile_wallets() where profile_id in (:ann::uuid, :bob::uuid, :kat::uuid, :poor::uuid)) and not exists (select 1 from app_private.reconcile_inventory() where profile_id in (:ann::uuid, :bob::uuid, :kat::uuid, :poor::uuid)), 'wallets and inventory reconcile for every paying player');
select tests.ok((select count(*) from public.sticker_equipped s where s.kind in ('pro') and s.slot = 1) = 0, 'no row is stored for a default in its own slot');

-- Shop switch off disables the API like the rest of الكشك -------------------------------------------------------------
update app_private.shop_rollout set enabled = false;
set role authenticated;
select tests.login(:ann);
select tests.expect_error($$select public.get_stickers()$$, 'shop_disabled');
select tests.expect_error($$select public.replace_sticker(1, 'laugh', 'chicken')$$, 'shop_disabled');
reset role;
update app_private.shop_rollout set enabled = true;
select 'STICKER TESTS PASSED' as result;
