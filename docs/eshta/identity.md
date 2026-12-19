# Qeshta · identity

## 13. Player Identity — Phase 1

- Preserve the anonymous Auth user UUID and existing room-member IDs. Server profile owns name/avatar; room memberships snapshot it on entry. Twenty original Egyptian character assets come from the owner's design conversation. New profiles select one of these; legacy emoji still display.
- Home and new invite entry show one-time setup; direct links to rooms the player already belongs to bypass it. Profile is accessible from home. Google is optional; link the same user via `linkIdentity`, never switch an established guest silently. A Google account already owned by a different user is a conflict, not an implicit merge. Cleared guest browser storage remains unrecoverable; sign in with Google on other devices after linking.
- Phase 1 records each final standing on FINISHED (same scoring and ties as final podium); survives replay and room deletion. Existing room identity backfill does not invent past results. RLS permits only own profile/results read; all mutations via guarded RPCs or internal trigger, no result client writes.
- Phase 2 first slice (migration 026): `/profile` is a hub with match count, stats and tiered badges (5 tracks × 4 tiers) from `get_my_profile_stats()`; edits, Google linking and sign-out live at `/profile/edit`. Aggregates only; no match history list. Wins and podiums require another player in the room. Badges are derived in the client; the celebrated-badge list is device-local display state. XP, levels and leaderboards stay Phase 3.
- Phase 4 first slice (migration 027): `get_room_player_profile(room_id, player_id)` lets an active room member open another active member's profile from the lobby and final standings. It returns current name/avatar, `is_me`, and the same aggregates as `get_my_profile_stats` minus `last_played_at`; badges are derived in the client as before. Addressed by membership ID; never returns auth IDs, room IDs or match rows. Removed players lose access both ways, and access ends for everyone when the room expires (15 minutes after last activity since migration 033; 24 h before), even via direct RPC calls with saved IDs. Mid-game standings stay plain so taps never compete with answering. The privacy policy (18 Dec 2026) states this visibility.
- Follow Phase 2 (performance/statistics UI), Phase 3 (XP/achievements/levels/leaderboards), Phase 4 (friends/public/social) later, at owner request.
- Owner approved release of PR #17. Migration 018 applied. Verify Google linking and real devices separately.
- Pre-release schema review at migration 017. Supabase reported RLS disabled on `app_private.admins`, `app_private.admin_audit`, `app_private.question_views`; privilege checks confirmed anon/authenticated have no direct SELECT/INSERT/UPDATE/DELETE on those tables. Recommend separate defense-in-depth RLS review, not a production change in Phase 1.

### Public legal pages

Arabic/English privacy and terms are static public pages with homepage footer links, separate from the player identity frontend. The privacy policy covers anonymous authentication, room records, device storage, existing profile/result storage and conditional Google linking. No account deletion or auth configuration changes are part of this release.

`index.html` also ships a static fallback inside `#root` with the app name and plain links to `/privacy/` and `/terms/`. React replaces it on mount, so players see the normal home. It exists because Google OAuth brand verification reads the homepage HTML without running JavaScript and requires a visible privacy-policy link and an app name matching the consent-screen name (`قِشطة – Qeshta`). Keep the fallback name and links in sync with the Google Cloud branding page.

