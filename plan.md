# Arabic Party Games — Product & Development Plan

> Working title: لَمّة (provisional). Arabic-first, mobile-first multiplayer web app / PWA.
> Status: slice 1 (الأقرب صح) and slice 7 (admin panel) are built and tested; the game is live on GitHub Pages (see §19). Not yet tested on real phones.

## 1. Product vision
Build a reusable platform for private group games based on knowledge, social prediction and strategic thinking. Players join using a room code or QR link without creating a conventional account. The host can play while managing the room. Start with private gatherings; public matchmaking and monetization are out of scope.

## 2. Scope

### MVP
- Arabic RTL, responsive mobile UI, guest identity and private rooms for 2–20 players (target).
- Room creation, join code, QR link, lobby, names and avatars.
- Three games, configurable question count, difficulty and answer timer. (Categories removed by owner decision, 2026-12-16; packs group questions.)
- Shared game engine, authoritative scoring, round results and final leaderboard.
- Reconnect and refresh recovery, local answer drafts, server-confirmed submissions.
- Host controls, connection indicators, screen-exit alerts and incident review.
- Admin question bank, aliases, CSV import/export, drafts and publishing.
- Installable PWA; no promise of offline multiplayer.
- Minimal light-theme game UI, playful static 3D-style illustrations, purposeful motion and animated game feedback (MVP).

### V2 — Social experience
- Room chat, emoji reactions on revealed answers, optional sounds and advanced character animations.
- Player profiles, match history, awards, custom question packs.
- Optional mobile packaging via Capacitor after validating the web experience.

## 3. Game rules

| Game | Input | Scoring proposal |
|---|---|---|
| المتكرر غلط | Free text | Each valid canonical answer submitted by exactly one eligible player earns the player’s pick. Duplicates and invalid answers earn 0. |
| الأقرب صح | Number | All eligible players tied for the smallest absolute distance from the target earn their own one-use point picks. |
| الأغلبية تكسب | Multiple choice initially; free text later | No objectively correct answer. All players selecting the most frequent option earn their own picks. Tied leaders all win. |

In every game, players spend one value per eligible regular round. No submission earns zero and spends the lowest unused value. A unanimous majority earns points for all by default. For a round with no eligible submissions, everyone earns zero. These are proposed defaults; confirm alternative scoring before coding. Freeze eligible players at round start; late joiners spectate until next round. Disqualified answers are excluded from scoring and frequency counts. Normalize Arabic digits, whitespace, diacritics and common alef variants; use per-question aliases for semantic equivalence. Do not merge distinct answers indiscriminately. Unknown free-text answers may be reviewed by host before scoring. Review actions are auditable. No AI inference required at runtime.

## 4. Player and host journey
Home → create/join → guest name/avatar → lobby → game/settings → question → answer → locked → reveal/review → score → leaderboard → next round → final results.

Host can configure rounds, duration, difficulty and integrity mode; start, pause, resume, skip, remove a player and review disputed answers. Host plays under the same deadline and cannot read others' answers or the answer key early. Restrict reveal/skip to appropriate states; log administrative actions. Show counts submitted, not answer content, during play. If all eligible players submit, early lock is optional and server-controlled.

## 5. Authoritative game state
States: LOBBY, PREVIEW, ANSWERING, PAUSED, LOCKED, REVEAL, REVIEW, SCORING, LEADERBOARD, FINISHED, EXPIRED.
- Validate legal transitions, role, membership and round version on server.
- Persist round_id, state_version, started_at, deadline_at, remaining_ms when paused, and settings snapshot.
- Server clock decides deadlines. Client countdown is presentation only; synchronize against server time.
- Use durable state and transactional operations. Realtime messages notify clients; snapshots recover missed events.
- Scheduled/idempotent server reconciliation locks expired rounds even if host is offline. Reject late submissions regardless of whether reconciliation has run.
- Finalize scores exactly once per round, transactionally; use unique score keys and version checks.
- Pause freezes remaining time server-side; resume creates a new deadline. Skip voids the round, with no points.

