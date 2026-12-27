# Game rules

The server applies every rule; clients only display results.

## Shared rules (all games)

- Eligible players are frozen when a round starts. Players who join mid-round spectate and play from the next round.
- One answer per player per round. No edits after a confirmed submission.
- The server clock decides the deadline. Answers arriving after the deadline plus a 1 s in-flight grace are rejected.
- Each player starts with values 1 through the actual round count in a library game. Legacy rooms use the configured count. Each accepted answer spends one value, win or lose. Without an explicit pick, the answer uses the lowest unused value. Without an accepted answer, the player scores zero and spends the lowest unused value even if a higher value was selected locally. An answer that was typed but not sent, in any game, is sent for the player just before the deadline (owner decision 2026-12-19) with the value the player tapped, or the lowest unused value if they tapped none; it then wins or loses like any answer. Empty or invalid drafts are not sent. The final question works the same way with the stake already set (owner request 2026-12-26). Spectators spend nothing. Picks are private until reveal. Play again resets every player’s choices.
- During reveal in both games, only the host may tap the score of a submitted answer to toggle its result. An individual decision changes only that player's award, including when another player submitted the same answer. A missing submission cannot be awarded points. Final stakes still determine the payout.
- During answer review, and while waiting for the others once their own answer is in (every game except امشي مع الأغلبية, where reactions start at the reveal), each room member can hold another player's submitted answer card to pick one reaction from the three stickers they wear. The server refuses any other sticker, free or premium. Removing a reaction always works, and one already sent stays after its sticker is replaced. Choosing a different reaction replaces the previous one. Choosing the same one again removes it. Counts are shared. With sound enabled, everyone who can see a new reaction hears one short cue per snapshot, prioritizing your own selection, both while waiting and during review. Removing a reaction, the reveal itself and reopening review are silent. Reactions close when the score presentation starts and never affect scores or host decisions.
- Regular results show the spent value in green for a win or red for a loss. A red value awards zero even after host review. The picker counts from left to right within each row.
- After reviewing answers, the host taps شوف الترتيب to show standings to everyone, with signed round earnings and movement in ranks. Players remain on that screen until the host continues or returns to the answers. The next timer starts only when the next question opens.
- In later questions, used picks show the points outcome for the current player. Light green with a check means points earned. Light red with a cross means zero, including duplicates and timeouts. Host review determines the final outcome.
- Each game determines who won. Every regular-round winner earns their own pick and everyone else earns zero. A separate final wager uses only its stake.
- Host tools (owner decisions, 2026-12-18): the host can remove a player, nothing else (no pause or skip). Removal takes the player out of standings and the current round or wager. They may explicitly rejoin with the same identity and score while the room is open and has space. They watch any ongoing question until the next one.
- The host always has الإعدادات at the top. In the lobby it edits the room and manages players. During a game the bar stays pinned (it steps aside while the keyboard squeezes the screen), the question count and timer show locked, and the host can remove players.
- Host failover: if the host hasn't reached the server for 60 s, a random player seen in the last 20 s becomes host. The old host returns as a normal player. Everyone sees a short notice.
- Cheat alerts (advisory): while a player can still answer, leaving the page and pasting are reported to the host only, with a count, live and next to that player's answer at the reveal. They never change scores. The lobby tells players about it.
- Early lock (on by default): the round reveals as soon as every eligible player has answered.
- Answers and answer keys are hidden from everyone, host included, until reveal.
  - Exception (owner decisions: المتكرر غلط 2026-12-16, الأقرب صح 2026-12-18, امشي مع الأغلبية 2026-12-20, طلّع المشترك, أنا مين؟ 2026-12-26): a player who has already submitted sees the answer text of everyone who has submitted so far, live. Players who haven't answered see nothing, and the answer key and verdicts stay hidden until reveal. Chat is open to them on the same waiting page; players still answering, and spectators, receive no message sent since the round started until the reveal.

## Question bank (admin)

