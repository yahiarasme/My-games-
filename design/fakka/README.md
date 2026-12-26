Run `npm run dev` and open `/design/fakka/`. This isolated Vite entry uses sample data only. Home and profile are abbreviated layouts. The play buttons skip gameplay. B01 coin artwork is provisional.

For #88 compare `?page=home` and `?page=profile` with `&balance=0`, `75` or `99999` and `&name=يحيى حسام الدين Yahia`. Check that the same primary action keeps its bounding box at each width and that keyboard focus reaches the balance. Typecheck with `npx tsc -p design/fakka`.
