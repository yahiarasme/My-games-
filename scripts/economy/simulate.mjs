#!/usr/bin/env node
// فكّة earning and pricing simulation (E07 #119). Plain Node, no dependencies, deterministic.
//   node scripts/economy/simulate.mjs            prints the markdown report to stdout
//   node scripts/economy/simulate.mjs --json     prints the raw numbers
// The approved V1 values below are copied from docs/economy/rules.md and must stay identical to it
// (scripts/economy/simulate.test.mjs pins them). Nothing here touches a database or the app.

export const APPROVED = Object.freeze({
  gameRewards: [20, 15, 10, 10, 5], // 1st..5th qualifying game of a local day, game 6+ pays 0
  winBonus: 10,
  winBonusDailyLimit: 3,
  welcomeBonus: 50,
  directAdReward: 20,
  adDailyLimit: 5,
})

/** Catalog test prices from rules.md. */
export const TIERS = Object.freeze([
  ['Title', 50],
  ['Static frame', 75],
  ['Reaction', 100],
  ['Moving frame', 200],
  ['Avatar', 300],
  ['Celebration', 400],
  ['Entrance', 500],
  ['Legendary entrance', 1000],
  ['Bundle', 1500],
])

/** ASSUMPTIONS (not approved rules): how people play. winProb 0.25 is a four-player room. */
export const PROFILES = Object.freeze([
  { id: 'occasional', label: 'Occasional (1 night/week, 3 games)', nightsPerWeek: 1, gamesPerNight: 3, winProb: 0.25 },
  { id: 'frequent', label: 'Frequent (4 nights/week, 5 games)', nightsPerWeek: 4, gamesPerNight: 5, winProb: 0.25 },
  { id: 'ceiling', label: 'Ceiling (every day, 6 games, wins every game)', nightsPerWeek: 7, gamesPerNight: 6, winProb: 1 },
])

/** ASSUMPTIONS: ad behaviour per local day. slots = ads watched; everyDay also watches on days without play. */
export const AD_POLICIES = Object.freeze([
  { id: 'zero', label: 'No ads', slots: 0, everyDay: false },
  { id: 'moderate', label: 'Moderate (2 ads on play days)', slots: 2, everyDay: false },
  { id: 'max', label: 'Maximum (5 ads on play days)', slots: 5, everyDay: false },
  { id: 'max-daily', label: 'Maximum every calendar day', slots: 5, everyDay: true },
])

export const RUNS = 1000
export const SEED = 119
export const MAX_DAYS = 730

/** mulberry32: small seeded generator so every run of the script gives the same numbers. */
export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One finished game. Mirrors the contract: the win limit is independent of the game slots. */
export function reward(gamesUsed, winsUsed, isWin, welcomePending) {
  const base = APPROVED.gameRewards[gamesUsed] ?? 0
  const victory = isWin && winsUsed < APPROVED.winBonusDailyLimit ? APPROVED.winBonus : 0
  const welcome = welcomePending ? APPROVED.welcomeBonus : 0
  return { base, victory, welcome, doubleable: base + victory, total: base + victory + welcome }
}

/**
 * Plays one night with the given win/loss outcomes. Returns the receipts and the ad credits earned
 * with `adSlots` ads. Mode 'best' (default) doubles the largest not yet doubled receipt only if that
 * beats a direct ad, otherwise watches a direct ad. Mode 'double' doubles a receipt whenever one is
 * left (the rules.md example). Doubleable never includes the welcome bonus.
 */
export function playNight(wins, welcomePending, adSlots, mode = 'best') {
  let gamesUsed = 0
  let winsUsed = 0
  let welcome = welcomePending
  const receipts = []
  for (const isWin of wins) {
    const r = reward(gamesUsed, winsUsed, isWin, welcome)
    if (gamesUsed < APPROVED.gameRewards.length) gamesUsed++
    if (r.victory > 0) winsUsed++
    welcome = false
    if (r.total > 0) receipts.push(r)
  }
  const playCredit = receipts.reduce((s, r) => s + r.total, 0)
  const pool = receipts.map((r) => r.doubleable).sort((a, b) => b - a)
  let adCredit = 0
  let doubled = 0
  let direct = 0
  for (let i = 0; i < Math.min(adSlots, APPROVED.adDailyLimit); i++) {
    if (pool.length && (mode === 'double' || pool[0] > APPROVED.directAdReward)) { adCredit += pool.shift(); doubled++ }
    else { adCredit += APPROVED.directAdReward; direct++ }
  }
  return { receipts, playCredit, adCredit, doubled, direct, total: playCredit + adCredit, welcomeClaimed: welcomePending && receipts.length > 0 ? false : welcomePending }
}

