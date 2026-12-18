# Qeshta · engineering

## 9. Working with AI coding agents

Follow the task guidance in AGENTS.md. Inspect the existing repo, migrations and tests before proposing changes. Do not assume any feature is implemented simply because it appears in a plan.

- Follow existing conventions; make small, focused changes and reuse existing components and contracts.
- Implement one end-to-end vertical slice at a time. Do not rewrite the engine when adding a game.
- Keep client UI, game rules, server authorization and persistence separated. Never trade security or recovery correctness for quick UI demos.
- Avoid unnecessary dependencies, AI calls at runtime, paid services and large decorative assets. Do not introduce new infrastructure without explaining the need and obtaining approval for material scope/cost changes.
- Add or update tests for changed behavior, especially simultaneous submissions, Arabic aliases, ties, deadlines, reconnect, host transfer, authorization and repeated events. Test real mobile browsers before claiming production readiness.
- Do not commit secrets or expose service-role credentials. Use migrations, CI and separate development/production configuration.
- Update documentation when decisions change. Record assumptions, unresolved issues and actual verification results; never claim unrun tests passed.

See [context.md](../../context.md) for the document index.


## Commands

```bash
npm install
cp .env.example .env.local      # add Supabase URL + anon key
npm run dev                     # Vite dev server
npm run typecheck               # tsc -b
npm test                        # Vitest unit tests (src/**/*.test.ts)
npm run lint                    # oxlint
npm run build                   # production build to dist/

# Database engine + admin tests against a throwaway local PostgreSQL 16 (no Supabase needed):
PGHOST=/path/to/socket PGPORT=5432 PGUSER=postgres npm run test:db

# Browser e2e (real Chrome, real SQL, test-only auth/RPC stand-in): see scripts/e2e/README.md
```

`supabase/tests/local_stub.sql` fakes only what the migrations need (`anon`/`authenticated` roles, `auth.uid()`, the Realtime publication). Never run it against a real Supabase project.

## Layout

```
supabase/migrations/   schema, RLS, RPCs, rule modules (SQL) and seed questions
supabase/tests/        engine tests (psql) + local stub
supabase/tests/admin.test.sql  admin permissions, validation, import, playable rules
scripts/test-db.sh     runs engine, admin, fresh question, wager and concurrency tests
scripts/e2e/           browser e2e: game, resilience, admin (+ test-only Supabase stand-in)
src/admin/             /admin panel (lazy-loaded): separate auth session, adminApi, csv, screens
src/lib/               api (RPC wrappers), supabase client, errors (codes → Arabic), numbers, clock, drafts, router, types
src/hooks/             useRoom (snapshot + Realtime + fallbacks), useAnswerSubmission, useCountdown, useFirstSeen, useAction
src/components/        shared UI (ui/ primitives, PlayerAvatar, Timer, Leaderboard, Podium, RoomCode, ConnectionBanner, Screen)
src/games/<game>/      per-game input and reveal components; registry.ts lists games
src/screens/           Home, Profile, JoinRoom, Lobby, RoomSettingsPage, Question, Wager, Reveal, Final, RoomPage (phase switch)
```