## 6. Connectivity and recovery (MVP)
Maintain separate connection status and page visibility status. Presence is advisory, not authoritative identity or proof of intent.
- Authenticate guests with anonymous auth. Store a persistent session securely using supported auth mechanisms; never treat a public room code as authorization to impersonate a player.
- Bind player membership to authenticated identity; retain membership and points on disconnect. Use secure expiring recovery credentials if needed for cross-device recovery.
- Store drafts in IndexedDB keyed by room, player and round. A draft is not a submitted answer.
- Submit with idempotency key and unique (round_id, player_id). Server returns canonical receipt. On lost acknowledgement, query receipt or retry same request; do not create a duplicate.
- Reconnect automatically with exponential backoff and jitter; on focus, online event or subscription recovery, fetch authoritative snapshot and resubscribe. Ignore stale state versions.
- If current round is open, restore draft and remaining time; retry explicitly submitted pending answers only before server deadline. Never backdate offline submissions. If round ended, show current state and explain any unreceived answer.
- Show Connecting / Reconnecting / Offline / Connected states. Preserve input and show whether submission is pending, confirmed or rejected.
- Refresh, screen lock, app switch, Wi-Fi change and temporary socket loss must not create a new player.
- If cookies/site storage are cleared, recovery may require a valid recovery credential; do not promise identity restoration otherwise.
- Heartbeat/presence with grace period; background browser throttling means timing is approximate. Initial proposed grace: 15 seconds before marking disconnected; tune through testing.
- Host disconnect: round continues using server deadline. Host can recover; after proposed 60-second grace, allow a server-authorized transfer to an eligible connected player. Atomic transfer; returning former host does not reclaim automatically. If nobody remains, preserve room for proposed 24-hour inactivity TTL and then expire.
- Service worker caches only app shell/static assets, not hidden answers or stale game state. Multiplayer requires connectivity.

## 7. Integrity / anti-cheating (MVP)
- Detect Page Visibility API visibilitychange, optional focus/blur as weak supplemental signal, and paste events in the answer field. Report best-effort via authenticated endpoint, queue locally if disconnected and mark delayed delivery.
- Do not record clipboard contents, other tabs/apps, browsing history or screen contents. Explain monitoring before joining/playing.
- Log player_id, round_id, event type, server receipt time, reported event time and approximate duration. Limit collection to relevant answer phases; retain logs briefly (proposed 24 hours).
- Host gets nonblocking alerts: «أحمد غادر شاشة اللعب أثناء السؤال» and return/duration when available. Separate network disconnect from page-hidden event. Do not label a player a cheater automatically.
- Friendly mode: no behavioral monitoring. Monitoring (default): alerts only. Strict: host may review and invalidate an answer with reason; no automatic penalty for unreliable signals.
- Mobile browsers can suspend scripts, block delivery or miss events; switching to another device cannot be reliably detected as cheating. Events can be manipulated by a client. These signals are advisory only.
- Enforce security server-side: hide answer keys and other submissions until reveal, validate deadline, role, membership, payload, rate limits and score rules. One active player session policy with explicit secure transfer; prevent duplicate submissions across tabs.

## 8. Social features (V2)
### Room chat
- Room-wide text only; no private messages, attachments, voice or external link previews in initial version.
- Available in lobby, reveal/results, leaderboard and after game; disabled during preview, answering, pause and locked phases until reveal. Enforce on server, not just UI. No queued messages from closed phases.
- Compact expandable panel with unread count; never obscure question or timer. Show sender/avatar, timestamp, system announcements.
- Suggested limits: 200 characters/message, 5 messages per 10 seconds/player; tune. Render plain text, escape markup, rate limit, allow host mute/delete and players to mute chat locally. No AI moderation dependency.
- Room membership required for reads/writes. Reconnect fetches recent messages with cursor and deduplicates by ID. Suggested retention: room lifetime, then delete within 24 hours; document policy.
- Host can disable chat for the entire room. Chat is not a reliable anti-cheat boundary against external communications.

### Emoji reactions
- Only after answers are revealed, on specific answer cards. Initial emoji set: 😂 ❤️ 🤯 💀 👏.
- One reaction per player per answer, change/remove allowed; no scoring impact. Rate limit and aggregate counts server-side. Optional small animations, reduced-motion support, no distracting popups during answering.

## 9. Admin dashboard
Protected admin account and server-verified admin role. CRUD games/question packs/questions/difficulty/aliases, preview questions, draft/publish/archive, CSV validation and import preview with row-level errors. Keep answer keys private. Use immutable round snapshots so editing a question does not alter a running match. Seed target: 300+ reviewed questions across three games (content target, not launch blocker for private beta).

