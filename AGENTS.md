# Qeshta

Start with the affected code. Use [context.md](context.md) as a topic index when needed. Skip unrelated history. Read only the relevant sections of long files. Follow any stricter checks below.

- **Light** — Copy, spacing, icons or docs. Inspect the component and its uses, verify the diff and check affected layouts or links.
- **Standard** — Interactions, sound or motion. Trace shared state and callers, test the change and relevant edge cases. Check mobile RTL and accessibility for UI changes.
- **Deep** — Rules, identity, permissions, persistence or recovery. Read relevant GAME_RULES.md sections and docs/eshta/reliability.md. Inspect migrations, callers and tests. Run applicable unit, build, database and browser suites. For scoring, submissions, review or new games follow docs/eshta/scoring.md in full.

Escalate by impact even for small diffs. See docs/eshta/engineering.md for commands, layout and engineering practices. Keep changes focused. Get approval for material scope or cost changes. Add tests for changed behavior. Record only checks actually run. Verify on mobile before claiming mobile readiness.

## Non-negotiables

- The server is authoritative. Clients never write tables; all writes are `SECURITY DEFINER` RPCs that check `auth.uid()`, membership, role, phase and server time. Keep `set search_path = ''` and fully qualified names in every definer function.
- Read room state through `get_room_snapshot`. Until `REVEAL`, keep keys, verdicts and other players’ picks and stakes private, including from the host.
- The only exception for live answer text is `ANSWERING`, in every game. Chat sent during `ANSWERING` follows the same boundary. Require a stored submission by the caller for this round. Return only player IDs and raw answer text in arrival order. Test both submitters and non-submitters.
- Every state change must call `app_private.bump(room_id)` so Realtime subscribers refetch. Chat is not game state: it moves `rooms.chat_version` through `app_private.chat_touch`, never `bump`.
- Writes that touch a round take `app_private.lock_round(round_id)` first. Scoring goes through `app_private.finalize_round`, which is exactly-once.
- Raise errors as stable snake_case codes via `app_private.fail('code')` and add the Arabic message in `src/lib/errors.ts`.
- New RPCs: revoke from `public, anon`, grant to `authenticated`, and add a test in `supabase/tests/engine.test.sql`.
- Player identity: `player_profiles.id = auth.uid()`; room membership IDs remain distinct. Host/join profile RPCs derive identity on the server. Never replace a guest session to link Google: call `linkIdentity`. Final results are immutable per room/session/profile, captured on FINISHED, and private to the owner: rows never leave the server for anyone else. Room-mates see only aggregates through `get_room_player_profile` (by membership ID, never auth ID). Do not add a client result-write RPC.
- Animations never delay submission, deadlines or state changes. Use `useFirstSeen` so celebrations don't replay after reconnect.
- Admin RPCs start with `app_private.require_admin()`; never expose answer keys outside admin RPCs or post-reveal snapshots.
- Validation for questions lives in one place, `app_private.validate_question`, used by both the editor and CSV import.
- Never commit `.env.local`, service-role keys or database passwords.

Update the affected topic for decisions, GAME_RULES.md for rule changes and CHANGELOG.md for behavior changes. Use plan.md for scope and roadmap. Distinguish merged work from verified deployment on games.yahiarasme.com.

For Fakka tasks, use the [issue index](docs/economy/README.md) and the relevant contract. Keep design fixtures separate from backend changes. Suggested model effort never lowers verification requirements.
