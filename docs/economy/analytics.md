# Operations and measurement

Compare weekly cohorts by sessions played. Record eligible result, credited receipt, catalog view, preview, purchase, equip, ad offer, opt-in, fill, completion and verified credit. Deduplicate by transaction or attempt. Keep answers, names and raw identities out of analytics.

| Measure | Definition |
|---|---|
| First purchase | Median completed sessions until first debit, plus share of earners buying within seven days |
| Economy | Credits by source minus debits by SKU, reconciled with balance changes |
| Ads | Opt-ins / offers, fills / opt-ins, verified / completions, provider revenue per 1000 impressions |
| Gameplay | Next-match joins / eligible finishers, disconnects and seven-day return |

Compare with flags disabled. Investigate any ledger mismatch immediately. Pause ads independently if replay joins deteriorate. Preserve ownership and ledger on rollback. Admin-only versioned prices, availability and reward values need validation, audit history and effective time. Never reprice past receipts. Simulate occasional and frequent play before changing supply.

## Reward configuration (E01 #105)

Approved V1 values live in `src/economy/rewardConfig.ts` as frozen, versioned defaults (`fakka-v1`) with strict `validateRewardConfig` and invalid-value fixtures. It is not read by the app or database yet and has no write path. A future reviewed admin RPC (E02/E03) must validate on the server, record an audit entry and effective time, and never reprice past receipts (they keep their stamped policy version). The SQL reward function (#83) still holds its own copy of the numbers, so a config change needs both updated until a later issue wires them together.
