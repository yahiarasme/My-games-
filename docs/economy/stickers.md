# Reaction stickers: ownership, equipment and admin (frontend handoff)

Migration `20261227000062_sticker_equipment.sql`. Depends on 042-049 (wallet, ledger, shop), 051 (admin catalog), 059 (admin free claims), 060/061 (premium reaction catalog items). Everything follows the shop switch (`require_shop`): with it off, both new RPCs raise `shop_disabled`.

## Identifiers
The ids already live and in the artwork are kept; nothing was renamed (inventory is immutable and `answer_reactions.kind` stores them).

| Kind (sticker id) | Premium SKU | Name | Price |
|---|---|---|---|
| `pro` | none, free | حرام عليك | free |
| `laugh` | none, free | عفارم عليك | free |
| `doubt` | none, free | أحلى فتي | free |
| `chicken` | `reaction-chicken` | يا نهار أبيض | 100 |
| `donkey` | `reaction-donkey` | أستاذ ورئيس قسم | 100 |
| `croc` | `reaction-croc` | مش قادر | 100 |
| `cat` | `reaction-cat` | قفشتك | 100 |
| `frog` | `reaction-frog` | إنت بتقول إيه؟ | 100 |
| `rooster` | `reaction-rooster` | اتعلم يا ابني | 100 |

`sticker-<name>` from the brief is not used: SKU is `reaction-<kind>` and the sticker id is the bare kind. `croc`, not `crocodile`. Premium SKU is always `'reaction-' || kind`.

## Model
- Slots `1, 2, 3`, always filled, always three distinct stickers. Defaults: slot 1 `pro`, slot 2 `laugh`, slot 3 `doubt`.
- Free stickers are never catalog items: no price, no ledger. Every account owns them forever. Premium stickers are the catalog items with `slot = 'reaction'`, owned permanently in `wallet_inventory`.
- Storage is sparse: `public.sticker_equipped(profile_id, slot, kind)` only holds slots that differ from the defaults. A new, existing, guest or Google account needs no initialisation and no write. Putting a slot's default back deletes its row.
- Linking a guest to Google keeps `auth.uid()` (`linkIdentity`), so inventory and equipment follow. The guest button «عندي حساب بالفعل» signs into a different account by design and does not merge.
- Purchases never equip. A sticker taken off sale (`active = false`) stays owned, equippable and equipped for owners; only new purchases are rejected (`item_unavailable`).
- Reactions: migration `20261227000063_reaction_equipment.sql` makes `set_answer_reaction` accept only the three worn stickers, see below. 062 itself did not change it, nor room snapshots, `equip_item` (it still rejects slot `reaction`), `wallet_equipped`.

## RPCs (authenticated only; anon has no execute)
### `get_stickers()` returns `StickerSnapshot`
```ts
// src/economy/stickers.ts
interface EquippedSticker { slot: 1|2|3; kind: ReactionKind; free: boolean; sku: string|null; name: string }
interface OwnedSticker { kind: ReactionKind; sku: string|null; name: string; free: boolean; active: boolean; equipped_slot: 1|2|3|null }
interface AvailableSticker { kind: PremiumReactionKind; sku: string; name: string; tier: 'standard'|'premium'; price: number; version: number }
interface StickerSnapshot { slots: 3; equipped: [EquippedSticker, EquippedSticker, EquippedSticker]; owned: OwnedSticker[]; available: AvailableSticker[] }
```
`equipped` is in slot order. `owned` is the three free stickers, then owned premium in catalog order. `available` is the active premium stickers not yet owned. An admin sees `price: 0` and a negative `version` (signed free quote, same as `list_catalog`).
```json
{"slots":3,"equipped":[{"slot":1,"kind":"chicken","free":false,"sku":"reaction-chicken","name":"يا نهار أبيض"},
  {"slot":2,"kind":"laugh","free":true,"sku":null,"name":"عفارم عليك"},{"slot":3,"kind":"doubt","free":true,"sku":null,"name":"أحلى فتي"}],
 "owned":[{"kind":"pro","sku":null,"name":"حرام عليك","free":true,"active":true,"equipped_slot":null}, "..."],
 "available":[{"kind":"donkey","sku":"reaction-donkey","name":"أستاذ ورئيس قسم","tier":"standard","price":100,"version":1}]}
```
### `replace_sticker(p_slot int, p_kind text, p_expected text)` returns `{ equipped, changed }`
`p_expected` is the kind the client saw in that slot. If the slot holds something else, nothing is written and `equipment_changed` is raised, so a stale screen can never overwrite a newer choice. If the slot already holds `p_kind` the call succeeds with `changed: false` (safe retry). The call is atomic: it takes the wallet row lock (the same lock purchases and `equip_item` take), so parallel calls serialise.
```ts
api.replaceSticker({ slot: 2, kind: 'chicken', expected: 'laugh' })  // src/lib/api.ts, helpers: canEquip, replaceRequest
```
### `set_answer_reaction(p_round_id, p_target_id, p_kind)` (migration 063)
- The kind must be one of the caller's worn three from `app_private.sticker_equipment`, free or premium. Not owned: `not_owned`. Owned or free but not worn: `sticker_not_equipped`. Phase, membership, submission and target checks come first, as before.
- `p_kind = null` removes the reaction whatever is worn. Reactions already stored stay when equipment changes, and repeating the stored one is a no-op.
- Shop switch off: equipment cannot be read or changed, so the rule before 063 applies (free, or owned).
- Locks: round, then the caller's wallet row (shared), then the room. `replace_sticker` and `equip_item` hold the wallet row, and `equip_item` bumps rooms while holding it, so the wallet must come before the room. A replacement that commits first decides the reaction, and the other way round.
- The client sends reactions through `sendReaction` in `src/economy/stickerStore.ts`, which re-reads the equipment on either refusal before the Arabic message shows. If the player's current reaction is no longer worn, the picker adds one «شيل» button to remove it.

