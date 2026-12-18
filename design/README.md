# قِشطة / Qeshta

Screen sets `data-eshta` for each player view. Use cream throughout player screens, including questions, wagers and review. Reserve the neutral canvas for admin. Highlight the room code with yellow on navy and keep QR modules on white. Retain the existing covers and game-specific accents.

## Tokens

`src/eshta.css` defines shared Tailwind tokens. `src/index.css` imports the theme, Alexandria and the original game accents. Reuse Button, Card, Input, PlayerAvatar, Timer and Leaderboard.

| Role | Treatment |
| --- | --- |
| Action | Orange #FF512D with navy #142343 type (4.79:1), navy secondary with white type |
| Canvas | Cream #FFF1D6 for identity and social screens, neutral for admin, white cards |
| Emphasis | Yellow #F9E900 for the trophy and first place tint, sky #74C9FF for the portrait and join accent |
| Feedback | Semantic success/error ink on light fills, paired with check/cross or signed gain. Warning and info ink reserved for subsequent surfaces |
| Interaction | Strong hover, pressed fill, disabled surface and visible focus. Use offset shadows selectively |
| Type | Alexandria Variable, responsive display, 24px headings, 16px body, 14px labels, 20px totals and 18px timer. Keep tabular numerals isolated LTR |

## Files

- `public/brand/eshta.png` is the approved wordmark with the cream background separated and excess margin trimmed. Preserve its aspect ratio. The adaptive browser favicon is `public/brand/qaf.svg`. The cream character appears on solid cream at 32, 180, 192 and 512px. The last two sizes are prepared for future installable app support.
- `design/avatars/*.png` contains the twenty transparent 384px exports from the five supplied sheets. Maximum artwork dimension is 330px. Keep them outside the web bundle.
- `public/avatars/*.webp` already contains the same twenty characters optimized at 256px. Keep filenames aligned with `src/lib/identity.ts`; the legacy `eggplant` ID now resolves to `groom.webp` (عريس الجنة). Existing profile IDs, room snapshots and legacy rendering remain unchanged.
- Preserve the server clock, points, rank animation, reduced motion and Arabic RTL. Validate small keyboards and long player names when expanding this system.
