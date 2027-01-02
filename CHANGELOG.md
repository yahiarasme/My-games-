# Eshta implementation history

Historical entries reflect their original dates. See [context.md](context.md) for current guidance.

## 19. Implementation log

- «اعزم صاحب اللعبة» pays with InstaPay in one tap: «ابعت على InstaPay» opens the owner's own payment link (`https://ipn.eg/S/…`), which phones hand to the InstaPay app with the receiver filled in; the player types the amount. On the way back the page asks «بعت الـ… جنيه؟» and only a yes records the treat. The transfer note code is gone: the admin matches by amount and time. /admin accepts the app's shared text and keeps only the link. No migration.
- «اعزم صاحب اللعبة» (`/support`, a row on the home page): a player treats the owner to tea (40 EGP), koshary (100), kebab (300) or a calf (1000) by a transfer made outside the app, marked with their name and a short code, then taps «حوّلت». The admin confirms each transfer by hand in the new «العزومات» tab; only confirmed money counts in the monthly total, and with none yet the page asks «مين أول واحد يعزمه؟» instead of showing a number. The player is thanked once with the owner's animation. It gives no title, Fakka or item, on purpose: it must not touch play, and Google Play requires its own billing when a tip gives anything digital. Off until the admin saves transfer details. Requires migration 083 (`get_support`, `send_support`, `ack_support_thanks`, `admin_support`, `admin_save_support`, `admin_decide_support`), applied before the client is live.
- Admin tab «هدايا الفكّة»: the admin finds a player by name, email or id (guest or Google, matches, last activity and balance are shown to tell repeated names apart) and gifts 1 to 200 فكّة with a required reason. The gift is a ledger entry of kind `correction`, so reconciliation and the Fakka monitor treat it normally; the same request never gifts twice, each gift is audited, and the player sees «هدية من قشطة» in their wallet history. No daily cap. Requires migration 079 (`admin_find_players`, `admin_gift_fakka`, `admin_list_gifts`), applied.
- Answers and questions come first: a sticker reaction now raises `rooms.soft_version` as well as `state_version` (migration 077). Phones refetch at once for any other change, but batch soft changes (one refetch per 0.5–0.9 s) and hold other people's chat back for a moment after an answer or phase change (chat: 0.3–0.7 s batching), so bursts of stickers and messages cannot queue in front of an answer. Older phones keep working (they refetch on every change). Requires migration 077, applied after the client is live.
- Lighter on phones, same look: الكشك and مقتنياتي are fetched only when opened (the first-load script drops from 947 kB to 899 kB, 293 to 280 kB gzipped). A frame fetches its moving pieces only once it is on screen, and its scene pauses while it is off screen, so a long list animates only what can be seen. With Save-Data on, or a phone reporting 2 GB of memory or less, frames stay still and download no moving pieces. No artwork or timing changed.
- Admin tab «إحصائيات الكشك»: sales (period and all time, فكّة spent, buyers, a 14-day series in Cairo time) and use (worn now, share of owners wearing it, and for celebrations how many wins played it), ranked by best sellers or most worn. Counts only, from the ledger, inventory and equipped tables; an admin's free test purchases are not sales. Requires migration 072 (read-only function `admin_shop_stats`).
- Three more victory celebrations in الكشك at 500 فكّة each, on the winner's own step like the first three (3.8 seconds): كنت بلعب بإيد واحدة (the coat comes off, the other hand was tied down all along, one pull and it waves), ابن البلد (two neighbours carry the winner on their shoulders and throw them up twice while the street claps) and الضربة القاضية (the step becomes a ring: two jabs, one hook, and the championship belt overhead). Each has its own art, original synthesized sound and preview. Requires migration 071, applied after the client is live.
- Victory celebrations in الكشك (new tab «الاحتفالات»): three at 500 فكّة each, part of the podium's own win animation. When a match is settled and its winner wears one, the winner's avatar stands up on the first step and celebrates there for under four seconds, on every phone in the room: مفيش لعيبة (a plastic chair, a tea and a newspaper), SUIIII (a strip of grass, a jump with a turn, and a landing that shakes the podium) and الملك وصل (a throne, a crown and two bowing rivals). Then the podium is exactly as it always was. Each has its own art, original synthesized sound that takes over from the winner's fanfare, a preview on a podium in the item sheet, and an independent slot beside frames, titles, entrances and stickers. Winners are named by the server only (rank 1, two or more players, a score above zero), tied winners celebrate one after the other in join order, nothing replays after a refresh or a reconnect, and nothing on the page waits for the animation. Requires migration 070, applied after the client is live.
- Two more lobby entrances in الكشك at 500 فكّة each: نجم الشباك (a film premiere: curtains, red carpet, photographers, a frozen poster and a stamped photo, 5.9 seconds) and عريس الجنة (a red motorcycle: a fast pass, a wheelie, a drift, two revs and a sticker sign, 6 seconds). Each has its own art, original synthesized sound, preview, badge and exit, and uses the same queue, host opening, private replay and single slot as the other three. Requires migration 069, applied after the client is live.
- Each avatar frame plays a short scene: tea is poured, the boat crosses the Nile, a falafel ball is tossed, the lanterns are lit one after the other. The two at 200 (الشمس and الفرح) reach outside the circle with rays, sparks and fireworks. The bunting and light bulbs no longer cover the face, lobby avatars are larger (44 px), the frame sheet shows the player's own room row, and إطار الشرارة is now إطار الفرح. Prices unchanged. Requires migration 068.
- After a release, a tab left open moves to the new version by itself: when it comes back to the front or changes page, at most once a minute, and never in a room, with a sheet open or with something typed.
- Titles are now five, each with its own art and motion: مولّعها (fire), محدش قدّي (a flexing arm), برنس الليلة (Cairo at night), دماغي لاسعة (a zapped brain) and المحظوظ (a die that lands on six), still 50 فكّة. Before buying, players see their own room row wearing the title. الباشا, الريّس, جاي أكسب and غلطان بثقة are retired: owners keep and can wear them. The dots of a final ي are no longer cut. Requires migration 067.
- Entrance previews in الكشك and in a player's profile now fill the screen, like the lobby, and the avatar lands back on the sheet. A button or Escape stops them.
- Two new lobby entrances in الكشك at 500 فكّة each: الزفّة البلدي (a street wedding, 5.5 seconds) and في صمت (a noir arrival, 5 seconds), each with its own art, original synthesized sound, preview, badge and exit. A player wears one of the three and can switch or turn it off from the item or مقتنياتي. All of them share the tuk-tuk’s queue, host opening and private replay; the tuk-tuk is redrawn in the same style (the next line). Requires migration 066 (not applied live), which also enables row level security on `lobby_openings`.
- وسّع يا عم is a new scene with new sound: the tuk-tuk charges down a market alley towards the player, everyone jumps clear, the passenger comes up through the roof and their name is the number plate. Same SKU, price, length and owners. The first version is in the git history (`src/entrance/tuktuk` before this change).
- The host’s tuk-tuk opens the game before the first timer. Start waits for the host’s queue of full-length guest entrances. A small tuk-tuk stays by each equipped player, and anyone in the lobby can replay it privately from that player’s profile. Requires migration 065.
- Players can preview وسّع يا عم with sound, buy it for 500 فكّة and equip it independently. A fresh lobby join shows their tuk-tuk to the room, respecting mute and reduced motion. Requires migration 064.
- Reactions now sound while waiting for the other answers too, for everyone who has submitted, in every game with live reactions. Nothing old is replayed at the reveal, after a refresh, a lost connection, a hidden tab or unmuting, and the last seconds of a question are never interrupted.
- The server only accepts a reaction from the three stickers the player wears (migration 063). A screen with old stickers refreshes them and says so in Arabic, and a reaction whose sticker was put away can still be removed.
- A frame opens much larger in its sheet, and grows once more when bought.
- Fixed a bought frame losing its ring in the purchase celebration.
- الكشك opens its shutter on every visit (a tap skips it; stepping back from مقتنياتي does not replay it), shows shelf-shaped placeholders while loading and lays the goods out once, and a confirmed purchase sends coins from the balance to the item before it bursts, while the balance counts down.
- الكشك moves with the player: the tab pill slides, the page follows the finger while swiping and resists at the ends, cards press under the finger, bottom sheets rise and slide away, and a tapped item travels from its card into the sheet. All of it is off or reduced with reduced motion.
- Show a labeled audio preview below each sticker price in الكشك.
- Preview sticker sounds from الكشك, sticker details and profile inventory without buying, swapping or changing room audio settings.
- Swipe sideways in الكشك to move between إطارات, ألقاب and الاستيكرات (the tabs read right to left, so dragging right brings the next one in from the left).
- Added six distinct premium sticker sounds during answer review, using the same mute and replay rules as free reactions.
- Sticker experience for players: الكشك tab «الاستيكرات», مقتنياتي sections for worn and remaining stickers, a bottom sheet to replace a sticker, and the reaction picker now offers exactly the three worn stickers. Frontend only; uses migration 062.
- Reaction sticker equipment (migration 062): every player wears exactly three stickers in ordered slots; free pro/laugh/doubt are permanent, premium ones come from الكشك and never auto-equip. New RPCs `get_stickers` and `replace_sticker` (atomic, stale-selection guard); the admin Catalog filters stickers and shows per-slot wearer counts. API and UI for the picker are separate work. See docs/economy/stickers.md.
- Three more premium reaction stickers (قفشتك cat, إنت بتقول إيه؟ frog, اتعلم يا ابني rooster) in الكشك at 100 Fakka, same rules as the first three (migration 061). The picker wraps long premium names.
- Premium reaction stickers (شِلّة القهوة: يا نهار أبيض, أستاذ ورئيس قسم, مش قادر) sold in الكشك at 100 Fakka. Owned, not worn; only an owner can send one (migration 060, not applied live), everyone in the room sees it. Free reactions unchanged. Premium stickers have no sound clip yet.
- Admins see ∞ and can claim kiosk items without spending Fakka.

