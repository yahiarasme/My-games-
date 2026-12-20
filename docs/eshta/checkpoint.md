# Qeshta · checkpoint

## 12. Production checkpoint (2026-12-17)

- [Play](https://games.yahiarasme.com/) and [admin](https://games.yahiarasme.com/admin) run on Cloudflare. Both الأقرب صح and المتكرر غلط are live. Hosts select a game and configure it before opening the lobby. Guests join by code, QR or direct invite.
- [PR #16](https://github.com/yahiarasme/My-games-/pull/16) merged as `34e7b46`. The production homepage and direct room route served the same client bundle with the shared scoreboard. [GitHub Pages](https://yahiarasme.github.io/My-games-/) is a separate deployment.
- Supabase project `nzmryulximnxdwycojig` is current through migration 017. Migrations 014–017 cover shared picks, personal pick outcomes, per-player review and shared standings. Check migration history before applying changes. Apply required migrations before the client release and verify the live domain after deployment.
- Release checks included 29 unit tests, a production build, local PostgreSQL tests with concurrent submissions and browser tests for both games, wagers, mobile keyboard layouts and offline recovery. Browser tests used a local stand-in. Testing on real phones at a gathering with Supabase Realtime remains open.
- The third game, امشي مع الأغلبية, is built and open to testers only (migration 034). Other planned work includes host failover, integrity modes, PWA support and accessibility improvements.
- Private browsing sessions lose guest identity on close. The older `lamma_private` schema is unrelated to the active engine.

