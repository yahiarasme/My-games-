# Scoring and new games

## Shared scoring for every game

- Use `Question.tsx` and `useAnswerSubmission` for every regular round. Gate the picker on `!round.is_final`. Keep the selected value with the draft and preserve the idempotency key on retries.
- Use the server’s round count and `my_used_picks`. Disable spent values. `public.submit_answer` validates the range and rejects reuse under the round lock. A missing choice uses `app_private.lowest_pick`.
- Each game computes its win condition. Pass it to `app_private.regular_award(rd, player, chosen, won)` from migration 014 for every eligible player, including non-submitters. Write `points` and `spent` to `round_scores.points` and `round_scores.point_pick`. Never hardcode a one-point win. See `score_closest` and `score_unique`.
- A loss still spends the submitted pick. A timeout spends the lowest remaining value and earns zero. A typed but unsent regular-round answer is sent by `useAnswerSubmission` 300 ms before the deadline with the tapped value, or a null pick (lowest value) if none was tapped, and it scores normally; the final wager is excluded. Spectators spend nothing and remain in the standings. Reconnect preserves picks and replay resets them.
- Host review recomputes the current revealed round using the original submissions. Check duplicate groups and refresh standings without changing answer keys or spending another pick.
- Keep the extra final wager separate. Use `final_wagers` for the 0 or 20 stake and leave `point_pick` null. Preserve the difficulty bands, availability and randomized selection in `GAME_RULES.md`.

## Adding a game

1. Add input validation in `submit_answer`, a rule module in `app_private`, a branch in `finalize_round` and reveal fields in `get_room_snapshot`. Reuse the shared scoring path.
2. Seed or import questions and wire the game into `game_types` and `src/games/registry.ts`.
3. Add input and reveal components under `src/games/<game>/` and connect them to the shared screens.
4. Test a win with a value above 1, a loss, a timeout, an omitted pick, rejected reuse, ties where applicable, reconnect and replay. Cover rule-specific cases and verify the final wager stays separate.
5. For shared scoring changes run `npm run test:db`, `npm test`, `npm run build` and the `game.py`, `unique.py` and `wager.py` browser tests. Reset the local test database between browser suites. See `scripts/e2e/README.md`.


## Who am I (admin only)

Migration 038 includes the validated starter bank from supabase/seed/who_am_i.csv.
Only app_private.is_admin() can discover, host or join. Mixed rooms cannot switch
to this game. Admins can use test bots. Public profiles omit private matches.
The pack contains 23 people so that 20 regular questions can leave three
categories. For smaller packs the engine reserves final slots first, so
the regular count can be lower. The admin prompt is the first hard clue.
Options are the category, two hard clues, three medium clues and three easy
clues. The answer key stores one canonical name with aliases. Game clients
receive a category as prompt and only the visible prefix of the frozen clues.

The new reveal_clue RPC accepts the expected depth, so duplicate requests are
idempotent. submit_answer ignores manual picks. score_who stores clues_used in
the score detail. The established vote slots map to category labels for this
game only. The private finalist IDs never enter the room snapshot.
To check the built UI without credentials, run npm run build and then
python scripts/e2e/who_preview.py with Playwright installed. CHROME optionally
selects a browser executable. This script intercepts requests and uses fixtures.
The PostgreSQL test in engine.test.sql runs in
a disposable database. No database change is part of the frontend build.

Migration 039 uses app_private.in_library_pack for counts, reservations and draws. The history card is archived and its pack remains independently editable.
