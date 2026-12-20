# امشي مع الأغلبية — slice 3 plan

> Third Qeshta game. Replaces the working name «الأغلبية تكسب» (owner, 2026-12-19). Game id stays `majority`.
> Status: **built, testers only** (migration 034, 2026-12-20). Rules confirmed by the owner on 2026-12-20 (see §9). GAME_RULES.md has the rules as built.

## 1. The game in one line

A question with 3–5 options and no correct answer. Players who pick the option most of the room picked win their stake.

What makes it fun: you aren't answering what *you* think — you're guessing what *this group* thinks. The reveal is the moment: bars grow, and everybody sees who went with the crowd and who was alone.

## 2. Rules

Everything in GAME_RULES.md "Shared rules" applies unchanged (frozen eligible players, picks 1..N, lowest-unused on timeout, unsent draft sent at deadline, early lock, standings screen, final wager). Game-specific rules:

| Rule | Decision |
|---|---|
| Input | Tap one option. Changeable until submitted; locked after the server confirms. |
| Win condition | You win if your option is among the **most-chosen** options **and** that option has **at least 2 votes**. |
| Ties | All leading options win as long as each has 2+ votes (e.g. 4 players split 2–2: everyone wins). *(owner, 2026-12-20)* |
| Everyone alone | If no option has 2+ votes (everyone picked something different), **nobody wins** the round. |
| Unanimous | Everyone wins. |
| 2-player room | Same option → both win; different → nobody. Falls out of the rules above. |
| Counted votes | Only accepted submissions from eligible players. Timeouts and spectators don't count toward any option. |
| Award | Winners earn their own pick via `app_private.regular_award(rd, player, chosen, won)`. Losers spend their pick and earn 0. |
| Live answers | After you choose, you see live what everyone who already answered chose, same as the other games *(owner, 2026-12-20; replaces "none")*. Players still choosing see only "X of Y answered". No per-option counts and no winners before the reveal. |
| Host review | **None** in this game: the result is pure arithmetic, there's no verdict to judge. No pencil on scores; `review_player_answer` refuses it (`invalid_request`). *(owner, 2026-12-20 — exception to the shared host-toggle rule)* |
| Reactions | On the reveal only (on each player's row), same three stickers. None on the waiting screen. |
| Option order | Shuffled **once per round** on the server and frozen in `question_snapshot`; everyone sees the same order. Reduces first-option bias, keeps "pick the second one" discussion possible. |

### Final wager

Same flow as the other games: vote difficulty → private stake 0 or 20 → question. Win condition identical to a regular round. Stake 20: **+20** if in the majority, **−20** otherwise (including no answer). Stake 0: score unchanged, but the vote **still counts** toward option totals. No pick is spent.

### What difficulty means here

There's no correct answer, so difficulty = **how split the room is likely to be**.

- **easy** — one option clearly dominates for most Egyptians (أحسن مشروب في الشتا؟).
- **medium** — two options compete.
- **hard** — genuinely divisive, near-even split (الأناناس على البيتزا؟).

The final wager draws by stored difficulty only (no answer-count bands like المتكرر غلط). After enough plays we can recalibrate difficulty from real split data (§8).

## 3. Reveal screen

1. Question stays on top. Options appear as horizontal bars in the frozen order, then **reorder by votes, descending** (animated, 250–400 ms).
2. Bars fill with a counter (350–600 ms) and stacked player avatars on each bar.
3. Winning option(s): gold `reward` accent + label **«الأغلبية»**. Not color alone: label + icon.
4. Each player row below (existing layout): avatar, name, chosen option, spent pick in green (win) or red (loss).
5. A player whose option nobody else picked, while another option got 2+ votes, gets a playful tag **«خالف تُعرف 😎»** under their name. Cosmetic only, no score effect. Not shown when everyone is alone.
6. Everyone alone → banner **«كل واحد في حتة! محدش كسب المرة دي»**.
7. Unanimous → banner **«الشلة كلها على قلب واحد 🎉»** + bounded confetti (via `useFirstSeen`, no replay on reconnect).
8. Reduced motion: no reorder/fill animation, static final state.

## 4. Engineering (as built, migration 034)

- `start_round` freezes the round's options in a shuffled order (`question_snapshot.options`, same for everyone).
- `submit_answer` accepts the option's text and refuses anything not in the round's options (`invalid_choice`). Stored as `normalized_answer`.
- `app_private.score_majority`: counts accepted eligible votes per option; winners have the top count and ≥ 2. Every eligible player goes through `regular_award`; `detail` keeps `votes` and `outcome` (`majority` | `minority` | `alone` | `no_answer`). The final wager settles ±stake like the other games.
- `finalize_round`, `next_round`, `start_wager` and the snapshot's `next_is_final` include `majority`.
- `get_room_snapshot`: `live_answers` for players who already chose (migration 035), as in the other games. At `REVEAL`: `reveal.options` (every option in round order with its votes) and per-player `votes`, `outcome`.
- Testing switch: `game_types.is_testing`, `app_private.game_testers`, `app_private.is_tester()`. `library_cards.is_enabled` is true for testers on a testing game, so listing, hosting and the lobby card keep their checks; `update_room_settings` allows a testing game for testers or a room that already has it (host failover). Cards carry `is_testing` for the «تجريبية» label.
- The migration adds the published pack «امشي مع الأغلبية – الدفعة الأولى» and the library card linked to it. Importing `supabase/seed/majority_starter.csv` fills the pack with drafts.
- Frontend: `src/games/majority/` (`MajorityInput`, `MajorityWaiting`, `MajorityReveal`, `majority.ts`). Question and Reveal screens branch on the game; no review button for this game.
- Not done from the earlier plan: options are matched by exact text (duplicate options are already refused by the editor, but not after Arabic normalization).

## 5. Copy (Egyptian, short)

| Key | Arabic |
|---|---|
| Game name | امشي مع الأغلبية |
| Tagline | مش المهم إنت شايف إيه… المهم الشلة هتختار إيه. |
| Input hint | اختار اللي تتوقع أغلب الشلة هتختاره |
| Submit | ثبّت اختياري |
| Winning label | الأغلبية |
| Alone tag | خالف تُعرف 😎 |
| After sending | live list of everyone's choices so far (same as the other games) |
| All alone | كل واحد في حتة! محدش كسب المرة دي |
| Unanimous | الشلة كلها على قلب واحد 🎉 |
| Lobby rule summary | اختار الإجابة اللي هتختارها أغلب الشلة. لو طلعت مع الأغلبية تكسب نقطك. |

## 6. Tests and gate

**Not public at first (owner, 2026-12-20).** Built behind a test switch (`game_types.is_testing`): the card shows (labelled «تجريبية») and can be hosted only by testers — a player signed in with Google whose email is an admin's email or is listed in `app_private.game_testers`. Checked on the server; guests never see it. Friends join a tester's room by code.

Steps to open it:
1. All tests below pass.
2. Owner plays real test matches on phones with friends (different room sizes: 2, 4, 8+).
3. Fix what comes out of the playtests; enough published questions for a full match without repeats.
4. Owner says go → flip `available: true` for everyone.

DB (`npm run test:db`):
- Clear majority with a pick > 1 → winners earn their pick; losers 0 and pick spent.
- 2–2 tie → all four win. 2–2–1 → four win, the single loses.
- Everyone different → nobody wins. Unanimous → everyone wins.
- 2-player same / different.
- Timeout → lowest pick spent, not counted in totals. Omitted pick → lowest. Pick reuse rejected.
- Invalid option id / option from another round → rejected.
- Spectator / mid-round joiner not counted.
- Unsent draft at deadline counts with tapped value.
- No counts or choices in snapshot before `REVEAL`, including for host and for players who already submitted.
- Host toggle rejected.
- Non-admin creating or starting a `majority` game while it's in testing → rejected.
- Final wager: stake 20 win/lose/no answer; stake 0 vote counts in totals.
- Finalize exactly once under concurrent calls.
- Editing a question mid-round doesn't change the round's options or order.

Frontend + browser: `npm test`, `npm run build`, new `majority.py` e2e (3 browsers: refresh mid-round restores selection, reveal correct, reconnect doesn't replay confetti) plus existing `game.py`, `unique.py`, `wager.py`. Real-phone check at narrow width with RTL and reduced motion.

## 7. Content

- Opinion, taste and everyday Egyptian life only. **No** facts, real people, politics, religion, football clubs or anything that divides people seriously.
- 4 options is the default; short (≤ 25 chars ideally), mutually exclusive, all plausible. A joke option is fine if people would really pick it.
- Starter batch: `supabase/seed/majority_starter.csv` — 30 questions as **draft** in pack «امشي مع الأغلبية – الدفعة الأولى» (12 easy, 12 medium, 6 hard). Review, edit, publish via Admin → CSV import. Add more after the playtests.

## 8. Later (not in this slice)

- Free-text answers (needs normalization + host grouping; hard in Arabic).
- Calibrate difficulty from real split data (entropy of past rounds per question).
- Minority bonus round («الأقلية تكسب») as a twist.
- Power-ups if approved: the lightbulb could reveal one option that at least one player picked, without counts.

## 9. Owner decisions (2026-12-20)

1. Ties: every leading option wins when it has more than 1 vote.
2. An option needs at least 2 votes to win; everyone alone → nobody wins.
3. No host review in this game.
4. A player alone on an option gets the cosmetic tag «خالف تُعرف 😎» (no score effect).
5. Not public until tested: admin-only test switch first, then open after playtests.
