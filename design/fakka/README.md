Run `npm run dev` and open `/design/fakka/`. This isolated Vite entry uses sample data only. Home and profile are abbreviated layouts. The play buttons skip gameplay. B01 coin artwork is provisional.

For #88 compare `?page=home` and `?page=profile` with `&balance=0`, `75` or `99999` and `&name=يحيى حسام الدين Yahia`. Check that the same primary action keeps its bounding box at each width and that keyboard focus reaches the balance. Typecheck with `npx tsc -p design/fakka`.

For #89 use `?page=result&state=first`. Try returning, capped, quota, unavailable, offline, canceled, retry, pending and verified. Verify continued access to كمّل and simulate cancellation or verification. The returning example is a second match without a win. The preview resets on navigation.

For #90 open the balance on either page. Try Escape, backdrop and close button and verify focus returns to the trigger. Switch between history and daily limits. Compare `?guest=no`, `?balance=0`, `?state=capped`, `?state=offline`, `?state=unavailable`, `?state=error`. The ledger is a recent activity sample, not a reconstruction of the full balance.

For #94 to #97 open `?page=shop&balance=70` (or `100`, `75`, `0`, `500`) and `?page=inventory`. Open a frame to preview it on the avatar, buy, equip, switch and remove. At 70, the item shows فاضلك ٥ فكّة and ألمّ فكّة keeps the selected item. The collapsible panel sets balances, makes the next request fail and resets. State is local only. Run `python design/fakka/check-shop.py` with the dev server running. Asset rules are in docs/economy/frames.md.
