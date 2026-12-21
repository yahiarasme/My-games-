# قِشطة — Arabic party games

Arabic-first, mobile-first party games for friends and family. One person creates a room, everyone joins from their phone with a code or QR, and the server keeps score. Players can use a persistent guest identity; Google registration is optional.

[Play on games.yahiarasme.com](https://games.yahiarasme.com/) · [Admin panel](https://games.yahiarasme.com/admin)

## Status

| Game | Availability | How to win a regular round |
|---|---|---|
| الأقرب صح | Live | Give the closest number to the target. Tied players can all win. |
| المتكرر غلط | Live | Give a valid answer that nobody else submitted. Alternate spellings of the same answer count as duplicates. |
| طلّع المشترك | Built, testers only | Four or five words are shown; type the one thing they share. Every accepted answer wins its value; host judges unknown answers. |
| امشي مع الأغلبية | Built, testers only | The most-chosen option wins (needs 2+ votes; ties all win). Hidden from everyone but testers until playtested. |

## Player identity — Phase 1

- First visit or first invite: choose a name and one of 20 Egyptian characters. The saved profile follows the same Supabase user across rooms and refreshes; returning players do not repeat setup. Open **ملفي الشخصي** from home to change name/avatar. Edits apply to future memberships, not games already in progress.
- Guests play normally. Linking Google uses Supabase `linkIdentity` on the existing user UUID, preserving the profile, memberships, question history and completed match results. Returning Google users can sign in on a new device. A conflict with another existing Google account is not an automatic merge: the guest is retained and can choose a different Google account. Guests who clear browser data cannot restore their old identity unless already linked.
- Migration 018 adds `player_profiles` (ID = auth user UUID) and `player_match_results` (one standing per room/session/player with score, competition rank, player count, game and finish time). The server captures final results in the same transaction as FINISHED. Replay and room cleanup preserve history. Old room identities are backfilled without guessing historical results; old emoji remain visible until edited.
- Profile/results have owner-only read RLS, no client table writes, and authenticated-only RPCs derive identity independently of client input. No statistics, achievements, leaderboards or social UI yet.

### Google setup — staging first, after review approval

1. In a separate development/staging Supabase project enable anonymous sign-ins and manual identity linking under Authentication → Sign In / Providers. Enable Google and configure the Google OAuth client ID and secret there (never in Vite).
2. In Google Cloud configure the OAuth consent screen and authorized redirect URI supplied by Supabase (normally `https://<project-ref>.supabase.co/auth/v1/callback`). In Supabase Authentication → URL Configuration set the staging site URL and allow only the intended app redirects for home, profile, profile edit (`/profile/edit`), host/join, and invite routes. Do not make unrelated redirects permissive.
3. Apply migration 018 to staging first; run the app against staging. Test new guest → Google link, same UUID and results, Google sign-in on another browser, explicit sign-out, cancelled consent, conflicting already-linked account, direct invite callback, and refresh. Set rate limits and consider CAPTCHA before public launch.
4. Migration 018 was applied before the approved Phase 1 client release. Verify Google login and linking on the production domain.

## Playing a match

1. Choose **لمّ الشلة** to search the library and choose a pack, round count and answer time. Regular rounds draw from all available difficulty levels. In the lobby, the host can change settings from **الإعدادات**.
2. Guests choose **ادخل مع صحابك** and enter the six-character code, or open an invite link or QR code. Everyone sees the pack and player list. The **كبير القعدة** badge identifies the host.
3. Submit one answer and choose how many points to play for. In **المتكرر غلط**, a confirmed submission unlocks the live answer list. The answer key, judgments and other players’ picks stay hidden until reveal.
4. At reveal, only the host can tap the pencil to change a submitted answer’s verdict. This updates that player’s points and rank for the match, even on a duplicate. It leaves other players’ awards and the question bank unchanged. Opening the scoreboard marks untouched pending answers wrong.
5. The trophy opens standings for the viewer. The host’s **شوف الترتيب** shows the scoreboard to everyone. Scores count up or down, then rows move to the new ranks. The host can return to the answers or continue to the next question, wager or final podium. The next question timer waits for the host.

## Room sounds

Use the speaker in the room header or on the question timer. Hosts start with sound enabled and guests start muted. The browser remembers each role separately. Audio needs a user gesture in the room. If a clip is unavailable, play continues. No server settings or migrations are required.

## Scoring

- For N regular rounds, each player gets values 1 through N. If the pack has fewer eligible questions than requested, the game uses the actual round count. Each eligible player spends one value per round. Winners earn that value and everyone else earns zero.
- An omitted pick uses the lowest remaining value. A timeout spends the lowest remaining value for zero points. Spectators spend nothing. A new match resets the picks.
- The result badge keeps the original pick visible. Green means points earned and red means zero. Later questions mark spent picks with a check or cross. Picks run left to right, five per row.
- **المتكرر غلط** can end with a separate wager. Players vote on difficulty and privately choose 0 or 20 before seeing the question. A 20-point wager wins or loses 20. A zero wager still participates in duplicate detection. If no qualifying question remains, the match goes straight to results.
- Highest total wins. Equal totals share a rank. See [GAME_RULES.md](GAME_RULES.md) for the full rules.

## Publishing a game

1. Open الألعاب in the admin panel, then choose لعبة جديدة. Enter the title, author, description and rules. An optional JPG, PNG or WebP cover (up to 8 MB) is cropped and compressed to a square thumbnail in the browser.
2. Choose an existing pack, create a dedicated published pack, or use unpacked questions. The original الأقرب صح uses unpacked questions.
3. Save and open إدارة الأسئلة. New questions inherit the selected rules and pack. Publish the game and its questions. The pack must also be published.
4. Only enabled rules with playable questions appear to hosts. Each successful start or replay counts once. Archiving hides an entry and preserves its play count.

## Admin panel

Sign in at `/admin` with an email and password that has been made an admin.

- Questions for all three games: الأقرب صح (number + unit), المتكرر غلط (accepted answers + alternative spellings), امشي مع الأغلبية (2–6 options).
- Search and filter by game, difficulty, status and pack; publish, draft or archive in bulk.
- Packs: a question inside a pack is only used in games when the pack is published.
- CSV import (template inside the panel): every row is checked and nothing is saved until all rows are valid. CSV export in the same format.
- Questions that were already played can be archived but not deleted.

**Add an admin:**
1. Supabase → Authentication → Users → **Add user** (email + password, tick auto-confirm).
2. SQL Editor: `insert into app_private.admins (user_id, email) select id, email from auth.users where email = 'you@example.com';`
3. Remove one: `delete from app_private.admins where email = '…';`

## Stack

React 19 + TypeScript + Vite · Tailwind v4 · Motion · Supabase (Postgres, anonymous/Google Auth, Realtime, RPC) · IndexedDB drafts · Cloudflare hosting.

Postgres functions enforce game rules, deadlines and scoring. Clients use authenticated RPCs for game actions and fetch room state through `get_room_snapshot`. Realtime signals trigger a refresh, with polling as a fallback.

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
     16. `…016_player_review.sql` (host-only per-player score corrections)
     17. `…017_scoreboard.sql` (shared standings during reveal)
     18. `…018_player_identity.sql`
   - Authentication → Rate Limits: anonymous sign-ins are limited per IP. Everyone at one gathering shares one Wi-Fi IP, so raise it for big groups.
2. **App**
   ```bash
   npm install
   cp .env.example .env.local   # Project URL + anon/publishable key from Supabase → Project Settings → API
   npm run dev                  # add -- --host to open it from phones on the same Wi-Fi
   ```
3. **Deploy**
   - Apply any required database migrations before releasing the matching client.
   - Cloudflare serves the production domain from `dist/`. Build with `npm run build` at the site root. Keep SPA routing enabled for direct links such as `/r/CODE` and `/admin`. Check [wrangler.jsonc](wrangler.jsonc) for the asset configuration.
   - GitHub Actions runs tests and a production build on `main`. Cloudflare handles deployment.
   - Only use a public Supabase URL and publishable key in the client. Never include service-role credentials.

## Tests

```bash
npm test                 # unit tests (number parsing, ranking, CSV)
npm run typecheck && npm run lint && npm run build
PGHOST=… PGPORT=… PGUSER=postgres npm run test:db   # game engine + admin SQL tests + 20-player concurrency, on a local PostgreSQL 16
```

The [browser suites](scripts/e2e/README.md) use local PostgreSQL and a test stand-in for authentication and RPCs. They cover both games, host review, standings, wagers, keyboard layouts, recovery and admin flows. Real-device testing at a gathering with Supabase Realtime is still open.

## Docs

- [Topic index](context.md) — follow the relevant feature link.
- [Scope and roadmap](plan.md) and [implementation history](CHANGELOG.md)
- `AGENTS.md`: task scope, checks and contributor rules
- `GAME_RULES.md`: rules per game and the question bank

### Public legal pages

The bilingual Privacy Policy (`/privacy/`) and Terms of Service (`/terms/`) are independent static Vite HTML entries with shared brand typography and colors. They need no account or Supabase session. The homepage footer links to both. Keep their disclosures aligned with actual backend and player identity behavior; review them before enabling additional data collection. No self-service deletion is implemented.
