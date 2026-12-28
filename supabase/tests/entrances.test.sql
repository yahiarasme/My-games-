-- Lobby entrances in one slot: tuk-tuk (064), zaffa and silent (066), superstar and biker (069). Run with scripts/test-db.sh.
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

\set ua '''a0000000-0000-0000-0000-00000000e661'''
\set ub '''b0000000-0000-0000-0000-00000000e662'''
insert into public.player_profiles(id, display_name, avatar) values (:ua,'صاحب الدخلات','cat'),(:ub,'المتفرج','tea');
update app_private.shop_rollout set enabled = true;
select app_private.post_ledger_entry(:ua, 'ad', 'entrance-fund-1', 499) is not null as x \gset

select tests.ok((select count(*) = 5 and bool_and(price = 500 and active) from public.catalog_items where slot = 'entrance'), 'five entrances at 500');
select tests.ok((select array_agg(name order by sort_order) = array['نجم الشباك', 'عريس الجنة'] from public.catalog_items where sku in ('entrance-superstar', 'entrance-biker')),
  'the two new names, in shop order');
select tests.ok(not has_function_privilege('anon', 'public.prepare_host_entrance(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.prepare_host_entrance(uuid)', 'execute')
  and (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid = 'public.prepare_host_entrance(uuid)'::regprocedure),
  'the patched opening keeps its grants, definer rights and empty search path');

-- Buying -----------------------------------------------------------------------------------------
set role authenticated;
select tests.login(:ua);
select tests.expect_error(format('select public.purchase_item(%L, 1, gen_random_uuid())', sku), 'insufficient_balance')
  from unnest(array['entrance-zaffa', 'entrance-silent', 'entrance-superstar', 'entrance-biker']) sku;
select tests.expect_error(format('select public.equip_item(%L, %L)', 'entrance', sku), 'not_owned')
  from unnest(array['entrance-zaffa', 'entrance-silent', 'entrance-superstar', 'entrance-biker']) sku;
reset role;
select app_private.post_ledger_entry(:ua, 'ad', 'entrance-fund-2', 2001) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select tests.expect_error($$select public.purchase_item('entrance-zaffa', 2, gen_random_uuid())$$, 'price_changed');
select tests.ok((public.purchase_item('entrance-zaffa', 1, gen_random_uuid()) ->> 'balance')::int = 2000, 'zaffa costs 500');
select tests.ok((public.purchase_item('entrance-silent', 1, gen_random_uuid()) ->> 'balance')::int = 1500, 'silent costs 500');
select tests.expect_error($$select public.purchase_item('entrance-silent', 1, gen_random_uuid())$$, 'already_owned');
select tests.ok((public.purchase_item('entrance-tuktuk', 1, gen_random_uuid()) ->> 'balance')::int = 1000, 'tuk-tuk still costs 500');
select tests.ok((public.purchase_item('entrance-superstar', 1, gen_random_uuid()) ->> 'balance')::int = 500, 'superstar costs 500');
select tests.ok((public.purchase_item('entrance-biker', 1, gen_random_uuid()) ->> 'balance')::int = 0, 'biker costs 500');
select tests.ok(public.list_catalog() #>> '{equipped,entrance}' is null, 'buying switches nothing on');

-- One slot ----------------------------------------------------------------------------------------
select tests.expect_error($$select public.equip_item('frame', 'entrance-zaffa')$$, 'not_owned');
create or replace function pg_temp.worn() returns text language sql as $$
  select string_agg(i ->> 'sku', ',') from jsonb_array_elements(public.list_catalog() -> 'items') i
   where i ->> 'slot' = 'entrance' and (i ->> 'equipped')::boolean $$;
select tests.ok(public.equip_item('entrance', sku) #>> '{equipped,entrance}' = sku and pg_temp.worn() = sku, 'only ' || sku || ' is on')
  from unnest(array['entrance-tuktuk', 'entrance-zaffa', 'entrance-silent', 'entrance-superstar', 'entrance-biker', 'entrance-zaffa']) sku;

-- Guest arrival, badge, and a host opening with each entrance ---------------------------------------
create or replace function pg_temp.trip(p_sku text, p_host uuid, p_guest uuid) returns void language plpgsql as $$
declare code text; room uuid; cue timestamptz; snap jsonb; me jsonb;
begin
  -- As a guest: the watcher hosts.
  perform tests.login(p_host); perform public.equip_item('entrance', p_sku);
  perform tests.login(p_guest);
  code := public.create_room('المتفرج', 'tea') ->> 'code';
  perform tests.login(p_host); perform public.join_room(code, 'صاحب الدخلات', 'cat');
  perform tests.login(p_guest);
  snap := public.get_room_snapshot(code);
  select p into me from jsonb_array_elements(snap -> 'players') p where p ->> 'display_name' = 'صاحب الدخلات';
  perform tests.ok(me ->> 'entrance' = p_sku and me ->> 'lobby_entrance' = p_sku, p_sku || ' reaches the room on arrival');
  perform tests.ok(public.prepare_host_entrance((snap #>> '{room,id}')::uuid) is null, 'a host without an entrance has no opening');
  perform tests.login(p_host);
  perform tests.expect_error(format('select public.prepare_host_entrance(%L)', snap #>> '{room,id}'), 'host_only');

  -- As the host.
  code := public.create_room('صاحب الدخلات', 'cat') ->> 'code';
  room := (public.get_room_snapshot(code) #>> '{room,id}')::uuid;
  perform tests.login(p_guest); perform public.join_room(code, 'المتفرج', 'tea');
  perform tests.login(p_host);
  cue := public.prepare_host_entrance(room);
  perform tests.ok(cue is not null and public.prepare_host_entrance(room) = cue, p_sku || ' opens the game once');
  perform tests.login(p_guest);
  snap := public.get_room_snapshot(code);
  perform tests.ok((snap #>> '{room,host_intro_at}')::timestamptz = cue and snap #>> '{room,phase}' = 'LOBBY' and snap ->> 'round' is null,
    p_sku || ' plays before any question or timer');
end; $$;
select pg_temp.trip(sku, :ua, :ub) from unnest(array['entrance-tuktuk', 'entrance-zaffa', 'entrance-silent', 'entrance-superstar', 'entrance-biker']) sku;

-- Off ---------------------------------------------------------------------------------------------
select tests.login(:ua);
select tests.ok(public.equip_item('entrance', null) #>> '{equipped,entrance}' is null, 'switching off clears the slot');
select tests.ok((select count(*) = 5 from jsonb_array_elements(public.list_catalog() -> 'items') i where i ->> 'slot' = 'entrance' and (i ->> 'owned')::boolean), 'and keeps all five');
-- Five trips in one minute reach the limit on opening rooms, which is not what is tested here.
reset role;
update public.players set joined_at = joined_at - interval '1 hour' where auth_user_id = :ua;
set role authenticated;
select tests.login(:ua);
select public.create_room('صاحب الدخلات', 'cat') ->> 'code' as quiet \gset
select tests.ok(public.prepare_host_entrance((public.get_room_snapshot(:'quiet') #>> '{room,id}')::uuid) is null, 'no opening once switched off');
reset role;
select 'ENTRANCES TESTS PASSED' as result;
