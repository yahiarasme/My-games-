-- فكّة D04 (#111): equipped frames in the room snapshot. Run with scripts/test-db.sh.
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
grant execute on all functions in schema tests to anon, authenticated;
set client_min_messages = notice;

\set ua '''a0000000-0000-0000-0000-0000000000e1'''
\set ub '''b0000000-0000-0000-0000-0000000000e2'''
\set uc '''c0000000-0000-0000-0000-0000000000e3'''
insert into public.player_profiles(id, display_name, avatar) values (:ua,'أ','🦊'),(:ub,'ب','🐼'),(:uc,'ج','🐸');
select app_private.post_ledger_entry(:ua, 'ad', 'fund', 100) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select public.create_room('أ', '🦊') ->> 'code' as code \gset
select tests.login(:ub);
select public.join_room(:'code', 'ب', '🐼') is not null as x \gset
reset role;
select id as room from public.rooms where code = :'code' \gset
update app_private.shop_rollout set enabled = true;

-- Shop on: equipped frame travels in the snapshot, only as a SKU --------------------------------
set role authenticated;
select tests.login(:ua);
select public.purchase_item('frame-tea', 1, gen_random_uuid()) is not null as x \gset
reset role;
select state_version as v0 from public.rooms where id = :'room' \gset
set role authenticated;
select tests.login(:ua);
select public.equip_item('frame', 'frame-tea') is not null as x \gset
reset role;
select tests.ok((select state_version > :v0 from public.rooms where id = :'room'), 'equipping bumps the room so other phones refresh');
set role authenticated;
select tests.login(:ub);
select public.get_room_snapshot(:'code') as snap \gset
select tests.ok((select p ->> 'frame' = 'frame-tea' from jsonb_array_elements(:'snap'::jsonb -> 'players') p where p ->> 'display_name' = 'أ'), 'room-mate sees the equipped frame');
select tests.ok((select p -> 'frame' = 'null'::jsonb or not (p ? 'frame') from jsonb_array_elements(:'snap'::jsonb -> 'players') p where p ->> 'display_name' = 'ب'), 'a player without a frame shows none');
select tests.ok(not exists (select 1 from jsonb_array_elements(:'snap'::jsonb -> 'players') p, jsonb_object_keys(p) k
                             where k not in ('id', 'display_name', 'avatar', 'role', 'score', 'frame', 'title', 'entrance', 'lobby_entrance')), 'player entries carry no wallet, receipt or inventory fields');
select tests.ok(:'snap' !~ 'balance|receipt|inventory|wallet', 'snapshot mentions no balance, receipt, inventory or wallet');
-- Not a member: no snapshot at all.
select tests.login(:uc);
do $$ begin
  begin perform public.get_room_snapshot((select code from public.rooms order by created_at desc limit 1)); raise exception 'FAIL: outsider read the room';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
end $$;
select tests.ok(true, 'a non-member cannot read the room or its frames');

-- Removing the frame refreshes too; shop off hides frames -----------------------------------------
select tests.login(:ua);
reset role;
select state_version as v1 from public.rooms where id = :'room' \gset
set role authenticated;
select tests.login(:ua);
select public.equip_item('frame', null) is not null as x \gset
reset role;
select tests.ok((select state_version > :v1 from public.rooms where id = :'room'), 'removing the frame bumps the room');
set role authenticated;
select tests.login(:ua);
select public.equip_item('frame', 'frame-tea') is not null as x \gset
reset role;
-- Titles: bought and worn separately from the frame, shared as text, with the frame untouched ---
select app_private.post_ledger_entry(:ua, 'ad', 'fund2', 100) is not null as x \gset
set role authenticated;
select tests.login(:ua);
select public.purchase_item('title-prince', 1, gen_random_uuid()) is not null as x \gset
reset role;
select state_version as v2 from public.rooms where id = :'room' \gset
set role authenticated;
select tests.login(:ua);
select tests.ok(public.equip_item('title', 'title-prince') -> 'equipped' ->> 'title' = 'title-prince'
                and public.list_catalog() -> 'equipped' ->> 'frame' = 'frame-tea', 'a title and a frame are worn together');
reset role;
select tests.ok((select state_version > :v2 from public.rooms where id = :'room'), 'wearing a title bumps the room');
set role authenticated;
select tests.login(:ub);
select public.get_room_snapshot(:'code') as snap3 \gset
select tests.ok((select p -> 'title' = jsonb_build_object('sku', 'title-prince', 'name', 'برنس الليلة') and p ->> 'frame' = 'frame-tea' from jsonb_array_elements(:'snap3'::jsonb -> 'players') p where p ->> 'display_name' = 'أ'), 'room-mate sees the title SKU and name beside the frame');
select tests.ok((select p -> 'title' = 'null'::jsonb from jsonb_array_elements(:'snap3'::jsonb -> 'players') p where p ->> 'display_name' = 'ب'), 'a player without a title shows none');
select tests.login(:ua);
select tests.ok(public.equip_item('title', null) -> 'equipped' -> 'title' = 'null'::jsonb
                and public.list_catalog() -> 'equipped' ->> 'frame' = 'frame-tea', 'removing the title keeps the frame');
select public.equip_item('title', 'title-prince') is not null as x \gset
reset role;
update app_private.shop_rollout set enabled = false;
set role authenticated;
select tests.login(:ub);
select public.get_room_snapshot(:'code') as snap2 \gset
select tests.ok(not exists (select 1 from jsonb_array_elements(:'snap2'::jsonb -> 'players') p where p ->> 'frame' is not null), 'with the shop off no frame is shared');
select tests.ok(not exists (select 1 from jsonb_array_elements(:'snap2'::jsonb -> 'players') p where p ->> 'title' is not null), 'with the shop off no title is shared');
reset role;
update app_private.shop_rollout set enabled = true;

-- A purchase never auto-activates an entrance. It takes effect on the next membership.
select app_private.post_ledger_entry(:ua, 'ad', 'tuk-fund', 500);
set role authenticated;
select tests.login(:ua);
select public.purchase_item('entrance-tuktuk', 1, gen_random_uuid()) as receipt \gset
select tests.ok((:'receipt'::jsonb #>> '{receipt,price}')::int = 500, 'tuk-tuk costs 500');
select tests.ok(public.list_catalog() #>> '{equipped,entrance}' is null, 'purchase alone does not activate');
select tests.ok(public.equip_item('entrance','entrance-tuktuk') #>> '{equipped,entrance}' = 'entrance-tuktuk', 'activate');
select tests.ok(not exists (select from jsonb_array_elements(public.get_room_snapshot(:'code')->'players') p
 where p->>'entrance' is not null), 'equipping does not replay the current lobby');
select public.create_room('أ','🦊')->>'code' as next_code \gset
select tests.login(:ub);
select public.join_room(:'next_code','ب','🐼');
select tests.ok((select p->>'entrance'='entrance-tuktuk' and p->>'frame'='frame-tea' and p#>>'{title,sku}'='title-prince'
 from jsonb_array_elements(public.get_room_snapshot(:'next_code')->'players') p where p->>'display_name'='أ'), 'roommate sees all three cosmetics');
select tests.login(:ua);
select public.get_room_snapshot(:'next_code')#>>'{room,id}' as rid \gset
select public.prepare_host_entrance(:'rid') as cue \gset
select tests.ok(public.prepare_host_entrance(:'rid')=:'cue'::timestamptz,'opening is idempotent');
reset role;
update public.players set joined_at=now()-interval '1 minute' where room_id=:'rid';
set role authenticated;
select tests.login(:ub);
select public.get_room_snapshot(:'next_code') as opened \gset
select tests.ok((:'opened'::jsonb#>>'{room,host_intro_at}')::timestamptz=:'cue'::timestamptz
 and :'opened'::jsonb#>>'{room,phase}'='LOBBY' and :'opened'::jsonb->>'round' is null,'opening precedes question');
select tests.ok((select p->>'lobby_entrance'='entrance-tuktuk' and p->>'entrance' is null
 from jsonb_array_elements(:'opened'::jsonb->'players') p where p->>'display_name'='أ'), 'badge outlives arrival');
reset role;
update app_private.shop_rollout set enabled=false;
set role authenticated;
select tests.login(:ua);
select tests.ok(public.get_room_snapshot(:'next_code')::text not like '%entrance-tuktuk%'
 and public.get_room_snapshot(:'next_code')#>>'{room,host_intro_at}' is null,'rollout hides entrance and cue');
reset role;
update app_private.shop_rollout set enabled=true;
set role authenticated;
select tests.login(:ua);
select tests.ok(public.equip_item('entrance',null)#>>'{equipped,entrance}' is null, 'deactivate entrance');
reset role;
select 'ROOM FRAMES TESTS PASSED' as result;
