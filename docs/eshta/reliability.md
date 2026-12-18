# Qeshta · reliability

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
- Keep answer keys, verdicts, other players’ picks and stakes private until reveal. In المتكرر غلط and الأقرب صح, only a player who has a confirmed submission may see other submitted answers live. Share only player IDs and answer text in arrival order. A draft or pending request grants no access. Apply the same rule to the host.
- Validate every server operation and enforce RLS, rate limits and membership checks.

## 8. Technical direction

In use: React 19 + TypeScript + Vite; Tailwind v4 tokens with shadcn-style primitives; Motion; Lucide; Supabase PostgreSQL + anonymous Auth + Realtime with all game logic in SQL RPCs; IndexedDB drafts; Vitest, psql engine tests and Playwright e2e; Cloudflare production hosting and GitHub Actions checks. Still planned: PWA service worker, Edge Functions only if needed. Free tiers are not a performance guarantee; verify quotas before a public launch.

The shared engine owns room lifecycle, timers, eligibility, submission receipts, point picks and scores. Each game validates its input and determines winners. The server reconciles expired stages when reading a snapshot. Realtime signals clients to refresh. Finalize each round once and recompute affected scores on authorized host review. Keep private answer keys out of client caches.

Supabase stores rooms, players, library games, packs, questions, private keys, frozen rounds, submissions, round scores, reviews, wagers and activity logs. Per-player question history supports fresh draws across matches. See the migrations for table definitions and access controls.

