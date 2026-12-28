# فكّة · Wallet transactions (A02 #81)

[Roadmap](README.md) · [V1 rules](rules.md) · [A01 audit #79](audit.md) · [Reliability](../eshta/reliability.md)

**Scope.** This specifies future behavior. All rollout switches stay off. #82 covers zero-start wallets, immutable ledger and private reads only. Calculation (#83), limits (#84), serialized grants (#85), result consumption (#86), purchases (#102) and ads (#113) follow separately. Interface names are logical.

## Lobby entrances (064–069)

The standard entrances `entrance-tuktuk`, `entrance-zaffa`, `entrance-silent`, `entrance-superstar` and `entrance-biker` cost 500 فكّة each. They use the existing purchase and ownership checks. The optional `entrance` equipment slot is independent of frame, title and reactions. Passing null to equip_item clears that slot. A profile wears one entrance at a time. Deploy a client that knows a SKU before applying the migration that lists it: an older client neither lists nor plays an entrance it does not know, so its owner would see nothing.

During the first ten seconds of a membership in LOBBY with the shop enabled, get_room_snapshot may include the entrance SKU equipped by join time. Existing viewers animate new guest memberships in order. A new viewer shows only their own fresh guest join. The separate `lobby_entrance` SKU persists in LOBBY while equipped and the shop is on. It drives a badge and a private replay from the lobby profile. Neither triggers an arrival.

The client keeps every entrance in `src/entrance/registry.ts`: scene, length, sound, shop art and badge, by SKU. Different entrances share one queue, one at a time, each at its full length. The opening waits for the length of the entrance the host actually wears. To add one: a folder in `src/entrance/`, a registry line, a sound, and a migration that inserts the catalog row. No other screen or function names a SKU.

Start drains the host’s guest queue. For an equipped host, `prepare_host_entrance` publishes one opening per host and lobby session via a room bump. Only existing viewers play a fresh `host_intro_at`. The initiating host calls the normal start RPC after the opening. The question clock never runs behind it. If the initiating tab closes, the host can press Start again without replaying the cue. Clients always discard animations on phase change. Delayed or offline clients can miss part of an entrance.

## Victory celebrations (070, 071)

The standard celebrations `celebration-no-players` (مفيش لعيبة), `celebration-suiii` (SUIIII), `celebration-king` (الملك وصل), `celebration-one-hand` (كنت بلعب بإيد واحدة), `celebration-ibn-balad` (ابن البلد) and `celebration-knockout` (الضربة القاضية) cost 500 فكّة each; the last three are catalog rows only (071). The catalog test price for a celebration in [rules.md](rules.md) is 400; the admin Catalog editor sets the live price, so the two can be reconciled without a migration. They use the existing purchase, ownership and receipt paths, and the independent `celebration` equipment slot (the CHECK constraints on `catalog_items.slot` and `wallet_equipped.slot` gain that value; no existing row changes). Passing null to equip_item clears the slot. Admins take them free through the existing path, with no ledger entry.

**Who wins.** `capture_match_results` is untouched. A new AFTER trigger on the FINISHED transition (`app_private.capture_match_celebrations`) records, per room and session, each rank 1 player (`player_count >= 2`, `score > 0`) who wears a celebration at that moment, with a position in join order. The record sits in `app_private.match_celebrations` (RLS on, no API privilege), is written once, and never follows later equipment changes. A solo game or a match nobody scored in has no winner to celebrate. Scoring, tie-breaks and reward amounts are not read or changed.

**What a room is told.** `get_room_snapshot` adds a top-level `celebrations` list, only while the room is FINISHED, the shop switch is on, and the match settled less than 30 seconds ago: `{id, player_id, sku, at}` with `id = room:session:membership` and only for players still in the room. Nothing about balances, inventory or purchases. Clients play each id once (kept in the tab and in sessionStorage), in the server's order, at full length, one at a time and with one sound at a time. A tied winner without a place on the three-place podium is passed over.

**Client.** `src/celebration/registry.ts` lists scene, length, sound, thumbnail, still frame for reduced motion and shop line by SKU; scenes and sounds load only when a celebration is previewed or due. A celebration is part of the podium's own animation: `Podium` renders it inside the winner's column, it moves the real avatar, crown, name and step (`data-k`) together with drawn parts in front and behind, in screen pixels from the top of the step, and clears every inline style when it ends. Nothing on the results page waits for it. To add one: a folder in `src/celebration/`, a registry line, a sound from `scripts/celebration/sounds.py`, and a migration that inserts the catalog row. Deploy a client that knows a SKU before applying the migration that lists it.

## Evidence and decision status

**Confirmed in the repository** at A01 commit `e5544805` (migration numbers below refer to the [migration directory](../../supabase/migrations)). See the audit for exact functions, callers and tests.

- 18 captures active members on transition to FINISHED in the game transaction, including fallback finishes. A positive session produces at most one result per **(room_id, session_number, player_id)**. Conflict preserves the first result. Stored rank uses competition ranking. There is no submission requirement or bot exclusion in capture.
- 01 and 38 distinguish membership from profile, enforce one submission per round/member and advance the session on a fresh start after replay. 22 can remove an ID from the current eligible array. 36 adds bots. 32 can delete rooms and their submission evidence. Results survive. Patches 39–41 leave capture intact.
- Result `completed_at` defaults to PostgreSQL `now()` (transaction start). Results lack frozen participation, bot and rollout evidence. Existing owner RLS and the same-UUID test do not prove actual OAuth continuity or future wallet permissions.

**A02 contract** below fixes technical semantics against the proposed V1 schedule. Product decisions on 2026-12-26 confirm guest and existing profile eligibility, exclusion of entire bot sessions and the Cairo calendar. Other proposed defaults remain unchanged. None affects the #82 storage boundary.

| Decision | V1 rule |
|---|---|
| Guest and existing profiles | Same eligibility as Google profiles. Include existing profiles in the one-time welcome. No historical payouts. |
| Minimum participation | One accepted regular or final submission. Count earlier accepted answers after explicit rejoin. Exclude the entire session if any bot played or was present at round start, even without submitting. A human-only replay qualifies independently. Engine-valid solo play remains a proposed default. |
| Calendar and ordering | Africa/Cairo, stored completion time for matches, reservation time for ads. Allocate scarce slots in serialized settlement order within each bucket. A late result cannot displace a posted receipt. |

## Match eligibility and durable delivery

1. Require a committed result from an enabled earning interval, at or after the server launch cutoff. Freeze the applicable policy version and interval with the result. Prelaunch, disabled-period and legacy rows never earn, even after re-enabling. Pause new postings during an operational shutdown and resume previously eligible work with its original terms.
2. Match the active finish member in that room by `players.auth_user_id = player_match_results.player_id = player_profiles.id`. Reject the whole session if any round started with an active bot or a bot is active at finish. Require a persisted submission whose `player_id = players.id` and whose `round_id` joins a round in that exact room and session. Use eligibility **at acceptance**, enforced by submit_answer. Do not reconstruct it from a later mutable eligible array. A server-confirmed auto-submit counts. Wrong answers, overrides and nonpositive totals still qualify.
3. Watching, voting, staking, revealing clues, drafting, timing out or receiving an automatic point pick alone earn nothing. A late entrant can qualify in a later round. Network loss has no effect if still active with evidence. Removed at finish means excluded. A rejoined active member keeps qualifying submissions from this session. Post-finish changes cannot revise eligibility.
4. Use stored rank after review. Every qualifying rank 1 in a tie gets its own win opportunity. Never promote another player if a spectator or bot leads. Abandonment or expiry without FINISHED produces nothing. Replay needs a new session and fresh evidence. Reconnect, refresh and repeated finalization reuse the original key.
5. Authenticated guests own their UUID. Google `linkIdentity` preserves it, including balance, limits, welcome and inventory. Signing into another UUID does not transfer or combine anything. A lost guest session may strand funds. Never match on email, name or membership.

**Delivery boundary for #86.** Freeze the qualifying facts above (including accepted participation and human status) as part of the existing immutable result capture, before replay or cleanup. Retain only necessary facts, never answer text. Use this enriched result as the durable event. Keep policy inputs locally available to capture, with no wallet lookup, grant, queue service or callback required to finish. Missing evidence stays unresolved for investigation, never inferred from rank. Migration 46 implements this boundary.

After commit, a private worker scans eligible results lacking a terminal decision by result key, including older dates. Notifications may accelerate discovery. No client award RPC. A crashed worker leaves discoverable work. Reconcile missing decisions and alert on unresolved evidence or repeated failures. Never acquire game locks from the worker. A wallet outage can delay delivery indefinitely without rolling back FINISHED, scores, history or replay.

## Wallet and ledger invariants

- One wallet per profile UUID. Missing wallet reads as zero with empty history. Initialize once at zero on first write via unique insert on conflict then row lock. No opening credit or registration grant. Use integer units with checked arithmetic and a database nonnegative constraint.
- Each posted entry has immutable receipt ID, profile, per-wallet increasing sequence, source kind and canonical key, signed nonzero delta, component breakdown, policy or catalog version, effective event time and day where applicable, server posting timestamp and balance after. Preserve purchase SKU and price. Unique **(profile, kind, key)** and **(profile, sequence)**. Match key is room + session, purchase key is request UUID, ad key is attempt ID. Bind each request to its original inputs. Reject conflicting reuse.
- Under the wallet lock, apply each delta exactly once. At commit, balance equals the sum of posted deltas from zero and every running sum equals that receipt's balance after. No edit, delete or room cleanup cascade. Corrections require separately authorized, uniquely sourced compensating entries that respect the floor. On mismatch suspend affected writes and investigate. Never silently rewrite history.
- Persist a unique terminal match decision even for an eligible zero payout. No zero ledger entry. Enforce one welcome per profile across all dates and versions, one ownership per profile/SKU, one successful double per original receipt and global uniqueness of provider + event ID. These independent constraints protect against new request IDs. Derive doubled status from the linked credit.
- One transaction per profile operation. Take locks in this order, skipping unused steps **wallet → daily usage (profile, local date) → catalog SKU → attempt or decision → inventory → ledger append**. Initialize missing usage rows like wallets. Read immutable inputs without locking. Never hold a queue claim lock while waiting for the wallet. No provider calls inside transactions. Game writes retain `app_private.lock_round` first when touching rounds and `app_private.bump` for room changes. Keep room refreshes separate from wallet locks.

## Day buckets and quotas

Derive the local date with `(event_at AT TIME ZONE 'Africa/Cairo')::date`. Reset by selecting a new row at the first instant of the next local date. Return that instant as reset time. Use timezone rules for skipped or repeated hours, never a fixed offset or 24-hour interval. Retain old buckets for retries.

- **Games.** Use stored completed_at even for a transaction begun before midnight and committed after it. Under lock, settle visible pending results oldest first by completed_at, room, session. A result becoming visible later takes the next available slot on its original date. Never use worker time or reorder committed payouts. First five qualifying games pay 20, 15, 10, 10, 5. Independently, first three qualifying rank-one finishes pay 10 each. Increment only consumed slots. Game six can still pay 10. Daily play maximum is 60 + 30 = 90.
- **Welcome.** Add 50 to the first qualifying settlement once per profile, outside daily limits. Persist the claim atomically with that receipt. Doubleable amount is base + win only. Original credit is automatic even if ads are unavailable.
- **Ads.** Under wallet and attempt-day usage locks, reserve one of five shared daily slots across direct and double placements. Verified successes plus live reservations cannot exceed five. Bind an opaque attempt to owner, placement, optional owned receipt, amount, server start, expiry and version. Reuse the same live attempt on begin retry. Allow one live reservation per double target. Direct pays 20. Double requires a positive doubleable amount on an original match receipt and pays exactly that amount once. Never double welcome, ads or purchases.
- Verify provider proof server-side. Under the same lock order recheck binding, event uniqueness, state and expiry. Atomically convert reservation to used, post credit and mark success. A callback after midnight still uses the original reservation day. Duplicate success returns its recorded outcome even after expiry. Release failed or expired reservations once. Quarantine late proof after release for reconciliation, never spend a recycled slot or silently charge today. Provider support, privacy review, reservation lifetime and late-proof handling must be validated before ad rollout.

## Transaction traces

**First qualifying win, balance 0.**

1. Game commits FINISHED and its result independently. Worker loads frozen facts and validates source, policy and eligibility.
2. Lock wallet and recheck the requested decision. A duplicate returns its decision unchanged. Select the oldest visible pending event for that profile and day, then lock completion-day usage and check the welcome claim. If an earlier event takes priority, settle it first and revisit the requested event in a new transaction.
3. With both counters at zero, reserve game 1 and win 1, claim welcome and record the decision. Append one +80 receipt (20 base, 10 win, 50 welcome, 30 doubleable), update balance to 80 and commit together. A later verified double adds a distinct +30 for 110.
4. Failure after a counter update or ledger insert rolls back the entire settlement. Retry from the original result. A lost acknowledgement after commit finds the original receipt and consumes no slot.

**Static frame purchase, balance 80, example price 75.**

Admin exception: wallet and catalog return an owner-only `unlimited` flag alongside the real balance. Admin quotes have zero price and a negative version. The server checks the role and version on each new claim. Free receipts live in inventory with null sequence and no ledger entry. Ownership survives demotion. Stale quotes require a refresh.

1. `purchase(sku, version, request_id)` authenticates the owner and validates input. Lock wallet. Check committed purchase by request ID before current catalog checks. Same SKU/version returns the original receipt and item even after a price change. Different inputs fail.
2. Lock catalog row, verify active SKU, version and current server price. Check unique ownership under the wallet lock and sufficient funds. Stale version, unavailable item, duplicate ownership or insufficient funds leaves no debit or grant.
3. Insert ownership, append −75 with the request binding and set balance to 5 in one commit. Return receipt and item. A second tap with a fresh ID sees ownership. A racing purchase of another SKU sees the remaining 5.
4. Any failed write rolls back ownership, debit and balance together. Retry an uncertain outcome with the same ID and payload. A changed quote requires renewed consent and a fresh request.

For both flows, retry deadlocks and serialization failures from the beginning with bounded backoff and jitter. Resolve unique conflicts by rereading the committed binding after rollback. Never treat an unrelated conflict as success. Leave exhausted award retries discoverable. Return stable errors for permanent validation failures.

## Access and verification

Follow [AGENTS.md](../../AGENTS.md). Client writes only via authenticated SECURITY DEFINER RPCs with empty search path, qualified names, server-derived auth.uid(), applicable role, membership, phase and time checks. Revoke public and anon, grant authenticated only for intended client RPCs. Keep grant helpers private. Enforce owner isolation with RLS and restricted grants. No arbitrary profile parameter or direct table writes. Use app_private.fail and localized codes including insufficient_balance, price_changed, not_owned, ad_limit and ad_expired.

- `get_wallet(cursor)` returns a consistent owner snapshot of balance and newest-first receipts, with remaining quotas and reset time when limits exist. Use bounded keyset pages by descending wallet sequence, exclusive cursor scoped to owner. Return component amounts, doubleable, doubled and historical balance after. Concurrent appends appear on refresh without shifting older pages.
- `list_catalog()` returns active SKUs, versions, prices and ownership status. `equip(slot, sku or null)` validates slot and ownership, enforces one equipped item per slot and returns active items. Only equipped public assets may reach authorized room views. Keep receipts, raw results and inventory private.

**Required future tests** in the SQL engine suite and targeted integration tests. Reconcile ledger prefixes, wallet, decisions, counters and ownership after each success, rollback and retry.

| Area | Cases to prove |
|---|---|
| #82 | Missing and concurrently initialized wallets, denied anonymous and cross-owner reads including cursors, denied writes and history mutation, paging during inserts, duplicate source, negative balance and rollback |
| #83–87 | All five games and fallback finishes, spectator above negative scores, zero ties, bot, final-only answer, removal during answering and rejoin, disconnect, abandonment, replay, cleanup before worker, disabled interval and launch boundary |
| Limits | Games 1–6, win 3 vs 4, concurrent first wins across dates, delayed earlier result, Cairo midnight and both DST transitions, transaction spanning reset |
| Recovery | Wallet unavailable during finish, competing workers, injected failure after each write, lost response, duplicate delivery, real guest linking and alternate sign-in on two devices |
| #102 and #113 | Parallel spends and repricing, mixed fifth and sixth ad attempts, duplicate proof across profiles, double races, midnight callback, expiry racing verification and interrupted playback |

### A06 private settlement boundary (#85)

Migration 45 leaves `app_private.eligible_match_rewards` empty. #86 must supply one immutable row per qualifying result, including already settled results, from committed server evidence. Preserve the profile, room, session, completion timestamp, rank, policy version (`fakka-v1`) and earning interval UUID. Never populate this view from rank alone. The operational pause belongs at worker dispatch.

Scan `app_private.pending_match_rewards` across all days without claim locks. In a fresh READ COMMITTED transaction call `app_private.settle_match_reward(profile, room, session)` once. Commit before acknowledging. Compare the returned decision key with the requested key. An older key means progress, so reschedule the requested key separately. A positive decision identifies the original receipt by profile and ledger sequence. Zero decisions have no sequence. Keep game completion independent of this entire path.

At the worker boundary allow four total attempts per delivery for SQLSTATE 40P01 or 40001. Roll back fully and retry in a fresh transaction with uniform random delay from zero to 50, 100 and 200 ms respectively. On uncertain commit look up the same key again. On 23505 roll back and recheck the exact immutable binding and decision before acknowledging. Escalate unrelated conflicts, missing evidence, unsupported policies and exhausted attempts. Never mark a failure as settled. Reconcile and alert on pending age. Worker scheduling and real capture remain #86.

Run `bash scripts/test-db.sh --fakka` against a disposable local PostgreSQL instance. The test harness replaces the empty view only in its throwaway database.

### A05 automatic delivery (#86)

Migration 46 implements the A06 source. The statement trigger on newly inserted FINISHED results freezes private facts in `app_private.match_participation`. The server records bot presence when each round opens. Removing a bot never clears that fact. Unknown legacy rosters cannot earn. No existing results are scanned for capture. The worker only reads that immutable evidence and settlement state. It never reads rooms or submissions. A replay needs a new result and submission.

Both switches in the private singleton `app_private.match_rollout` default to false. Only the database operator manages them. Opening earning generates a new server cutoff and interval UUID. Closing it stops capture. Dispatch controls new settlement attempts, independently of capture. Pause both for shutdown. An already dispatched transaction may finish. Resuming dispatch includes outstanding work from prior enabled intervals.

Where pg_cron is installed, `fakka-match-delivery` runs once per minute and returns immediately while dispatch is off. Otherwise a trusted scheduler must issue the standalone command `CALL app_private.deliver_match_rewards()` once per minute on a READ COMMITTED connection with autocommit. Do not wrap it in a transaction. Verify scheduler execution and log collection in staging before rollout. Run only as the database operator, never through a client API.

The pending view is the retry list, including after worker interruption. Monitor job failures, unresolved evidence, per-key warnings and oldest pending age over five minutes. Check `app_private.match_participation` for null human or submission facts, review the original binding and reconcile wallets before retrying. Never recreate missing evidence from scores. A later scan retries pending results with their original terms. Alerts require a log consumer. No external alert service is configured here.

Run `bash scripts/test-db.sh --fakka` on a disposable cluster. A05 uses a clone before A06 replaces the source view. Test switches, clock fixtures and simulated outages exist only in the clone.

### A08–A11 shop RPCs (#102, #103, #104)

Migration 47 adds `public.catalog_items` (price changes bump `version`), permanent `public.wallet_inventory` (unique per profile and SKU, immutable) and `public.wallet_equipped` (one row per slot, owned only). Client RPCs, all `SECURITY DEFINER`, authenticated only: `list_catalog()` (balance, active items with `owned` and `equipped`, equipped map), `purchase_item(sku, version, request_id)` and `equip_item(slot, sku or null)`. Every one raises `shop_disabled` until `app_private.shop_rollout.enabled` is set by the database operator; it defaults to false.

`purchase_item` locks wallet → catalog row → inventory, then appends the −price ledger entry (kind `purchase`, key = request id, bound to `sku:version`). The same request id returns the original receipt with `replayed: true`, even after a repricing. A different payload for that id fails `request_conflict`, a stale version `price_changed`, an owned SKU `already_owned`, a short balance `insufficient_balance`, an inactive SKU `item_unavailable`. Request ids are scoped to the caller. `app_private.reconcile_inventory()` returns purchases without ownership, ownership without a purchase, amount mismatches and equipped items that are not owned. Tests: `supabase/tests/shop.test.sql` and `scripts/test-shop.sh` (parallel purchases).

Migration 51 (#106, #107) adds the admin-only catalog editor: `admin_list_catalog()` (every SKU with price, version, active flag, order and aggregate owner and equipped counts, no player ids) and `admin_update_catalog_item(sku, name, price, active, sort_order)`. Both start with `require_admin`, work with the shop switch off, and the update audits `catalog.update`. Price 1 to 100000 (`invalid_price`), name 1 to 60 characters (`invalid_name`), unknown SKU `not_found`. Admins cannot create, delete or re-slot a SKU because the artwork ships with the app. A price change bumps `version`, so older quotes fail `price_changed`; the same request id still replays at its original price. Setting `active = false` hides the frame from the shop and refuses new purchases (`item_unavailable`) while every owner keeps it, can equip it and still sees it in مقتنياتي. UI: the الكشك tab of `/admin`. Tests: `supabase/tests/admin_catalog.test.sql`, `scripts/e2e/admin_catalog.py`.

#### Rewarded ads

Migration 52 (#113) adds `get_ads()`, `begin_ad(placement, receipt)`, `confirm_ad(attempt)`, `cancel_ad(attempt)` and `get_ad_attempt(attempt)`, all owner-only. `begin_ad` reserves one of the five shared slots under the wallet and usage locks and returns the same live attempt when asked again. An attempt ends once: credited, canceled or expired (10 minutes). `app_private.settle_ad` is the only payer. A provider event id pays one attempt, and proof that arrives after release is kept in `ad_proofs` as `late` and never paid. `app_private.reconcile_ads()` returns mismatches.

`app_private.ad_rollout` holds the switch, the provider (`test` or `google-h5`) and `confirm`. In `callback` mode only a verified provider proof credits. **`client` mode is weaker than the contract above:** the browser reports completion, so a forged report can collect the daily quota (five ads: 100 Fakka direct, slightly more when doubling wins). Yahia chose Google AdSense H5 Games Ads on 2026-12-27 knowing this, because its Ad Placement API reports completion in the browser only. Fakka cannot be cashed out or transferred.

Site verification: a real `VITE_ADSENSE_CLIENT` in `.env.production` makes the build add the `google-adsense-account` meta tag to every page and publish `/ads.txt` (`src/economy/ads/adsenseSite.ts`). That shows no ads and loads no Google script. AdSense lists whole domains, not subdomains, so Google may review `yahiarasme.com` itself, which this repo does not serve: the same tag and `ads.txt` line have to go there too. The privacy page already covers rewarded ads.

To switch on after Google approves both the AdSense site and H5 Games Ads: test the real script, settle the reward size and consent for EEA, UK and Swiss visitors, then `update app_private.ad_rollout set provider = 'google-h5', confirm = 'client', enabled = true`. Never enable `test` for real players. Client code: `src/economy/ads/`. Tests: `supabase/tests/ads.test.sql`, `scripts/test-ads.sh`, `src/economy/ads/adStore.test.ts`, `scripts/e2e/ads.py`.

#### Client reconciliation

`src/economy/ownerSync.ts` orders everything the app mirrors for the signed-in player. A purchase or equip response is applied as soon as it arrives (the purchase uses `balance`, not the receipt's `balance_after`, which is older on a replay), and the catalog refresh after it is best effort. Writes run one at a time. Reads that overlapped a write are discarded and repeated, and overlapping reads apply in the order they were sent. After a lost response the client re-reads the catalog, and if that fails too it reports the error and keeps the request id for the retry. Balance, history, catalog and equipped frame are cleared when the auth user changes, and answers still in flight for the previous user are dropped. Linking Google keeps the user, so it keeps the mirror. Tests: `src/economy/catalogStore.test.ts` and `scripts/e2e/shop_recovery.py`.
