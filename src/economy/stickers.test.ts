import { describe, expect, it } from 'vitest'
import { FREE_STICKERS, canEquip, equippedKinds, replaceRequest, type StickerSnapshot } from './stickers'

const free = FREE_STICKERS.map(f => ({ ...f, free: true, sku: null }))
const snap: StickerSnapshot = {
  slots: 3,
  equipped: [free[0], free[1], free[2]],
  owned: [
    ...free.map((f, i) => ({ kind: f.kind, sku: null, name: f.name, free: true, active: true, equipped_slot: (i + 1) as 1 | 2 | 3 })),
    { kind: 'chicken', sku: 'reaction-chicken', name: 'يا نهار أبيض', free: false, active: false, equipped_slot: null },
  ],
  available: [],
}

describe('sticker equipment rules', () => {
  it('defaults are pro, laugh, doubt in slots 1 to 3', () => {
    expect(FREE_STICKERS.map(f => [f.slot, f.kind])).toEqual([[1, 'pro'], [2, 'laugh'], [3, 'doubt']])
  })
  it('allows an owned sticker, even one off sale', () => {
    expect(canEquip(snap, 2, 'chicken')).toEqual({ ok: true })
  })
  it('rejects an unowned sticker', () => {
    expect(canEquip(snap, 2, 'donkey')).toEqual({ ok: false, reason: 'not_owned' })
  })
  it('rejects a sticker already worn in another slot, but not the same slot', () => {
    expect(canEquip(snap, 1, 'doubt')).toEqual({ ok: false, reason: 'duplicate_sticker' })
    expect(canEquip(snap, 3, 'doubt')).toEqual({ ok: true })
  })
  it('sends the kind the player saw as `expected`', () => {
    expect(replaceRequest(snap, 2, 'chicken')).toEqual({ slot: 2, kind: 'chicken', expected: 'laugh' })
  })
})


describe('picker contents', () => {
  it('is the free three until the server has answered', () => {
    expect(equippedKinds({ status: 'loading', equipped: [] })).toEqual(['pro', 'laugh', 'doubt'])
  })
  it('is the three worn stickers in slot order once ready', () => {
    expect(equippedKinds({ status: 'ready', equipped: snap.equipped.map((e, i) => (i === 1 ? { ...e, kind: 'chicken' as const } : e)) }))
      .toEqual(['pro', 'chicken', 'doubt'])
  })
})
