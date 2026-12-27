import { describe, expect, it } from 'vitest'
import {
  DEFAULT_REWARD_CONFIG,
  dailyDirectAdMaximum,
  dailyPlayMaximum,
  validateRewardConfig,
} from './rewardConfig'
import { INVALID_FIXTURES, cloneDefaults } from './rewardConfig.fixtures'

describe('approved V1 defaults (docs/economy/rules.md)', () => {
  it('match the approved values exactly', () => {
    expect(DEFAULT_REWARD_CONFIG).toEqual({
      version: 'fakka-v1',
      timezone: 'Africa/Cairo',
      gameRewards: [20, 15, 10, 10, 5],
      winBonus: 10,
      winBonusDailyLimit: 3,
      welcomeBonus: 50,
      directAdReward: 20,
      adDailyLimit: 5,
      doubleBasis: 'base_plus_win',
    })
  })

  it('give the approved daily maxima: play 90, five direct ads add 100', () => {
    expect(dailyPlayMaximum(DEFAULT_REWARD_CONFIG)).toBe(90)
    expect(dailyDirectAdMaximum(DEFAULT_REWARD_CONFIG)).toBe(100)
  })

  it('are frozen, so code cannot change an approved value at runtime', () => {
    expect(Object.isFrozen(DEFAULT_REWARD_CONFIG)).toBe(true)
    expect(Object.isFrozen(DEFAULT_REWARD_CONFIG.gameRewards)).toBe(true)
    expect(() => {
      ;(DEFAULT_REWARD_CONFIG.gameRewards as number[])[0] = 99
    }).toThrow()
    expect(DEFAULT_REWARD_CONFIG.gameRewards[0]).toBe(20)
  })

  it('pass validation unchanged', () => {
    const r = validateRewardConfig(cloneDefaults())
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.config).toEqual(DEFAULT_REWARD_CONFIG)
  })
})

describe('validateRewardConfig success cases', () => {
  it('accepts a new version with different amounts and returns a frozen copy', () => {
    const input = { ...cloneDefaults(), version: 'fakka-v2', welcomeBonus: 40, gameRewards: [25, 20, 10] }
    const r = validateRewardConfig(input)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.config.version).toBe('fakka-v2')
    expect(dailyPlayMaximum(r.config)).toBe(55 + 30)
    expect(Object.isFrozen(r.config)).toBe(true)
    expect(Object.isFrozen(r.config.gameRewards)).toBe(true)
    // the caller's object is copied, so later mutation cannot change a validated config
    ;(input.gameRewards as number[])[0] = 999
    expect(r.config.gameRewards[0]).toBe(25)
  })

  it('accepts zero limits and a zero win bonus (features may be switched off by value)', () => {
    const input = { ...cloneDefaults(), winBonus: 0, winBonusDailyLimit: 0, adDailyLimit: 0, welcomeBonus: 0 }
    expect(validateRewardConfig(input).ok).toBe(true)
  })

  it('accepts a single-slot schedule and the boundary amounts', () => {
    expect(validateRewardConfig({ ...cloneDefaults(), gameRewards: [1000] }).ok).toBe(true)
    expect(validateRewardConfig({ ...cloneDefaults(), adDailyLimit: 20, winBonusDailyLimit: 20 }).ok).toBe(true)
  })
})

describe('validateRewardConfig invalid-value fixtures', () => {
  it.each(INVALID_FIXTURES.map((f) => [f.name, f] as const))('rejects: %s', (_name, f) => {
    const r = validateRewardConfig(f.input)
    expect(r.ok).toBe(false)
    if (r.ok) return
    const got = r.errors.map((e) => [e.path, e.code]).sort()
    const want = f.expect.map((e) => [...e]).sort()
    expect(got).toEqual(want)
  })

  it('has a fixture for every error code', () => {
    const seen = new Set(INVALID_FIXTURES.flatMap((f) => f.expect.map((e) => e[1])))
    expect([...seen].sort()).toEqual(
      ['bad_length', 'bad_version', 'missing_key', 'no_positive_reward', 'not_integer', 'not_object', 'out_of_range', 'unknown_key', 'unsupported_value'])
  })

  it('never returns a config when anything is wrong', () => {
    for (const f of INVALID_FIXTURES) expect(validateRewardConfig(f.input)).not.toHaveProperty('config')
  })
})
