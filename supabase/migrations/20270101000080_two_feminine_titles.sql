-- Two more titles, priced like the rest (50): «الملكة» and «Just a girl». The look ships in the app by SKU.
insert into public.catalog_items (sku, slot, name, tier, price, sort_order) values
  ('title-queen', 'title', 'الملكة', 'standard', 50, 36),
  ('title-girl', 'title', 'Just a girl', 'standard', 50, 37)
on conflict (sku) do nothing;
