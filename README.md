# لَمّة — Arabic party games

Arabic-first, mobile-first party games for friends and family. One person creates a room, everyone joins from their phone with a code or QR, and the server keeps score.

**Status:** الأقرب صح is playable end to end. المتكرر غلط and الأغلبية تكسب are next. See `plan.md` §11 for the roadmap and §19 for what is built and tested.

## Run it

1. **Supabase project**
   - Authentication → Sign In / Providers: turn on **Anonymous sign-ins**.
   - SQL Editor: run `supabase/migrations/20261216000001_core.sql`, then `20261216000002_seed_closest.sql`. With the Supabase CLI instead: `supabase link` then `supabase db push`.
   - Database → Publications: check that `rooms` is in `supabase_realtime` (the migration adds it).
   - Authentication → Rate Limits: anonymous sign-ins are limited per IP (30/hour by default). Everyone at one gathering shares a Wi-Fi IP, so raise it if you test a lot in one evening.
2. **App**
   ```bash
   npm install
   cp .env.example .env.local   # Project URL + anon key from Project Settings → API
   npm run dev
   ```
   To test on phones on the same Wi-Fi: `npm run dev -- --host` and open the Network URL.
3. **Deploy**: pushing to `main` publishes to GitHub Pages (`.github/workflows/pages.yml`) at `https://yahiarasme.github.io/My-games-/`. The Supabase URL and publishable key are in the workflow (public by design); repository variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` override them. Pages source must be set to **GitHub Actions** (Settings → Pages). Cloudflare Pages or Vercel also work: build `npm run build`, output `dist`; SPA rewrites are in `public/_redirects` and `vercel.json`.

## Admin panel (`/admin`)

Add and manage questions at `https://yahiarasme.github.io/My-games-/admin`.

First admin, once:
1. Supabase → Authentication → Users → **Add user** → create user with your email and a password (tick auto-confirm).
2. SQL Editor: `insert into app_private.admins (user_id, email) select id, email from auth.users where email = 'you@example.com';`
3. Sign in at `/admin`. Add more admins the same way; remove one with `delete from app_private.admins where email = '…';`

## Docs

- `context.md`: product brief and non-negotiables
- `plan.md`: full scope, roadmap, implementation log
- `AGENTS.md`: code layout, commands, rules for contributors and AI agents
- `GAME_RULES.md`: rules per game
