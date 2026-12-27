import { describe, expect, it } from 'vitest'
import { FRAMES } from './frames'
import { REACTIONS } from './reactions'
import { TITLES } from './titles'
import { addFakka, equip, missingFakka, purchase, unequip, unequipTitle, type ShopState } from './shopState'

const start: ShopState = { balance: 100, owned: [], equipped: null, title: null }
const [tea, , , , sun] = FRAMES

describe('premium reactions', () => {
  it('cost 100 and are owned, not worn', () => {
    expect(REACTIONS.map(r => r.price)).toEqual([100, 100, 100, 100, 100, 100])
    const r = purchase(start, REACTIONS[0].sku)
    expect(r).toMatchObject({ ok: true, state: { balance: 0, owned: [REACTIONS[0].sku], equipped: null, title: null } })
    expect(purchase({ ...start, balance: 99 }, REACTIONS[1].sku)).toEqual({ ok: false, reason: 'insufficient_balance', missing: 1 })
  })
})

describe('shop state', () => {
  it('shows the exact deficit', () => {
    expect(missingFakka(70, 75)).toBe(5)
    expect(missingFakka(75, 75)).toBe(0)
    expect(missingFakka(500, 75)).toBe(0)
  })

  it('deducts the price and records ownership', () => {
    const r = purchase(start, tea.id)
    expect(r).toMatchObject({ ok: true, state: { balance: 25, owned: [tea.id], equipped: null } })
  })

  it('allows buying at exactly the price and ends at zero', () => {
    const r = purchase({ ...start, balance: 75 }, tea.id)
    expect(r.ok && r.state.balance).toBe(0)
  })

  it('never goes negative and reports what is missing', () => {
    expect(purchase({ ...start, balance: 70 }, tea.id)).toEqual({ ok: false, reason: 'insufficient_balance', missing: 5 })
    expect(purchase({ ...start, balance: 199 }, sun.id)).toMatchObject({ ok: false, missing: 1 })
  })

  it('prevents duplicate purchases', () => {
    const bought = purchase(start, tea.id)
    if (!bought.ok) throw new Error('setup')
    expect(purchase(bought.state, tea.id)).toEqual({ ok: false, reason: 'already_owned' })
  })

  it('rejects unknown items and equipping unowned items', () => {
    expect(purchase(start, 'nope')).toMatchObject({ ok: false, reason: 'unknown_item' })
    expect(equip(start, tea.id)).toEqual({ ok: false, reason: 'not_owned' })
  })

  it('equips, switches and unequips while keeping ownership', () => {
    let s: ShopState = { balance: 300, owned: [tea.id, FRAMES[1].id], equipped: null, title: null }
    const a = equip(s, tea.id); if (!a.ok) throw new Error('equip')
    const b = equip(a.state, FRAMES[1].id); if (!b.ok) throw new Error('switch')
    expect(b.state.equipped).toBe(FRAMES[1].id)
    s = unequip(b.state)
    expect(s.equipped).toBeNull()
    expect(s.owned).toHaveLength(2)
  })

  it('adds earnings without allowing negative amounts', () => {
    expect(addFakka(start, 5).balance).toBe(105)
    expect(addFakka(start, -50).balance).toBe(100)
  })

  it('sells titles at 50 and wears one next to a frame', () => {
    const prince = TITLES[2]
    const bought = purchase({ ...start, balance: 125 }, prince.id)
    if (!bought.ok) throw new Error('buy title')
    expect(bought.state.balance).toBe(75)
    const f = purchase(bought.state, tea.id); if (!f.ok) throw new Error('buy frame')
    const a = equip(f.state, tea.id); if (!a.ok) throw new Error('frame')
    const b = equip(a.state, prince.id); if (!b.ok) throw new Error('title')
    expect(b.state).toMatchObject({ equipped: tea.id, title: prince.id })
    expect(unequipTitle(b.state)).toMatchObject({ equipped: tea.id, title: null })
    expect(unequip(b.state)).toMatchObject({ equipped: null, title: prince.id })
    expect(equip(start, prince.id)).toEqual({ ok: false, reason: 'not_owned' })
  })
})
