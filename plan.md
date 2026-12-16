# Arabic Party Games — Product & Development Plan

> Working title: لَمّة (provisional). Arabic-first, mobile-first multiplayer web app / PWA.
> Status: proposed implementation plan; no software has been deployed or tested.

## 1. Product vision
Build a reusable platform for private group games based on knowledge, social prediction and strategic thinking. Players join using a room code or QR link without creating a conventional account. The host can play while managing the room. Start with private gatherings; public matchmaking and monetization are out of scope.

## 2. Scope

### MVP
- Arabic RTL, responsive mobile UI, guest identity and private rooms for 2–20 players (target).
- Room creation, join code, QR link, lobby, names and avatars.
- Three games, configurable question count, categories, difficulty and answer timer.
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
| المتكرر غلط | Free text | Each valid canonical answer submitted by exactly one eligible player earns 1 point; duplicates and invalid answers earn 0. |
| الأقرب صح | Number | All eligible players tied for the smallest absolute distance from the target earn 1 point. |
| الأغلبية تكسب | Multiple choice initially; free text later | No objectively correct answer. All players selecting the most frequent option earn 1 point; tied leading options earn equally. |

No submission earns zero. A unanimous majority earns points for all by default. For a round with no eligible submissions, everyone earns zero. These are proposed defaults; confirm alternative scoring before coding. Freeze eligible players at round start; late joiners spectate until next round. Disqualified answers are excluded from scoring and frequency counts. Normalize Arabic digits, whitespace, diacritics and common alef variants; use per-question aliases for semantic equivalence. Do not merge distinct answers indiscriminately. Unknown free-text answers may be reviewed by host before scoring. Review actions are auditable. No AI inference required at runtime.

## 4. Player and host journey
Home → create/join → guest name/avatar → lobby → game/settings → question → answer → locked → reveal/review → score → leaderboard → next round → final results.

Host can configure rounds, duration, categories, difficulty and integrity mode; start, pause, resume, skip, remove a player and review disputed answers. Host plays under the same deadline and cannot read others' answers or the answer key early. Restrict reveal/skip to appropriate states; log administrative actions. Show counts submitted, not answer content, during play. If all eligible players submit, early lock is optional and server-controlled.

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
Protected admin account and server-verified admin role. CRUD games/question packs/questions/categories/difficulty/aliases, preview questions, draft/publish/archive, CSV validation and import preview with row-level errors. Keep answer keys private. Use immutable round snapshots so editing a question does not alter a running match. Seed target: 300+ reviewed questions across three games (content target, not launch blocker for private beta).

Suggested CSV fields: game_type, question, category, difficulty, answer_type, accepted_answers, aliases, numeric_target, numeric_unit, options, source, status. Use JSON arrays or an explicitly documented separator for multi-value fields. Validate rules per game; majority questions must not require correct answers.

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
- [ ] Foundation: repo, design tokens, shared game components, RTL, schema/migrations, auth/RLS, CI. Gate: guest and admin permissions tested.
- [ ] Room system: create/join, lobby, QR, host settings, presence. Gate: multiple devices join with stable identity.
- [ ] Game engine: state machine, timer, private answers, three scoring modules. Gate: scoring/tie/duplicate/deadline unit tests pass.
- [ ] Reliability: snapshots, retries, receipts, drafts, host failover, integrity modes. Gate: network and refresh tests pass on real phones.
- [ ] Admin: question bank, aliases, CSV, publish workflow. Gate: valid/invalid import and live-round isolation tested.
- [ ] Release: mobile UI polish, MVP motion system, PWA, accessibility, load/security tests, private beta. Gate: no known critical data exposure or scoring bugs.
- [ ] V2: room chat, reactions, moderation, social polish. Gate: phase restrictions and reconnect tested.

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

## 19. Host answer adjudication (MVP)
After locking submissions, reveal answers and enter review before finalizing points. Smart Review (proposed default) highlights unknown answers and allows host overrides; Manual Review requires explicit review of all answers; Automatic uses rule results without review. Host may accept/reject text answers, assign canonical groups to merge or split equivalent answers, and invalidate submissions for integrity reasons with a recorded reason. Numeric target corrections are logged and trigger recalculation. Majority choices have no objective correctness. Review actions must be server-authorized, visible to players, reversible before finalization, and never expose answers before lock. Recalculate all eligible scores from reviewed answers, not incremental overrides. Finalize once transactionally. Test duplicate regrouping, unknown acceptance, host self-review, unauthorized mutations, and repeated finalization.


