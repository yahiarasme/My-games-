# Sourced by scripts/test-db.sh: shop suite plus concurrent purchases (needs $DB and run()).
echo "== shop: catalog, purchases, equip and permissions"
run -f supabase/tests/shop.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
SP='eeeeeeee-0000-0000-0000-0000000000a1'; SQ='eeeeeeee-0000-0000-0000-0000000000a2'
run -tA -c "insert into public.player_profiles(id, display_name, avatar) values ('$SP','متسوق','🦊'),('$SQ','متسوق٢','🐼');
            update app_private.shop_rollout set enabled = true;
            select app_private.post_ledger_entry('$SP', 'ad', 'fund', 200); select app_private.post_ledger_entry('$SQ', 'ad', 'fund', 300);" >/dev/null
buy() { run -tA -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); select public.purchase_item('$2', 1, '$3');" >/dev/null 2>&1; }
# 200 funds: 8 parallel purchases of 5 standard frames (75 each) with distinct request ids, plus a premium and repeated tabs of one request.
i=0; for sku in frame-tea frame-nile frame-falafel frame-lantern frame-spark frame-tea frame-nile frame-sun; do
  i=$((i+1)); buy "$SP" "$sku" "$(printf 'cccccccc-0000-0000-0000-%012d' "$i")" &
done
for a in 1 2 3 4; do buy "$SP" frame-tea 'cccccccc-0000-0000-0000-000000000099' & done
# SQ: the same request id from 6 parallel tabs and one SKU with six different ids: exactly one debit each.
for a in 1 2 3 4 5 6; do buy "$SQ" frame-sun 'dddddddd-0000-0000-0000-000000000001' & done
for a in 1 2 3 4 5 6; do buy "$SQ" frame-spark "$(printf 'dddddddd-0000-0000-0000-%012d' $((a+10)))" & done
wait
read -r PBAL PCOUNT PDUP QBAL QCOUNT REC <<<"$(run -tA -F' ' -c "select
  (select balance from public.wallets where profile_id='$SP'),
  (select count(*) from public.wallet_inventory where profile_id='$SP'),
  (select count(*) - count(distinct sku) from public.wallet_inventory where profile_id='$SP'),
  (select balance from public.wallets where profile_id='$SQ'),
  (select count(*) from public.wallet_inventory where profile_id='$SQ'),
  (select count(*) from app_private.reconcile_wallets() where profile_id in ('$SP','$SQ')) + (select count(*) from app_private.reconcile_inventory() where profile_id in ('$SP','$SQ'));")"
echo "p_balance=$PBAL p_items=$PCOUNT dup=$PDUP q_balance=$QBAL q_items=$QCOUNT mismatches=$REC"
# P: 200 funds buys at most two 75 frames (150) and then nothing else fits except none: balance in {50..}, never negative, no duplicate SKU.
[[ "$PBAL" -ge 0 && "$PDUP" == 0 && "$REC" == 0 ]] || { echo 'FAIL: shop concurrency (P)'; exit 1; }
SPENT=$(run -tA -c "select 200 - balance from public.wallets where profile_id='$SP'")
OWNED_VALUE=$(run -tA -c "select coalesce(sum(c.price),0) from public.wallet_inventory i join public.catalog_items c using (sku) where i.profile_id='$SP'")
[[ "$SPENT" == "$OWNED_VALUE" ]] || { echo 'FAIL: spent amount differs from owned value'; exit 1; }
# Q: 300 funds, premium (200) once and spark (200) impossible after: one item, one debit of 200.
[[ "$QBAL" == 100 && "$QCOUNT" == 1 ]] || { echo 'FAIL: shop concurrency (Q)'; exit 1; }
echo 'ok - parallel purchases serialised: no duplicates, no negative balance, spend equals owned value, ledger and inventory reconcile'
