# Project Context — Arabic Party Games

> Working name: لَمّة (provisional)
> Purpose: compact, persistent context for AI coding agents and collaborators.
> Source of truth: `plan.md`. This file summarizes product intent and constraints; it does not replace the detailed plan.
> Status (2026-12-16): الأقرب صح and the admin panel are live at https://yahiarasme.github.io/My-games-/ (admin at `/admin`). Not yet tested on real phones at a real gathering. See §12 for the current state; build order and log in `plan.md` §11 and §19.
> MVP definition: the full MVP scope below, built functional-first (everything works end to end before polish).

## 1. Why this product exists

The owner is a product designer building an Arabic multiplayer party-game platform for friends and family. The inspiration is custom games played on Sporcle Party, but the goal is an original experience with flexible game rules, automatic scoring and a more social atmosphere. Knowledge alone should not determine success: strategy, estimation and predicting other players are equally important.

Start with private gatherings and validate the experience before expanding to a public product. Keep development and operating costs low, and make adding future games inexpensive in engineering effort and AI coding tokens.

## 2. Product principles

- Arabic-first, RTL, mobile-first responsive web app / installable PWA.
- Guests join a private room by code or QR without conventional account registration.
- The host can play and manage the room from the same device, with no privileged access to unrevealed answers.
- Simple, cheerful, fast interfaces; social fun rather than a formal exam or a dense gaming dashboard.
- One reusable multiplayer engine, independent game rules and a shared question bank.
- Reliable recovery is a launch requirement, not a later enhancement.
- No AI calls required during gameplay. No purchased UI kit, dedicated VPS or paid domain required for initial private testing, subject to hosting limits.

## 3. Initial games

| Game | Core mechanic | Input |
|---|---|---|
| المتكرر غلط | Valid answers that nobody else submits earn points; duplicate answers earn none. | Free text |
| الأقرب صح | The smallest absolute distance to a known numeric target wins. | Number |
| الأغلبية تكسب | The most frequently selected answer wins. There is no objectively correct answer. | Multiple choice initially; free text later |

الأقرب صح uses one-use picks (1 through the configured round count) per player. Each closest player earns their own pick. Every eligible round spends one value. A missing choice or missing answer spends the lowest unused value. Proposed defaults for the other modes: one point per eligible winner, zero for invalid or absent submissions, all tied winners score, unanimous majority scores for all. These are not final owner-approved rules. Use per-question aliases and careful Arabic normalization for text answers. Host reviews unknown answers before scoring where needed. See `plan.md` for eligibility, ties and review details.

## 4. Experience and scope

MVP: create/join room, guest name/avatar, lobby, game picker, configurable rounds/difficulty/timer (no categories: owner decision 2026-12-16), question, answer submission, wait, reveal/review, scores, leaderboard, final podium, host controls, reconnect recovery, integrity alerts, admin question bank and CSV import/export, PWA, polished animations. Target 2–20 players per room and 300+ reviewed questions across games; these are planning targets.

V2: room-wide short text chat, emoji reactions on revealed answers, sounds, advanced character animation, profiles, match history, awards, custom question packs and optional Capacitor mobile packaging. Chat is available in lobby/results/between rounds and after the game, never during answering or other closed phases. Enforce chat availability on the server. No private messages or media initially. Reactions do not affect scoring.

## 5. Design direction

The owner supplied two light-themed mobile quiz app references. Use the first for clean, spacious quiz layouts and the second for warm neutral backgrounds, playful 3D-style characters, colorful cards, and celebratory podiums. Create original visuals rather than copying references.

- Minimal light theme, warm off-white background, white surfaces, dark text, generous spacing, rounded cards, restrained shadows and borders.
- Proposed tokens: background #F7F5EF, surface #FFFFFF, text #212121, primary #FF8243, purple #9570E8, blue #45B9E8, success #55BC83, error #F06565, reward #F6C653. Validate contrast; these are not final branding.
- Proposed Arabic fonts: Alexandria or IBM Plex Sans Arabic. Test RTL, mixed digits, long text and mobile keyboards.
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
- Do not expose other answers or private answer keys before reveal, including to the host. Validate every server operation; keep credentials private, enforce RLS, rate limits and membership checks.

## 8. Technical direction