- Enabled the Fakka wallet, match rewards and frame shop in production. Ads remain disabled.
- Removed standalone Fakka comparison, frame and shop demos from public assets. The wallet preview is now development-only.
- Added an isolated, sample-only Fakka preview at /design/fakka/ with no wallet or ad integration.

### Slice 1 — الأقرب صح end to end (2026-12-16)
**Built**
- App: React 19 + TypeScript + Vite, Tailwind v4 tokens, shadcn-style primitives, Motion, Lucide, Alexandria font. Screens: home (create/join), join-by-link, lobby (code, QR, share, players, host settings), question, reveal, final podium.
- Database (`supabase/migrations`): tables from §10, RLS on every table, no direct client writes. Clients call 8 RPCs; reads go only through `get_room_snapshot`, which never returns answer keys or other answers before reveal (host included).
- Engine: server deadlines, idempotent `submit_answer` (unique round/player + idempotency key; same key returns the original receipt), per-round advisory lock, exactly-once scoring, late joiners spectate until next round, play again with fresh session totals.
- Reliability: persistent anonymous session; Realtime notification on the `rooms` row + snapshot fetch; polling fallback (3 s without Realtime, 15 s safety); refetch on focus/online/page show; stale versions ignored; IndexedDB drafts with pending/confirmed states; retries with backoff + jitter reuse the same idempotency key; presence dots (advisory).
- Motion: screen fade/slide, button spring, avatar pop, checkmark, staggered reveal, score count-up, leaderboard reorder, podium rise + bounded confetti, last-5-seconds pulse. Reduced motion respected; reveals/celebrations do not replay after refresh.

**Implementation decisions (provisional, confirm with owner)**
- *Deadline reconciliation*: lazy. Every snapshot read closes an expired round, and clients refetch at the deadline, so any connected player advances the game even if the host is offline. Late answers are rejected regardless. No `pg_cron` needed; add it later only for cleanup.
- *Submit grace*: 1 s server-side grace after the deadline for answers already in flight (`settings.submit_grace_ms`). The client locks input at 0.
- *Early lock*: on by default — the round reveals as soon as every eligible player has answered.
- *Solo start*: the host may start with one player (useful for testing).
- *Question pool*: 24 seeded, published الأقرب صح questions; each game picks `rounds` random questions, no repeats within a game.

**Verified (locally, not on real phones)**
- `scripts/test-db.sh`: 49 engine assertions (28 state checks + 21 expected refusals) (auth, RLS denials, host-only actions, answer-key hiding, Arabic digits, idempotent retry, late reject, late joiner, ties, no-submission, exactly-once scoring, early lock, totals, play again) + 20 players submitting concurrently with duplicate retries → 20 submissions, 20 scores, one reveal.
- `npm test`: client number parsing (matches the SQL parser case for case) and ranking.
- Browser e2e (3 phone-sized Chrome contexts against a local Postgres stand-in, Realtime absent): create, join by link and by code, settings sync, early lock, closest wins, draft restored after refresh, offline submit confirmed after reconnect, host-offline deadline reveal, no duplicate submissions, final podium.

**Not yet verified**: real Supabase Realtime delivery, real phones (iOS Safari, Android Chrome), load beyond 20 players, production hosting.

### Hosting and resilience (2026-12-16)
- Live at `https://yahiarasme.github.io/My-games-/` via GitHub Pages; every push to `main` runs the unit tests, builds and deploys (`.github/workflows/pages.yml`). Supabase project in Frankfurt; anonymous sign-ins on.
- Resilience e2e (`scripts/e2e/resilience.py`): browser fully closed and reopened mid-round (same player, draft restored), back via home + code (no duplicate player), weak 3G (1.2 s latency), offline through a deadline (catches up on reconnect), answer arriving after deadline + grace (refused, player told why). Offline banner now pushes content down instead of covering the timer.
- Known limit: private/incognito windows lose the guest identity when closed.

