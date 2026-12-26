# Qeshta · gameplay

## 3. Initial games

| Game | Core mechanic | Input |
|---|---|---|
| المتكرر غلط | Valid answers that nobody else submits earn points; duplicate answers earn none. | Free text |
| الأقرب صح | The smallest absolute distance to a known numeric target wins. | Number |
| امشي مع الأغلبية (testers only) | The most-chosen option wins when it has 2+ votes; tied leaders all win. No correct answer, no host review. | Multiple choice |

### Shared scoring decision (2026-12-17)

- Every current and future game uses the same scoring system for regular rounds. The game decides who won. Each winner earns their own selected value, including tied winners. Everyone else earns zero.
- In a match with N regular rounds, each player gets a personal set of values from 1 to N. Use the actual number of rounds drawn for the pack. Each eligible round spends one value, even for a wrong, rejected or duplicate answer.
- Sending without choosing spends the lowest unused value. Missing the deadline spends the lowest unused value for zero points, even if a higher value was selected locally. A spectator spends nothing. Starting a new match resets the values.
- For example, in a 10-round game a player who spends 8 on a duplicate gets zero and cannot reuse 8. If the host awards that player the round, they receive 8. The other duplicate still earns zero. Leave the question bank unchanged.
- Everyone stays in the standings, including late joiners. Highest total wins and tied totals share a rank.

### المتكرر غلط

- Match Arabic answers using normalization and per-question aliases. Duplicate accepted answers earn zero. The host resolves unknown answers before advancing and can override judgments during reveal.
- After the last regular round, players vote on the difficulty and privately stake 0 or 20 before seeing the final question. This extra question neither consumes a pick nor increases N. A stake of 20 pays +20 for a correct unique answer and −20 otherwise, including a timeout. A zero stake leaves the score unchanged but the answer still counts toward duplicates.

### الأقرب صح final wager (2026-12-17)

- Same vote and 0-or-20 stake. The final is drawn by stored difficulty only. Every player tied for the smallest distance wins: a 20 stake pays +20, any other 20 stake loses 20 (including a timeout). A zero stake still counts when finding the closest answer.
- Match both the stored difficulty and the number of canonical answers. Hard requires 3–7, medium 7–15 and easy 16 or more. Aliases and room size do not affect the count. Offer only available levels. Exclude questions already played this match, prefer less-seen questions and randomize within each freshness tier. If no qualifying question remains, go to results without settling a wager.

### Answer review and standings

- In both games, only the host sees the pencil on submitted answers. `review_player_answer` updates one player’s award using the original pick or stake. It cannot award a missed answer. شوف الترتيب rejects any untouched pending submissions before showing standings.
- In regular rounds, the result circle displays the value spent even when the award is zero. The picker uses five columns, left to right, with previous wins in light green and losses in light red. In المتكرر غلط the reveal includes up to five accepted answers and a control to expand the full key.
- The trophy toggles a personal view. After pending verdicts are resolved, the host taps **شوف الترتيب** to call `set_scoreboard`. The room stays in `REVEAL` and the snapshot exposes `round.showing_scores`. All players see the board, including after reconnect. **نرجع للإجابات** returns the whole room to review.
- `RoundStandings` uses settled round awards. Subtract each signed award from the current total to recover the previous standings. Count to the new totals, then reorder by competition rank. Show point differences separately from rank changes. Skip replay on refresh in the same tab and honor reduced motion.
- Only the host continues with `next_round`. Opening the board does not draw another question, change scores or start a timer.

### Answer reactions (migration 020, deployed in PR #25)

Both games use the same reactions on submitted answers: on the reveal, and (owner request 2026-12-19) already on the waiting screen once you have answered, on the answers shown there. Reactions made while waiting stay on the answer through the reveal. Hold another player's answer card for 450 ms to open the animated picker. Short taps and scrolling leave it closed. Stickers repeat with a one-second pause. The confirmation burst plays once. Keep the host's score control separate. Show shared counts with the Arabic captions حرام عليك، عفارم عليك، أحلى فتي and highlight the viewer's selection. The pro reaction keeps its stored key and renders the animated onion in a fez for حرام عليك. Respect reduced motion. The server returns aggregate counts and the viewer's selection with the room snapshot.


### Room chat (migration 032)

Room-wide text chat from a floating button. Open in LOBBY, REVEAL (incl. the scoreboard) and FINISHED, and during ANSWERING only for a player who has already answered the round (migration 041, `app_private.chat_open`). Players still answering and spectators have no button, can't write, and receive no message sent since the round started. An open sheet stays open from the waiting page to the reveal and closes at the next question. 200 characters, 5 messages per 10 seconds. Each player sees only messages sent after they joined; a removed player who returns starts again from the return. The host can delete any message, mute a player (read only) and close the chat for the room; players can hide the unread badge on their own phone. Chat moves `rooms.chat_version`, not `state_version`. Messages never outlive the room: they are deleted when the room expires (15 minutes without activity) and cascade with the room row. Not a fair-play boundary: players can always talk outside the app.
