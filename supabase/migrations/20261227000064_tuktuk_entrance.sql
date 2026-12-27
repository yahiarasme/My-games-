-- One entrance, independent of frames and titles. Reuse the existing shop gate, receipts and inventory.
alter table public.catalog_items drop constraint catalog_items_slot_check,
  add constraint catalog_items_slot_check check (slot in ('frame','title','reaction','entrance'));
alter table public.wallet_equipped drop constraint wallet_equipped_slot_check,
  add constraint wallet_equipped_slot_check check (slot in ('frame','title','entrance'));
insert into public.catalog_items (sku,slot,name,tier,price,sort_order)
values ('entrance-tuktuk','entrance','وسّع يا عم','standard',500,22);

-- Extend the existing responses without changing the wallet lock, admin quotes or grants.
do $patch$
declare
  fn regprocedure;
  original text;
  needle text := $n$'title', (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'title')$n$;
  guard text := $n$p_slot not in ('frame', 'title')$n$;
begin
  foreach fn in array array['public.list_catalog()'::regprocedure, 'public.equip_item(text,text)'::regprocedure] loop
    original := pg_get_functiondef(fn);
    if cardinality(string_to_array(original, needle)) <> 2 then raise exception 'Unexpected equipment response in %',fn; end if;
    if fn = 'public.equip_item(text,text)'::regprocedure then
      if cardinality(string_to_array(original, guard)) <> 2 then raise exception 'Unexpected equipment slots'; end if;
      original := replace(original, guard, $n$p_slot not in ('frame', 'title', 'entrance')$n$);
    end if;
    execute replace(original, needle, needle || $n$,
      'entrance', (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'entrance')$n$);
  end loop;
end;
$patch$;

-- Signal only fresh lobby joins. Equipping mid-lobby cannot manufacture a new entrance.
do $patch$
declare
  original text := pg_get_functiondef('public.get_room_snapshot(text)'::regprocedure);
  needle text := $n$'title', case when exists (select 1 from app_private.shop_rollout where enabled) then$n$;
begin
  if cardinality(string_to_array(original, needle)) <> 2 then raise exception 'Unexpected room snapshot'; end if;
  execute replace(original, needle, $n$'entrance', case when r.phase = 'LOBBY'
             and p.joined_at > now() - interval '10 seconds'
             and exists (select 1 from app_private.shop_rollout where enabled) then
             (select e.sku from public.wallet_equipped e where e.profile_id = p.auth_user_id
              and e.slot = 'entrance' and e.updated_at <= p.joined_at) end,
           $n$ || needle);
end;
$patch$;
