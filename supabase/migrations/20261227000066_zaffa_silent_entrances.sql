-- Two more lobby entrances in the slot opened by 064. Same wallet, receipts, ownership checks and rollout switch.
insert into public.catalog_items (sku,slot,name,tier,price,sort_order)
values ('entrance-zaffa','entrance','الزفّة البلدي','standard',500,23),
       ('entrance-silent','entrance','في صمت','standard',500,24);

-- 065 announced an opening for the tuk-tuk only. equip_item already guarantees that whatever is in the
-- entrance slot is an owned catalog entrance, so the slot itself is the check. The body is otherwise
-- unchanged, and create or replace keeps the owner and the grants.
do $patch$
declare
  original text := pg_get_functiondef('public.prepare_host_entrance(uuid)'::regprocedure);
  needle text := $n$ and sku='entrance-tuktuk'$n$;
begin
  if cardinality(string_to_array(original, needle)) <> 2 then raise exception 'Unexpected host entrance check'; end if;
  execute replace(original, needle, '');
end;
$patch$;

-- 065 left this table without row level security, which every other table has. It is already closed to all API
-- roles and is only touched by security definer functions, so nothing changes for players.
alter table app_private.lobby_openings enable row level security;
