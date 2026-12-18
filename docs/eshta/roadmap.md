# Qeshta · roadmap

## 10. Decisions still open

Still open: visual rollout approval; tie/unanimous rules for future modes; host transfer and retention thresholds; final question packs. Keep the current defaults provisional. Do not silently treat them as owner-approved changes.

Owner decisions (2026-12-16): MVP is the full scope, built functional-first; **no categories** (questions are grouped by game, difficulty and packs); admin sign-in by email + password; Supabase project in Frankfurt.

Provisional choices made while building (also in `CHANGELOG.md`): lazy deadline reconciliation on snapshot reads (no scheduler needed), 1 s submit grace for in-flight answers, early lock on by default, host may start solo, late joiners spectate until the next round, a question is playable only when it is published and its pack (if any) is published, Alexandria as the working font.

## 11. Definition of a successful private beta

Players can join quickly, complete all three games, recover from temporary connection loss without losing server-confirmed answers or scores, and see fair synchronized results. The host receives useful but non-accusatory integrity signals. The UI is simple, Arabic-first and responsive, with purposeful animations on ordinary phones. Targets include join under 10 seconds, recovery under 3 seconds after stable connectivity returns in test conditions, 20 players per room and zero runtime AI tokens. These are goals, not measured outcomes.

