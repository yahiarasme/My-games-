# Project Context — Arabic Party Games

> Brand: قِشطة (owner decision 2026-12-17; initial identity and favicon live through PR #21).
> Purpose: compact, persistent context for AI coding agents and collaborators.
> Source of truth: `plan.md`. This file summarizes product intent and constraints; it does not replace the detailed plan.
> See §12 for the verified production release and outstanding checks. See `GAME_RULES.md` for gameplay rules and `AGENTS.md` for implementation guidance.
> MVP definition: the full MVP scope below, built functional-first (everything works end to end before polish).

## 1. Why this product exists

The owner is a product designer building an Arabic multiplayer party-game platform for friends and family. The inspiration is custom games played on Sporcle Party, but the goal is an original experience with flexible game rules, automatic scoring and a more social atmosphere. Knowledge alone should not determine success: strategy, estimation and predicting other players are equally important.

Start with private gatherings and validate the experience before expanding to a public product. Keep development and operating costs low, and make adding future games inexpensive in engineering effort and AI coding tokens.

## 2. Product principles

- Arabic-first, RTL, mobile-first responsive web app / installable PWA.
- Guests join a private room by code or QR without conventional account registration.
- The host plays and manages the room from the same device. The same answer visibility rules apply to everyone.
- Simple, cheerful, fast interfaces; social fun rather than a formal exam or a dense gaming dashboard.
- One reusable multiplayer engine, independent game rules and a shared question bank.
- Reliable recovery is a launch requirement, not a later enhancement.
- No AI calls required during gameplay. No purchased UI kit, dedicated VPS or paid domain required for initial private testing, subject to hosting limits.

### Egyptian player copy (2026-12-18)

- Use conversational Egyptian Arabic for the player journey. Keep labels brief and keep numbers visible on every scoring decision. Preserve pack authors’ descriptions, questions, admin screens and legal wording.
- The host is كبير القعدة. The entry choices are لمّ الشلة and ادخل مع صحابك. The final wager is سؤال الحسم.
- Use the existing snapshot for contextual comments. Only identify the last player when the live submissions and eligible roster make the name unambiguous. Keep the observed winning streak local to this tab and room. Comments never influence scoring or readiness.

## 3. Initial games

| Game | Core mechanic | Input |
|---|---|---|
| المتكرر غلط | Valid answers that nobody else submits earn points; duplicate answers earn none. | Free text |
| الأقرب صح | The smallest absolute distance to a known numeric target wins. | Number |
| الأغلبية تكسب (planned) | The most frequently selected answer wins. There is no objectively correct answer. | Multiple choice initially; free text later |

### Shared scoring decision (2026-12-17)

- Every current and future game uses the same scoring system for regular rounds. The game decides who won. Each winner earns their own selected value, including tied winners. Everyone else earns zero.
- In a match with N regular rounds, each player gets a personal set of values from 1 to N. Use the actual number of rounds drawn for the pack. Each eligible round spends one value, even for a wrong, rejected or duplicate answer.
- Sending without choosing spends the lowest unused value. Missing the deadline spends the lowest unused value for zero points, even if a higher value was selected locally. A spectator spends nothing. Starting a new match resets the values.
- For example, in a 10-round game a player who spends 8 on a duplicate gets zero and cannot reuse 8. If the host awards that player the round, they receive 8. The other duplicate still earns zero. Leave the question bank unchanged.
- Everyone stays in the standings, including late joiners. Highest total wins and tied totals share a rank.

### المتكرر غلط

- Match Arabic answers using normalization and per-question aliases. Duplicate accepted answers earn zero. The host resolves unknown answers before advancing and can override judgments during reveal.
- After the last regular round, players vote on the difficulty and privately stake 0 or 20 before seeing the final question. This extra question neither consumes a pick nor increases N. A stake of 20 pays +20 for a correct unique answer and −20 otherwise, including a timeout. A zero stake leaves the score unchanged but the answer still counts toward duplicates.

### الأقرب صح final wager (2026-12-17)

- Same vote and 0-or-20 stake. The final is drawn by stored difficulty only. Every player tied for the smallest distance wins: a 20 stake pays +20, any other 20 stake loses 20 (including a timeout). A zero stake still counts when finding the closest answer.
- Match both the stored difficulty and the number of canonical answers. Hard requires 3–7, medium 7–15 and easy 16 or more. Aliases and room size do not affect the count. Offer only available levels. Exclude questions already played this match, prefer less-seen questions and randomize within each freshness tier. If no qualifying question remains, go to results without settling a wager.

### Answer review and standings

- In both games, only the host sees the pencil on submitted answers. `review_player_answer` updates one player’s award using the original pick or stake. It cannot award a missed answer. شوف الترتيب rejects any untouched pending submissions before showing standings.
- In regular rounds, the result circle displays the value spent even when the award is zero. The picker uses five columns, left to right, with previous wins in light green and losses in light red. In المتكرر غلط the reveal includes up to five accepted answers and a control to expand the full key.
- The trophy toggles a personal view. After pending verdicts are resolved, the host taps **شوف الترتيب** to call `set_scoreboard`. The room stays in `REVEAL` and the snapshot exposes `round.showing_scores`. All players see the board, including after reconnect. **نرجع للإجابات** returns the whole room to review.
- `RoundStandings` uses settled round awards. Subtract each signed award from the current total to recover the previous standings. Count to the new totals, then reorder by competition rank. Show point differences separately from rank changes. Skip replay on refresh in the same tab and honor reduced motion.
- Only the host continues with `next_round`. Opening the board does not draw another question, change scores or start a timer.

### Answer reactions (migration 020, deployed in PR #25)

Both games use the same reactions on revealed submissions. Hold another player's answer card for 450 ms to open the animated picker. Short taps and scrolling leave it closed. Stickers repeat with a one-second pause. The confirmation burst plays once. Keep the host's score control separate. Show shared counts with the Arabic captions حرام عليك، عفارم عليك، أحلى فتي and highlight the viewer's selection. The pro reaction keeps its stored key and renders the animated onion in a fez for حرام عليك. Respect reduced motion. The server returns aggregate counts and the viewer's selection with the room snapshot.

## 4. Experience and scope

MVP: create/join room, guest name/avatar, lobby, game picker, configurable rounds and timer, mixed difficulty (no categories: owner decision 2026-12-16), question, answer submission, wait, reveal/review, scores, leaderboard, final podium, host controls, reconnect recovery, integrity alerts, admin question bank and CSV import/export, PWA, polished animations. Target 2–20 players per room and 300+ reviewed questions across games; these are planning targets.

V2: room-wide short text chat, emoji reactions on revealed answers, sounds, advanced character animation, profiles, match history, awards, custom question packs and optional Capacitor mobile packaging. Chat is available in lobby/results/between rounds and after the game, never during answering or other closed phases. Enforce chat availability on the server. No private messages or media initially. Reactions do not affect scoring.

## 5. Design direction

قِشطة / Eshta uses Alexandria, the approved wordmark and twenty stable character IDs. See the [brand guidelines](design/README.md). PRs #20 and #21 shipped the initial four views and favicon. The remaining rollout is on a review branch.

- Use warm cream on every player screen, with white cards and a neutral admin canvas. Preserve each game’s artwork.
- Check mixed Arabic and Latin text, tabular scores, reduced motion and mobile keyboards.
- One primary action per screen. Keep question, countdown and submit action visible. Minimum 44px touch targets, safe-area support and accessible status labels.
- Each game has an accent and illustration but shares core layouts and components. Use optimized WebP/SVG assets, not a real-time 3D engine.
- shadcn/ui primitives, Tailwind tokens, Lucide icons and shared game components. Development-only `/components` showcase.

## 6. Motion is part of the MVP

Motion communicates game state and adds delight: page transitions, button spring, avatar pop, question reveal, countdown urgency, confirmed-submission checkmark, staggered answer reveals, score counters, duplicate-answer feedback, leaderboard reordering and final podium/confetti. Emoji floating effects and advanced character animations are V2.

Use Motion for React and CSS; optional lightweight Lottie assets if justified. Prefer transform/opacity and short durations. Follow `plan.md` for proposed timings. Respect reduced-motion preferences and stop decorative motion in hidden pages. Never delay submission, deadlines or scoring for animations. Reconnecting must render current state immediately without replaying missed celebrations. No realtime countdown ticks or animation frame traffic.

## 7. Reliability and fair play — non-negotiable

- Server is authoritative for identity, membership, permissions, game state, deadlines, answer receipts and points. Client state is a projection, not authority.
- Preserve player identity and scores on refresh, temporary Wi-Fi failure, app switching and phone lock. Use authenticated guest sessions, local drafts and authoritative snapshots after reconnect.
- Store draft answers per player/room/round in IndexedDB. Distinguish draft, pending, confirmed and rejected. Never claim a draft is accepted by the server.
- Use idempotent submissions and a unique round/player constraint. Recover lost acknowledgements without duplicating answers. Reject late answers using server time; never backdate offline submissions.
- Reconnect with backoff/jitter, resubscribe, refresh state and ignore stale versions. If the question expired, show the current round or results instead of reopening it.
- Host disconnection must not reset the game. Server deadline continues; support secure host recovery and atomic authorized transfer after a configurable grace period. Proposed thresholds: 15s disconnect grace, 60s host transfer grace, 24h inactive-room expiry; tune through testing.
- Detect screen visibility changes and optional paste events on a best-effort basis during answering. Notify host about observed departures/returns and approximate duration. Separate page-hidden from network loss. Delayed reports must be identified as delayed.
- Screen departure is not proof of cheating. Browsers cannot reliably identify other apps or capture every event. Never collect clipboard contents, browsing history, other-app data or screen content. Disclose monitoring to players.
- Friendly mode disables behavioral monitoring; Monitoring mode (default) alerts only; Strict mode permits reviewed invalidation with a reason. No automatic penalty for ambiguous signals.
- Keep answer keys, verdicts, other players’ picks and stakes private until reveal. Only in المتكرر غلط may a player who has a confirmed submission see other submitted answers live. Share only player IDs and answer text in arrival order. A draft or pending request grants no access. Apply the same rule to the host.
- Validate every server operation and enforce RLS, rate limits and membership checks.

## 8. Technical direction

In use: React 19 + TypeScript + Vite; Tailwind v4 tokens with shadcn-style primitives; Motion; Lucide; Supabase PostgreSQL + anonymous Auth + Realtime with all game logic in SQL RPCs; IndexedDB drafts; Vitest, psql engine tests and Playwright e2e; Cloudflare production hosting and a separate GitHub Pages deployment. Still planned: PWA service worker, Edge Functions only if needed. Free tiers are not a performance guarantee; verify quotas before a public launch.

The shared engine owns room lifecycle, timers, eligibility, submission receipts, point picks and scores. Each game validates its input and determines winners. The server reconciles expired stages when reading a snapshot. Realtime signals clients to refresh. Finalize each round once and recompute affected scores on authorized host review. Keep private answer keys out of client caches.

Supabase stores rooms, players, library games, packs, questions, private keys, frozen rounds, submissions, round scores, reviews, wagers and activity logs. Per-player question history supports fresh draws across matches. See the migrations for table definitions and access controls.

## 9. Working with AI coding agents

Read `context.md` first, then relevant sections of `plan.md`. Inspect the existing repo, migrations and tests before proposing changes. Do not assume any feature is implemented simply because it appears in a plan.

- Follow existing conventions; make small, focused changes and reuse existing components and contracts.
- Implement one end-to-end vertical slice at a time. Do not rewrite the engine when adding a game.
- Keep client UI, game rules, server authorization and persistence separated. Never trade security or recovery correctness for quick UI demos.
- Avoid unnecessary dependencies, AI calls at runtime, paid services and large decorative assets. Do not introduce new infrastructure without explaining the need and obtaining approval for material scope/cost changes.
- Add or update tests for changed behavior, especially simultaneous submissions, Arabic aliases, ties, deadlines, reconnect, host transfer, authorization and repeated events. Test real mobile browsers before claiming production readiness.
- Do not commit secrets or expose service-role credentials. Use migrations, CI and separate development/production configuration.
- Update documentation when decisions change. Record assumptions, unresolved issues and actual verification results; never claim unrun tests passed.

Repository docs: `plan.md` (scope, roadmap, implementation log), `context.md` (this brief), `AGENTS.md` (how to work in the code, commands, adding a game), `GAME_RULES.md` (rules per game and their implementation status). Still to write as the code grows: `ARCHITECTURE.md`, `EDGE_CASES.md`, `DESIGN_SYSTEM.md`, `MOTION_SYSTEM.md`.

## 10. Decisions still open

Still open: visual rollout approval; tie/unanimous rules for future modes; host transfer and retention thresholds; final question packs. Keep the current defaults provisional. Do not silently treat them as owner-approved changes.

Owner decisions (2026-12-16): MVP is the full scope, built functional-first; **no categories** (questions are grouped by game, difficulty and packs); admin sign-in by email + password; Supabase project in Frankfurt.

Provisional choices made while building (also in `plan.md` §19): lazy deadline reconciliation on snapshot reads (no scheduler needed), 1 s submit grace for in-flight answers, early lock on by default, host may start solo, late joiners spectate until the next round, a question is playable only when it is published and its pack (if any) is published, Alexandria as the working font.

## 11. Definition of a successful private beta

Players can join quickly, complete all three games, recover from temporary connection loss without losing server-confirmed answers or scores, and see fair synchronized results. The host receives useful but non-accusatory integrity signals. The UI is simple, Arabic-first and responsive, with purposeful animations on ordinary phones. Targets include join under 10 seconds, recovery under 3 seconds after stable connectivity returns in test conditions, 20 players per room and zero runtime AI tokens. These are goals, not measured outcomes.

## 12. Production checkpoint (2026-12-17)

- [Play](https://games.yahiarasme.com/) and [admin](https://games.yahiarasme.com/admin) run on Cloudflare. Both الأقرب صح and المتكرر غلط are live. Hosts select a game and configure it before opening the lobby. Guests join by code, QR or direct invite.
- [PR #16](https://github.com/yahiarasme/My-games-/pull/16) merged as `34e7b46`. The production homepage and direct room route served the same client bundle with the shared scoreboard. [GitHub Pages](https://yahiarasme.github.io/My-games-/) is a separate deployment.
- Supabase project `nzmryulximnxdwycojig` is current through migration 017. Migrations 014–017 cover shared picks, personal pick outcomes, per-player review and shared standings. Check migration history before applying changes. Apply required migrations before the client release and verify the live domain after deployment.
- Release checks included 29 unit tests, a production build, local PostgreSQL tests with concurrent submissions and browser tests for both games, wagers, mobile keyboard layouts and offline recovery. Browser tests used a local stand-in. Testing on real phones at a gathering with Supabase Realtime remains open.
- The next planned game is الأغلبية تكسب. Other planned work includes host failover, integrity modes, PWA support and accessibility improvements.
- Private browsing sessions lose guest identity on close. The older `lamma_private` schema is unrelated to the active engine.

## 13. Player Identity — Phase 1

- Preserve the anonymous Auth user UUID and existing room-member IDs. Server profile owns name/avatar; room memberships snapshot it on entry. Twenty original Egyptian character assets come from the owner's design conversation. New profiles select one of these; legacy emoji still display.
- Home and new invite entry show one-time setup; direct links to rooms the player already belongs to bypass it. Profile is accessible from home. Google is optional; link the same user via `linkIdentity`, never switch an established guest silently. A Google account already owned by a different user is a conflict, not an implicit merge. Cleared guest browser storage remains unrecoverable; sign in with Google on other devices after linking.
- Phase 1 records each final standing on FINISHED (same scoring and ties as final podium); survives replay and room deletion. Existing room identity backfill does not invent past results. RLS permits only own profile/results read; all mutations via guarded RPCs or internal trigger, no result client writes.
- Follow Phase 2 (performance/statistics UI), Phase 3 (XP/achievements/levels/leaderboards), Phase 4 (friends/public/social) later, at owner request.
- Owner approved release of PR #17. Migration 018 applied. Verify Google linking and real devices separately.
- Pre-release schema review at migration 017. Supabase reported RLS disabled on `app_private.admins`, `app_private.admin_audit`, `app_private.question_views`; privilege checks confirmed anon/authenticated have no direct SELECT/INSERT/UPDATE/DELETE on those tables. Recommend separate defense-in-depth RLS review, not a production change in Phase 1.

### Public legal pages

Arabic/English privacy and terms are static public pages with homepage footer links, separate from the player identity frontend. The privacy policy covers anonymous authentication, room records, device storage, existing profile/result storage and conditional Google linking. No account deletion or auth configuration changes are part of this release.

### Optional game audio

Sound starts enabled for the host and muted for guests. Save overrides per device and role. The speaker on the timer toggles sound during questions. Keep state local to the browser. Audio is presentation only and must never delay a game action. Wait for user activation, skip unavailable clips and stop on mute, hidden page or room exit. Use the server-adjusted question deadline, with no ticking during difficulty voting or stake selection. During review, play a short distinct sound for a new reaction on devices with sound enabled. Sticker loops and removals are silent.

### Personal standings audio

Only the local player's change in competition rank selects rank-up or rank-down. A stable rank is silent even with a points change. Play once at the shared standings swap (immediately with reduced motion), respecting mute and visibility. This replaces the shared scores clip.

### Host tools (2026-12-18)

The host can remove (block) and unblock players from الإعدادات, pinned at the top for the host the whole game; room options show locked once the game starts. No pause or skip. A host silent for 60 s is replaced by a random player seen in the last 20 s. Leaving the page or pasting while answering alerts the host only, never changes scores, and the lobby tells players. See GAME_RULES.md and plan.md §19.

