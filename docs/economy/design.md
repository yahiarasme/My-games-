# Design handoff

Use [existing motion and design guidance](../eshta/design.md) and [fixture amounts](rules.md). Build original Egyptian artwork. Keep screens mobile RTL, primary actions stable, text legible and motion optional.

| Surface | Fixture and behavior |
|---|---|
| Home / profile | Compact coin near profile. Test 0, 75 and 99,999. Open wallet sheet |
| Wallet | رصيدك, سجل العمليات, remaining quota, guest recovery hint. Hide unavailable placements |
| Results | لمّيت ٨٠ فكّة · ٥٠ ترحيب + ٢٠ لعب + ١٠ فوز. شاهد إعلان وخد ٣٠ كمان. كمّل always available |
| الكشك | Browse six frames, preview on own avatar, show price and ownership |
| Item | At balance 70 and price 75 show فاضلك ٥ فكّة. Confirm permanent purchase and show resulting balance |
| مقتنياتي | Equip, switch, remove. Preserve free defaults |

Show pending, canceled, offline, empty, unavailable and retry states independently. No ads during play or forced waits. On replay recover the current room. Animate verified changes once using useFirstSeen. Respect mute and reduced motion. Deliver narrow and wide mobile previews with focus, contrast and long names checked.

### Player titles

Nine 50-fakka titles from migration 053 have individual typographic signatures keyed by stable SKU, with a single decorative mark and a short one-shot accent animation. The user-facing name and catalog tier/price remain server-owned; all nine initial SKUs are standard. Respect reduced motion; the name never animates. Use the same shared TitleTag in shop, inventory, item preview, lobby, standings, podium and own profile. The purchased title is distinct from the existing achievement-derived profile title; both remain available.