### Slice 7 — admin panel (2026-12-16, built before slices 2–6 at the owner's request)
**Built**
- `/admin` (lazy-loaded; players never download it). Email + password sign-in on a separate auth session, so an admin's sign-in never replaces a player's guest identity in the same browser.
- Admin = real (non-anonymous) user listed in `app_private.admins`; every admin RPC checks it server-side. Actions are written to `app_private.admin_audit`.
- Question bank for all 3 games: الأقرب صح (number + unit), المتكرر غلط (accepted answers, each with aliases), الأغلبية تكسب (2–6 options, no correct answer). Editor with per-field server errors and a player preview; list with search, filters (game, difficulty, status, pack), pagination and bulk publish/draft/archive; delete only if never played (else archive).
- Packs (draft/published/archived).
- CSV import (UTF-8, BOM ok; lists `|`, aliases `answer=alias;alias|…`): server dry run with row-level errors, all-or-nothing commit, missing packs created as draft; CSV export in the same format.
- Lobby: host filters by difficulty.

**Rules (provisional)**
- A question is playable when it is published **and** either has no pack or its pack is published.
- Duplicate = same game + same text (case-insensitive). Packs auto-create as draft on import.

**Verified locally**: 29 admin SQL checks (access control incl. anonymous sessions, validation per game, duplicates, packs, playable rule, lobby filters, delete protection, import dry run/commit, audit); CSV unit tests; admin browser e2e (17 checks, desktop + phone); all earlier suites re-run green.
**Not yet verified**: admin on the live Supabase (needs the first admin account), large imports (>1000 rows is refused by design).

### Categories removed (2026-12-16, owner decision)
- Migration 005 drops the `categories` table, `questions.category`, the category admin RPCs and the lobby category filter; question snapshots no longer carry a category. Questions are grouped by game, difficulty and packs.
- Re-verified: database suites (5 consecutive runs, made two random-dependent admin tests deterministic), unit tests, and all three browser suites.

### One-use point picks for الأقرب صح
- Migration 006 records one spent value per eligible player per round. An omitted pick or missed submission uses the lowest unused value. A missed submission earns zero even if a draft was saved. Each player has 1 through the configured round count. Accepted picks are spent even on a loss. Each tied winner earns their chosen amount. Replay resets the pool.
- The lobby explains the rule. The question screen disables used values, persists the choice with the answer and shows it after confirmation. Reveal shows picks and points separately.
- Local verification: production build, 25 unit tests, engine and admin SQL, 20-player concurrency, three mobile browser contexts with refresh and retry. A ten-round SQL game confirmed four high picks beat six low picks 34–21. An offline player used all ten values for zero points.

### Game library and host entry
- Migration 007 pairs an existing rules engine with a pack or the unpacked bank. The initial الأقرب صح play count uses the sum of session numbers in retained rooms. New library sessions increment once at start. Legacy rooms keep their previous question selection.
- The library searches titles, authors and descriptions, with Arabic alef and vowel normalization and 12 results per page. The admin can publish, edit, archive, upload square covers and open a filtered question editor.
- Locally verified SQL access controls, question scoping, failed/successful starts and count retention. Chromium admin flow covered an uploaded image, search, detail, back navigation, hosting a two-question pack and play count.

### Host setup and waiting room
- Migration 008 adds atomic room creation with validated options and a separate public cover lookup. Existing room creation and settings functions remain compatible.
- The host picks options on the selected game's page. A separate /r/:code/settings route lets the host save or discard a draft while everyone can still join. The waiting room shows the pack name and cover, round/time summary, invitation and roster. The host has a text badge.
- Verified locally with database tests, browser tests for sharing, host-only edits, discarding a draft, guest updates, and a custom pack cover, plus the production build and 25 unit tests.
- The host can select 20 rounds when the pack has at least 20 playable questions. Local SQL verified 20 unique questions and picks totaling 210 points. The mobile browser test covered setup, editing and a 20-point win.

### Shared lobby pack details
- The lobby uses the same detailed GameInfo card as host setup. Pack question count and play history are separate from the room’s chosen rounds and timer.
- Migration 009 keeps the cover response compatible with older clients. The lobby loads the public card by ID once per mount. Hidden packs return only a null cover.
- Local SQL checks compare the response to the public library card and check draft visibility. Browser tests check the host and guests joining by link and code.

### Slice 2 — المتكرر غلط (unique answers)
- Migration 010: `normalize_answer` (case, Arabic/Persian digits, tashkeel, tatweel, أ/إ/آ/ٱ→ا, ى→ي, ة→ه, ؤ→و, ئ→ي, punctuation, a leading ال, all spaces), `score_unique` (each accepted canonical answer given by exactly one eligible player scores 1; aliases of the same answer are duplicates), enabled game type, 12 seeded published questions and a published library card.
- Answers outside the key are `unknown` (0 points) until the host judges them on the reveal screen. **Owner decision (2026-12-16):** the host can override the system's verdict on any answer: correct, correct *as* an existing accepted answer (so it can be a duplicate), wrong, or back to the system. The round is rescored and the match totals and ranking follow. Verdicts live in `answer_reviews` for that round only and are never written to the question bank. Every review is written to `activity_logs`.
- Only the round on screen can be reviewed. `next_round` refuses (`review_pending`) while any answer is unjudged; the host has a one-tap “mark the rest wrong”.
- At migration 010 only الأقرب صح supported picks. Migration 014 extends them to all regular rounds.
- Verified locally: database suites 3 runs in a row (101 checks incl. normalization, alias duplicates, three-way duplicates, unknown → host accept, accept-as-existing, revert, override of a system match, host-only, invalid requests, review after moving on refused, bank unchanged, tables closed to clients), 28 unit tests, production build, and browser e2e `game`, `resilience`, `admin`, `unique` (3 phones).
- Not yet verified: live Supabase (migration 010 not applied), real phones.

### Fresh questions across matches (2026-12-16, migration 011)
- Owner's ask: picks stay random, a question never repeats within a match, and the same group replaying a pack (3–4 times or more) should rarely see a question again. Owner chose to track history per player (every player, host included), not per host only, because the host changes within a group.
- `app_private.question_views (auth_user_id, question_id, times_seen, last_seen_at)`, filled by a trigger on `public.rounds` insert for every player in the room. A player is their anonymous auth user, so history lives per phone/browser; a new phone, cleared storage or a private window starts fresh.
- `start_game` ranks the pool by: how many players currently in the room have seen the question (fewest first), then the day it was last seen by them (oldest first), then `random()`. "The group" is simply whoever is in the room, so players joining or leaving are handled without defining groups. When everything was seen, the oldest-seen come back; a match never fails for lack of fresh questions. With 300 questions and 10 rounds, the same group gets ~30 matches without a repeat.
- Tests: `supabase/tests/fresh_questions.test.sql` (run by `scripts/test-db.sh`).

