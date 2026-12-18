# Qeshta · design

## 4. Experience and scope

MVP: create/join room, guest name/avatar, lobby, game picker, configurable rounds and timer, mixed difficulty (no categories: owner decision 2026-12-16), question, answer submission, wait, reveal/review, scores, leaderboard, final podium, host controls, reconnect recovery, integrity alerts, admin question bank and CSV import/export, PWA, polished animations. Target 2–20 players per room and 300+ reviewed questions across games; these are planning targets.

V2: room-wide short text chat, emoji reactions on revealed answers, sounds, advanced character animation, profiles, match history, awards, custom question packs and optional Capacitor mobile packaging. Chat is available in lobby/results/between rounds and after the game, never during answering or other closed phases. Enforce chat availability on the server. No private messages or media initially. Reactions do not affect scoring.

## 5. Design direction

قِشطة / Qeshta uses Alexandria, the approved wordmark and twenty stable character IDs. See the [brand guidelines](../../design/README.md). PRs #20 and #21 shipped the initial four views and favicon. The remaining rollout is on a review branch.

- Use warm cream on every player screen, with white cards and a neutral admin canvas. Preserve each game’s artwork.
- Check mixed Arabic and Latin text, tabular scores, reduced motion and mobile keyboards.
- One primary action per screen. Keep question, countdown and submit action visible. Minimum 44px touch targets, safe-area support and accessible status labels.
- Each game has an accent and illustration but shares core layouts and components. Use optimized WebP/SVG assets, not a real-time 3D engine.
- shadcn/ui primitives, Tailwind tokens, Lucide icons and shared game components. Development-only `/components` showcase.

## 6. Motion is part of the MVP

Motion communicates game state and adds delight: page transitions, button spring, avatar pop, question reveal, countdown urgency, confirmed-submission checkmark, staggered answer reveals, score counters, duplicate-answer feedback, leaderboard reordering and final podium/confetti. Emoji floating effects and advanced character animations are V2.

Use Motion for React and CSS; optional lightweight Lottie assets if justified. Prefer transform/opacity and short durations. Follow `plan.md` for proposed timings. Respect reduced-motion preferences and stop decorative motion in hidden pages. Never delay submission, deadlines or scoring for animations. Reconnecting must render current state immediately without replaying missed celebrations. No realtime countdown ticks or animation frame traffic.


- The عريس الجنة character replaces the eggplant under its stable ID: a short rev, wheelie and exhaust animation on the normal character beat. The reduced-motion state uses static art.
