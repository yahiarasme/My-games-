import { DEFAULT_REWARD_CONFIG, type RewardConfigErrorCode } from './rewardConfig'

/** A deep, mutable copy of the approved defaults for building fixtures. */
export function cloneDefaults(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(DEFAULT_REWARD_CONFIG)) as Record<string, unknown>
}

function mutated(fn: (c: Record<string, unknown>) => void): unknown {
  const c = cloneDefaults()
  fn(c)
  return c
}

export interface InvalidFixture {
  readonly name: string
  readonly input: unknown
  /** Every [path, code] the validator must report, and nothing else. */
  readonly expect: readonly (readonly [string, RewardConfigErrorCode])[]
}

export const INVALID_FIXTURES: readonly InvalidFixture[] = [
  { name: 'null', input: null, expect: [['', 'not_object']] },
  { name: 'array', input: [], expect: [['', 'not_object']] },
  { name: 'string', input: 'fakka-v1', expect: [['', 'not_object']] },
  { name: 'empty object lists every missing key', input: {}, expect: [
    ['version', 'missing_key'], ['timezone', 'missing_key'], ['gameRewards', 'missing_key'], ['winBonus', 'missing_key'],
    ['winBonusDailyLimit', 'missing_key'], ['welcomeBonus', 'missing_key'], ['directAdReward', 'missing_key'],
    ['adDailyLimit', 'missing_key'], ['doubleBasis', 'missing_key'] ] },
  { name: 'unknown key', input: mutated((c) => { c.bonusMultiplier = 2 }), expect: [['bonusMultiplier', 'unknown_key']] },
  { name: 'missing welcome bonus', input: mutated((c) => { delete c.welcomeBonus }), expect: [['welcomeBonus', 'missing_key']] },
  { name: 'version without prefix', input: mutated((c) => { c.version = '1' }), expect: [['version', 'bad_version']] },
  { name: 'version zero', input: mutated((c) => { c.version = 'fakka-v0' }), expect: [['version', 'bad_version']] },
  { name: 'version not a string', input: mutated((c) => { c.version = 1 }), expect: [['version', 'bad_version']] },
  { name: 'other timezone', input: mutated((c) => { c.timezone = 'UTC' }), expect: [['timezone', 'unsupported_value']] },
  { name: 'unapproved double basis', input: mutated((c) => { c.doubleBasis = 'total' }), expect: [['doubleBasis', 'unsupported_value']] },
  { name: 'fractional win bonus', input: mutated((c) => { c.winBonus = 7.5 }), expect: [['winBonus', 'not_integer']] },
  { name: 'string amount', input: mutated((c) => { c.welcomeBonus = '50' }), expect: [['welcomeBonus', 'not_integer']] },
  { name: 'NaN amount', input: mutated((c) => { c.directAdReward = Number.NaN }), expect: [['directAdReward', 'not_integer']] },
  { name: 'negative win bonus', input: mutated((c) => { c.winBonus = -10 }), expect: [['winBonus', 'out_of_range']] },
  { name: 'welcome typo with an extra zero', input: mutated((c) => { c.welcomeBonus = 5000 }), expect: [['welcomeBonus', 'out_of_range']] },
  { name: 'negative ad limit', input: mutated((c) => { c.adDailyLimit = -1 }), expect: [['adDailyLimit', 'out_of_range']] },
  { name: 'ad limit above ceiling', input: mutated((c) => { c.adDailyLimit = 21 }), expect: [['adDailyLimit', 'out_of_range']] },
  { name: 'win limit above ceiling', input: mutated((c) => { c.winBonusDailyLimit = 99 }), expect: [['winBonusDailyLimit', 'out_of_range']] },
  { name: 'game rewards not an array', input: mutated((c) => { c.gameRewards = 20 }), expect: [['gameRewards', 'not_integer']] },
  { name: 'empty game rewards', input: mutated((c) => { c.gameRewards = [] }), expect: [['gameRewards', 'bad_length']] },
  { name: 'too many game slots', input: mutated((c) => { c.gameRewards = Array(11).fill(5) }), expect: [['gameRewards', 'bad_length']] },
  { name: 'fractional slot', input: mutated((c) => { c.gameRewards = [20, 15.5, 10, 10, 5] }), expect: [['gameRewards[1]', 'not_integer']] },
  { name: 'negative slot', input: mutated((c) => { c.gameRewards = [20, 15, -10, 10, 5] }), expect: [['gameRewards[2]', 'out_of_range']] },
  { name: 'all slots zero', input: mutated((c) => { c.gameRewards = [0, 0, 0] }), expect: [['gameRewards', 'no_positive_reward']] },
  { name: 'several problems are all reported', input: mutated((c) => { c.winBonus = -1; c.adDailyLimit = 1.5; c.timezone = 'Europe/Paris' }),
    expect: [['timezone', 'unsupported_value'], ['winBonus', 'out_of_range'], ['adDailyLimit', 'not_integer']] },
]
