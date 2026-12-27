# قِشطة · فكّة

Planning only · [Project](https://github.com/users/yahiarasme/projects/1) · [Issues](https://github.com/yahiarasme/My-games-/issues/?q=is%3Aissue+label%3Afakka)

Earn through play, optionally double through ads, and spend on visible personal style. Joining, scoring and winning stay independent of spending. Reward participation early because groups may meet only weekly.

[Rules and prices](rules.md) · [Database and API](contracts.md) · [Design fixtures](design.md) · [Metrics and admin](analytics.md) · [Earning simulation](simulation.md) · [Stickers](stickers.md)

## Sequence

0. Audit current results and identity, simulate pricing and settle contracts. Start [A01 #79](https://github.com/yahiarasme/My-games-/issues/79) and [E07 #119](https://github.com/yahiarasme/My-games-/issues/119) independently. [B01 #80](https://github.com/yahiarasme/My-games-/issues/80) can explore visuals using fixtures.
1. Build wallet, results, ledger and motion privately. Reconcile receipts before integration.
2. First public candidate includes wallet, shop, six frames, inventory and equip. Require permission review and two-device replay tests. Keep rollout disabled until reviewed.
3. Test opt-in direct and double ads under a separate switch. Verify callbacks, provider eligibility and interruption handling.
4. Add social entrances, celebrations and sound after mobile performance review.
5. Future discovery covers weekly missions, achievements, seasons and offers. Rebalance before creating implementation issues.

## Working agreement

Use one issue per branch. Read its dependencies and only the relevant reference above plus root AGENTS.md. Effort is a model suggestion. Verification follows impact. Design uses fixtures, backend owns transactions, integration connects them. Track work in Backlog → Ready → In Progress → Design Review where relevant → Testing → Done. Attach checks and link the PR. Deployment is tracked separately.

## Task index

| Issue | Sprint | Track | Effort | Deliverable | Requires |
|---|---|---|---|---|---|
| [A01 #79](https://github.com/yahiarasme/My-games-/issues/79) | 0 | backend | Medium | Audit match completion and player identity | — |
| [B01 #80](https://github.com/yahiarasme/My-games-/issues/80) | 1 | design | High | Design the فكّة coin | — |
| [A02 #81](https://github.com/yahiarasme/My-games-/issues/81) | 0 | backend | High | Specify wallet transactions | [A01 #79](https://github.com/yahiarasme/My-games-/issues/79) |
| [A03 #82](https://github.com/yahiarasme/My-games-/issues/82) | 1 | backend | Medium | Create wallet and ledger | [A02 #81](https://github.com/yahiarasme/My-games-/issues/81) |
| [A04 #83](https://github.com/yahiarasme/My-games-/issues/83) | 1 | backend | Light | Calculate match rewards | [A02 #81](https://github.com/yahiarasme/My-games-/issues/81) |
| [A07 #84](https://github.com/yahiarasme/My-games-/issues/84) | 1 | backend | Light | Compute daily limits | [A02 #81](https://github.com/yahiarasme/My-games-/issues/81) |
| [A06 #85](https://github.com/yahiarasme/My-games-/issues/85) | 1 | backend | High | Serialize reward grants | [A03 #82](https://github.com/yahiarasme/My-games-/issues/82), [A07 #84](https://github.com/yahiarasme/My-games-/issues/84) |
| [A05 #86](https://github.com/yahiarasme/My-games-/issues/86) | 1 | backend | Medium | Award completed matches | [A04 #83](https://github.com/yahiarasme/My-games-/issues/83), [A06 #85](https://github.com/yahiarasme/My-games-/issues/85) |
| [A10 #87](https://github.com/yahiarasme/My-games-/issues/87) | 1 | backend | Light | Test reward boundaries | [A04 #83](https://github.com/yahiarasme/My-games-/issues/83), [A07 #84](https://github.com/yahiarasme/My-games-/issues/84) |
| [B02 #88](https://github.com/yahiarasme/My-games-/issues/88) | 1 | design | High | Design wallet balance | [B01 #80](https://github.com/yahiarasme/My-games-/issues/80) |
| [B03 #89](https://github.com/yahiarasme/My-games-/issues/89) | 1 | design | High | Design results reward | [B01 #80](https://github.com/yahiarasme/My-games-/issues/80) |
| [B07 #90](https://github.com/yahiarasme/My-games-/issues/90) | 1 | design | High | Design wallet sheet | [B02 #88](https://github.com/yahiarasme/My-games-/issues/88) |
| [C01 #91](https://github.com/yahiarasme/My-games-/issues/91) | 1 | motion | High | Animate coin rotation | [B01 #80](https://github.com/yahiarasme/My-games-/issues/80) |
| [C02 #92](https://github.com/yahiarasme/My-games-/issues/92) | 1 | motion | High | Animate wallet collection | [B03 #89](https://github.com/yahiarasme/My-games-/issues/89), [C01 #91](https://github.com/yahiarasme/My-games-/issues/91) |
| [D01 #93](https://github.com/yahiarasme/My-games-/issues/93) | 1 | integration | Medium | Connect wallet and results | [A05 #86](https://github.com/yahiarasme/My-games-/issues/86), [A10 #87](https://github.com/yahiarasme/My-games-/issues/87), [B02 #88](https://github.com/yahiarasme/My-games-/issues/88), [B03 #89](https://github.com/yahiarasme/My-games-/issues/89), [B07 #90](https://github.com/yahiarasme/My-games-/issues/90) |
| [B04 #94](https://github.com/yahiarasme/My-games-/issues/94) | 2 | design | High | Design الكشك | [B01 #80](https://github.com/yahiarasme/My-games-/issues/80) |
| [B05 #95](https://github.com/yahiarasme/My-games-/issues/95) | 2 | design | High | Design item preview | [B04 #94](https://github.com/yahiarasme/My-games-/issues/94) |
| [B06 #96](https://github.com/yahiarasme/My-games-/issues/96) | 2 | design | High | Design مقتنياتي | [B05 #95](https://github.com/yahiarasme/My-games-/issues/95) |
| [B08 #97](https://github.com/yahiarasme/My-games-/issues/97) | 2 | design | Medium | Design insufficient balance | [B05 #95](https://github.com/yahiarasme/My-games-/issues/95) |
| [B09 #98](https://github.com/yahiarasme/My-games-/issues/98) | 2 | design | Medium | Design fallback states | [B04 #94](https://github.com/yahiarasme/My-games-/issues/94), [B07 #90](https://github.com/yahiarasme/My-games-/issues/90) |
| [B10 #99](https://github.com/yahiarasme/My-games-/issues/99) | 2 | design | Light | Review Egyptian copy | [B03 #89](https://github.com/yahiarasme/My-games-/issues/89), [B05 #95](https://github.com/yahiarasme/My-games-/issues/95), [B07 #90](https://github.com/yahiarasme/My-games-/issues/90) |
| [C05 #100](https://github.com/yahiarasme/My-games-/issues/100) | 2 | motion | High | Create six avatar frames | [B01 #80](https://github.com/yahiarasme/My-games-/issues/80) |
| [C04 #101](https://github.com/yahiarasme/My-games-/issues/101) | 2 | motion | High | Animate unlock | [B05 #95](https://github.com/yahiarasme/My-games-/issues/95) |
| [A08 #102](https://github.com/yahiarasme/My-games-/issues/102) | 2 | backend | Medium | Implement atomic purchase | [A03 #82](https://github.com/yahiarasme/My-games-/issues/82), [A06 #85](https://github.com/yahiarasme/My-games-/issues/85) |
| [A09 #103](https://github.com/yahiarasme/My-games-/issues/103) | 2 | backend | Medium | Equip owned cosmetics | [A08 #102](https://github.com/yahiarasme/My-games-/issues/102) |
| [A11 #104](https://github.com/yahiarasme/My-games-/issues/104) | 2 | backend | High | Audit economy permissions | [A05 #86](https://github.com/yahiarasme/My-games-/issues/86), [A08 #102](https://github.com/yahiarasme/My-games-/issues/102), [A09 #103](https://github.com/yahiarasme/My-games-/issues/103) |
| [E01 #105](https://github.com/yahiarasme/My-games-/issues/105) | 2 | admin | Light | Define reward configuration | [A02 #81](https://github.com/yahiarasme/My-games-/issues/81) |
| [E02 #106](https://github.com/yahiarasme/My-games-/issues/106) | 2 | admin | Medium | Manage catalog | [A08 #102](https://github.com/yahiarasme/My-games-/issues/102), [E01 #105](https://github.com/yahiarasme/My-games-/issues/105) |
| [E03 #107](https://github.com/yahiarasme/My-games-/issues/107) | 2 | admin | Light | Edit pricing and availability | [E02 #106](https://github.com/yahiarasme/My-games-/issues/106) |
| [E04 #108](https://github.com/yahiarasme/My-games-/issues/108) | 2 | admin | Light | Instrument earning and spending | [D01 #93](https://github.com/yahiarasme/My-games-/issues/93), [A08 #102](https://github.com/yahiarasme/My-games-/issues/102) |
| [D02 #109](https://github.com/yahiarasme/My-games-/issues/109) | 2 | integration | Medium | Connect store checkout | [A08 #102](https://github.com/yahiarasme/My-games-/issues/102), [B05 #95](https://github.com/yahiarasme/My-games-/issues/95), [B08 #97](https://github.com/yahiarasme/My-games-/issues/97), [B09 #98](https://github.com/yahiarasme/My-games-/issues/98), [C05 #100](https://github.com/yahiarasme/My-games-/issues/100) |
| [D03 #110](https://github.com/yahiarasme/My-games-/issues/110) | 2 | integration | Medium | Connect inventory to profile | [D02 #109](https://github.com/yahiarasme/My-games-/issues/109), [A09 #103](https://github.com/yahiarasme/My-games-/issues/103), [B06 #96](https://github.com/yahiarasme/My-games-/issues/96) |
| [D04 #111](https://github.com/yahiarasme/My-games-/issues/111) | 2 | integration | Medium | Sync equipped cosmetics | [D03 #110](https://github.com/yahiarasme/My-games-/issues/110), [A11 #104](https://github.com/yahiarasme/My-games-/issues/104) |
| [C03 #112](https://github.com/yahiarasme/My-games-/issues/112) | 3 | motion | High | Animate reward doubling | [B03 #89](https://github.com/yahiarasme/My-games-/issues/89) |
| [D06 #113](https://github.com/yahiarasme/My-games-/issues/113) | 3 | integration | High | Verify rewarded ads | [A06 #85](https://github.com/yahiarasme/My-games-/issues/85), [A05 #86](https://github.com/yahiarasme/My-games-/issues/86) |
| [D05 #114](https://github.com/yahiarasme/My-games-/issues/114) | 3 | integration | Medium | Integrate opt-in ads | [D06 #113](https://github.com/yahiarasme/My-games-/issues/113), [D01 #93](https://github.com/yahiarasme/My-games-/issues/93) |
| [D07 #115](https://github.com/yahiarasme/My-games-/issues/115) | 3 | integration | Medium | Recover interrupted ads | [D05 #114](https://github.com/yahiarasme/My-games-/issues/114) |
| [D08 #116](https://github.com/yahiarasme/My-games-/issues/116) | 3 | integration | Medium | Test ads across replay | [D07 #115](https://github.com/yahiarasme/My-games-/issues/115), [D04 #111](https://github.com/yahiarasme/My-games-/issues/111) |
| [E06 #117](https://github.com/yahiarasme/My-games-/issues/117) | 3 | admin | Light | Track ad funnel | [D05 #114](https://github.com/yahiarasme/My-games-/issues/114) |
| [E05 #118](https://github.com/yahiarasme/My-games-/issues/118) | 3 | admin | Medium | Build economy dashboard | [E04 #108](https://github.com/yahiarasme/My-games-/issues/108), [E06 #117](https://github.com/yahiarasme/My-games-/issues/117) |
| [E07 #119](https://github.com/yahiarasme/My-games-/issues/119) | 0 | admin | Medium | Simulate earning and pricing | — |
| [C06 #120](https://github.com/yahiarasme/My-games-/issues/120) | 4 | motion | High | Create three entrances | [D04 #111](https://github.com/yahiarasme/My-games-/issues/111) |
| [C07 #121](https://github.com/yahiarasme/My-games-/issues/121) | 4 | motion | High | Create three celebrations | [D04 #111](https://github.com/yahiarasme/My-games-/issues/111) |
| [C08 #122](https://github.com/yahiarasme/My-games-/issues/122) | 4 | motion | Medium | Produce original sound effects | [C06 #120](https://github.com/yahiarasme/My-games-/issues/120), [C07 #121](https://github.com/yahiarasme/My-games-/issues/121) |
| [C09 #123](https://github.com/yahiarasme/My-games-/issues/123) | 4 | motion | Light | Optimize cosmetic assets | [C06 #120](https://github.com/yahiarasme/My-games-/issues/120), [C07 #121](https://github.com/yahiarasme/My-games-/issues/121), [C08 #122](https://github.com/yahiarasme/My-games-/issues/122) |