CSV fields (implemented): game_type, question, difficulty, status, pack, accepted_answers, aliases, numeric_target, numeric_unit, options, source, status. Use JSON arrays or an explicitly documented separator for multi-value fields. Validate rules per game; majority questions must not require correct answers.

## 10. Architecture (proposed)
- Frontend: React, TypeScript, Vite, Tailwind CSS, shadcn/ui primitives, Lucide icons and Motion for React; RTL and accessible components. See sections 16–18.
- Backend: Supabase PostgreSQL, Auth, Realtime, transactional SQL/RPC and Edge Functions as necessary. Select a server-side scheduling mechanism for deadlines and expiry; test hosting capabilities before relying on it.
- Hosting: Vercel or Cloudflare Pages; verify current plan limits and commercial terms before deployment.
- Local: IndexedDB drafts, minimal non-sensitive local state; PWA manifest/service worker.
- Tests: Vitest, Playwright multi-browser contexts, real Android/iOS device testing.
- GitHub repository, migrations, CI lint/typecheck/test/build; separate development and production environments.
- No runtime LLM calls. Keep rule modules independent and testable. Shared TypeScript contracts, with scoring and permission enforcement on server.

### Suggested entities
- rooms: id, code, host_player_id, status, settings, expires_at, state_version
- players: id, room_id, auth_user_id, display_name, avatar, role, status, joined_at
- game_types, game_sessions, question_packs, questions, private_answer_keys, answer_aliases
- rounds: id, session_id, question_snapshot, state, deadline_at, version
- submissions: round_id, player_id, canonical/raw answer, receipt_id, accepted_at, validity
- round_scores: round_id, player_id, points, reason; unique round/player
- activity_logs: room_id, player_id, round_id, event, timestamps
- V2: chat_messages, chat_mutes, reactions (unique player/answer), moderation_actions

### Security
Enable RLS and least privilege for all exposed tables; no direct guest writes to scores, roles, deadlines or answer keys. Use server-authorized operations and scoped realtime channels. Keep service credentials server-only. Prevent room enumeration with random codes, throttled joins and expiry. Validate length/type/range for all inputs. Avoid exposing guest identifiers unnecessarily. Sanitize names and text; use plain-text rendering. Audit host/admin actions. Define cleanup jobs and backup/restore strategy.

## 11. Roadmap and acceptance gates
**MVP definition (owner decision, 2026-12-16):** the MVP is the full scope in §2, built *functional first*: every MVP feature must work end to end before visual polish. Work ships as vertical slices; each slice must pass its gate before the next starts.

| # | Slice | Status | Gate |
|---|---|---|---|
| 1 | Foundation + rooms + engine + الأقرب صح end to end | **Done, live** | DB engine tests, 20-player concurrency test, 3-browser e2e incl. refresh and offline — all passing locally |
| 2 | المتكرر غلط: Arabic normalization, aliases, host review of unknown answers | **Built** (PR, not yet live) | Alias/duplicate/review SQL tests + 3-phone browser e2e passing locally |
| 3 | الأغلبية تكسب: choice input, majority + tie rules | | Majority/tie/unanimous tests |
| 4 | Host controls: remove player only (owner decision 2026-12-18: no pause/skip) | **Built** (migration 022) | Role + phase tests |
| 5 | Host failover: 60 s without contact → random recently seen player | **Built** (migration 022) | Simultaneous-transfer test |
| 6 | Integrity: visibility/paste signals, host-only alerts (modes not built) | **Built**, alerts only (migration 022) | Advisory-only, no auto penalty |
| 7 | Admin: question bank, aliases, CSV import/export, draft/publish, difficulty filter | **Done** (built early, owner request) | Admin SQL tests + browser e2e passing; live-round isolation via round snapshots |
| 8 | Release: PWA, motion pass, `/components` showcase, accessibility, room-expiry cleanup, load/security tests, real phones | | No known critical exposure or scoring bugs |
| P1 | Player Identity (guest + optional Google, persistent profile, match results) | Review branch | Ownership/RLS, legacy clients, onboarding, reconnect, replay, staging OAuth |
| P2 | Performance & statistics UI | Later | Derived from completed results |
| P3 | Achievements, XP, levels & leaderboards | Later | Owner-approved progression |
| P4 | Friends, public profiles & social experience | Later | Privacy and social permissions |
| — | V2: chat, reactions, moderation, social polish | Later | Phase restrictions and reconnect tested |

