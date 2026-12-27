-- Smoke test in a subtransaction. Requires an enabled shop and an admin with two unowned items.
do $test$
declare
  actor uuid;
  a public.catalog_items;
  b public.catalog_items;
  rid uuid := gen_random_uuid();
  first_result jsonb;
  before_wallet jsonb;
begin
  select user_id into strict actor from app_private.admins limit 1;
  perform set_config('request.jwt.claim.sub', actor::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub',actor,'is_anonymous',false)::text,true);
  select * into strict a from public.catalog_items c where active and not exists
    (select from public.wallet_inventory i where i.profile_id=actor and i.sku=c.sku) limit 1;
  select * into strict b from public.catalog_items c where active and c.sku<>a.sku and not exists
    (select from public.wallet_inventory i where i.profile_id=actor and i.sku=c.sku) limit 1;
  before_wallet := public.get_wallet();
  if (before_wallet->>'unlimited') is distinct from 'true' or not exists
    (select from jsonb_array_elements(public.list_catalog()->'items') t
      where t->>'sku'=a.sku and (t->>'version')::int=-a.version and (t->>'price')::int=0)
    then raise exception 'admin quote failed'; end if;
  first_result := public.purchase_item(a.sku,-a.version,rid);
  if (first_result#>>'{receipt,delta}') is distinct from '0' or public.get_wallet() is distinct from before_wallet
    or not exists (select from public.wallet_inventory where profile_id=actor and sku=a.sku)
    or public.purchase_item(a.sku,-a.version,rid) is distinct from first_result || '{"replayed":true}'::jsonb
    then raise exception 'free purchase or replay failed'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub',actor,'is_anonymous',true)::text,true);
  if (public.list_catalog()->>'unlimited') is distinct from 'false' then raise exception 'anonymous grant'; end if;
  begin
    perform public.purchase_item(b.sku,-b.version,gen_random_uuid());
    raise exception 'stale free quote accepted';
  exception when others then if sqlerrm not like 'price_changed%' then raise; end if; end;
  raise exception using errcode='ZX001', message='roll back test ownership';
exception when sqlstate 'ZX001' then null;
end;
$test$;
