-- Two more lobby entrances in the slot opened by 064. Same wallet, receipts, ownership checks, admin rights and
-- rollout switch: since 066 every function works from the slot, so the catalog rows are the whole change.
insert into public.catalog_items (sku,slot,name,tier,price,sort_order)
values ('entrance-superstar','entrance','نجم الشباك','standard',500,25),
       ('entrance-biker','entrance','عريس الجنة','standard',500,26);