### Final wager question (2026-12-16, migration 012) — not yet applied live
- Owner's ask: in المتكرر غلط, after the last round and before the leaderboard, players pick the final question's difficulty, then each stakes 20 or 0. Stake 20: correct = +20, wrong = −20. Stake 0: plays only to block others.
- Unspecified by the owner, so decided here (easy to change): the difficulty is a **majority vote** (random among ties; no votes at all = random among the three); players choose the stake **after** the difficulty is known, before seeing the question; stakes stay private until the reveal; a missing vote counts for nothing and a missing stake is 0; each stage is 20 s (`settings.wager_seconds`) and ends early when everyone has chosen; players can change their choice until the stage ends.
- Flow: last REVEAL → `WAGER` (stage `vote` → `stake`, stored in `rooms.wager`, choices in `final_wagers`) → ANSWERING (a normal round with `rounds.is_final`, round number = regular rounds + 1) → REVEAL → FINISHED. Eligible players are frozen when the wager opens; late joiners spectate. Deadlines are reconciled lazily in `get_room_snapshot` like rounds.
- The final question is a published question not used in this match, matching the chosen difficulty and answer band, fresh-question ranking applied, library pack respected. If no spare question exists the game goes straight to the leaderboard.
- Scoring: `score_unique` pays the stake in a final round (+stake if accepted and unique, −stake otherwise; stake 0 never moves). Host review and the green/red switch work exactly as in normal rounds and rescore the wager. `next_round` still waits for pending reviews.
- RPCs: `vote_final_difficulty`, `set_final_stake`. Client: `screens/Wager.tsx`. Since migration 019 الأقرب صح has the wager too.
- Tests: `supabase/tests/final_wager.test.sql` (in `scripts/test-db.sh`) and browser e2e `scripts/e2e/wager.py` (3 phones). Verified locally: all DB suites, typecheck, build, e2e wager/unique/game/resilience. Not verified: live Supabase, real phones.

