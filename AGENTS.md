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
scripts/test-db.sh     runs engine, admin, fresh question, wager and concurrency tests
scripts/e2e/           browser e2e: game, resilience, admin (+ test-only Supabase stand-in)
src/admin/             /admin panel (lazy-loaded): separate auth session, adminApi, csv, screens
src/lib/               api (RPC wrappers), supabase client, errors (codes → Arabic), numbers, clock, drafts, router, types
src/hooks/             useRoom (snapshot + Realtime + fallbacks), useAnswerSubmission, useCountdown, useFirstSeen, useAction
src/components/        shared UI (ui/ primitives, PlayerAvatar, Timer, Leaderboard, Podium, RoomCode, ConnectionBanner, Screen)
src/games/<game>/      per-game input and reveal components; registry.ts lists games
src/screens/           Home, Profile, JoinRoom, Lobby, RoomSettingsPage, Question, Wager, Reveal, Final, RoomPage (phase switch)
```

## Non-negotiables (see context.md §7)

- The server is authoritative. Clients never write tables; all writes are `SECURITY DEFINER` RPCs that check `auth.uid()`, membership, role, phase and server time. Keep `set search_path = ''` and fully qualified names in every definer function.
- Read room state through `get_room_snapshot`. Until `REVEAL`, keep keys, verdicts and other players’ picks and stakes private, including from the host.
- The only exception for live answer text is `ANSWERING` in `unique_answer` and `closest`. Require a stored submission by the caller for this round. Return only player IDs and raw answer text in arrival order. Test both submitters and non-submitters.
- Every state change must call `app_private.bump(room_id)` so Realtime subscribers refetch.
- Writes that touch a round take `app_private.lock_round(round_id)` first. Scoring goes through `app_private.finalize_round`, which is exactly-once.
- Raise errors as stable snake_case codes via `app_private.fail('code')` and add the Arabic message in `src/lib/errors.ts`.
- New RPCs: revoke from `public, anon`, grant to `authenticated`, and add a test in `supabase/tests/engine.test.sql`.
- Player identity: `player_profiles.id = auth.uid()`; room membership IDs remain distinct. Host/join profile RPCs derive identity on the server. Never replace a guest session to link Google: call `linkIdentity`. Final results are immutable per room/session/profile, captured on FINISHED, and private to the owner. Do not add a client result-write RPC.
- Animations never delay submission, deadlines or state changes. Use `useFirstSeen` so celebrations don't replay after reconnect.
- Admin RPCs start with `app_private.require_admin()`; never expose answer keys outside admin RPCs or post-reveal snapshots.
- Validation for questions lives in one place, `app_private.validate_question`, used by both the editor and CSV import.
- Never commit `.env.local`, service-role keys or database passwords.

## Shared scoring for every game

- Use `Question.tsx` and `useAnswerSubmission` for every regular round. Gate the picker on `!round.is_final`. Keep the selected value with the draft and preserve the idempotency key on retries.
- Use the server’s round count and `my_used_picks`. Disable spent values. `public.submit_answer` validates the range and rejects reuse under the round lock. A missing choice uses `app_private.lowest_pick`.
- Each game computes its win condition. Pass it to `app_private.regular_award(rd, player, chosen, won)` from migration 014 for every eligible player, including non-submitters. Write `points` and `spent` to `round_scores.points` and `round_scores.point_pick`. Never hardcode a one-point win. See `score_closest` and `score_unique`.
- A loss still spends the submitted pick. A timeout spends the lowest remaining value and earns zero. Spectators spend nothing and remain in the standings. Reconnect preserves picks and replay resets them.
- Host review recomputes the current revealed round using the original submissions. Check duplicate groups and refresh standings without changing answer keys or spending another pick.
- Keep the extra final wager separate. Use `final_wagers` for the 0 or 20 stake and leave `point_pick` null. Preserve the difficulty bands, availability and randomized selection in `GAME_RULES.md`.

## Adding a game

1. Add input validation in `submit_answer`, a rule module in `app_private`, a branch in `finalize_round` and reveal fields in `get_room_snapshot`. Reuse the shared scoring path.
2. Seed or import questions and wire the game into `game_types` and `src/games/registry.ts`.
3. Add input and reveal components under `src/games/<game>/` and connect them to the shared screens.
4. Test a win with a value above 1, a loss, a timeout, an omitted pick, rejected reuse, ties where applicable, reconnect and replay. Cover rule-specific cases and verify the final wager stays separate.
5. For shared scoring changes run `npm run test:db`, `npm test`, `npm run build` and the `game.py`, `unique.py` and `wager.py` browser tests. Reset the local test database between browser suites. See `scripts/e2e/README.md`.

Update `plan.md` §19 and `GAME_RULES.md` when behavior changes. Keep `context.md` aligned with owner decisions and distinguish branch changes from verified deployments. Record only checks actually run.
