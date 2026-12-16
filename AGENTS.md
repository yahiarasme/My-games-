# AGENTS.md — working in this repo

Read `context.md` first, then the relevant sections of `plan.md` (§11 roadmap, §19 implementation log). Rules per game are in `GAME_RULES.md`.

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
scripts/test-db.sh     runs engine + admin tests + 20-player concurrency test
scripts/e2e/           browser e2e: game, resilience, admin (+ test-only Supabase stand-in)
src/admin/             /admin panel (lazy-loaded): separate auth session, adminApi, csv, screens
src/lib/               api (RPC wrappers), supabase client, errors (codes → Arabic), numbers, clock, drafts, router, types
src/hooks/             useRoom (snapshot + Realtime + fallbacks), useAnswerSubmission, useCountdown, useFirstSeen, useAction
src/components/        shared UI (ui/ primitives, PlayerAvatar, Timer, Leaderboard, Podium, RoomCode, ConnectionBanner, Screen)
src/games/<game>/      per-game input and reveal components; registry.ts lists games
src/screens/           Home, JoinRoom, Lobby, Question, Reveal, Final, RoomPage (phase switch)
```

## Non-negotiables (see context.md §7)

- The server is authoritative. Clients never write tables; all writes are `SECURITY DEFINER` RPCs that check `auth.uid()`, membership, role, phase and server time. Keep `set search_path = ''` and fully qualified names in every definer function.
- Clients read only through `get_room_snapshot`. Never add answer keys, other players' answers or private fields to it before `REVEAL`, including for the host.
- Every state change must call `app_private.bump(room_id)` so Realtime subscribers refetch.
- Writes that touch a round take `app_private.lock_round(round_id)` first. Scoring goes through `app_private.finalize_round`, which is exactly-once.
- Raise errors as stable snake_case codes via `app_private.fail('code')` and add the Arabic message in `src/lib/errors.ts`.
- New RPCs: revoke from `public, anon`, grant to `authenticated`, and add a test in `supabase/tests/engine.test.sql`.
- Animations never delay submission, deadlines or state changes. Use `useFirstSeen` so celebrations don't replay after reconnect.
- Admin RPCs start with `app_private.require_admin()`; never expose answer keys outside admin RPCs or post-reveal snapshots.
- Validation for questions lives in one place, `app_private.validate_question`, used by both the editor and CSV import.
- Never commit `.env.local`, service-role keys or database passwords.

## Adding a game (slices 2 and 3)

1. SQL: input validation in `submit_answer` (the `case rd.game_type` block), a rule module `app_private.score_<game>(rounds)`, a branch in `finalize_round`, and reveal fields in `get_room_snapshot`. Enable it in `game_types`.
2. Seed or import questions (`questions` + `private_answer_keys`).
3. Client: `src/games/<game>/` input + reveal components, wire them in `screens/Question.tsx` and `screens/Reveal.tsx`, flip `available` in `games/registry.ts`.
4. Tests: rule edge cases in `engine.test.sql` (ties, duplicates, no submissions), plus any client parsing in Vitest.

Do not rewrite the engine to add a game. Update `plan.md` §19 and `GAME_RULES.md` when behaviour changes, and record only test results you actually ran.
