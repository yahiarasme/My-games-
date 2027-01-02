import { beforeEach, describe, expect, it, vi } from 'vitest'
import { noteCode, peopleLabel, readDraft, saveDraft } from './treats'

describe('support', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) })
  })
  it('counts people in Arabic', () => {
    expect([1, 2, 3, 12].map(peopleLabel)).toEqual(['واحد عزم', 'اتنين عزموا', '٣ عزموا', '١٢ واحد عزموا'])
  })
  it('makes a short note code', () => expect(noteCode('7f3a1111-0000')).toBe('7F3A'))
  it('keeps the draft and drops a broken one', () => {
    saveDraft({ id: 'abcd', treat: 'tea' })
    expect(readDraft()).toEqual({ id: 'abcd', treat: 'tea' })
    localStorage.setItem('qeshta-support-draft', '{"id":"x","treat":"foul"}')
    expect(readDraft()).toBeNull()
    saveDraft(null)
    expect(readDraft()).toBeNull()
  })
})