/** True on the days a profile plays: nightsPerWeek spread evenly over 7 days. */
function playsOn(day, n) {
  return Math.floor(((day + 1) * n) / 7) > Math.floor((day * n) / 7)
}

/** One simulated player (no spending): day and night on which each tier first became affordable. */
function simulateOne(profile, ads, isNew, rand) {
  const reached = new Map()
  let balance = 0
  let welcomePending = isNew
  let nights = 0
  const prices = TIERS.map((t) => t[1])
  const mark = (day) => {
    for (const p of prices) if (!reached.has(p) && balance >= p) reached.set(p, { day: day + 1, nights })
  }
  for (let day = 0; day < MAX_DAYS && reached.size < prices.length; day++) {
    if (playsOn(day, profile.nightsPerWeek)) {
      nights++
      const wins = Array.from({ length: profile.gamesPerNight }, () => rand() < profile.winProb)
      const n = playNight(wins, welcomePending, ads.slots)
      if (welcomePending && n.receipts.length) welcomePending = false
      balance += n.total
    } else if (ads.everyDay) {
      balance += ads.slots * APPROVED.directAdReward
    }
    mark(day)
  }
  return reached
}

function median(values) {
  const v = values.filter((x) => x !== undefined).sort((a, b) => a - b)
  return v.length * 2 > values.length ? v[Math.floor((values.length - 1) / 2)] : null
}

/** Median nights and days to afford each tier, over RUNS seeded players. */
export function timeToAfford(profile, ads, isNew, runs = RUNS, seed = SEED) {
  const rand = rng(seed)
  const results = Array.from({ length: runs }, () => simulateOne(profile, ads, isNew, rand))
  return TIERS.map(([name, price]) => ({
    name,
    price,
    nights: median(results.map((r) => r.get(price)?.nights)),
    days: median(results.map((r) => r.get(price)?.day)),
  }))
}

/** Exact (enumerated) chance that a new player can afford `price` after k games, with `ad` ads after game 1..k. */
export function firstFrameChance(price, games, adSlots, p) {
  let chance = 0
  for (let mask = 0; mask < 1 << games; mask++) {
    const wins = Array.from({ length: games }, (_, i) => Boolean(mask & (1 << i)))
    const prob = wins.reduce((a, w) => a * (w ? p : 1 - p), 1)
    if (playNight(wins, true, adSlots).total >= price) chance += prob
  }
  return chance
}

/** The worked examples from rules.md and the approved summary. */
export function examples() {
  const threeGames = (winIndex, welcome = false, ads = 0) => playNight([0, 1, 2].map((i) => i === winIndex), welcome, ads, 'double')
  const returning = [0, 1, 2].map((i) => threeGames(i))
  const returningDoubled = [0, 1, 2].map((i) => threeGames(i, false, 3))
  const firstWin = playNight([true], true, 0)
  const firstWinDoubled = playNight([true], true, 1, 'double')
  return {
    returningThreeGamesOneWin: returning.map((n) => n.total), // 55 whichever game wins
    returningThreeDoubles: returningDoubled.map((n) => n.total), // 110
    fourNightsPlain: 4 * returning[0].total, // 220
    fourNightsDoubled: 4 * returningDoubled[0].total, // 440
    newFirstWin: firstWin.total, // 80
    newFirstWinDoubled: firstWinDoubled.total, // 110
    dailyPlayMax: APPROVED.gameRewards.reduce((a, b) => a + b, 0) + APPROVED.winBonus * APPROVED.winBonusDailyLimit, // 90
    dailyDirectAdMax: APPROVED.directAdReward * APPROVED.adDailyLimit, // 100
  }
}

export function bestVsDouble() {
  // A direct ad pays 20, so doubling a 15 or 10 receipt loses to it; only a receipt above 20 is worth doubling.
  return [30, 25, 20, 15, 10, 5].map((d) => [d, d > APPROVED.directAdReward ? 'double' : 'direct ad'])
}

const cell = (v) => (v === null ? '>' + MAX_DAYS : String(v))

function table(isNew) {
  const head = ['Profile', 'Ads', ...TIERS.map(([n, p]) => `${n} ${p}`)]
  const lines = [`| ${head.join(' | ')} |`, `|${head.map((_, i) => (i < 2 ? '---' : '---:')).join('|')}|`]
  const rows = []
  for (const prof of PROFILES)
    for (const ads of AD_POLICIES) {
      if (prof.id === 'ceiling' && ads.slots === 0) continue
      const t = timeToAfford(prof, ads, isNew)
      rows.push({ prof, ads, t })
    }
  return { rows, render: (key) => [...lines, ...rows.map(({ prof, ads, t }) => `| ${prof.label} | ${ads.label} | ${t.map((x) => cell(x[key])).join(' | ')} |`)].join('\n') }
}