### Purchase: unchanged `purchase_item(p_sku, p_version, p_request_id)`
Use `AvailableSticker.sku` and `.version`; reuse the request id when retrying. Result `PurchaseResult`. After it succeeds, call `get_stickers` again: the sticker is owned and `equipped_slot` is null.

### Admin (existing RPCs)
`admin_list_catalog()` now adds, for `slot = 'reaction'` rows only, `equipped` (total wearers) and `equipped_slots: {"1":n,"2":n,"3":n}` (counts only). `admin_update_catalog_item` edits name, price, active and order for existing SKUs only (price 1 to 100000, version bumps on price change, audited as `catalog.update`). Free stickers are not catalog rows, so they answer `not_found` and cannot be edited or retired; no RPC creates SKUs. The admin Catalog screen has a type filter (الكل / إطارات / ألقاب / ستيكرات), sticker previews and the per-slot counts.

## Error codes (Arabic text in `src/lib/errors.ts`)
`invalid_request` (null or malformed arguments), `invalid_slot` (not 1..3), `not_owned` (not free and not bought, including non-sticker SKUs), `duplicate_sticker` (already worn in another slot), `equipment_changed` (stale `expected`), `shop_disabled`, `not_authenticated`; purchases: `item_unavailable`, `price_changed`, `already_owned`, `insufficient_balance`, `request_conflict`, `admin_only`, `invalid_price`, `invalid_name`, `not_found`.

## Flows
- Buy: `get_stickers` → `purchase_item(sku, version, requestId)` → `get_stickers` (owned, drawer).
- Replace: pick slot and an owned sticker not worn elsewhere (`canEquip`) → `replaceRequest` → `replace_sticker`. On `equipment_changed` or `duplicate_sticker`, refetch `get_stickers` and let the player choose again. To move a sticker between slots, first replace the other slot with a free or other owned sticker (no empty slots, no duplicates).
- Restore a free sticker: it stays in `owned`; replace any slot with it.

## Verification actually run
See the pull request description. Reconciliation: `app_private.reconcile_stickers()` (empty = consistent).

## Player experience (frontend)
- `src/economy/stickerStore.ts` mirrors `get_stickers` per account (same ordering rules as the catalog mirror) and owns `replaceSticker(slot, kind)`, which sends the sticker the player saw in that slot as `expected`.
- الكشك: tab «الاستيكرات». After a purchase the sheet offers «استخدمه دلوقتي» (opens the replacement sheet) and «خليه في مقتنياتي».
- مقتنياتي: «استيكراتك في اللعب» (the three worn, in slot order, tap to change one) and «باقي استيكراتك» (3-column grid, includes replaced free stickers); empty shows «اكتشف استيكرات جديدة», which opens the stickers tab.
- Dragging: every tile in مقتنياتي has a small grip. Drag a rest sticker onto a worn tile to take its slot, or a worn sticker onto a rest tile to be replaced by it (the page scrolls at the screen edges). It makes the same `replace_sticker` call as the sheets. Reordering the worn three by dragging is not possible: the server has no swap, only replace without duplicates.
- Replacement sheet (`StickerSheet`): an unworn sticker asks «هتبدّله بمين؟» and shows the three worn; a worn one asks «اختار استيكر مكانه» and shows the unworn owned stickers. A tap applies at once; a stale or duplicate answer refreshes the state and shows the Arabic error in the sheet.
- Reaction picker (`AnswerReactions`): exactly the three worn stickers, free three until the server answers or while the shop is off. Everyone in a room sees and hears every sticker, owned or not.
- Browser tests: `scripts/e2e/stickers.py` and `scripts/e2e/sticker_multiplayer.py` (need `VITE_FAKKA=on`).
