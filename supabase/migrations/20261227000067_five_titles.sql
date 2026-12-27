-- Five titles, one look each. The other four are retired, not deleted: whoever owns one keeps it, can still
-- wear it and still sees it in مقتنياتي, and nobody new can buy it (051, 053). SKUs, prices and versions stay.
do $$
declare n integer;
begin
  update public.catalog_items c set name = v.name, sort_order = v.sort_order
    from (values ('title-mewalaaha', 'مولّعها', 7), ('title-mahadesh', 'محدش قدّي', 8), ('title-prince', 'برنس الليلة', 9),
                 ('title-lasaa', 'دماغي لاسعة', 10), ('title-hazz', 'المحظوظ', 11)) v(sku, name, sort_order)
   where c.sku = v.sku and c.slot = 'title';
  get diagnostics n = row_count;
  if n <> 5 then raise exception 'Expected five titles, found %', n; end if;

  update public.catalog_items c set active = false, sort_order = v.sort_order
    from (values ('title-aksab', 12), ('title-basha', 13), ('title-rayes', 14), ('title-ghaltan', 15)) v(sku, sort_order)
   where c.sku = v.sku and c.slot = 'title';
  get diagnostics n = row_count;
  if n <> 4 then raise exception 'Expected four retired titles, found %', n; end if;
end;
$$;