export function renderReport() {
  const ex = examples()
  const out = []
  out.push(`Seed ${SEED}, ${RUNS} simulated players per row, win chance per game ${PROFILES[0].winProb} (four-player room; the ceiling profile wins every game). No spending is modelled: each cell is the median time until the balance first reaches that price on its own.`)
  out.push('')
  out.push('### Approved examples reproduced')
  out.push('')
  out.push('| Example | Approved | Simulated |', '|---|---:|---:|')
  out.push(`| Returning player, 3 games, 1 win (win in game 1, 2 or 3) | 55 | ${ex.returningThreeGamesOneWin.join(' / ')} |`)
  out.push(`| Same night, all three results doubled (3 ad slots) | 110 | ${ex.returningThreeDoubles.join(' / ')} |`)
  out.push(`| Four such nights, without / with doubling | 220 / 440 | ${ex.fourNightsPlain} / ${ex.fourNightsDoubled} |`)
  out.push(`| New player's first win, then doubled | 80 / 110 | ${ex.newFirstWin} / ${ex.newFirstWinDoubled} |`)
  out.push(`| Daily play maximum, five direct ads | 90, 100 | ${ex.dailyPlayMax}, ${ex.dailyDirectAdMax} |`)
  out.push('')
  for (const [isNew, title] of [[false, 'Returning players (welcome already claimed)'], [true, 'New players (welcome bonus 50 on the first qualifying game)']]) {
    const t = table(isNew)
    out.push(`### ${title}: median play nights to afford`)
    out.push('')
    out.push(t.render('nights'))
    out.push('')
    out.push(`### ${title}: median calendar days to afford`)
    out.push('')
    out.push(t.render('days'))
    out.push('')
  }
  out.push('### Double or direct ad?')
  out.push('')
  out.push('A direct ad pays 20. The simulated players double a receipt only when its doubleable amount beats that (as below); a player who always doubles earns less per ad on small receipts.')
  out.push('')
  out.push('| Doubleable amount | Better ad use |', '|---:|---|')
  for (const [d, use] of bestVsDouble()) out.push(`| ${d} | ${use} |`)
  out.push('')
  out.push('### First frame: 70 vs 75 for a new player')
  out.push('')
  out.push('Exact probability that the balance reaches the price after k games of the first night (welcome included).')
  out.push('')
  out.push('| Price | Ads | after game 1 | after game 2 | after game 3 |', '|---|---|---:|---:|---:|')
  for (const price of [70, 75])
    for (const ads of [0, 1]) {
      const c = [1, 2, 3].map((k) => `${(firstFrameChance(price, k, ads, 0.25) * 100).toFixed(1)}%`)
      out.push(`| ${price} | ${ads === 0 ? 'none' : 'one ad'} | ${c.join(' | ')} |`)
    }
  out.push('')
  const play = ex.dailyPlayMax
  const total = TIERS.reduce((s, t) => s + t[1], 0)
  out.push('### Faucet ceiling and catalog size')
  out.push('')
  out.push('| Quantity | Value |', '|---|---:|')
  out.push(`| Daily faucet ceiling (play ${play} + five direct ads ${ex.dailyDirectAdMax}) | ${play + ex.dailyDirectAdMax} |`)
  out.push(`| Ads share of that ceiling | ${Math.round((ex.dailyDirectAdMax / (play + ex.dailyDirectAdMax)) * 100)}% |`)
  out.push(`| One of each tier in the test catalog | ${total} |`)
  out.push(`| Days to buy one of each tier at the ceiling | ${Math.ceil(total / (play + ex.dailyDirectAdMax))} |`)
  out.push(`| Six launch frames at 75 | ${6 * 75} |`)
  return out.join('\n')
}

async function writeNote() {
  const { readFileSync, writeFileSync } = await import('node:fs')
  const file = new URL('../../docs/economy/simulation.md', import.meta.url)
  const doc = readFileSync(file, 'utf8')
  const next = doc.replace(/<!-- sim:begin -->\n[\s\S]*?\n<!-- sim:end -->/, () => `<!-- sim:begin -->\n${renderReport()}\n<!-- sim:end -->`)
  writeFileSync(file, next)
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  if (process.argv.includes('--write')) await writeNote()
  else if (process.argv.includes('--json')) {
    const data = {}
    for (const isNew of [false, true])
      for (const prof of PROFILES) for (const ads of AD_POLICIES) data[`${isNew ? 'new' : 'returning'}/${prof.id}/${ads.id}`] = timeToAfford(prof, ads, isNew)
    console.log(JSON.stringify({ seed: SEED, runs: RUNS, examples: examples(), data }, null, 1))
  } else console.log(renderReport())
}
