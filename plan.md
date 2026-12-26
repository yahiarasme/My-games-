# Arabic Party Games — Product & Development Plan

> قِشطة · Qeshta. See [current context](context.md) for production and [history](CHANGELOG.md) for implementation records.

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
- Room chat, reactions on answers (built: on the reveal and, for players who already answered, on the waiting screen), optional sounds and advanced character animations.
- Player profiles, match history, awards, custom question packs.
- Optional mobile packaging via Capacitor after validating the web experience.

## 3. Game rules

| Game | Input | Scoring proposal |
|---|---|---|
| المتكرر غلط | Free text | Each valid canonical answer submitted by exactly one eligible player earns the player’s pick. Duplicates and invalid answers earn 0. |
| الأقرب صح | Number | All eligible players tied for the smallest absolute distance from the target earn their own one-use point picks. |
| امشي مع الأغلبية | Multiple choice initially; free text later | No objectively correct answer. Players on the most-chosen option(s) earn their own picks when it has 2+ votes. Tied leaders all win. |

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
- Host disconnect: round continues using server deadline. Host can recover; after proposed 60-second grace, allow a server-authorized transfer to an eligible connected player. Atomic transfer; returning former host does not reclaim automatically. If nobody remains, the room expires 15 minutes after its last activity (owner decision 2026-12-19; was a proposed 24-hour TTL).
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
- **Built** (migration 032, review branch). Messages move `rooms.chat_version`, not `state_version`. A player sees only messages sent after they joined (owner decision 2026-12-19).
- Room-wide text only; no private messages, attachments, voice or external link previews in initial version.
- Available in lobby, reveal/results, leaderboard and after game; disabled during preview, answering, pause and locked phases until reveal. Enforce on server, not just UI. No queued messages from closed phases.
- Compact expandable panel with unread count; never obscure question or timer. Show sender/avatar, timestamp, system announcements.
- Suggested limits: 200 characters/message, 5 messages per 10 seconds/player; tune. Render plain text, escape markup, rate limit, allow host mute/delete and players to mute chat locally. No AI moderation dependency.
- Room membership required for reads/writes. Reconnect fetches recent messages with cursor and deduplicates by ID. Suggested retention: room lifetime, then delete within 24 hours; document policy.
- Host can disable chat for the entire room. Chat is not a reliable anti-cheat boundary against external communications.

### Emoji reactions
- **Built and live.** Three sticker reactions: حرام عليك, عفارم عليك, أحلى فتي (long-press an answer). Allowed on the reveal, and (owner decision 2026-12-19, migration 029) on the waiting screen in المتكرر غلط and الأقرب صح for a player who has already answered, on the answers shown there. A player who has not answered sees no answers and cannot react; nobody reacts to their own answer. Reactions made while waiting carry over to the reveal.
- One reaction per player per answer, change/remove allowed; no scoring impact. Aggregate counts server-side. Short sounds on devices with sound on, reduced-motion support.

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
| 2 | المتكرر غلط: Arabic normalization, aliases, host review of unknown answers | **Done, live** | Alias/duplicate/review SQL tests + 3-phone browser e2e passing locally |
| 3 | امشي مع الأغلبية (was الأغلبية تكسب): choice input, majority + tie rules | **Built, testers only** (migration 034) — [docs/eshta/majority.md](docs/eshta/majority.md) | Majority/tie/unanimous tests + owner playtests (admin-only until then) |
| 4 | Host controls: remove player only (owner decision 2026-12-18: no pause/skip) | **Built** (migration 022) | Role + phase tests |
| 5 | Host failover: 60 s without contact → random recently seen player | **Built** (migration 022) | Simultaneous-transfer test |
| 6 | Integrity: visibility/paste signals, host-only alerts (modes not built) | **Built**, alerts only (migration 022) | Advisory-only, no auto penalty |
| 7 | Admin: question bank, aliases, CSV import/export, draft/publish, difficulty filter | **Done** (built early, owner request) | Admin SQL tests + browser e2e passing; live-round isolation via round snapshots |
| 8 | Release: PWA, motion pass, `/components` showcase, accessibility, room-expiry cleanup, load/security tests, real phones | **Cleanup + security review built** (migration 025, `docs/eshta/security-review.md`); load test skipped (<50 players) | No known critical exposure or scoring bugs |
| — | Question selection: fresh first (per-match recency), proportional kinds, similar and related questions kept apart | **Done, live** (028, 030) | fresh_questions tests |
| P1 | Player Identity (guest + optional Google, persistent profile, match results) | Review branch | Ownership/RLS, legacy clients, onboarding, reconnect, replay, staging OAuth |
| P2 | Performance & statistics UI | **Built** (profile hub: count, stats, tiered badges, migration 026; per-game cards — matches, wins, win rate, podiums, best and average score, favorite game — migration 031; edit at /profile/edit) | Derived from completed results. No match list or history view, by owner decision (2026-12) |
| P3 | Achievements, XP, levels & leaderboards | Later | Owner-approved progression |
| P4 | Friends, public profiles & social experience | **First slice built** (room-mate profile sheet from lobby and final standings: name, avatar, aggregates, badges; migration 027) | Friends, profiles outside a shared room and social permissions not built |
| — | V2: chat, reactions, moderation, social polish | Reactions **done, live** (020, 029); chat **built** (032: host delete/mute/close, local badge mute; no system announcements) | Phase restrictions and reconnect tested |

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
| Reaction before reveal | Rejected, except an answerer reacting on the waiting screen (unique_answer, closest) |

## 13. Initial success targets
Targets, not measured results: join within 10 seconds in normal conditions; 20 players per room; recover within 3 seconds after stable connectivity returns under test conditions; zero loss of server-confirmed answers; zero runtime AI tokens per round; no early answer leakage. Measure actual load, latency and recovery on target mobile browsers before release.

## 14. AI-assisted development workflow
Keep this plan.md at repository root as scope authority. Add AGENTS.md, GAME_RULES.md, ARCHITECTURE.md EDGE_CASES.md, DESIGN_SYSTEM.md and MOTION_SYSTEM.md as implementation grows. Deliver one vertical slice at a time with small reviewed changes and tests. Do not rewrite the whole app to add a game. Keep secrets out of prompts and commits. Update plan and decision log when behavior changes.

## 15. Decisions to confirm before implementation
Working title, branding, point values, majority tie/unanimous rules, late-join policy, exact host transfer and room expiry thresholds, data retention, question count, deployment provider. Current defaults above are proposals. Chat is intentionally V2 (reactions shipped); no real backend or app has been created by this document.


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

See [CHANGELOG.md](CHANGELOG.md).

## Who am I

Feature branch for tester review. Live integration checks, applying the database proposal, importing the pack and publication remain separate from preview.

[فكّة · economy roadmap and issue index](docs/economy/README.md) — proposed, behind future rollout flags.