### Live answers after submitting — المتكرر غلط (2026-12-16, migration 013) — not yet applied live
- Owner's ask: instead of a waiting screen, a player who has answered sees everyone's answers appear as they submit.
- `get_room_snapshot` adds `round.live_answers` (player id + text, in submission order) **only** when the caller has submitted in an ANSWERING unique-answer round. Non-submitters, spectators and non-unique games get nothing; the key and verdicts are still reveal-only. This deliberately relaxes the "no other players' answers before REVEAL" rule for this one case; the engine test now asserts both sides.
- Client: `games/unique/LiveAnswers.tsx`, shown on the question screen in place of the answer footer once `my_submission` exists. Realtime already refetches on every submission.
- Tests: engine test (submitter sees answers, non-submitter doesn't, no verdict/key) and `scripts/e2e/unique.py` (3 phones).
- UI pass (owner's follow-up, same PR): المتكرر غلط question screen drops the header (round counter, progress bar) and shows only the question with the timer beside it; the hint under the input is removed; the reveal and live board list answers in arrival order (a row never jumps when the host flips a verdict; edited in migration 013, still unapplied); pinned footers sit above the on-screen keyboard (`interactive-widget=resizes-content` plus a `visualViewport` fallback for iOS, `useKeyboardInset`). الأقرب صح keeps its header and point picks. Not verified on real phones/keyboards.

### Random final question by difficulty and answer count (2026-12-17, PR #11)
- Only the final wager uses these bands. Hard requires 3–7 canonical answers, medium 7–15, easy 16 or more. A question with seven answers retains its stored difficulty. Aliases and player count do not change eligibility.
- Offer only levels with matching unused questions in this pack. Draw after stakes, preferring fewer viewers, then fewer total views, then an earlier last-seen day. Randomize ties. Skip to results without changing scores if no level is available or the selected pool disappears.

### Regular point picks in المتكرر غلط (migration 014)
- The player can assign each value from 1 through the match's regular round count once. Sending without a choice or timing out spends the lowest remaining value. Only an accepted, unique answer earns the value. Duplicate and rejected answers spend it for zero points.
- Reuse the submitted pick when the host reviews an answer. Show the player their own pick on the live board and show everyone's spent values at reveal. The separate final wager still uses 0 or 20 and consumes no regular pick.
- Deploy migration 014 before the UI. Completed matches are unchanged. Start a new match after deployment for a full pool of picks.

### Shared scoring across games (migration 014)
- All game types use the same regular-round pick selector and server validation. A game determines winners and passes the result to app_private.regular_award for the points and spent value. Only the separate final wager bypasses picks.
- This also applies to future games, including the planned majority game. No new game is enabled here.

### Compact final question screens (2026-12-17)
- Show the timer and a short header above the available difficulty options. On the stake screen show the chosen difficulty in the header and only the two point values below it. The pressed button indicates the player's selection. Voting, question selection and scoring are unchanged.

### Mobile question layout (2026-12-17)
- The prompt, timer and answer form share a card. The form sends from the inline arrow or keyboard. Keep game-specific text and decimal input modes. Regular rounds show up to five circular picks per row in a separately scrolling card. Selecting a value preserves input focus. The final wager question has no regular picks.
- The visible viewport sets the space available above the keyboard. Long prompts scroll inside their own region. Verified with simulated mobile viewports in scripts/e2e/keyboard.py. Physical device keyboards still need verification.

### Compact player answers (2026-12-17)
- Live submissions and results share a right-to-left player row with a highlighted current player. Live rows show only the avatar, name and answer. Points appear after reveal. Non-submitters stay in the result list.
- The trophy toggles the match leaderboard. The editable score circle replaces the separate host switch. The headline, repeated pick, distance and unused-answer list are omitted. Scoring and server visibility rules are unchanged.

### Personal pick history (migration 015)
- The shared regular-round picker shows disabled previous values in light green with a check when they earned points, or light red with a cross for zero points. This includes duplicates, rejections and timeouts. The current selection stays orange.
- The room snapshot derives my_pick_wins from the caller's previous regular scores in the current match. Host corrections and reconnects use the same score ledger. The wager is separate. No new stored data.

### Regular round reveal and pick order (2026-12-17)
- A losing regular pick stays visible in red with its original value. It adds zero to the standings. Final wagers retain signed payouts. The pick grid flows left to right in groups of five, with the rest of the page in RTL.

### Per-player host decisions and accepted answers (016)
- The host toggles the award for one submitted answer during reveal. Use the stored pick or wager. Dismissing pending answers affects only submissions still awaiting review. Keep individual decisions on legacy group rescoring.
- The unique game shows a compact expandable preview of the frozen answer key to all players at reveal.
- The picks card owns scrolling on short screens so tapping 20 keeps the prompt and input visible.

### Score review after each question (017)
- Persist the view choice on the current revealed round. Host review remains available by returning to the answer list. Entering the shared board never advances a question or starts a timer.
- Compute prior totals from current totals minus actual round awards. Count up or down, then move rows to their new competition ranks. Show signed point changes separately from movement in ranks. Respect reduced motion and avoid replay on refresh.
- Local verification covered SQL, unit tests, build, three-phone closest and unique games, final stakes, keyboard layouts and offline recovery. Owner approved release. Supabase migration 017 was verified before merge.

### Phase 1 — Player identity (proposed implementation, review branch)
- Reuse the existing persistent anonymous Supabase session and room membership IDs. Add a private-to-owner profile keyed by the stable Supabase user UUID; link Google identity in place rather than replacing that UUID. Use the 20 owner-created Egyptian avatar illustrations as local optimized assets.
- First home visit or first invite join: a single name/avatar onboarding; existing room members resume directly. Profile edits apply to future room memberships, leaving active room snapshots unchanged. Existing profiles with old icons can keep playing and choose a new Egyptian avatar when editing.
- New create/join calls derive identity on the server from the profile. Keep old RPC signatures compatible for rolling releases; they cannot overwrite an existing profile. Migrate latest existing room identity where available.
- Record immutable final standings (including ties and signed wager totals) once per room/session/player on transition to FINISHED. Results are owner-readable only; replay does not erase them. No stats, XP, social UI, or historical backfill inferred from incomplete old sessions.
- Google sign-in from fresh onboarding; link a guest profile in place. If Google already belongs to a different account, preserve the guest and report the conflict rather than silently replacing or merging identities. Google provider/manual linking and redirect allowlist require staging verification and owner-approved setup.
- Verify SQL ownership, compatibility, final standings, replay, unit/build and mobile onboarding/regression. Draft PR only; no merge, production migration, authentication configuration change, or release until owner review.
- Local verification: 31 Vitest tests; TypeScript and production build; lint has pre-existing warnings only. PostgreSQL 17 migration/engine/admin/fresh-question/wager suites and 20-player concurrent duplicate submissions passed. Added SQL tests for authenticated-only RPCs, invalid names/avatars, owner-only reads, no direct write, legacy compatibility, immutable standings/ranks, signed wager totals, same-UUID account upgrade, replay and retained results after room deletion.
- Chromium mobile-viewport suites passed: identity (including synthetic local Google PKCE link, returning login, logout and identity conflict), game, resilience, admin, unique, wager, keyboard. The stand-in explicitly does not contact Google or provide real Supabase Realtime. A real provider, real phones, and release verification remain staging gates.

### Host review footer
Removed the separate reject action. التالي resolves pending answers as wrong before opening standings. Build and 31 unit tests passed.

### Eshta visual review (2026-12-17, phases 1–2 only)

1. Audit the React screen shell, Tailwind utilities, Motion, shared primitives, existing profile catalog and hardcoded round colors.
2. Scope the visual system to home, profile/identity, question and shared round standings. Keep the existing mobile column, controls, keyboard behavior, timing and game assets.
3. Wait for design approval before extending to other screens. Then check real devices, multiplayer, account linking and both game flows before considering release.

No migration or new dependency. See [design/README.md](design/README.md) for tokens, assets and review boundaries.

### Eshta rollout and QA (2026-12-17, phases 3–4, review branch)

PRs #20 and #21 shipped the four-screen identity and adaptive favicon. The follow-up applies [shared tokens](design/README.md) to room entry, settings, lobby, review, wager, final standings, admin and legal pages. No changes to RPCs, routes, database or game rules.

Local PostgreSQL 17 passed database tests including concurrent retries from 20 players. Chromium suites passed for identity, game, unique, wager, keyboard, resilience and admin with the local auth/RPC stand-in. Keyboard test expects the new error ink. Checked RTL overflow at 320, 390, 768 and 1440px across nine views. Automated WCAG A/AA checks at 390px covered home, join, library, create, lobby, settings, privacy, terms and admin sign-in. Real OAuth, Supabase Realtime, physical device and assistive technology checks remain separate. No release from this branch.

### Mixed difficulty for regular rounds
Removed the difficulty selector from host setup and settings. Both use an empty filter. The final wager vote stays independent.
Direct starts from previously filtered rooms also clear the legacy filter before drawing regular questions. Active rounds keep their original questions.

### Final wager for الأقرب صح (2026-12-17, migration 019)

- Owner decision: الأقرب صح gets the same final question. Players tied for the smallest distance win: stake 20 pays +20, any other stake of 20 (including no answer) loses 20, stake 0 never moves. A stake-0 player still counts when finding the closest answer.
- No answer-count bands for closest: the final is drawn by stored difficulty only, with the same freshness order and no substitution.
- Changed: `score_closest`, `pick_final_question`, `start_wager`, `next_round`, `get_room_snapshot` (`next_is_final` and `stake` in closest results). No client change.
- Tests: `supabase/tests/closest_wager.test.sql`; engine tests now walk through the closest wager; `scripts/e2e/game.py` plays it on 3 phones.

### Egyptian answer reactions (2026-12-17, migration 020, review branch)

- Added three animated, labelled stickers to the shared answer row during review. Only other players' submissions open the picker. The host can still judge answers separately.
- Migration 020 stores one reaction per viewer and submission. The RPC accepts an explicit selection or null, checks the current review phase and updates the room snapshot on changes.
- Local checks passed for the SQL suite, 31 unit tests, the build and the three-player unique E2E flow including replacement, cancellation, reload and host review. Migration 020 was applied before merging PR #25. The production domain served the updated client and all three stickers.

### Hold to react (2026-12-18)

- Removed the smile-plus icon. Hold a submitted answer card for 450 ms or activate it with the keyboard. Moving more than 10 CSS pixels cancels the hold. Host score controls remain separate.
- Picker and counter stickers repeat after a one-second rest. The confirmation burst still plays once. No new migration.

### Egyptian player copy (2026-12-18)

- Updated onboarding, room entry, invitations, settings, play, host review, standings, final wager, replay and recovery messages. The two stake amounts remain visible. No audio, new RPC or migration.
- Added short contextual lines in src/lib/banter.ts. The room and turn select a stable variant through refresh. Ranking comments use reviewed results, and zero stakes do not imply a wrong answer. Consecutive wins require observed finishes in this room and tab.
- Local checks included a production build with test settings, typecheck, lint, 36 unit tests and mobile browser runs for identity, admin, keyboard, connection recovery, both games and final wagers.

### حرام عليك reaction (2026-12-18)

- Replaced the celebratory sticker with an animated onion wearing a fez. Its expression, head, tassel and tear move independently. Existing pro votes use the same sticker, with no schema change. Reduced motion keeps the expression still.

### القعدة room sounds (2026-12-18)

Six optional cues in public/sounds cover question start, last five seconds, time up, standings, final vote and winner. The winning phrase uses accordion, brass and claps. Keep the standings accent at 1.30 s. No changes to game state or scoring.

### Personal standings audio

Only the local player's change in competition rank selects rank-up or rank-down. A stable rank is silent even with a points change. Play once at the shared standings swap (immediately with reduced motion), respecting mute and visibility. This replaces the shared scores clip.

### Player motion (review branch)

Home characters, avatar selection, lobby entry, winners, point selection, confirmed submissions, duplicate reveals, reviewed verdicts and final voting have visual feedback. No new sounds, database updates or timing gates. Respect reduced motion and keep draft/pending answers distinct from confirmed receipts.

### Host tools (migration 022)

Owner decisions (2026-12-18): the host may only remove players; host failover picks a random player; cheat alerts matter. `remove_player` drops the player from the current round's eligible list or the wager and re-checks early lock. `get_room_snapshot` doubles as a heartbeat (`players.last_seen_at`, throttled to 5 s; clients poll at least every 10 s). `reconcile_room` now runs `reconcile_phase` (the old body) and then `reconcile_host`, so the room row is locked after any round lock. `unblock_player` lets a removed player back in; only the host's snapshot carries `blocked`. The in-game `HostBar` sets `--host-bar` so `Screen` and `.question-layout` still fit the viewport. `report_incident` stores `left`/`paste` counts in `round_incidents`; only the host's snapshot carries `round.incidents`. Hidden tabs can't heartbeat, so a host who leaves the app for over a minute loses the role.


### Answer reaction audio (2026-12-18, review branch)

Three original MP3 effects use the existing room channel. Compare consecutive active review snapshots per player and reaction. Skip initial counts, removals and sticker loops. No database or scoring changes.

### Temporary removal (024)

Removed players can explicitly rejoin using their existing membership. The host no longer manages a block list. Existing removals follow the same rule.

### Public name and OAuth verification (2026-12-18, review branch)

The public name is now `قِشطة – Qeshta` in the page titles, home label and legal pages, matching the Google OAuth consent-screen name. Internal identifiers (`data-eshta`, storage keys, `eshta.png`, `docs/eshta/`) are unchanged. `index.html` adds a static fallback with the name and links to the privacy and terms pages for crawlers that do not run JavaScript.

### Profile stats and badges (migration 026, 2026-12-18, review branch)

`/profile` is now a profile hub: a navy hero with the avatar, name, a title earned from the highest badge tier, the finished-match count and badges collected, then the closest next badge with a nudge, a stats grid (win-rate ring, podiums, best score, longest win streak, biggest room) and the badge collection. The match list is deliberately not shown. Editing the name, character, Google linking and sign-out moved to `/profile/edit`; first-time setup is unchanged.

`get_my_profile_stats()` returns aggregates only (no room ids, opponents or per-match rows) from the caller's own `player_match_results`. A win or podium needs at least one opponent, so solo rooms never count.

Badges: five tracks (ابن القعدة matches, الكسّيب wins, صاحب منصة podiums, نار مولّعة win streak, سيد اللمّة biggest room), each with bronze, silver, gold and diamond tiers (20 badges). The medal shape grows with the tier. Tapping a track opens a sheet with every tier's goal. Newly earned badges open a one-time celebration; the "already celebrated" list is device-local display state only, so another device celebrates once too. Thresholds live in `src/lib/profileStats.ts` and nothing about badges is stored on the server. No XP, levels or leaderboards (still P3).

Ops: Google linking from the edit page returns to `/profile/edit`, so add it to Supabase Authentication → Redirect URLs before release.

### عريس الجنة avatar (2026-12-18, review branch)

Replaced the eggplant artwork and label with an original Egyptian commuter-motorcycle character. Existing `eggplant` profile IDs resolve to the new asset, without a database migration or changing player selections. The character revs, lifts the front wheel, and settles on selection/celebration; reduced motion remains static.

### Room-mate profiles (027, 2026-12-18, review branch)

Tap a player in the lobby or the final standings to open a read-only profile sheet: name, avatar, title, matches, wins, win rate and the five badge tracks. Only active members of the same live room can look each other up, by membership ID; access ends when the room expires. The server returns aggregates only (no match list, play times, auth or room IDs); `get_my_profile_stats` now shares the same builder. Privacy policy updated.

### Link previews (2026-12-18, review branch)

Shared links now show a preview card on WhatsApp, Messenger and X: `public/brand/share.jpg` (1200×630, wordmark and characters) with Open Graph and Twitter tags in `index.html`. Room links (`/r/CODE`) run a small Worker (`worker/index.js`, `run_worker_first: ["/r/*"]`) that rewrites the title and description with the room code, because preview crawlers do not run JavaScript. No database lookup.

### Final question wording and tokens (2026-12-18, review branch)

The final-question stake is now worded as a risk decision: «ريسك · ٢٠ نقطة» vs «في السليم · ٠ نقطة» (points on their own line so the separator dot cannot read as a zero), «خدوا قرار الريسك» for the count. The casino-chip tokens and the stack of chips over the character became a flame (risk) and a shield (safe). Rules and scoring are unchanged.

### Question shuffle (migration 028, 2026-12-18, merged PR #56, applied to production 2026-12-19)

Owner report: similar questions came back to back, and playing several matches in one evening replayed recent questions. Cause: recency was compared by day, so everything seen today tied and was drawn at random; the order inside a match ignored similarity.

- Views are stamped with the match start; `app_private.recency_key` compares exact match times within 24 hours and days before that. The final-question picker uses the same key.
- `app_private.question_kind`: the unit for الأقرب صح, otherwise the first two words of the normalized prompt. `start_game` samples kinds in proportion inside each freshness tier (stratified sampling), then `app_private.spread_by_kind` orders the match greedily so neighbours differ in kind whenever possible (a kind holding at least half the remainder goes first; otherwise weighted random).
- Tests (`fresh_questions.test.sql` 7–11): same-evening replay (fails on the old code), one recency per match, no adjacent kinds over 20 random matches of 10 and 26 rounds, proportional kinds, normalization. Verified: full `scripts/test-db.sh` on local PostgreSQL 16; on production, functions present, `anon` cannot execute the helpers, and a sample spread ran on real questions.
- Limit: questions that are similar in meaning but differ in unit and opening words (e.g. كم ثانية في الساعة / كم دقيقة في اليوم) are not detected; an admin-set group would cover them.

### Reactions on the waiting screen (migration 029, 2026-12-19, merged PR #57, applied to production 2026-12-19)

Owner request: react while waiting for the others to answer. `set_answer_reaction` now also accepts `ANSWERING` in المتكرر غلط and الأقرب صح, only from a player who has a stored submission this round (the same rule that shows live answers), and only on eligible players' submissions. Live answers carry the reaction summary (patched into `get_room_snapshot` with the 024 text-replace pattern so no later change is lost). `LiveAnswers` provides `ReactionRoom`, so the same hold-to-react picker works there; reactions stay on the submission into the reveal.
Verified locally: `scripts/test-db.sh` (new engine checks: non-answerer refused, no self-reaction, retry-safe, others see it live, carries over to reveal), typecheck, lint, unit tests, build, and `unique.py` on a 390×844 phone viewport (`wager.py` also passes). `game.py` passes after updating its stale decider clip length (1.56 s → 0.93 s; the clip was shortened in #33 and the check never followed).

### Related questions kept apart (migration 030, 2026-12-19, merged PR #58, applied to production 2026-12-19)

Owner request. Kinds (028) could not see that two الأقرب صح questions were about the same event, since every production question asks for a year. Now each question has a server-side signature: the accepted answers in المتكرر غلط, the prompt's content words elsewhere (scaffolding such as «في أي عام ميلادي» removed, leading «ال» dropped). `start_game` skips a question related to one already picked and only lets it back once its own freshness tier is used up, so this never replays the previous match. `spread_by_kind` prefers a neighbour unrelated to the previous question; the final question prefers one unrelated to the match.
Calibrated on production questions: prompt words for المتكرر غلط gave ~160 noisy pairs (shared «دولة», «مصرية»), so it uses answers there (24 pairs, e.g. «محافظة مصرية» / «… بيعدي فيها النيل»); الأقرب صح gives 10 pairs (e.g. «بُعث الرسول ﷺ» Gregorian/Hijri, Suez Canal / New Suez Canal, start/end of WWI).
Tests (`fresh_questions.test.sql` 12–13): example pairs, answer thresholds, never both in a 10-round match over 20 runs, not adjacent when forced over 10 full-pool runs, freshness wins over relatedness. Full `scripts/test-db.sh` passes locally. plan.md updated for reactions on the waiting screen and current slice status.

### Per-game statistics (migration 031, 2026-12-19, merged PR #59, applied to production 2026-12-19)

Owner request. `app_private.profile_stats` (shared by own profile and room-mate profile) now returns per game: matches, wins, podiums, best and average score — still aggregates only, no match list, room ids or per-game timing. The profile hub gets a «حسب اللعبة» section: one card per played game (most played first, «لعبتك المفضلة» when one game leads outright), then available games not played yet. The room-mate sheet names the favorite game. No match history, per the earlier owner decision.
Verified locally: `scripts/test-db.sh` (new exact per-game check), typecheck, lint, 49 unit tests, build, and `profile.py` on a 390×844 phone viewport (new per-game step).

### Room chat (migration 032, 2026-12-19, review branch, applied to production 2026-12-19)

Owner request: chat inside the room (plan.md §8). Room-wide plain text, 1–200 characters, open in the lobby, on the reveal and scoreboard and after the game; closed during questions, wagers and locked rounds, enforced in `send_chat_message`, so nothing typed during a question can be queued for later. 5 messages per 10 seconds per player. Retries reuse a client id, so a lost acknowledgement never creates a duplicate. Control characters and runs of spaces collapse to one space; invisible direction overrides, isolates and zero-width spaces are stripped and invisible-only messages refused; the app renders text only.
- Late joiners (owner decision 2026-12-19): each player sees only messages sent after they joined (`players.chat_since`). A removed player who comes back starts again from their return (trigger on the status change), so they never read what was said while they were out. Rejoining with the same identity keeps their history.
- Host: delete a message (text wiped at once; a tombstone row stops a retry from re-posting it), mute or unmute a player (they keep reading), close or open the chat for the room. Each is logged in `activity_logs`. Players can hide the unread badge on their own phone.
- Transport: chat moves `rooms.chat_version`, never `state_version`, so a message does not make every phone refetch the room snapshot. `useRoomChat` listens for that column on the rooms row and has the same fallbacks as `useRoom` (refetch on subscribe/focus/online, 4 s polling without Realtime, 30 s safety poll). Each fetch returns the latest 60 visible messages, so deletes and reconnects need no merging.
- UI: a floating button with an unread count (hidden while a question is on screen, which also closes an open sheet) and a bottom sheet that stays above the keyboard.
- Retention (owner decision 2026-12-19): messages never outlive the room. `cleanup_rooms` deletes a room's chat as soon as it marks the room EXPIRED (24 h without activity), without waiting for the 7-day grace before the room row goes; deleting a room or a player cascades to the messages. Host-action logs keep message ids only, never text. No system announcements yet.
Verified locally: `scripts/test-db.sh` (new chat block in `engine.test.sql`: idempotent retry, normalization, late joiner and returning removed player, length, rate limit, membership, host-only tools, mute, close, no state_version bump, closed during a question, chat deleted on expiry and with the room (`room_cleanup.test.sql`) by direct call, open on the reveal, removed player and expired room refused; API-surface checks still pass), typecheck, lint, unit tests, build, and new `scripts/e2e/chat.py` on two 390×844 phone viewports (polling path; real Supabase Realtime not tested). On production after applying: 9 functions present, only the 5 public RPCs executable by `authenticated`, none by `anon`; `chat_messages` has RLS and no table grants; status trigger present; `cleanup_rooms` includes the chat purge; Supabase security advisor shows no new kind of finding (same intentional definer-RPC and no-policy notices as every other table). The app with the chat UI is not deployed yet.

### Rooms end after 15 minutes idle (migration 033, 2026-12-19, applied to production 2026-12-19)

Owner decision: a room ends 15 minutes after its last activity instead of 24 hours. Activity is any state change (`bump`: joins, start, answers, reveal, next round, reactions…) and, new, any chat change (`chat_touch` extends the window without touching `state_version` and never shortens it). No heartbeat: a room left open with nobody acting for 15 minutes ends by design (accepted risk: a long break mid-game ends the room). Answer timers are at most 60 s, so a game in progress always moves inside the window.
- `cleanup_rooms` now runs every 5 minutes (was hourly), so a room really ends 15–20 minutes after its last activity, and its chat is deleted then (migration 032). The row is still deleted 7 days later; final results are captured on FINISHED and unaffected. «واحدة كمان» is no longer possible once a finished room has been idle 15 minutes.
- The closed-room screen now says why (15 minutes without playing or chatting) and has a «ارجع للرئيسية» button; the host bar no longer shows over it.
- Live rooms at deploy time got 15 minutes from the migration (`least(expires_at, now() + 15 min)`), so nobody was cut off by the switch.
Verified locally: e2e of the closed-room screen on 390×844 (room created with 15 minutes left, expired, screen and home button), `scripts/e2e/chat.py`, `resilience.py` (failed once on the offline-banner check, then passed twice in a row), typecheck, lint, unit tests; `scripts/test-db.sh` (new `idle:` checks in `room_cleanup.test.sql`: new room window, bump and chat extend, chat never shortens, 16 minutes idle expires). `fresh_questions.test.sql` failed once on "forced related questions are not adjacent (run 1)" (a randomized check that does not touch room expiry) and passed on the next four runs.

### Typed but unsent answers count (2026-12-19)

Owner decision: if a player typed an answer in a regular round and didn't press send, the app sends it for them 300 ms before the deadline with the value they tapped, or with no pick so the server spends their lowest unused value (`app_private.lowest_pick`) if they tapped none, and the answer wins or loses like any other. Empty or invalid drafts (e.g. text in الأقرب صح) are not sent. The final wager is excluded: an unsent final answer still counts as no answer. No server change: a null pick already meant "lowest", and the 1 s in-flight grace covers the send. A phone that is locked or has the page in the background may not run the timer; then the answer is lost as before.
Verified locally: new `scripts/e2e/autosubmit.py` on two 390×844 phones (tapped 3 + typed → sent with 3; empty draft → nothing; invalid number → nothing; host's typed draft → sent with the lowest left, 2), `engine.test.sql` (a null-pick answer 0.4 s after the deadline is accepted with the lowest value; 2 s after is refused), `game.py`, `unique.py`, `wager.py`, `resilience.py`, unit tests, typecheck, lint, build.

### امشي مع الأغلبية, testers only (migration 034, 2026-12-20, review branch)

Third game (owner request; plan and decisions in `docs/eshta/majority.md`). Players tap one of the round's options; options are shuffled once per round on the server and shared by everyone. An option wins with the most votes and at least 2; tied leaders all win; one vote never wins; unanimous rounds pay everyone. Winners earn their own pick; the final wager pays ±20 and a 0 stake still votes. No live answers and no host review in this game. The reveal shows every option with its votes, «الأغلبية 👑» on winners, and the cosmetic «خالف تُعرف 😎» for a player alone on a losing option.
- Not public (owner decision 2026-12-20): `game_types.is_testing`. Only testers see and host it — a Google-signed-in player whose email is an admin's email or is in `app_private.game_testers`. Friends join by code. Public = `is_enabled` true.
- The migration renames the game, adds the published pack «امشي مع الأغلبية – الدفعة الأولى» and its library card. `supabase/seed/majority_starter.csv`: 30 draft questions for that pack, to review and publish in the admin.
Verified locally: `scripts/test-db.sh` with the new `majority.test.sql` (testers switch for guest, non-tester, listed tester and owner; frozen shuffled options; invalid choice; nothing before the reveal for answerer and host; clear majority with pick 2; «alone»; 2–2–1 tie; everyone alone; unanimous; two players apart and together; timeout not counted and spends the lowest value; host review refused; reactions; final wager ±20 with a 0-stake vote counting), typecheck, lint (no new warnings), unit tests (new `majority.test.ts`), build, and the new `scripts/e2e/majority.py` on three 390×844 phones plus `unique.py`. Not verified: real phones, real Supabase Realtime, production.

### Test bots and admin Google sign-in (migration 036, 2026-12-20)

Testers (admin email or `game_testers`) can add 1–10 bots to a lobby from room settings, up to 20 players. `bots_play` makes each bot answer, vote and stake through the normal RPCs; the host's tab calls it 1.5–4 s after each state change. Bots keep a stale `last_seen_at` so host failover never picks one. Separately, a guest whose Google email already belongs to another account (the admin's password account) can use «عندي حساب بالفعل؟ سجّل دخول بـ Google», which signs in instead of linking, and replaces the guest session.
Verified locally: `scripts/test-db.sh` with new `test_bots.test.sql`, typecheck, unit tests. Migration applied live. Not verified: browser run, real devices, production.

### طلّع المشترك, testers only (migration 037, 2026-12-21)
- Fourth game, game id `common`: 4–5 words and the one thing they share. Judged like المتكرر غلط (answer key, aliases, host verdicts and the same normalization) but **every accepted answer wins**, duplicates included. `app_private.score_common`; submit, finalize, wager, reviews, reactions, live answers and the snapshot accept the new game.
- Same testers-only switch as امشي مع الأغلبية (`game_types.is_testing`); card and starter pack «طلّع المشترك – الدفعة الأولى» created, questions arrive as drafts from `supabase/seed/common_starter.csv` (30 drafts).
- Words are stored in the question's `options`, the shared answers in the usual key. Admin editor, CSV import/export and `validate_question` (4–5 words, at least one accepted answer) cover it.
- Verified: `scripts/test-db.sh` (new `supabase/tests/common.test.sql`), `npm test`, `npm run typecheck`, `npm run build`, `scripts/e2e/common.py` (3 phones). Not applied to production yet.

## أنا مين؟ · preview

The final clue shows only your own stake and reminds you to confirm before time runs out.

Tester-only game UI, admin editor and CSV, 23-person starter pack, isolated SQL proposal and browser checks. No deployment or database changes.

## 2026-12-25 · أنا مين؟

Migration 038 restricts the 23-person trial to admins, including room codes and game switching. Test bots supported.

## 2026-12-25 · One أنا مين؟ card

Migration 039 links the history and Islamic packs. Questions keep their original IDs and packs.

## 2026-12-25 · أنا مين؟ question layout

Group the next clue and its cost with the clue text. Label the separate name field and send button. Keep the latest clue readable when the keyboard resizes the available space.

## 2026-12-25 · أنا مين؟ public launch

Guests and signed-in players can discover, host, join, play and switch to the combined game. Migration 040 preserves the privacy of trial results.

## 2026-12-26 · Waiting page, chat and unsent answers in every game

Owner request, migration 041 (applied to production 2026-12-26).
- أنا مين؟ gets the same waiting page as the other four games: live answers and reactions after submitting.
- Chat opens on the waiting page, in every game and the final, for players who have answered. Players still answering and spectators receive no message sent since the round started; they get it at the reveal. A message being typed survives the reveal.
- A typed but unsent answer is now sent at the deadline in the final too. Regular rounds already did this.
- Known limit: a phone that is locked, closed or in the background at the deadline may not send the draft.

Verified locally: new `scripts/e2e/waiting.py` (5 games, regular and final, two 390×844 phones), `autosubmit.py`, new SQL checks in `who_am_i.test.sql`, unit tests, typecheck and build. The SQL suite stops on main at an older check («lobby and host get exactly the same public card»: `library_cover` lacks `has_extra_packs` since migration 039); with that check skipped in a temporary copy, everything else passes. The chat, majority, common, unique and wager browser scripts complete every step, then fail their final console check on a local 404. Not verified: real phones, production.

### 2026-12-26 · Fakka A05 (#86)

Added private FINISHED participation capture and retryable match delivery through A06. Guests and existing profiles qualify on the same Cairo calendar. A bot disqualifies the whole session. Earning and dispatch default to off. No scoring or client changes. See [delivery and recovery](docs/economy/contracts.md#a05-automatic-delivery-86).
