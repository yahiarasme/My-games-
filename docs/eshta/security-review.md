# Security review (2026-12-18) and room cleanup

Scope: live Supabase project, schemas `public` and `app_private`, plus the legacy `lamma_private`. Load testing is out of scope for this phase (fewer than 50 players).

## What was checked and held up
- `anon` can execute no function in `public` or `app_private`; `authenticated` can execute only the intended public RPCs plus `app_private.is_room_member` (used by the `rooms` policy).
- API roles hold no table privileges except SELECT on `rooms` (member only), `player_profiles` and `player_match_results` (owner only). Every table has RLS on. All writes go through `SECURITY DEFINER` RPCs with `search_path = ''`.
- Admin RPCs call `require_admin()`; one admin row exists.
- Rate limits: `create_room` 5 per 10 min, `join_room` 20 per minute per user, 20 active players per room.
- These checks are now permanent tests in `supabase/tests/room_cleanup.test.sql`.

## Findings fixed in migration 025
1. **Legacy `lamma_private` schema** (empty, unused) still exposed `room_action`, callable by any signed-in anonymous user. Dropped.
2. **RLS off** on `app_private.admins`, `admin_audit`, `question_views`. They had no API grants, so this was defence in depth only. RLS enabled and grants revoked.
3. **No cleanup**: rooms and their data grew forever. See below.

## Needs a Supabase dashboard change (not in code)
- **Anonymous sign-ins are the abuse path**: each browser mints a free user, and room-creation limits are per user. Turn on CAPTCHA (Cloudflare Turnstile) for anonymous sign-ins and keep the per-IP sign-in rate limit low. Only this can stop someone minting thousands of users.
- "Leaked password protection" warning is irrelevant: the app has no passwords.
- Anonymous users with no room or profile are never deleted. Harmless at this size.

## Room cleanup
`app_private.cleanup_rooms()` runs every 5 minutes through `pg_cron` (job `qeshta-room-cleanup`, hourly before migration 033):
- A room idle for 15 minutes (`expires_at`, moved by every state change and every chat change; 24 h before migration 033) becomes `EXPIRED`.
- 7 days after that the room is deleted; players, rounds, submissions, scores, reviews, wagers, incidents and logs cascade.
- Kept: `player_match_results` and per-player question history.
- `join_attempts` older than a day are deleted.

## Room chat (migration 032, 2026-12-19)

- No table grants on `chat_messages`; reads and writes only through definer RPCs that check membership, an unexpired room, phase (LOBBY/REVEAL/FINISHED, or ANSWERING once the caller has answered; see migration 041), host role, mute and room switch.
- Text only, rendered by React as text (no HTML, no link previews). The server strips bidi overrides/isolates and zero-width spaces and refuses invisible-only messages.
- 5 messages per 10 s per membership; idempotent by client id.
- Retention: text is wiped on host delete, all chat is deleted when the room expires and cascades with the room. Logs keep message ids only.
- Accepted limits: guests who clear storage rejoin as a new membership, so a host mute (like removal) can be evaded; reads are not rate limited (same as the snapshot); no report-to-admin path; display names still allow bidi characters (pre-existing, `validate_identity`).
