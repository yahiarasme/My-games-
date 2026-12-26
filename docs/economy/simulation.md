# فكّة · earning and pricing simulation (E07 #119)

[Roadmap](README.md) · [V1 rules](rules.md) · [Contracts](contracts.md) · [Metrics](analytics.md)

**Status.** Planning only. Rollout stays off. Section 1 restates what is **approved** (rules.md). Section 2 is a **simulation** under stated assumptions. Section 3 holds **recommendations that need product approval**. Nothing here changes an approved value.

Reproduce: `npm run economy:sim` prints the tables, `npm run economy:sim -- --write` refreshes section 2 of this file, `npm run test:economy` checks that the approved values match rules.md, the 55 and 110 examples reproduce and this file matches the script output. The script is `scripts/economy/simulate.mjs`, plain Node with no dependencies and a fixed seed.

## 1. Approved rules used (unchanged)

Games 1 to 5 pay 20, 15, 10, 10, 5 per Cairo day. Rank one pays 10 for the first three wins of the day, independently of the game slots. Welcome 50 once per profile, never doubled. Direct ad 20. Five shared ad slots per day. A double repeats base plus win. Daily play maximum 90, five direct ads add 100. Test prices: Title 50, Static frame 75, Reaction 100, Moving frame 200, Avatar 300, Celebration 400, Entrance 500, Legendary entrance 1000, Bundle 1500.

## 2. Simulation results

**Assumptions that are mine, not approved rules.**
- Occasional: one night a week, 3 games. Frequent: 4 nights a week, 5 games. Ceiling: every day, 6 games, wins all (a bound, not a person).
- Win chance 0.25 per game (four-player room), independent between games.
- Ad behaviour: none, moderate (2 per play day), maximum on play days (5), and maximum every calendar day, including days without play.
- An ad doubles the largest receipt only when that beats a direct ad (20), otherwise it is a direct ad.
- No spending: each cell is when that price is first reachable, not a shopping schedule. A 0 in nights means before the first play night.
- Every game qualifies. Bots, solo rooms and farming (see contracts.md) are not modelled.

<!-- sim:begin -->
Seed 119, 1000 simulated players per row, win chance per game 0.25 (four-player room; the ceiling profile wins every game). No spending is modelled: each cell is the median time until the balance first reaches that price on its own.

### Approved examples reproduced

| Example | Approved | Simulated |
|---|---:|---:|
| Returning player, 3 games, 1 win (win in game 1, 2 or 3) | 55 | 55 / 55 / 55 |
| Same night, all three results doubled (3 ad slots) | 110 | 110 / 110 / 110 |
| Four such nights, without / with doubling | 220 / 440 | 220 / 440 |
| New player's first win, then doubled | 80 / 110 | 80 / 110 |
| Daily play maximum, five direct ads | 90, 100 | 90, 100 |

### Returning players (welcome already claimed): median play nights to afford

| Profile | Ads | Title 50 | Static frame 75 | Reaction 100 | Moving frame 200 | Avatar 300 | Celebration 400 | Entrance 500 | Legendary entrance 1000 | Bundle 1500 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Occasional (1 night/week, 3 games) | No ads | 1 | 2 | 2 | 4 | 6 | 8 | 10 | 20 | 29 |
| Occasional (1 night/week, 3 games) | Moderate (2 ads on play days) | 1 | 1 | 2 | 3 | 4 | 5 | 6 | 11 | 16 |
| Occasional (1 night/week, 3 games) | Maximum (5 ads on play days) | 1 | 1 | 1 | 2 | 2 | 3 | 4 | 7 | 10 |
| Occasional (1 night/week, 3 games) | Maximum every calendar day | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 |
| Frequent (4 nights/week, 5 games) | No ads | 1 | 2 | 2 | 3 | 5 | 6 | 7 | 14 | 21 |
| Frequent (4 nights/week, 5 games) | Moderate (2 ads on play days) | 1 | 1 | 1 | 2 | 3 | 4 | 5 | 9 | 13 |
| Frequent (4 nights/week, 5 games) | Maximum (5 ads on play days) | 1 | 1 | 1 | 2 | 2 | 3 | 3 | 6 | 9 |
| Frequent (4 nights/week, 5 games) | Maximum every calendar day | 0 | 0 | 0 | 1 | 1 | 2 | 2 | 4 | 6 |
| Ceiling (every day, 6 games, wins every game) | Moderate (2 ads on play days) | 1 | 1 | 1 | 2 | 3 | 3 | 4 | 7 | 11 |
| Ceiling (every day, 6 games, wins every game) | Maximum (5 ads on play days) | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 5 | 8 |
| Ceiling (every day, 6 games, wins every game) | Maximum every calendar day | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 5 | 8 |

### Returning players (welcome already claimed): median calendar days to afford

