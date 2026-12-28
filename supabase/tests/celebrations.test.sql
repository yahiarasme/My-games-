-- Victory celebrations (070): the slot, buying, who wins and what the room is told. Run with scripts/test-db.sh.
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

\set ua '''a0000000-0000-0000-0000-00000000ce01'''
\set ub '''b0000000-0000-0000-0000-00000000ce02'''
\set uc '''c0000000-0000-0000-0000-00000000ce03'''
\set ud '''d0000000-0000-0000-0000-00000000ce04'''
insert into public.player_profiles(id, display_name, avatar) values (:ua,'الملك','cat'),(:ub,'الهداف','tea'),(:uc,'المتفرج','bean'),(:ud,'الكسلان','fan');
update app_private.shop_rollout set enabled = true;

-- Catalog -------------------------------------------------------------------------------------------
select tests.ok((select count(*) = 6 and bool_and(price = 500 and active and tier = 'standard') from public.catalog_items where slot = 'celebration'),
  'six celebrations at 500');
select tests.ok((select array_agg(sku order by sort_order) = array['celebration-no-players', 'celebration-suiii', 'celebration-king', 'celebration-one-hand', 'celebration-ibn-balad', 'celebration-knockout']
  from public.catalog_items where slot = 'celebration'), 'in shop order');
select tests.ok((select count(*) = 5 and bool_and(price = 500) from public.catalog_items where slot = 'entrance')
  and (select count(*) = 1 from public.catalog_items where sku = 'frame-tea' and price = 75), 'nothing else was repriced');
select tests.ok(not has_table_privilege('authenticated', 'app_private.match_celebrations', 'select')
  and not has_table_privilege('anon', 'app_private.match_celebrations', 'select')
  and not has_function_privilege('authenticated', 'app_private.capture_match_celebrations()', 'execute')
  and (select relrowsecurity from pg_class where oid = 'app_private.match_celebrations'::regclass), 'the record of winners is closed to every API role');

