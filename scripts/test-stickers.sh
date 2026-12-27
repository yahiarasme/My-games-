# Sourced by scripts/test-db.sh: sticker suite plus concurrent purchases and replacements (needs $DB and run()).
echo "== stickers: equipment, purchases and admin counts"
run -f supabase/tests/stickers.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
KA='eeeeeeee-0000-0000-0000-0000000000b1'; KB='eeeeeeee-0000-0000-0000-0000000000b2'
run -tA -c "insert into public.player_profiles(id, display_name, avatar) values ('$KA','ستيكر','🦊'),('$KB','ستيكر٢','🐼');
            update app_private.shop_rollout set enabled = true;
            select app_private.post_ledger_entry('$KA', 'ad', 'sfund', 250); select app_private.post_ledger_entry('$KB', 'ad', 'sfund', 100);" >/dev/null
sql_as() { run -tA -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); $2" >/dev/null 2>&1; }
SV() { run -tA -c "select version from public.catalog_items where sku = 'reaction-$1'"; }
# KA has 250: six parallel buyers of five different stickers (100 each, own request ids) fit at most two; KB has 100 and
# sends one request id from six tabs plus six different ids for one sticker: exactly one debit.
i=0; for k in chicken donkey croc cat frog chicken rooster donkey; do
  i=$((i+1)); sql_as "$KA" "select public.purchase_item('reaction-$k', $(SV $k), '$(printf 'cccccccc-0000-0000-0000-%012d' $((i+500)))');" &
done
for a in 1 2 3 4 5 6; do sql_as "$KB" "select public.purchase_item('reaction-cat', $(SV cat), 'dddddddd-0000-0000-0000-0000000000f1');" & done
for a in 1 2 3 4 5 6; do sql_as "$KB" "select public.purchase_item('reaction-cat', $(SV cat), '$(printf 'dddddddd-0000-0000-0000-%012d' $((a+700)))');" & done
wait
read -r ABAL ACOUNT ADUP BBAL BCOUNT REC <<<"$(run -tA -F' ' -c "select
  (select balance from public.wallets where profile_id='$KA'),
  (select count(*) from public.wallet_inventory where profile_id='$KA'),
  (select count(*) - count(distinct sku) from public.wallet_inventory where profile_id='$KA'),
  (select balance from public.wallets where profile_id='$KB'),
  (select count(*) from public.wallet_inventory where profile_id='$KB'),
  (select count(*) from app_private.reconcile_wallets() where profile_id in ('$KA','$KB')) + (select count(*) from app_private.reconcile_inventory() where profile_id in ('$KA','$KB'));")"