| Profile | Ads | Title 50 | Static frame 75 | Reaction 100 | Moving frame 200 | Avatar 300 | Celebration 400 | Entrance 500 | Legendary entrance 1000 | Bundle 1500 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Occasional (1 night/week, 3 games) | No ads | 7 | 14 | 14 | 28 | 42 | 56 | 70 | 140 | 203 |
| Occasional (1 night/week, 3 games) | Moderate (2 ads on play days) | 7 | 7 | 14 | 21 | 28 | 35 | 42 | 77 | 112 |
| Occasional (1 night/week, 3 games) | Maximum (5 ads on play days) | 7 | 7 | 7 | 14 | 14 | 21 | 28 | 49 | 70 |
| Occasional (1 night/week, 3 games) | Maximum every calendar day | 1 | 1 | 1 | 2 | 3 | 4 | 5 | 10 | 14 |
| Frequent (4 nights/week, 5 games) | No ads | 2 | 4 | 4 | 6 | 9 | 11 | 13 | 25 | 37 |
| Frequent (4 nights/week, 5 games) | Moderate (2 ads on play days) | 2 | 2 | 2 | 4 | 6 | 7 | 9 | 16 | 23 |
| Frequent (4 nights/week, 5 games) | Maximum (5 ads on play days) | 2 | 2 | 2 | 4 | 4 | 6 | 6 | 11 | 16 |
| Frequent (4 nights/week, 5 games) | Maximum every calendar day | 1 | 1 | 1 | 2 | 3 | 4 | 4 | 7 | 11 |
| Ceiling (every day, 6 games, wins every game) | Moderate (2 ads on play days) | 1 | 1 | 1 | 2 | 3 | 3 | 4 | 7 | 11 |
| Ceiling (every day, 6 games, wins every game) | Maximum (5 ads on play days) | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 5 | 8 |
| Ceiling (every day, 6 games, wins every game) | Maximum every calendar day | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 5 | 8 |

### New players (welcome bonus 50 on the first qualifying game): median play nights to afford

| Profile | Ads | Title 50 | Static frame 75 | Reaction 100 | Moving frame 200 | Avatar 300 | Celebration 400 | Entrance 500 | Legendary entrance 1000 | Bundle 1500 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Occasional (1 night/week, 3 games) | No ads | 1 | 1 | 1 | 3 | 5 | 7 | 9 | 19 | 28 |
| Occasional (1 night/week, 3 games) | Moderate (2 ads on play days) | 1 | 1 | 1 | 2 | 3 | 4 | 5 | 10 | 16 |
| Occasional (1 night/week, 3 games) | Maximum (5 ads on play days) | 1 | 1 | 1 | 1 | 2 | 3 | 3 | 7 | 10 |
| Occasional (1 night/week, 3 games) | Maximum every calendar day | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 |
| Frequent (4 nights/week, 5 games) | No ads | 1 | 1 | 1 | 3 | 4 | 5 | 7 | 14 | 20 |
| Frequent (4 nights/week, 5 games) | Moderate (2 ads on play days) | 1 | 1 | 1 | 2 | 3 | 3 | 4 | 9 | 13 |
| Frequent (4 nights/week, 5 games) | Maximum (5 ads on play days) | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 6 | 9 |
| Frequent (4 nights/week, 5 games) | Maximum every calendar day | 0 | 0 | 0 | 1 | 1 | 1 | 2 | 4 | 6 |
| Ceiling (every day, 6 games, wins every game) | Moderate (2 ads on play days) | 1 | 1 | 1 | 2 | 2 | 3 | 4 | 7 | 10 |
| Ceiling (every day, 6 games, wins every game) | Maximum (5 ads on play days) | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 5 | 8 |
| Ceiling (every day, 6 games, wins every game) | Maximum every calendar day | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 5 | 8 |

### New players (welcome bonus 50 on the first qualifying game): median calendar days to afford

| Profile | Ads | Title 50 | Static frame 75 | Reaction 100 | Moving frame 200 | Avatar 300 | Celebration 400 | Entrance 500 | Legendary entrance 1000 | Bundle 1500 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Occasional (1 night/week, 3 games) | No ads | 7 | 7 | 7 | 21 | 35 | 49 | 63 | 133 | 196 |
| Occasional (1 night/week, 3 games) | Moderate (2 ads on play days) | 7 | 7 | 7 | 14 | 21 | 28 | 35 | 70 | 112 |
| Occasional (1 night/week, 3 games) | Maximum (5 ads on play days) | 7 | 7 | 7 | 7 | 14 | 21 | 21 | 49 | 70 |
| Occasional (1 night/week, 3 games) | Maximum every calendar day | 1 | 1 | 1 | 2 | 3 | 4 | 5 | 9 | 14 |
| Frequent (4 nights/week, 5 games) | No ads | 2 | 2 | 2 | 6 | 7 | 9 | 13 | 25 | 35 |
| Frequent (4 nights/week, 5 games) | Moderate (2 ads on play days) | 2 | 2 | 2 | 4 | 6 | 6 | 7 | 16 | 23 |
| Frequent (4 nights/week, 5 games) | Maximum (5 ads on play days) | 2 | 2 | 2 | 2 | 4 | 4 | 6 | 11 | 16 |
| Frequent (4 nights/week, 5 games) | Maximum every calendar day | 1 | 1 | 1 | 2 | 2 | 3 | 4 | 7 | 11 |
| Ceiling (every day, 6 games, wins every game) | Moderate (2 ads on play days) | 1 | 1 | 1 | 2 | 2 | 3 | 4 | 7 | 10 |
| Ceiling (every day, 6 games, wins every game) | Maximum (5 ads on play days) | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 5 | 8 |
| Ceiling (every day, 6 games, wins every game) | Maximum every calendar day | 1 | 1 | 1 | 1 | 2 | 2 | 3 | 5 | 8 |

