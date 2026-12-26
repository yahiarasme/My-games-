// Run with: npm run test:economy   (node:test, no dependencies)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { APPROVED, PROFILES, AD_POLICIES, TIERS, examples, firstFrameChance, playNight, renderReport, reward, rng, timeToAfford } from './simulate.mjs'

const rules = readFileSync(new URL('../../docs/economy/rules.md', import.meta.url), 'utf8')
const note = readFileSync(new URL('../../docs/economy/simulation.md', import.meta.url), 'utf8')

test('approved values equal docs/economy/rules.md', () => {
  assert.match(rules, /Finished game 1 \/ 2 \/ 3 \/ 4 \/ 5 \| 20 \/ 15 \/ 10 \/ 10 \/ 5/)
  assert.deepEqual(APPROVED.gameRewards, [20, 15, 10, 10, 5])
  assert.match(rules, /Rank 1 \| 10 \| First three wins daily/)
  assert.equal(APPROVED.winBonus, 10)
  assert.equal(APPROVED.winBonusDailyLimit, 3)
  assert.match(rules, /First qualifying game after launch \| 50 \|/)
  assert.equal(APPROVED.welcomeBonus, 50)
  assert.match(rules, /Direct voluntary ad \| 20 \|/)
  assert.equal(APPROVED.directAdReward, 20)
  assert.match(rules, /Five verified ads total per day/)
  assert.equal(APPROVED.adDailyLimit, 5)
  const priceRows = [...rules.matchAll(/^\| (Title|Static frame|Reaction|Moving frame|Avatar|Celebration|Entrance|Legendary entrance|Bundle) \| (\d+) \|$/gm)].map((m) => [m[1], Number(m[2])])
  assert.deepEqual(TIERS.map((t) => [...t]), priceRows)
})

test('reproduces the approved 55 and 110 examples (and 80/110, 220/440, 90, 100)', () => {
  const ex = examples()
  assert.deepEqual(ex.returningThreeGamesOneWin, [55, 55, 55])
  assert.deepEqual(ex.returningThreeDoubles, [110, 110, 110])
  assert.equal(ex.fourNightsPlain, 220)
  assert.equal(ex.fourNightsDoubled, 440)
  assert.equal(ex.newFirstWin, 80)
  assert.equal(ex.newFirstWinDoubled, 110)
  assert.equal(ex.dailyPlayMax, 90)
  assert.equal(ex.dailyDirectAdMax, 100)
})

test('reward rules: slots, independent win limit, welcome excluded from doubling', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map((g) => reward(g, 0, false, false).base), [20, 15, 10, 10, 5, 0, 0])
  assert.equal(reward(5, 2, true, false).victory, 10) // game 6 can still pay the third win
  assert.equal(reward(1, 3, true, false).victory, 0) // fourth win pays nothing
  const r = reward(0, 0, true, true)
  assert.deepEqual([r.base, r.victory, r.welcome, r.doubleable, r.total], [20, 10, 50, 30, 80])
  // never more than 90 from play in a day, however many games
  assert.equal(playNight(Array(12).fill(true), false, 0).playCredit, 90)
  // ads never exceed the five shared slots
  assert.equal(playNight([true], false, 9).adCredit, 30 + 20 * 4)
})

test('simulation is deterministic and independent of call order', () => {
  const a = timeToAfford(PROFILES[1], AD_POLICIES[1], false, 200)
  timeToAfford(PROFILES[0], AD_POLICIES[0], true, 50)
  const b = timeToAfford(PROFILES[1], AD_POLICIES[1], false, 200)
  assert.deepEqual(a, b)
  const g = rng(7), h = rng(7)
  assert.deepEqual([g(), g(), g()], [h(), h(), h()])
})

test('more ads never slow a player down and new players are never slower than returning ones', () => {
  for (const prof of PROFILES) {
    const t = AD_POLICIES.map((ads) => timeToAfford(prof, ads, false, 200))
    for (let i = 1; i < t.length; i++)
      t[i].forEach((row, k) => assert.ok((row.days ?? 1e9) <= (t[i - 1][k].days ?? 1e9), `${prof.id} ads ${i} tier ${row.name}`))
    const fresh = timeToAfford(prof, AD_POLICIES[0], true, 200)
    fresh.forEach((row, k) => assert.ok((row.days ?? 1e9) <= (timeToAfford(prof, AD_POLICIES[0], false, 200)[k].days ?? 1e9)))
  }
})

test('first frame at 70 vs 75 (exact)', () => {
  assert.equal(firstFrameChance(70, 1, 0, 0.25), 1)
  assert.equal(firstFrameChance(75, 1, 0, 0.25), 0.25)
  assert.equal(firstFrameChance(75, 2, 0, 0.25), 1)
  assert.equal(firstFrameChance(75, 1, 1, 0.25), 1)
})

test('planning note embeds the current simulation output', () => {
  const m = note.match(/<!-- sim:begin -->\n([\s\S]*?)\n<!-- sim:end -->/)
  assert.ok(m, 'markers missing in docs/economy/simulation.md')
  assert.equal(m[1], renderReport(), 'run: npm run economy:sim -- --write')
})