## 12. Critical test matrix
| Scenario | Expected |
|---|---|
| 20 simultaneous submissions | Each valid submission recorded once |
| Wi-Fi loss before submit | Draft restored; late answers rejected |
| Wi-Fi loss after submit before acknowledgement | Receipt recovered without duplication |
| Refresh / switch app / lock screen | Stable player identity and authoritative round state |
| Socket missed events | Snapshot restores latest version |
| Host disconnect / simultaneous transfer | Timer continues, exactly one authorized host |
| Duplicate Arabic aliases | Same canonical answer, consistent scoring |
| Numeric tie or majority tie | Published tie rule applied |
| All disconnected | Room retained until configured expiry |
| Hidden-tab alert lost | No false claim that monitoring is complete |
| Paste / phone call / background | Advisory incident only, no default punishment |
| Guest requests hidden answer key | Denied before reveal, including host |
| Guest edits score or deadline | Denied |
| Concurrent scoring / retry | Scores finalized once |
| V2 chat during question via direct API | Rejected |
| V2 reaction before reveal | Rejected |

## 13. Initial success targets
Targets, not measured results: join within 10 seconds in normal conditions; 20 players per room; recover within 3 seconds after stable connectivity returns under test conditions; zero loss of server-confirmed answers; zero runtime AI tokens per round; no early answer leakage. Measure actual load, latency and recovery on target mobile browsers before release.

## 14. AI-assisted development workflow
Keep this plan.md at repository root as scope authority. Add AGENTS.md, GAME_RULES.md, ARCHITECTURE.md EDGE_CASES.md, DESIGN_SYSTEM.md and MOTION_SYSTEM.md as implementation grows. Deliver one vertical slice at a time with small reviewed changes and tests. Do not rewrite the whole app to add a game. Keep secrets out of prompts and commits. Update plan and decision log when behavior changes.

## 15. Decisions to confirm before implementation
Working title, branding, point values, majority tie/unanimous rules, late-join policy, exact host transfer and room expiry thresholds, data retention, question count, deployment provider. Current defaults above are proposals. Chat and reactions are intentionally V2; no real backend or app has been created by this document.


## 16. Visual direction & design system

### Creative direction
Use the two user-provided quiz app references as visual inspiration: clean, spacious mobile quiz screens from reference one; warm neutral backgrounds, playful 3D-style characters, colorful game cards and celebratory podiums from reference two. Create an original identity rather than copying either layout or character assets. Avoid a dark gaming aesthetic, dense SaaS dashboards, excessive gradients, shadows, borders and decoration. Light theme first; dark mode is deferred.

### Proposed design tokens
| Token | Value | Usage |
|---|---|---|
| background | #F7F5EF | Warm app canvas |
| surface | #FFFFFF | Cards, sheets, inputs |
| text | #212121 | Primary text |
| primary | #FF8243 | Brand accent and primary actions |
| purple | #9570E8 | Game accent |
| blue | #45B9E8 | Game accent |
| success | #55BC83 | Positive feedback |
| error | #F06565 | Invalid/failed feedback |
| reward | #F6C653 | Trophies and rewards |

These are starting values, not approved final branding. Test contrast; use darker foregrounds or accessible variants on bright accents, especially orange buttons. Never rely on color alone for status. Proposed 4/8px spacing grid, 12–24px card radii, restrained elevation, minimum 44px touch targets. Use Alexandria or IBM Plex Sans Arabic after typography testing; self-host appropriately licensed fonts where useful. Arabic-first RTL with correct mixed numeric/text direction, visible focus, keyboard navigation and accessible form labels.

### Layout and assets
- Mobile-first responsive screens; one clear primary action per screen. Keep question, timer and submission action visible on small screens, including when the keyboard is open. Respect safe areas and dynamic viewport height.
- Each game has a distinct accent color and an original illustration, while sharing the same question/answer layout and component behavior. Do not use accent colors as the only way to identify a game.
- Use optimized transparent WebP illustrations for friendly 3D-style characters and trophies, and SVG for simple icons. No real-time 3D engine or Three.js required. Lazy-load noncritical illustrations and reserve image dimensions to avoid layout shift.
- Use original or appropriately licensed assets, including avatar styles; no purchased design system required. shadcn/ui for accessible primitives, Tailwind for tokens, Lucide for icons; customize appearance to avoid a generic template look.

