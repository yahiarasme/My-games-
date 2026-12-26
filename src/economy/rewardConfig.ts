/**
 * فكّة reward configuration (E01 #105): typed, versioned defaults plus strict validation.
 *
 * Source of truth for the numbers is docs/economy/rules.md (approved V1). Nothing here is read by
 * the app or the database yet and no rollout switch exists. A future admin RPC (E02/E03) must call
 * validateRewardConfig on the server before it stores a new version; privileged writes are
 * intentionally not implemented in this module. Never reprice past receipts: a stored receipt keeps
 * the policy version it was posted under.
 */

export interface RewardConfig {
  /** Policy version stamped on receipts, "fakka-v" + positive integer. */
  readonly version: string
  /** Day buckets use this zone's calendar (contracts.md). Only Africa/Cairo is approved. */
  readonly timezone: 'Africa/Cairo'
  /** Credit for the 1st, 2nd, ... qualifying game of a local day. Games past the end pay 0. */
  readonly gameRewards: readonly number[]
  /** Credit for a rank-one finish. */
  readonly winBonus: number
  /** Rank-one finishes per local day that pay the bonus (independent of the game slots). */
  readonly winBonusDailyLimit: number
  /** One-time credit on a profile's first qualifying settlement. Outside daily limits, never doubled. */
  readonly welcomeBonus: number
  /** Credit for one verified direct rewarded ad. */
  readonly directAdReward: number
  /** Verified ads plus live reservations per local day, shared by direct and double placements. */
  readonly adDailyLimit: number
  /** What a double repeats. Only the match credit plus win bonus is approved. */
  readonly doubleBasis: 'base_plus_win'
}

export type RewardConfigErrorCode =
  | 'not_object'
  | 'missing_key'
  | 'unknown_key'
  | 'not_integer'
  | 'out_of_range'
  | 'bad_length'
  | 'bad_version'
  | 'unsupported_value'
  | 'no_positive_reward'

export interface RewardConfigError {
  readonly path: string
  readonly code: RewardConfigErrorCode
}

export type RewardConfigResult =
  | { readonly ok: true; readonly config: RewardConfig }
  | { readonly ok: false; readonly errors: readonly RewardConfigError[] }

/** Hard ceilings that catch typos (an extra zero) without encoding product policy. */
export const REWARD_LIMITS = {
  maxAmount: 1000,
  maxGameSlots: 10,
  maxDailySlots: 20,
  version: /^fakka-v[1-9][0-9]{0,5}$/,
} as const

const KEYS = [
  'version',
  'timezone',
  'gameRewards',
  'winBonus',
  'winBonusDailyLimit',
  'welcomeBonus',
  'directAdReward',
  'adDailyLimit',
  'doubleBasis',
] as const

/** Approved V1 values, docs/economy/rules.md. Changing one needs a new version and approval. */
export const DEFAULT_REWARD_CONFIG: RewardConfig = Object.freeze({
  version: 'fakka-v1',
  timezone: 'Africa/Cairo',
  gameRewards: Object.freeze([20, 15, 10, 10, 5]),
  winBonus: 10,
  winBonusDailyLimit: 3,
  welcomeBonus: 50,
  directAdReward: 20,
  adDailyLimit: 5,
  doubleBasis: 'base_plus_win',
})

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v)
}

/** Checks an unknown value (for example admin JSON) and returns a frozen copy or every problem found. */
export function validateRewardConfig(input: unknown): RewardConfigResult {
  const errors: RewardConfigError[] = []
  const fail = (path: string, code: RewardConfigErrorCode) => errors.push({ path, code })

  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, errors: [{ path: '', code: 'not_object' }] }
  }
  const o = input as Record<string, unknown>
  for (const k of Object.keys(o)) if (!(KEYS as readonly string[]).includes(k)) fail(k, 'unknown_key')
  for (const k of KEYS) if (!(k in o)) fail(k, 'missing_key')

  const amount = (key: string, min: number, max: number) => {
    if (!(key in o)) return
    const v = o[key]
    if (!isInt(v)) fail(key, 'not_integer')
    else if (v < min || v > max) fail(key, 'out_of_range')
  }

  if ('version' in o && (typeof o.version !== 'string' || !REWARD_LIMITS.version.test(o.version))) fail('version', 'bad_version')
  if ('timezone' in o && o.timezone !== 'Africa/Cairo') fail('timezone', 'unsupported_value')
  if ('doubleBasis' in o && o.doubleBasis !== 'base_plus_win') fail('doubleBasis', 'unsupported_value')

  if ('gameRewards' in o) {
    const g = o.gameRewards
    if (!Array.isArray(g)) fail('gameRewards', 'not_integer')
    else if (g.length < 1 || g.length > REWARD_LIMITS.maxGameSlots) fail('gameRewards', 'bad_length')
    else {
      g.forEach((v, i) => {
        if (!isInt(v)) fail(`gameRewards[${i}]`, 'not_integer')
        else if (v < 0 || v > REWARD_LIMITS.maxAmount) fail(`gameRewards[${i}]`, 'out_of_range')
      })
      if (g.every((v) => isInt(v)) && !g.some((v) => (v as number) > 0)) fail('gameRewards', 'no_positive_reward')
    }
  }
  amount('winBonus', 0, REWARD_LIMITS.maxAmount)
  amount('welcomeBonus', 0, REWARD_LIMITS.maxAmount)
  amount('directAdReward', 0, REWARD_LIMITS.maxAmount)
  amount('winBonusDailyLimit', 0, REWARD_LIMITS.maxDailySlots)
  amount('adDailyLimit', 0, REWARD_LIMITS.maxDailySlots)

  if (errors.length) return { ok: false, errors }
  const g = o.gameRewards as number[]
  const config: RewardConfig = Object.freeze({
    version: o.version as string,
    timezone: 'Africa/Cairo',
    gameRewards: Object.freeze([...g]),
    winBonus: o.winBonus as number,
    winBonusDailyLimit: o.winBonusDailyLimit as number,
    welcomeBonus: o.welcomeBonus as number,
    directAdReward: o.directAdReward as number,
    adDailyLimit: o.adDailyLimit as number,
    doubleBasis: 'base_plus_win',
  })
  return { ok: true, config }
}

/** Most a player can earn from play in one local day (games plus wins, no welcome, no ads). */
export function dailyPlayMaximum(c: RewardConfig): number {
  return c.gameRewards.reduce((a, b) => a + b, 0) + c.winBonus * c.winBonusDailyLimit
}

/** Most a player can earn from ads in one local day if every slot is a direct ad. */
export function dailyDirectAdMaximum(c: RewardConfig): number {
  return c.directAdReward * c.adDailyLimit
}