- A question is used in games only when it is **published** and either has no pack or its pack is **published**.
- Regular rounds draw from all available levels in the selected pack. Creating a room, saving settings or starting from a legacy lobby clears any difficulty filter. No fixed ratio is guaranteed. There are no categories (removed by owner decision); group questions with packs.
- Question order (2026-12-18): fresh first — unseen by anyone in the room, then seen by the fewest of them, then seen longest ago. Recency is per match for the last 24 hours (a later match the same evening never replays the one just played while older questions remain) and per day before that. Similar questions — same unit in الأقرب صح (سنة, متر…), otherwise the same first two words of the prompt after Arabic normalization — are drawn in proportion to the pool and never placed back to back when that can be avoided. Related questions (2026-12-19) do not share a match while unrelated ones of the same freshness remain, and are never adjacent when that can be avoided: in المتكرر غلط when they share at least 3 accepted answers and 40% of the smaller list, otherwise when their prompts share at least two content words and half of the shorter list. The final question prefers one unrelated to the match.
- Each round freezes a copy of its question and answer key, so editing or archiving a question never changes a game in progress.
- المتكرر غلط answers are stored as `[{"answer": "مصر", "aliases": ["جمهورية مصر العربية"]}]`; an alias may belong to one answer only.

## الأقرب صح — closest number wins ✅ implemented (slice 1)

- Input: a number. Arabic-Indic and Persian digits, the Arabic decimal mark `٫` and thousands separators (`,` `٬` spaces) are accepted. Up to 15 integer digits and 6 decimals; negatives allowed.
- Score: every eligible player tied for the smallest absolute distance from the target earns their own chosen value. Everyone else scores 0.
- Highest total wins. Equal totals share a rank.
- Reveal: target with unit, every answer sorted by distance, points per player.
- **Final wager question** (after the last round, owner decision 2026-12-17): same vote and 20-or-0 stake as المتكرر غلط. The final is drawn by its stored difficulty only. Every player tied for the smallest distance wins: stake 20 scores **+20**, anyone else who staked 20 scores **−20** (including no answer), stake 0 never changes the score but still counts when finding the closest answer. Host review works as usual. If no spare question exists the leaderboard comes straight after the last round.
- Rule module: `app_private.score_closest`.

## المتكرر غلط — unique valid answers win ✅ implemented (slice 2)

- Input: free text, 1–60 characters with at least one letter or digit. Each regular round spends one value from 1 to the round count, even on a duplicate or a wrong answer. An omitted pick, a timeout or a typed answer sent for the player at the deadline without a tapped value spends the lowest remaining value. The final wager is separate.
- Score: each accepted answer given by exactly one eligible player earns the chosen value, before individual review. An answer and its alias count as the same answer, so they are duplicates. Duplicates, wrong answers and no answer score 0.
- Normalization: case, Arabic/Persian digits, tashkeel, tatweel, أ إ آ ٱ → ا, ى → ي, ة → ه, ؤ → و, ئ → ي, punctuation, a leading “ال”, and all spaces. Real synonyms still need per-question aliases.
- Answers outside the accepted list and aliases wait for the host (0 points meanwhile). On the reveal screen the host can change the verdict on **any** answer: correct or wrong. Points and match ranking update; the question bank does not change (owner decision 2026-12-16). Every review is logged. The host can't start the next round while an answer is waiting, and can mark all remaining ones wrong in one tap.
- At reveal each player has one row with their avatar, name, answer and round points. The host can tap the score marked with a pencil to toggle the verdict for that player. Everyone can expand the five-answer preview to see the whole frozen key. Pending regular answers show the original pick in red until points are awarded. Pending final wagers show an ellipsis. The trophy opens the match standings.
- Rule module: `app_private.score_unique`.
- **Final wager question** (after the last round, before the leaderboard): players vote among available levels (most votes wins, ties random). The question must match both its stored difficulty and its canonical answer count (hard 3–7, medium 7–15, easy 16+). Aliases and player count do not affect the bands. Each player stakes **20** or **0** (private until the reveal; no choice = 0). After stakes, draw randomly among equally fresh matches, excluding questions already played this match. The final is played with the normal rules: stake 20 scores **+20** for an accepted, unique answer and **−20** otherwise (including no answer); stake 0 never changes the score but the answer still counts as a duplicate against others. Host verdicts apply as usual. Scores can go negative. Players who join during the wager only watch. If no spare question exists the leaderboard comes straight after the last round.

## امشي مع الأغلبية (was الأغلبية تكسب) — majority wins 🧪 built, testers only (slice 3)

