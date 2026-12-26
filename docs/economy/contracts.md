# Proposed contracts · verify in A01–A02

Read [rules](rules.md) and [reliability](../eshta/reliability.md). These names describe planned interfaces. Inspect latest migrations before assigning SQL names.

| Private data | Invariant |
|---|---|
| Wallet per player_profiles.id | Integer balance >= 0, equals sum of posted ledger deltas |
| Append-only ledger | Unique profile + source kind + source key, delta, breakdown, config version, server timestamp |
| Daily usage | One row per profile and date, game, win and combined ad counts |
| Catalog | Stable SKU, slot, asset, price, active flag and version |
| Inventory | Unique profile + SKU, one equipped per slot |
| Ad attempt | Opaque id, profile, placement, optional receipt, expiry, state, unique provider event |

Read identity from auth.uid(). Maintain guest UUID through linkIdentity. Follow root RPC grants and search path rules. Owners alone see wallet, ledger and inventory. Only equipped public assets reach other players through permitted room surfaces.

## Operations

- Internal match award consumes immutable FINISHED results keyed by room, session and profile. No client award endpoint. Use a durable retryable event with a unique source. Preserve game completion during downstream outages.
- get_wallet(cursor) returns balance, receipt page, remaining quota and reset time. Receipt fields include id, base, win, welcome, doubleable, doubled and balance after posting.
- list_catalog() returns active SKUs with version, price and ownership. purchase(sku, version, request_id) returns receipt and item. Validate version and availability, lock wallet, check ownership and balance, post debit and grant atomically. Roll back all on failure. Retry returns the same receipt.
- equip(slot, sku or null) checks ownership and slot, returns active items. Refresh affected room views per repository rules.
- begin_ad(placement, receipt_id?) binds a short-lived attempt and reserves quota under lock. Only verified provider completion posts the stored amount. Reject duplicates by provider event and award source. Reconcile late confirmations and release failed reservations. Never rely on client credit amounts. Confirm provider availability and privacy requirements before enabling.
- Stable errors include insufficient_balance, price_changed, not_owned, ad_limit and ad_expired. Localize through existing error handling.

Lock wallet then daily usage consistently. Follow existing round locks first when applicable. Test simultaneous claims, midnight, reconnect, duplicate purchases, guest linking, cross-user reads and disabled flags. Reconcile balances after each scenario.
