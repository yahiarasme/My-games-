-- Seven titles on sale, four retired (067). Run with scripts/test-db.sh.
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
begin
  execute p_sql;
  raise exception 'FAIL: expected % from %', p_code, p_sql;
exception when others then
  if sqlerrm <> p_code then raise exception 'FAIL: expected %, got % from %', p_code, sqlerrm, p_sql; end if;
  raise notice 'ok - % rejected with %', p_sql, p_code;
end; $$;
grant execute on all functions in schema tests to anon, authenticated;
set client_min_messages = notice;

\set ua '''a0000000-0000-0000-0000-00000000e671'''
insert into public.player_profiles(id, display_name, avatar) values (:ua,'صاحب الألقاب','cat');
update app_private.shop_rollout set enabled = true;
select app_private.post_ledger_entry(:ua, 'ad', 'title-fund-1', 100) is not null as x \gset

select tests.ok((select array_agg(name order by sort_order) = array['مولّعها','محدش قدّي','برنس الليلة','دماغي لاسعة','المحظوظ','الملكة','Just a girl']
  and bool_and(price = 50 and version = 1) from public.catalog_items where slot = 'title' and active), 'five titles on sale at 50, in order, with their quotes still valid');
select tests.ok((select count(*) = 34 and count(distinct sort_order) = 34 from public.catalog_items), 'nothing was deleted and no two items share a place');

-- Bought before it was retired.
insert into public.wallet_inventory(profile_id, sku, request_id) values (:ua, 'title-aksab', gen_random_uuid());
set role authenticated;
select tests.login(:ua);
select tests.expect_error(format('select public.purchase_item(%L, 1, gen_random_uuid())', sku), 'item_unavailable')
  from unnest(array['title-basha','title-rayes','title-ghaltan']) sku;
select tests.ok((select array_agg(e ->> 'sku' order by e ->> 'sku') = array['title-aksab','title-girl','title-hazz','title-lasaa','title-mahadesh','title-mewalaaha','title-prince','title-queen']
  from jsonb_array_elements(public.list_catalog() -> 'items') e where e ->> 'slot' = 'title'), 'an owner still sees a retired title, and nobody sees the others');
select tests.ok(public.equip_item('title', 'title-aksab') -> 'equipped' ->> 'title' = 'title-aksab', 'an owner can still wear a retired title');
select tests.ok(public.purchase_item('title-hazz', 1, gen_random_uuid()) is not null
  and public.equip_item('title', 'title-hazz') -> 'equipped' ->> 'title' = 'title-hazz', 'a renamed title is bought and worn');
reset role;
