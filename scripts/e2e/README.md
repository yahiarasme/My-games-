# Browser end-to-end tests

Real Chrome (Playwright) against the real app and the real SQL, with a small **test-only stand-in**
for the two Supabase services the app calls: auth (anonymous + email/password test users + synthetic local Google PKCE) and
PostgREST-style RPC. Realtime is deliberately absent, so the polling fallback is exercised.

```bash
export PGHOST=/tmp/pg PGPORT=54329 PGUSER=postgres     # a local PostgreSQL 16
npm i --no-save pg && pip install playwright            # once
printf 'VITE_SUPABASE_URL=http://localhost:54321\nVITE_SUPABASE_ANON_KEY=local\n' > .env.local
node scripts/e2e/stand-in.mjs &                          # :54321
npx vite --port 5173 &                                   # :5173
for t in identity game resilience admin unique wager keyboard profile chat autosubmit majority common waiting; do scripts/e2e/reset-db.sh && python3 scripts/e2e/$t.py; done
```

- `identity.py`: first-use profile, 20 Egyptian avatars, edit, refresh, invite auto-join, code reconnect, synthetic Google link with the same UUID, returning-device sign-in, sign-out, and account conflict. This does not test the real Google provider.
- `game.py`: 3 phones play a full game (join by link and code, early lock, refresh, offline, host offline).
- `keyboard.py` checks question visibility, scrolling to pick 20, preserving the draft and focus, and Enter submission at three reduced viewport sizes. Run after resetting the local test database.
- `resilience.py`: browser fully closed and reopened, back via home + code, weak 3G, offline through a deadline, late answer.
- `unique.py`: المتكرر غلط with 3 phones (alias duplicate, unknown answer, host accepts, overrides and reverts a verdict).
- `majority.py`: امشي مع الأغلبية with 3 phones (same option order, draft survives refresh, live answers after choosing, vote bars, «خالف تُعرف», no host review, everyone alone). Opens the game for the e2e database only; the testers-only switch is tested in SQL.
- `common.py`: طلّع المشترك with 3 phones (words on every phone, two accepted spellings both win, unknown answer waits for the host). Opens the game for the e2e database only.
- `profile.py`: 2 phones open each other's profile from the lobby and the final standings (seeded history, empty state, own-profile link, close, no overflow, no auth id in the page).
- `autosubmit.py`: a typed but unsent answer is sent at the deadline with the lowest value (not the selected one); empty and invalid drafts are not sent.
- `chat.py`: 2 phones chat in the lobby (badge, reply, markup as text, 200-character limit), host deletes, mutes/unmutes and closes the chat, local badge mute, no chat during a question, chat back on the reveal.
- `waiting.py`: all 5 games, regular round and final, 2 phones: live answers and chat after answering, neither while still answering, typed but unsent answer stored.
- `shop.py`: Fakka shop on the real SQL (needs `VITE_FAKKA=on` in `.env.local`; turns the shop switch on for the e2e database only): funded wallet, exact deficit, one purchase on a double tap, equip and reload, a room-mate sees only the equipped frame, no overflow at 320 and 390.
- `stickers.py`: swipe between shop tabs, then the sticker journey on the real SQL (needs `VITE_FAKKA=on`; turns the shop switch on for the e2e database only): buy with preview, the two post-purchase actions, worn row and rest grid, both replacement sheets, reload persistence, a stale second tab refused and refreshed, the discover shortcut, and a premium reaction seen by two players who own nothing.
- `entrances.py [shop] [lobby] [openings]`: the three lobby entrances (needs `VITE_FAKKA=on`): cards and previews at 320 to 430 px, buying, switching and turning off, three guests arriving at once with three different entrances (one queue, full length, no overlapping sound), mute, reduced motion, private replay, refresh, lost connection, and the host opening the game with each one before a fresh timer. About a minute; the parts are independent.
- `celebrations.py [shop] [match]`: the six victory celebrations (needs `VITE_FAKKA=on`, about three minutes; the parts are independent and each wants a fresh database): the shop tab and cards at 320 to 430 px, previews on the sheet's podium before owning, with sound and without moving the wallet, buying, switching and removing, the inventory, then five phones in a room: the celebration on the winner's own step on every phone while the page stays usable, the podium left exactly as it was, a tie playing two in order without overlap, reduced motion, only the listener hearing it, refresh and reconnect replaying nothing, no show for a winner without one or a match nobody scored in, and a guest winning with each of the others. The match is started from the phones and settled in SQL.
- `entrance.py`: the tuk-tuk alone.
- `sticker_multiplayer.py`: the sticker system with four accounts (needs `VITE_FAKKA=on`, about 3 minutes; the browser needs a real network interface, or it never reports going offline): buying, admin claims, wearing by tap and drag, then live reactions with real playback checks, the server's equipment rule, equipment changed on another phone, refresh, offline, failed reads, hidden tab, mute, 320 to 430 px, the countdown, the reveal, the scores, and the other games with live reactions.
- `shop_recovery.py`: the same shop with chosen answers lost in the browser: refresh failing after a confirmed purchase, equip and remove, then the change itself unanswered and retried (charged once), then a new player in the same tab. Restart the stand-in first, because it remembers which player linked the test Google account.
- `reward.py`: Fakka match reward on the real SQL (needs `VITE_FAKKA=on`; turns earning, dispatch and the shop on for the e2e database only): a full 3-human match, the pending line, the delivery worker run by hand, the confirmed receipt (welcome 50 + base 20 + first place 10), no ad or fixture controls, and no double payment on a second worker run.
- `ads.py`: rewarded ads (needs `VITE_FAKKA=on` and `VITE_ADSENSE_CLIENT=ca-pub-test`; Google's script is replaced by a fake): early close, lost connection, no fill, a viewed ad, and doubling a receipt while the host starts the next match.
- `support.py`: «اعزم صاحب اللعبة»: hidden while off, turned on from /admin, a treat that survives a reload and a double tap, confirmed by hand, thanked once, no overflow at 320 and 390.
- `admin_catalog.py`: Fakka admin catalog (the الكشك tab): a non-admin is refused, bad prices are blocked, a price change bumps the version and is audited, a frame can be retired, and the shop switch is never touched.
- `admin.py`: admin login, editor for all 3 games, categories, packs, CSV import errors/commit, export, lobby filters.

Test logins: `admin@qeshta.test` / `player@qeshta.test`, password `correct-horse` (stand-in only).
Screenshots go to `$E2E_SHOTS` (default `/tmp/qeshta-shots`). Never point the stand-in at a real project.