-- Buying, wearing, switching, removing ----------------------------------------------------------------
select app_private.post_ledger_entry(:ua, 'ad', 'cel-fund-a', 499) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select tests.expect_error($$select public.purchase_item('celebration-king', 1, gen_random_uuid())$$, 'insufficient_balance');
select tests.expect_error($$select public.equip_item('celebration', 'celebration-king')$$, 'not_owned');
reset role;
select app_private.post_ledger_entry(:ua, 'ad', 'cel-fund-a2', 1501) is not null as x \gset
select app_private.post_ledger_entry(:ub, 'ad', 'cel-fund-b', 1000) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select tests.ok((public.purchase_item('celebration-king', 1, gen_random_uuid()) ->> 'balance')::int = 1500, 'the king costs 500');
select tests.ok((public.purchase_item('celebration-suiii', 1, gen_random_uuid()) ->> 'balance')::int = 1000, 'suiii costs 500');
select tests.ok((public.purchase_item('celebration-no-players', 1, gen_random_uuid()) ->> 'balance')::int = 500, 'no players costs 500');
select tests.expect_error($$select public.purchase_item('celebration-king', 1, gen_random_uuid())$$, 'already_owned');
select tests.ok(public.list_catalog() #>> '{equipped,celebration}' is null, 'buying wears nothing');
select tests.expect_error($$select public.equip_item('entrance', 'celebration-king')$$, 'not_owned');
select tests.expect_error($$select public.equip_item('frame', 'celebration-king')$$, 'not_owned');
select tests.expect_error($$select public.equip_item('reward', 'celebration-king')$$, 'invalid_request');
select public.purchase_item('frame-tea', 1, gen_random_uuid()) is not null as x \gset
select public.purchase_item('title-prince', 1, gen_random_uuid()) is not null as x \gset
select public.equip_item('frame', 'frame-tea') is not null as x \gset
select public.equip_item('title', 'title-prince') is not null as x \gset
select tests.ok(public.equip_item('celebration', 'celebration-king') -> 'equipped' ->> 'celebration' = 'celebration-king', 'the king is worn');
select tests.ok(public.list_catalog() -> 'equipped' ->> 'frame' = 'frame-tea' and public.list_catalog() -> 'equipped' ->> 'title' = 'title-prince',
  'frame and title stay on while a celebration is worn');
select tests.ok((select e.equipped from jsonb_to_recordset(public.list_catalog() -> 'items') as e(sku text, equipped boolean) where e.sku = 'celebration-king'),
  'the catalog marks it worn');
select tests.ok(public.equip_item('celebration', 'celebration-suiii') -> 'equipped' ->> 'celebration' = 'celebration-suiii', 'switching replaces the one worn');
select tests.ok((select count(*) = 1 from jsonb_array_elements(public.list_catalog() -> 'items') i where i ->> 'slot' = 'celebration' and (i ->> 'equipped')::boolean),
  'one celebration at a time');
select tests.ok(public.equip_item('celebration', null) -> 'equipped' -> 'celebration' = 'null'::jsonb, 'removing it clears the slot');
select tests.ok(public.equip_item('entrance', null) -> 'equipped' ->> 'title' = 'title-prince', 'other slots are untouched by removing');
select public.equip_item('celebration', 'celebration-king') is not null as x \gset
-- B owns two others and wears the football one; C owns nothing.
select tests.login(:ub);
select public.purchase_item('celebration-suiii', 1, gen_random_uuid()) is not null as x \gset
select public.equip_item('celebration', 'celebration-suiii') is not null as x \gset
reset role;
select tests.ok((select count(*) = 2 from public.wallet_equipped where slot = 'celebration'), 'two players wear one each');

-- A real match ---------------------------------------------------------------------------------------
create or replace function tests.play(p_room uuid, p_scores jsonb) returns void language plpgsql as $$
declare
  rd public.rounds;
  available uuid[];
  m record;
begin
  perform tests.login((select auth_user_id from public.players where id = (select host_player_id from public.rooms where id = p_room)));
  if (select phase from public.rooms where id = p_room) = 'FINISHED' then perform public.play_again(p_room); end if;
  perform public.update_room_settings(p_room, 'closest', 1, 60);
  perform public.start_game(p_room);
  select * into strict rd from public.rounds where room_id = p_room and state = 'ANSWERING';
  for m in select auth_user_id from public.players where room_id = p_room and status = 'active' loop
    perform tests.login(m.auth_user_id);
    perform public.submit_answer(rd.id, '100', gen_random_uuid(), 1);
  end loop;
  update public.round_scores s set points = (p_scores ->> p.auth_user_id::text)::int
    from public.players p where s.round_id = rd.id and p.id = s.player_id;
  select array_agg(id) into available from public.questions where game_type = 'closest' and status = 'published';
  update public.questions set status = 'draft' where id = any (available);
  perform tests.login((select auth_user_id from public.players where id = (select host_player_id from public.rooms where id = p_room)));
  perform public.next_round(p_room);
  update public.questions set status = 'published' where id = any (available);
end $$;

set role authenticated;
select tests.login(:ua);
select (public.create_room('الملك', 'cat') ->> 'room_id')::uuid as room \gset
select code from public.rooms where id = :'room' \gset
select tests.login(:ub); select public.join_room(:'code', 'الهداف', 'tea') is not null as x \gset
select tests.login(:uc); select public.join_room(:'code', 'المتفرج', 'bean') is not null as x \gset
select tests.login(:ud); select public.join_room(:'code', 'الكسلان', 'fan') is not null as x \gset
reset role;
select id as pa from public.players where room_id = :'room' and auth_user_id = :ua \gset
select id as pb from public.players where room_id = :'room' and auth_user_id = :ub \gset
select id as pc from public.players where room_id = :'room' and auth_user_id = :uc \gset

-- Match 1: the host wins alone.
select tests.play(:'room', jsonb_build_object(:ua::text, 30, :ub::text, 10, :uc::text, 10, :ud::text, 0));
select tests.ok((select phase = 'FINISHED' from public.rooms where id = :'room'), 'the match is finished');
select tests.ok((select count(*) = 1 and min(player_id::text) = :'pa' and min(sku) = 'celebration-king' from app_private.match_celebrations where room_id = :'room' and session_number = 1),
  'only the winner is recorded, with what they wore');
set role authenticated;
select tests.login(:uc);
select public.get_room_snapshot(:'code') as snap \gset
select tests.ok(jsonb_array_length(:'snap'::jsonb -> 'celebrations') = 1
  and :'snap'::jsonb #>> '{celebrations,0,sku}' = 'celebration-king'
  and :'snap'::jsonb #>> '{celebrations,0,player_id}' = :'pa'
  and :'snap'::jsonb #>> '{celebrations,0,id}' = :'room' || ':1:' || :'pa', 'a room-mate is told the winner, the SKU and a stable event id');
select tests.ok(not exists (select 1 from jsonb_array_elements(:'snap'::jsonb -> 'celebrations') c, jsonb_object_keys(c) k where k not in ('id', 'player_id', 'sku', 'at')),
  'the entries carry nothing else');
select tests.ok(:'snap' !~ 'balance|inventory|wallet|ledger|purchase|price', 'no wallet, inventory or purchase data in the snapshot');
select tests.ok((select (p ->> 'frame') = 'frame-tea' and p -> 'title' ->> 'sku' = 'title-prince' from jsonb_array_elements(:'snap'::jsonb -> 'players') p where p ->> 'id' = :'pa'),
  'the winner frame and title come with the player as before');
-- Later equipment changes do not rewrite a finished match.
select tests.login(:ua);
select public.equip_item('celebration', 'celebration-no-players') is not null as x \gset
select tests.login(:ub);
select public.get_room_snapshot(:'code') #>> '{celebrations,0,sku}' as later \gset
select tests.ok(:'later' = 'celebration-king', 'switching afterwards changes nothing about the finished match');
select tests.login(:ua);
select public.equip_item('celebration', 'celebration-king') is not null as x \gset
reset role;

-- Never on the way: nothing in a question or the scores.
update public.rooms set phase = 'REVEAL' where id = :'room';
set role authenticated;
select tests.login(:uc);
select tests.ok(public.get_room_snapshot(:'code') -> 'celebrations' = 'null'::jsonb, 'no celebration list outside a finished match');
reset role;
update public.rooms set phase = 'FINISHED' where id = :'room';
select tests.ok((select count(*) = 1 from app_private.match_celebrations where room_id = :'room'), 'finishing again records nothing twice');

-- Old results never replay.
update app_private.match_celebrations set finished_at = now() - interval '31 seconds' where room_id = :'room';
set role authenticated;
select tests.login(:uc);
select tests.ok(public.get_room_snapshot(:'code') -> 'celebrations' = '[]'::jsonb, 'reopening a finished match after the window shows none');
reset role;
update app_private.match_celebrations set finished_at = clock_timestamp() where room_id = :'room';
-- The shop switch is the master switch.
update app_private.shop_rollout set enabled = false;
set role authenticated;
select tests.login(:uc);
select tests.ok(public.get_room_snapshot(:'code') -> 'celebrations' = 'null'::jsonb, 'shop off, no celebrations');
reset role;
update app_private.shop_rollout set enabled = true;

-- Match 2 (play again): two winners tied at the top, a third with nothing equipped tied with them.
select tests.play(:'room', jsonb_build_object(:ua::text, 20, :ub::text, 20, :uc::text, 20, :ud::text, 5));
select tests.ok((select count(*) = 2 and array_agg(sku order by position) = array['celebration-king', 'celebration-suiii']
  from app_private.match_celebrations where room_id = :'room' and session_number = 2),
  'tied winners are all recorded, in the order they joined, and the one with nothing worn is not');
set role authenticated;
select tests.login(:ud);
select public.get_room_snapshot(:'code') as snap2 \gset
select tests.ok(jsonb_array_length(:'snap2'::jsonb -> 'celebrations') = 2
  and :'snap2'::jsonb #>> '{celebrations,0,id}' = :'room' || ':2:' || :'pa'
  and :'snap2'::jsonb #>> '{celebrations,1,id}' = :'room' || ':2:' || :'pb', 'the second match has its own event ids, in server order');
select tests.ok(:'snap2'::jsonb #>> '{celebrations,0,id}' <> :'snap'::jsonb #>> '{celebrations,0,id}', 'replaying the game makes a new event');
reset role;

-- Match 3: nobody scored. Nobody won.
select tests.play(:'room', jsonb_build_object(:ua::text, 0, :ub::text, 0, :uc::text, 0, :ud::text, 0));
select tests.ok(not exists (select 1 from app_private.match_celebrations where room_id = :'room' and session_number = 3), 'no points, no celebration');

-- A winner who took it off, and a solo game.
set role authenticated;
select tests.login(:ua); select public.equip_item('celebration', null) is not null as x \gset
reset role;
select tests.play(:'room', jsonb_build_object(:ua::text, 40, :ub::text, 0, :uc::text, 0, :ud::text, 0));
select tests.ok(not exists (select 1 from app_private.match_celebrations where room_id = :'room' and session_number = 4), 'a winner wearing none has none');
set role authenticated;
select tests.login(:ub);
select tests.ok(public.get_room_snapshot(:'code') -> 'celebrations' = '[]'::jsonb, 'the list is empty, not missing, for a finished match without one');
select tests.login(:ua); select public.equip_item('celebration', 'celebration-king') is not null as x \gset
select (public.create_room('وحيد', 'cat') ->> 'room_id')::uuid as solo \gset
reset role;
select tests.play(:'solo', jsonb_build_object(:ua::text, 50));
select tests.ok((select phase = 'FINISHED' from public.rooms where id = :'solo')
  and not exists (select 1 from app_private.match_celebrations where room_id = :'solo'), 'a solo game has no one to beat');

-- A removed player does not appear, and cleaning up a room takes its record along.
select tests.play(:'room', jsonb_build_object(:ua::text, 40, :ub::text, 0, :uc::text, 0, :ud::text, 0));
update public.players set status = 'removed' where id = :'pa';
set role authenticated;
select tests.login(:uc);
select tests.ok(public.get_room_snapshot(:'code') -> 'celebrations' = '[]'::jsonb, 'someone no longer in the room is not celebrated');
reset role;
delete from public.rooms where id = :'room';
select tests.ok(not exists (select 1 from app_private.match_celebrations where room_id = :'room'), 'deleting the room removes its record');

-- Admins keep their free purchases: the quote is free and the receipt is not a ledger entry --------------
insert into public.player_profiles(id, display_name, avatar) values ('e0000000-0000-0000-0000-00000000ce05','المدير','cat');
insert into app_private.admins(user_id) values ('e0000000-0000-0000-0000-00000000ce05');
set role authenticated;
select set_config('request.jwt.claims', '{"is_anonymous": false}', false);
select tests.login('e0000000-0000-0000-0000-00000000ce05');
select tests.ok((select (i ->> 'price')::int = 0 and (i ->> 'version')::int < 0 from jsonb_array_elements(public.list_catalog() -> 'items') i where i ->> 'sku' = 'celebration-suiii'),
  'an admin is quoted a free celebration');
select tests.ok((public.purchase_item('celebration-suiii', -1, gen_random_uuid()) ->> 'balance')::int = 0, 'and takes it without a debit');
select tests.ok(public.equip_item('celebration', 'celebration-suiii') -> 'equipped' ->> 'celebration' = 'celebration-suiii', 'and wears it');
reset role;
select set_config('request.jwt.claims', '', false);
select tests.ok(not exists (select 1 from public.wallet_ledger where profile_id = 'e0000000-0000-0000-0000-00000000ce05' and kind = 'purchase'), 'no ledger entry for an admin');
-- Only this suite's own profiles: other suites share the database and some of them forge balances on purpose.
select tests.ok(not exists (select 1 from app_private.reconcile_wallets() where profile_id::text like 'e0000000-0000-0000-0000-00000000ce%')
            and not exists (select 1 from app_private.reconcile_inventory() where profile_id::text like 'e0000000-0000-0000-0000-00000000ce%' and profile_id <> 'e0000000-0000-0000-0000-00000000ce05'),
  'wallets and every paid purchase of this suite reconcile');
select 'CELEBRATION TESTS PASSED' as result;