echo "a_balance=$ABAL a_items=$ACOUNT dup=$ADUP b_balance=$BBAL b_items=$BCOUNT mismatches=$REC"
[[ "$ABAL" == 50 && "$ACOUNT" == 2 && "$ADUP" == 0 && "$BBAL" == 0 && "$BCOUNT" == 1 && "$REC" == 0 ]] || { echo 'FAIL: sticker purchase concurrency'; exit 1; }
echo 'ok - parallel sticker purchases: no overspend, no duplicate ownership, one debit per request'
# Equipment: three owned premium kinds are tried for slot 1, 2 and 3 at once, from 5 tabs each.
OWNED=$(run -tA -c "select string_agg(substr(sku, 10), ',' order by sku) from public.wallet_inventory where profile_id='$KA'")
K1=${OWNED%%,*}; K2=${OWNED##*,}
for tab in 1 2 3 4 5; do
  sql_as "$KA" "select public.replace_sticker(1, '$K1', 'pro');" &
  sql_as "$KA" "select public.replace_sticker(2, '$K1', 'laugh');" &
  sql_as "$KA" "select public.replace_sticker(3, '$K1', 'doubt');" &
  sql_as "$KA" "select public.replace_sticker(2, '$K2', 'laugh');" &
  sql_as "$KA" "select public.replace_sticker(3, '$K2', 'doubt');" &
done
wait
read -r SLOTS DIST BAD <<<"$(run -tA -F' ' -c "set role authenticated; select set_config('request.jwt.claim.sub','$KA',false) is not null;" -c "select 1" >/dev/null; run -tA -F' ' -c "select
  (select count(*) from public.sticker_equipped where profile_id='$KA'),
  (select count(distinct kind) from public.sticker_equipped where profile_id='$KA'),
  (select count(*) from app_private.reconcile_stickers() where profile_id='$KA');")"
THREE=$(run -tA -c "select jsonb_array_length(app_private.sticker_equipment('$KA')), count(distinct q ->> 'kind') from jsonb_array_elements(app_private.sticker_equipment('$KA')) q" )
echo "rows=$SLOTS distinct_rows=$DIST problems=$BAD effective=$THREE"
[[ "$SLOTS" == "$DIST" && "$BAD" == 0 && "$THREE" == "3|3" ]] || { echo 'FAIL: sticker equipment concurrency'; exit 1; }
echo 'ok - 25 parallel replacements: always exactly three distinct owned stickers'

echo "== reactions: only the three worn stickers"
run -f supabase/tests/sticker_reactions.test.sql 2>&1 | sed -n 's/^psql:.*NOTICE:  //p; /PASSED/p; /FAIL/p; /ERROR/p'
# Concurrency, on a live round where RA owns the chicken and RB answered.
RA='eeeeeeee-0000-0000-0000-0000000000c1'; RB='eeeeeeee-0000-0000-0000-0000000000c2'
val_as() { run -tA -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false) is null;" -c "$2" | tail -1; }
RCODE=$(val_as "$RA" "select public.create_room('أ','🦊') ->> 'code'")
val_as "$RB" "select public.join_room('$RCODE','ب','🐼')" >/dev/null
RROOM=$(run -tA -c "select id from public.rooms where code='$RCODE'")
val_as "$RA" "select public.update_room_settings('$RROOM','closest',1,120)" >/dev/null
val_as "$RA" "select public.start_game('$RROOM')" >/dev/null
RROUND=$(run -tA -c "select id from public.rounds where room_id='$RROOM'")
for u in "$RA" "$RB"; do val_as "$u" "select public.submit_answer('$RROUND','5',gen_random_uuid(),1)" >/dev/null; done
RT=$(run -tA -c "select id from public.players where room_id='$RROOM' and auth_user_id='$RB'")
run -tA -c "insert into public.player_profiles(id, display_name, avatar) values ('$RA','أ','🦊') on conflict do nothing;
            insert into public.wallets(profile_id) values ('$RA') on conflict do nothing;
            insert into public.wallet_inventory(profile_id, sku, request_id) values ('$RA','reaction-chicken',gen_random_uuid()),('$RA','frame-tea',gen_random_uuid());" >/dev/null
RKIND() { run -tA -c "select coalesce((select kind from app_private.answer_reactions where round_id='$RROUND'), 'none')"; }
# 1. A replacement in flight: the reaction waits for it, then is judged by the new equipment.
run -tA -c "begin; set local role authenticated; select set_config('request.jwt.claim.sub','$RA',true); select public.replace_sticker(1,'chicken','pro'); select pg_sleep(1.5); commit;" >/dev/null &
sleep 0.5
OLD=$(run -tA -c "set role authenticated; select set_config('request.jwt.claim.sub','$RA',false); select public.set_answer_reaction('$RROUND','$RT','pro');" 2>&1 || true)
wait
[[ "$OLD" == *sticker_not_equipped* && "$(RKIND)" == none ]] || { echo "FAIL: reaction ignored a replacement in flight: $OLD"; exit 1; }
# 2. A reaction in flight: the replacement waits, both succeed and the reaction stays.
run -tA -c "begin; set local role authenticated; select set_config('request.jwt.claim.sub','$RA',true); select public.set_answer_reaction('$RROUND','$RT','chicken'); select pg_sleep(1.5); commit;" >/dev/null &
sleep 0.5; T0=$(date +%s%N)
sql_as "$RA" "select public.replace_sticker(1,'pro','chicken');"
WAITED=$(( ($(date +%s%N) - T0) / 1000000 )); wait
[[ "$(RKIND)" == chicken && $WAITED -ge 700 ]] || { echo "FAIL: replacement did not wait for the reaction (${WAITED}ms, $(RKIND))"; exit 1; }
echo 'ok - a reaction and a replacement by the same player are applied one after the other, in both orders'
# 3. Reactions, replacements and frame changes together (equip_item bumps the room while it holds the wallet): no deadlock.
DEAD=$(for i in $(seq 1 12); do
  for q in "public.set_answer_reaction('$RROUND','$RT','chicken')" "public.set_answer_reaction('$RROUND','$RT','laugh')" "public.set_answer_reaction('$RROUND','$RT',null)" \
           "public.replace_sticker(1,'chicken','pro')" "public.replace_sticker(1,'pro','chicken')" "public.equip_item('frame','frame-tea')"; do
    { run -tA -c "set role authenticated; select set_config('request.jwt.claim.sub','$RA',false); select $q;" 2>&1 >/dev/null || true; } &
  done; wait
done | grep -v 'sticker_not_equipped\|equipment_changed\|^CONTEXT\|^SQL\|^PL/pgSQL' || true)
RBAD=$(run -tA -c "select count(*) from app_private.reconcile_stickers() where profile_id='$RA'")
[[ -z "$DEAD" && "$RBAD" == 0 ]] || { echo "FAIL: mixed reactions and replacements: $DEAD"; exit 1; }
echo 'ok - 72 parallel reactions, replacements and frame changes: no deadlock, no unexpected error'
