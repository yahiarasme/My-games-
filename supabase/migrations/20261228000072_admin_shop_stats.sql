-- Admin-only shop statistics: what sells and what players actually wear. Read only, counts and totals, never player ids,
-- receipts or request ids. Revenue comes from the append-only ledger (paid purchases only: an admin's free test purchases
-- have delta 0 and count as grants, not sales).
create function public.admin_shop_stats(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  d integer := least(greatest(coalesce(p_days, 30), 1), 365);
  since timestamptz := now() - make_interval(days => d);
begin
  perform app_private.require_admin();
  return jsonb_build_object(
    'days', d,
    'totals', jsonb_build_object(
      'paid_sales', (select count(*) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0),
      'revenue', coalesce((select sum(-l.delta) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0), 0),
      'buyers', (select count(distinct l.profile_id) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0),
      'paid_sales_period', (select count(*) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 and l.event_at >= since),
      'revenue_period', coalesce((select sum(-l.delta) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 and l.event_at >= since), 0),
      'buyers_period', (select count(distinct l.profile_id) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 and l.event_at >= since)),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'sku', c.sku, 'slot', c.slot, 'name', c.name, 'price', c.price, 'active', c.active,
        'owners', (select count(*) from public.wallet_inventory i where i.sku = c.sku),
        'paid_sales', (select count(*) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 and l.sku = c.sku),
        'revenue', coalesce((select sum(-l.delta) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 and l.sku = c.sku), 0),
        'sales_period', (select count(*) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 and l.sku = c.sku and l.event_at >= since),
        'revenue_period', coalesce((select sum(-l.delta) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 and l.sku = c.sku and l.event_at >= since), 0),
        'last_sale_at', (select max(l.event_at) from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 and l.sku = c.sku),
        'equipped', case when c.slot = 'reaction'
                      then (select count(*) from public.sticker_equipped s where 'reaction-' || s.kind = c.sku)
                      else (select count(*) from public.wallet_equipped e where e.sku = c.sku) end,
        -- Celebrations are the one cosmetic with a record of real use: every win that played it.
        'times_shown', case when c.slot = 'celebration'
                         then (select count(*) from app_private.match_celebrations m where m.sku = c.sku) end)
        order by c.sort_order, c.sku) from public.catalog_items c), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', g.day, 'sales', coalesce(s.sales, 0), 'revenue', coalesce(s.revenue, 0)) order by g.day)
      from generate_series((now() at time zone 'Africa/Cairo')::date - 13, (now() at time zone 'Africa/Cairo')::date, interval '1 day') as g(day)
      left join (select (l.event_at at time zone 'Africa/Cairo')::date as day, count(*) as sales, sum(-l.delta) as revenue
                 from public.wallet_ledger l where l.kind = 'purchase' and l.delta < 0 group by 1) s on s.day = g.day::date), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_shop_stats(integer) from public, anon;
grant execute on function public.admin_shop_stats(integer) to authenticated;
