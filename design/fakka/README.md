Run `npm run dev` and open `/design/fakka/`. This isolated Vite entry uses sample data only. Home and profile are abbreviated layouts. The play buttons skip gameplay. B01 coin artwork is provisional.

For #88 compare `?page=home` and `?page=profile` with `&balance=0`, `75` or `99999` and `&name=يحيى حسام الدين Yahia`. Check that the same primary action keeps its bounding box at each width and that keyboard focus reaches the balance. Typecheck with `npx tsc -p design/fakka`.

For #89 use `?page=result&state=first`. Try returning, capped, quota, unavailable, offline, canceled, retry, pending and verified. Verify continued access to كمّل and simulate cancellation or verification. The returning example is a second match without a win. The preview resets on navigation.

For #90 open the balance on either page. Try Escape, backdrop and close button and verify focus returns to the trigger. Switch between history and daily limits. Compare `?guest=no`, `?balance=0`, `?state=capped`, `?state=offline`, `?state=unavailable`, `?state=error`. The ledger is a recent activity sample, not a reconstruction of the full balance.

For #94 to #97 open `?page=shop&balance=70` (or `100`, `75`, `0`, `500`) and `?page=inventory`. Open a frame to preview it on the avatar, buy, equip, switch and remove. At 70, the item shows فاضلك ٥ فكّة and ألمّ فكّة keeps the selected item. The collapsible panel sets balances, makes the next request fail and resets. State is local only. Run `python design/fakka/check-shop.py` with the dev server running. Asset rules are in docs/economy/frames.md.

## #101 · Frame unlock and play preview

Open `?page=shop&balance=500`. Purchase an item, equip it and open جرّب في الماتش. This uses fixture ownership and the leaderboard with six sample players. No remote profile data is read or written. Both price tiers now have continuous detail motion. Keep the 1.3 centered frame treatment in the shop. Standings use the approved 60px animated frame on a centered 36px avatar. The illustrated edges can extend over the avatar perimeter. The reduced-motion fallback is the static WebP. The unlock uses a per-item tab key because the fixture models permanent ownership. Live integration must pass verified equipment per membership and scope ownership events to the actual profile and receipt.
For #90 open the balance on either page. Try Escape, backdrop and close button and verify focus returns to the trigger. Switch between history and daily limits. Compare `?guest=no`, `?balance=0`, `?state=capped`, `?state=offline`, `?state=unavailable`, `?state=error`. The ledger is a recent activity sample, not a reconstruction of the full balance.
For #91 open ?page=result. The coin turns once over 2.4 seconds on positive reward previews. Reduced motion and capped receipts remain static. This fixture has no live receipt or wallet connection.
For #92 try ?page=result&balance=75&receipt=demo1. The balance parameter is the starting fixture balance. Refresh keeps the same receipt static. Use a fresh receipt for another preview. Continue immediately to inspect the updated demo balance. No server writes.

Integration note: the approved production components now live in `src/economy/ui/` (shop, item sheet, inventory, wallet sheet, reward, coin) and are shared by this preview and the real app. The real app reads and writes through RPCs (`RpcShopProvider`, `useWallet`, `useMatchReward`) and stays hidden unless `VITE_FAKKA=on`. This folder keeps only the preview harness (`preview.tsx`, `ShopPrototype.tsx`, `Standings.tsx`, `Balance.tsx` lobby layout).