Plan and reasoning: [docs/eshta/majority.md](docs/eshta/majority.md). Owner decisions 2026-12-20.

- Input: tap one of the round's options (2–6, usually 4), then send. Changeable until sent. The options are shuffled once per round on the server and everyone sees the same order. A choice not in the round's options is refused (`invalid_choice`). A tapped but unsent choice is sent at the deadline like any draft.
- Score: an option wins when it has the most votes **and at least 2**. Every option tied for the most votes wins. Everyone who picked a winning option earns their own chosen value; everyone else earns 0 and spends their value. If no option has 2 votes (everyone alone), nobody wins. Unanimous: everyone wins. Only accepted answers from eligible players count; a timeout counts for nothing and spends the lowest value.
- Live answers work like the other games: once you've chosen you see, live, what everyone who answered chose (owner, 2026-12-20). Players still choosing see only how many answered. Per-option counts and winners wait for the reveal.
- Reveal: every option with its votes (most first, zero included), «الأغلبية 👑» on the winners, each player's choice and value. A player who is the only one on a losing option, while another option won, gets the cosmetic tag «خالف تُعرف 😎». Banners for unanimous and everyone-alone rounds. Reactions work on the reveal as in the other games.
- No host review in this game: the result is a count (`review_player_answer` refuses it).
- Final wager: same vote and 0-or-20 stake; drawn by stored difficulty only. Stake 20 pays +20 with the majority and −20 otherwise (including no answer); a 0 stake still counts as a vote.
- Difficulty means how split a room is likely to be (easy: one obvious favorite; hard: near even).
- Testing switch (owner decision 2026-12-20): `game_types.is_testing`. The game, its library card and its room settings are available only to testers: a signed-in (not guest) player whose email is an admin's email or is listed in `app_private.game_testers`, or an admin session. Friends join a tester's room by code as usual. Going public = set `is_enabled` true.
- Rule module: `app_private.score_majority`.

## طلّع المشترك — find what the words share 🧪 built, testers only (slice 4)

Owner request 2026-12-21; the details below are the builder's reading, easy to change.

- Each round shows **4–5 words** and nothing else (the question sentence is hidden, owner 2026-12-24) (the same list, in the same order, for everyone) and a text box. The player types the one thing they all share (1–60 characters).
- Judging is exactly المتكرر غلط's: accepted answers and aliases per question, the same normalization, unknown answers wait for the host, who can change any verdict (the question bank does not change).
- Score: every eligible player with an accepted answer earns their own chosen value. **Duplicates do not matter**: two players writing the same answer both win. Wrong or missing answers earn 0 and spend the value as usual.
- Live answers, reactions and host review work as in المتكرر غلط; the reveal shows the words and the accepted answers.
- Final wager: same vote and 0-or-20 stake, drawn by stored difficulty only (no answer-count bands). Stake 20 pays **+20** for an accepted answer and **−20** otherwise.
- Testing switch: same as امشي مع الأغلبية (`game_types.is_testing`; testers only until `is_enabled` is set).
- Rule module: `app_private.score_common`.

### Host answer toggle
Only the host can toggle each submitted answer. شوف الترتيب marks remaining unknown answers wrong before opening standings. Returning to review allows corrections.

## أنا مين؟ (who_am_i, public)

The host selects 5, 10 or 20 regular questions (45 seconds by default). Freeze one
random clue per tier and show the category immediately. Each player independently
opens up to two more clues. An accepted answer earns 3, 2 or 1. Wrong answers
and timeouts earn zero. A regular draft can auto-submit. No reusable pick is spent.
The same answer can win for everyone. Host review uses the original clue depth.
Live answers after submitting, as in the other games. Spectators cannot reveal clues or submit.

Reserve one candidate in each of up to three categories. The final uses a shared
10-second category vote (random among tied leaders), a private 15-second choice
of 0 or 5, and a single 30-second question with one medium clue. A correct
answer wins the stake. A wrong or missing answer loses it. A typed but
unsent final answer is sent at the deadline. Skip the final if the bank has no unused candidate.

Guests and signed-in players can host, join and switch games in the lobby. The single أنا مين؟ card draws both regular questions and final candidates from the published Islamic and history packs.