### Core screens and reusable components
Home (create/join), join identity, game picker, lobby, host settings, question/answer, waiting-for-others, reveal/review, round scores, leaderboard, final podium, reconnect overlay and admin screens. V2 adds room chat and reaction controls.

Shared components: GameCard, PlayerAvatar, PlayerStatus, RoomCode, Timer, QuestionCard, AnswerInput (text/number/options), SubmitButton, SubmissionReceipt, AnswerRevealCard, ScoreBadge, LeaderboardRow, WinnerPodium, ConnectionBanner, HostAlert, EmptyState and Dialog. Add EmojiReaction and ChatSheet in V2. Document loading, disabled, error, selected, focused, pending, confirmed and reconnect states where applicable.

Build a development-only `/components` showcase for visual review and reusable component states. Maintain `DESIGN_SYSTEM.md` as the implementation reference for tokens, layout, accessibility and component contracts. Do not build separate component libraries for individual games.

## 17. Motion system
Motion is a core MVP quality requirement, not a V2-only feature. Favor short, purposeful transitions that communicate state changes and make the game feel social. Use Motion for React and CSS transitions; Lottie is optional for lightweight authored assets, Rive/advanced character animation deferred to V2. Do not add animation libraries without a clear need.

| Trigger | Motion | Proposed duration | Release |
|---|---|---|---|
| Screen transition | Fade + subtle slide | 180–250 ms | MVP |
| Button press | Small scale spring | 100–180 ms | MVP |
| Player joins | Avatar pop | 250–400 ms | MVP |
| New question | Fade / slide up | 200–300 ms | MVP |
| Timer near expiry | Restrained pulse plus text cue | Final 5 seconds | MVP |
| Server confirms submission | Animated checkmark | 200–350 ms | MVP |
| Answers revealed | Staggered reveal | 40–70 ms stagger, bounded total | MVP |
| Points awarded | Counter increment | 350–600 ms | MVP |
| Duplicate answer | Brief shake plus explicit label | 200–300 ms | MVP |
| Leaderboard changes | Animated reorder | 250–400 ms | MVP |
| Final winner | Podium rise + bounded confetti | 600–1200 ms | MVP |
| Connection restored | Subtle status transition | 150–250 ms | MVP |
| Emoji reaction | Floating emoji | 500–900 ms | V2 |
| Character celebration | Authored character animation | Asset-dependent | V2 |

### Motion implementation constraints
- Animation is presentation only: never delay answer submission, deadline checks, scoring or authoritative state transitions. The server remains the source of truth.
- On refresh/reconnect, render the latest authoritative state immediately; do not replay missed question reveals, celebrations or score increments. Deduplicate event-driven animations by round/event ID.
- Prefer transform and opacity; avoid continuous layout-heavy animations, large particle counts and expensive effects. Stop decorative motion when the page is hidden. Confetti is bounded and must not block interaction.
- Respect `prefers-reduced-motion`; replace shake, pulse, floating effects and large movement with static or brief opacity feedback. Keep equivalent text and status information. No flashing effects.
- Timer rendering runs locally from server deadline; do not transmit animation frames, countdown ticks or decorative effects over Realtime.
- Maintain `MOTION_SYSTEM.md` with shared variants, timing/easing tokens, triggers, replay rules and reduced-motion behavior. Keep motion consistent across all games.

## 18. UI performance and acceptance gates
- Aim for smooth animation on representative mid-range and older Android/iOS phones; profile real devices rather than assuming desktop performance. Target 60 fps where practical, without compromising responsiveness.
- Optimize image sizes, font loading and bundle size; lazy-load admin and noncritical routes/assets. No runtime AI or real-time 3D rendering needed for visual effects.
- Verify all critical flows at narrow mobile widths, with Arabic text wrapping, keyboard open, slow networks, and reduced-motion enabled.
- Test repeated realtime events, simultaneous player joins, reconnect mid-animation, background/resume, timer expiry during a transition, and leaderboard reorder. No duplicate celebration or blocked input; correct game state always wins.
- Review the core screens and component showcase against the supplied visual references before private beta. Final typography, game accent mapping, character artwork and precise animation timing remain design decisions to validate with the owner.

## 19. Implementation log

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