## 20. Implementation handoff — 2026-12-16 (actual status)
This section supersedes older statements that no backend exists. Do not confuse planned features with implemented features.

### Repository
- Continue on `feature/game-foundation`, existing draft PR #1 into main. Do not create a duplicate PR or merge unfinished work.
- React/TypeScript/Vite local pass-and-play prototype in src/main.tsx, style.css, rules.ts, questions.ts, rules.test.ts. Nine sample questions, three scoring modes, Motion, CI workflow. Not a multiplayer UI. Build/test results not verified in this handoff.
- Owner wants real multiplayer, not another local demo. Host must play and adjudicate answers. Preserve Arabic RTL and visual/motion requirements above.

### Live Supabase
- Separate Lamma Games organization, project ref nzmryulximnxdwycojig, Frankfurt, active. OAuth reconnection resolved access; do not touch Fill Up. No secrets in repo.
- Applied migration `lamma_private_game_foundation`: private schema lamma_private, tables rooms, players, questions, rounds, answers, review_events. All six verified to have RLS enabled. Security advisor reported informational RLS-without-policy findings (intentional closed tables at this stage).
- Applied migration `lamma_room_management`: private SECURITY DEFINER function lamma_private.room_action and public SECURITY INVOKER RPC public.lamma_room. Both accept (p_action text, p_code text default null, p_name text default null, p_game text default null, p_target uuid default null). Authenticated role only, auth.uid() checked, room membership checked, room row locked on join/state/transfer. Actions create, join, state, transfer. Returns JSON code, game, phase, host_id, me, players [{id,name,last_seen}]. Create uses six uppercase hex characters; join caps at 20 and blocks new members after lobby; existing members can recover; transfer requires current host and target member. Last_seen updated on calls. Migration success confirmed, functional tests NOT run.
- Schema details: rooms(id,code,host_id,game,phase,round_number,deadline,created_at,settings); players(room_id,user_id,name,joined_at,last_seen,visible); questions(id,game,prompt,solution,options,difficulty); rounds(room_id,number,question_id,deadline,finalized_at); answers(room_id,round_number,user_id,answer,submitted_at,accepted,canonical,excluded,points); review_events(id,room_id,round_number,actor_id,target_id,action,detail,created_at).
- Live SQL migrations were applied remotely, not yet checked into repository. Retrieve exact migration SQL from Supabase migration history or introspect schema/functions and commit reproducible migrations before extending. Do not blindly reapply existing DDL. Verify actual grants and function definitions.

### Next implementation priorities
1. Enable and verify anonymous auth, configure abuse protection and rate limits. Use publishable key only in client, persistent auth session. Test RPC with two distinct authenticated users and unauthorized caller. Harden code generation (collision retry, larger alphabet), rate limits, room expiry, input validation, state polling lock contention and presence privacy.
2. Implement real create/join/lobby UI, QR, host settings, stable session and reconnection. Connect to RPC; use scoped Realtime or bounded polling initially, clearly distinguish. No direct table access. Add server state version and snapshots.
3. Implement transactional round start, deadline, answer submission receipts, immutable question snapshots, private answer keys, host review, scoring/finalization, pause/skip, host failover. Current RPC does NOT implement start or any round actions. No questions seeded remotely yet.
4. Implement integrity alerts, drafts/retries, admin question bank, responsive visual polish and PWA; chat/reactions V2. Test real two-device flow, permission boundaries, concurrent submissions, deadlines, recovery, and CI before release.
5. Update plan/context with actual results and keep PR current. Owner wants execution and tangible working increments, not repeated planning responses.

### Known limitations
No frontend Supabase integration, no anonymous auth verification, no realtime, no QR, no server scoring, no host review UI, no end-to-end tests or deployment verification. The existing local demo is not the requested MVP. Remote schema is a starting point and needs review against all requirements above.
