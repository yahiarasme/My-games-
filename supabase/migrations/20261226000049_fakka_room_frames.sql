-- فكّة D04 (#111): share only the equipped frame with room-mates.
--  * get_room_snapshot players carry `frame` (the equipped frame SKU or null) once the shop is enabled.
--    Wallet, receipts and inventory never enter a room view.
--  * equip_item refreshes the rooms the caller is actively in, through app_private.bump, so other
--    phones see the change from Realtime without polling. It never touches timers, scores or phases.

do $patch$
declare
  original text := pg_get_functiondef('public.get_room_snapshot(text)'::regprocedure);
  needle text := $n$'score', coalesce(t.total, 0)) order by p.joined_at), '[]')$n$;
  replacement text := $r$'score', coalesce(t.total, 0),
           'frame', case when exists (select 1 from app_private.shop_rollout where enabled) then
             (select e.sku from public.wallet_equipped e where e.profile_id = p.auth_user_id and e.slot = 'frame') end) order by p.joined_at), '[]')$r$;
begin
  if cardinality(string_to_array(original, needle)) <> 2 then raise exception 'Unexpected snapshot players list'; end if;
  execute replace(original, needle, replacement);
end;
$patch$;

create or replace function public.equip_item(p_slot text, p_sku text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := app_private.require_shop(); r record;
begin
  if p_slot is distinct from 'frame' then perform app_private.fail('invalid_request'); end if;
  insert into public.wallets(profile_id) values (uid) on conflict do nothing;
  perform 1 from public.wallets where profile_id = uid for update;
  if p_sku is null then
    delete from public.wallet_equipped where profile_id = uid and slot = p_slot;
  else
    if not exists (select 1 from public.wallet_inventory where profile_id = uid and sku = p_sku)
       or not exists (select 1 from public.catalog_items where sku = p_sku and slot = p_slot) then
      perform app_private.fail('not_owned');
    end if;
    insert into public.wallet_equipped(profile_id, slot, sku) values (uid, p_slot, p_sku)
      on conflict (profile_id, slot) do update set sku = excluded.sku, updated_at = now();
  end if;
  for r in select distinct pl.room_id from public.players pl where pl.auth_user_id = uid and pl.status = 'active' loop
    perform app_private.bump(r.room_id);
  end loop;
  return jsonb_build_object('equipped', jsonb_build_object('frame',
    (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'frame')));
end;
$$;
