Run `npm run dev` and open `/design/fakka/`. This isolated Vite entry uses sample data only. Home and profile are abbreviated layouts. The play buttons skip gameplay. B01 coin artwork is provisional.

For #88 compare `?page=home` and `?page=profile` with `&balance=0`, `75` or `99999` and `&name=يحيى حسام الدين Yahia`. Check that the same primary action keeps its bounding box at each width and that keyboard focus reaches the balance. Typecheck with `npx tsc -p design/fakka`.

For #89 use `?page=result&state=first`. Try returning, capped, quota, unavailable, offline, canceled, retry, pending and verified. Verify continued access to كمّل and simulate cancellation or verification. The returning example is a second match without a win. The preview resets on navigation.