### Double or direct ad?

A direct ad pays 20. The simulated players double a receipt only when its doubleable amount beats that (as below); a player who always doubles earns less per ad on small receipts.

| Doubleable amount | Better ad use |
|---:|---|
| 30 | double |
| 25 | double |
| 20 | direct ad |
| 15 | direct ad |
| 10 | direct ad |
| 5 | direct ad |

### First frame: 70 vs 75 for a new player

Exact probability that the balance reaches the price after k games of the first night (welcome included).

| Price | Ads | after game 1 | after game 2 | after game 3 |
|---|---|---:|---:|---:|
| 70 | none | 100.0% | 100.0% | 100.0% |
| 70 | one ad | 100.0% | 100.0% | 100.0% |
| 75 | none | 25.0% | 100.0% | 100.0% |
| 75 | one ad | 100.0% | 100.0% | 100.0% |

### Faucet ceiling and catalog size

| Quantity | Value |
|---|---:|
| Daily faucet ceiling (play 90 + five direct ads 100) | 190 |
| Ads share of that ceiling | 53% |
| One of each tier in the test catalog | 4125 |
| Days to buy one of each tier at the ceiling | 22 |
| Six launch frames at 75 | 450 |
<!-- sim:end -->

## 3. Findings and recommendations (not approved)

**Approved examples reproduce exactly.** 55 for three games with one win (whichever game wins), 110 with three doubles, 220 and 440 over four nights, 80 and 110 for a new player's first win, 90 and 100 daily maxima.

**Time to first purchase is short, later tiers are slow for weekly players.** A returning occasional player with no ads has 55 a night: a 75 frame on night 2, Reaction (100) on night 2, Moving frame (200) in about a month, Avatar (300) after 6 nights, Entrance (500) after 10, Legendary (1000) after 20 nights (about 5 months) and the Bundle after 29. A frequent player with no ads reaches the legendary tier in 14 nights (about 3.5 weeks). With maximum ads on play days these drop to 7 nights (occasional) and 6 (frequent).

**Bottleneck.** For weekly players the 500 to 1500 tiers are slower than a typical group stays active, so those tiers will mostly be bought by frequent or ad-watching players. Consider whether that is intended for the legendary tier and the bundle.

**Ad income can outrun play for casual players.** Five direct ads a day are worth 100, and one week of an occasional player's play is about 55. Under the contract (ads are not tied to playing) a player who only watches ads reaches the legendary tier in about 10 days and the bundle in about 14, without playing. This is the largest imbalance the model shows. Recommendation: before the ad rollout decide whether ad eligibility should require recent play, or whether the direct reward should be lower than 20, and re-run this script.

**Doubling is a small edge.** A direct ad pays 20, so doubling a 15 or 10 receipt loses to it. Doubling only beats a direct ad on a game-1 or game-2 win (30 or 25, worth +10 or +5 over a direct ad), and ties on a game-1 non-win (20). The results-screen double is therefore worth most right after a win. Keep it as an optional convenience, not as the main ad driver.

**First frame, 70 or 75.** With 70 a new player can afford the frame after their first game every time. With 75 only a first-game win (25%) gets there after game 1. After game 2 everyone can afford both, and one ad of any kind removes the difference after game 1. Recommendation: keep 75 unless the product wants an immediate purchase moment on the first results screen. If it does, 70 is a small change with no later effect, but it is a change to a test price, so it needs your approval.

**Inflation risk.** The ceiling faucet is 190 a day (90 play, 100 ads), and ads are 53% of it. One of each test tier costs 4125, about 22 days at the ceiling. After that nothing absorbs balance, since items are one-time purchases. Launching with six frames (450) means a frequent player runs out of things to buy within about two weeks. Recommendation: keep catalog supply ahead of the faucet before widening ad access, and plan a sink or a cap (for example a seasonal item) before the catalog is exhausted. Never reprice past receipts.

**What this does not cover.** Real win rates, how often groups meet, ad fill, bots or solo rooms inflating `games`, and multi-account farming. Run the same script again with measured values once #108 analytics exist.
