# لَمّة — Arabic party games

Arabic-first, mobile-first party games for friends and family. One person creates a room, everyone joins from their phone with a code or QR, and the server keeps score. No accounts for players.

**Play:** https://yahiarasme.github.io/My-games-/
**Admin:** https://yahiarasme.github.io/My-games-/admin

## Status

| | |
|---|---|
| الأقرب صح (closest number wins) | ✅ Playable end to end |
| المتكرر غلط (unique answers win) | ⏳ Next. Questions can already be prepared in the admin panel |
| الأغلبية تكسب (majority wins) | ⏳ After that. Questions can already be prepared |
| Admin panel (question bank, packs, CSV) | ✅ Live |
| Real phones / real Realtime at a gathering | Not tested yet |

Roadmap: `plan.md` §11. What is built and how it was tested: `plan.md` §19.

## What players get

- Create a room, or join by link, QR or 6-letter code. Name + avatar, no sign-up.
- Choose استضف لعبة to browse and search games, or انضم لغرفة to enter a code. Direct invite links still open the room.
- Hosts choose the game, round count, answer time and difficulty before creating the room. During the lobby only the host can edit them from الإعدادات. Guests see the pack, invitation and roster with a المضيف badge. If the filtered question pool runs short, the point values match the number of rounds actually drawn.
- Each player picks a value from 1 to the configured round count with every answer. Each eligible round spends one value. Missing picks and missed answers use the lowest remaining value. A missed answer earns zero. In every game, round winners earn their own picks, and the highest total wins. The separate final wager does not spend a pick.
- Server-timed questions, one answer each, automatic scoring, reveal, leaderboard and final podium.
- Recovers from refresh, closing the browser, weak or lost connection: same player, saved draft, answer sent once.
- Arabic RTL throughout; Arabic-Indic digits accepted; reduced-motion respected.

## Publishing a game

1. Open الألعاب in the admin panel, then choose لعبة جديدة. Enter the title, author, description and rules. An optional JPG, PNG or WebP cover (up to 8 MB) is cropped and compressed to a square thumbnail in the browser.
2. Choose an existing pack, create a dedicated published pack, or use unpacked questions. The original الأقرب صح uses unpacked questions.
3. Save and open إدارة الأسئلة. New questions inherit the selected rules and pack. Publish the game and its questions. The pack must also be published.
4. Only enabled rules with playable questions appear to hosts. Each successful start or replay counts once. Archiving hides an entry and preserves its play count.

## Admin panel

Sign in at `/admin` with an email and password that has been made an admin.

- Questions for all three games: الأقرب صح (number + unit), المتكرر غلط (accepted answers + alternative spellings), الأغلبية تكسب (2–6 options).
- Search and filter by game, difficulty, status and pack; publish, draft or archive in bulk.
- Packs: a question inside a pack is only used in games when the pack is published.
- CSV import (template inside the panel): every row is checked and nothing is saved until all rows are valid. CSV export in the same format.
- Questions that were already played can be archived but not deleted.

**Add an admin:**
1. Supabase → Authentication → Users → **Add user** (email + password, tick auto-confirm).
2. SQL Editor: `insert into app_private.admins (user_id, email) select id, email from auth.users where email = 'you@example.com';`
3. Remove one: `delete from app_private.admins where email = '…';`

## Stack

React 19 + TypeScript + Vite · Tailwind v4 · Motion · Supabase (Postgres, anonymous Auth, Realtime, RPC) · IndexedDB drafts · GitHub Pages.

All game rules, deadlines and scoring run in Postgres functions. Players never write to tables directly and never see answers before the reveal, including the host.

## Run it yourself

1. **Supabase project**
   - Authentication → Sign In / Providers: turn on **Allow anonymous sign-ins**.
   - Run the migrations in `supabase/migrations/` in order (SQL Editor, or `supabase link` + `supabase db push`):
     1. `…001_core.sql`: schema, security, game engine
     2. `…002_seed_closest.sql`: 24 starter questions
     3. `…003_pin_helper_search_path.sql`
     4. `…004_admin.sql`: admin panel, packs, CSV import
     5. `…005_remove_categories.sql`
     6. `…006_point_picks.sql` (changes the submit RPC, coordinate with the frontend release between games and refresh existing clients)
     7. `…007_game_library.sql` (apply before deploying the library frontend)
     8. `…008_host_setup.sql` (apply before deploying the host setup frontend)
     9. `…009_lobby_card.sql` (extends the cover response with public pack details)
     10. `…010_unique_answer.sql`
     11. `…011_fresh_questions.sql`
     12. `…012_final_wager.sql`
     13. `…013_live_answers.sql`
     14. `…014_unique_point_picks.sql` (shared scoring, apply before deploying the UI)
     15. `…015_pick_outcomes.sql` (personal pick history in room snapshots)
   - Authentication → Rate Limits: anonymous sign-ins are limited per IP. Everyone at one gathering shares one Wi-Fi IP, so raise it for big groups.
2. **App**
   ```bash
   npm install
   cp .env.example .env.local   # Project URL + anon/publishable key from Supabase → Project Settings → API
   npm run dev                  # add -- --host to open it from phones on the same Wi-Fi
   ```
3. **Deploy:** every push to `main` runs the tests, builds and publishes to GitHub Pages (`.github/workflows/pages.yml`). Settings → Pages → Source must be **GitHub Actions**. The Supabase URL and publishable key in the workflow are public by design; repository variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` override them. Never put the service-role key in the app.

## Tests

```bash
npm test                 # unit tests (number parsing, ranking, CSV)
npm run typecheck && npm run lint && npm run build
PGHOST=… PGPORT=… PGUSER=postgres npm run test:db   # game engine + admin SQL tests + 20-player concurrency, on a local PostgreSQL 16
```

Browser end-to-end tests (full game, weak connection/closing the browser, admin panel) run against a local stand-in: see `scripts/e2e/README.md`.

## Free-tier notes

Supabase Free comfortably covers several 20-player rooms at once. A Free project pauses after a week with no activity; data is kept, and you resume it from the dashboard. GitHub Pages is free for public repos.

## Docs

- `context.md`: product brief, non-negotiables, current state. Read first.
- `plan.md`: full scope, roadmap (§11), implementation log (§19)
- `AGENTS.md`: code layout, commands, rules for contributors and AI agents
- `GAME_RULES.md`: rules per game and the question bank