In use: React 19 + TypeScript + Vite; Tailwind v4 tokens with shadcn-style primitives; Motion; Lucide; Supabase PostgreSQL + anonymous Auth + Realtime with all game logic in SQL RPCs; IndexedDB drafts; Vitest, psql engine tests and Playwright e2e; hosting on GitHub Pages (deploy on every push to `main`). Still planned: PWA service worker, Edge Functions only if needed. Free tiers are not a performance guarantee; verify quotas before a public launch.

Shared engine owns room lifecycle, round state, timers, eligibility, submission receipts and results. Separate rule modules handle validation and scoring for each game. Persist authoritative state and use Realtime for notifications; fetch snapshots for recovery. Enforce legal state transitions and finalize scores transactionally exactly once. Choose and validate a server-side deadline reconciliation mechanism. Keep private answer keys separate from exposed question data. Do not cache hidden answers in the PWA.

Implemented entities: rooms (with session number), players, game_types, questions, private_answer_keys (aliases stored with accepted answers), question_packs, rounds (frozen question + answer snapshots), submissions, round_scores, join_attempts, app_private.admins, app_private.admin_audit. Still planned: activity_logs for host actions. V2 adds chat_messages, chat_mutes, reactions and moderation_actions.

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

Still open: final product name and branding; typography and asset direction; exact scoring values and tie/unanimous rules; host transfer and retention thresholds; final question packs; custom domain. Keep the current defaults provisional. Do not silently treat them as owner-approved changes.

Owner decisions (2026-12-16): MVP is the full scope, built functional-first; **no categories** (questions are grouped by game, difficulty and packs); admin sign-in by email + password; hosting on GitHub Pages; Supabase project in Frankfurt.

Provisional choices made while building (also in `plan.md` §19): lazy deadline reconciliation on snapshot reads (no scheduler needed), 1 s submit grace for in-flight answers, early lock on by default, host may start solo, late joiners spectate until the next round, a question is playable only when it is published and its pack (if any) is published, Alexandria as the working font.

## 11. Definition of a successful private beta

Players can join quickly, complete all three games, recover from temporary connection loss without losing server-confirmed answers or scores, and see fair synchronized results. The host receives useful but non-accusatory integrity signals. The UI is simple, Arabic-first and responsive, with purposeful animations on ordinary phones. Targets include join under 10 seconds, recovery under 3 seconds after stable connectivity returns in test conditions, 20 players per room and zero runtime AI tokens. These are goals, not measured outcomes.

## 12. Current state (2026-12-16)

**Live and tested**
- الأقرب صح end to end: rooms, join by link/QR/code, lobby settings (game, rounds, time, difficulty), server-timed rounds, idempotent answers, exactly-once scoring, reveal, leaderboard, podium, play again.
- Recovery: refresh, fully closing the browser, weak 3G, offline through a deadline, host offline; answers that arrive late are refused and the player is told why.
- Admin panel at `/admin`: questions for all 3 games (number + unit, accepted answers + aliases, 2–6 options), packs, draft/published/archived, bulk status, CSV import with row-level errors (all-or-nothing) and export, audit log.
- Tests: unit (Vitest), SQL engine + admin suites + 20-player concurrency, browser e2e (game, resilience, admin). The database suites ran 5 times in a row with no failures.

**Infrastructure**
- Code: github.com/yahiarasme/My-games- (`main` auto-deploys to GitHub Pages).
- Supabase project `nzmryulximnxdwycojig` (Frankfurt), anonymous sign-ins on, migrations 001–010 applied (checked 2026-12-16: function bodies match the repo; the المتكرر غلط library card stays draft until this frontend is on `main`), one admin (the owner). An older, unrelated attempt lives in schema `lamma_private` (empty); leave it alone unless the owner asks to remove it.
- The Supabase project currently belongs to the owner's company account; moving the organization to his personal email is pending.

**Next (in order)**
1. Test with real phones at a real gathering.
2. Slice 2: المتكرر غلط is built (PR #8). Migration 010 is live; after merging, publish its library card.
3. Slice 3: الأغلبية تكسب. Then host controls, host failover, integrity modes, release polish (PWA, motion pass, accessibility).

**Known limits**: private/incognito windows lose the guest identity when closed; the Supabase Free project pauses after 7 days without activity (data kept).
