import { beforeEach, describe, expect, it, vi } from 'vitest'
import { instapayLink, peopleLabel, readDraft, saveDraft } from './treats'

describe('support', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) })
  })
  it('counts people in Arabic', () => {
    expect([1, 2, 3, 12].map(peopleLabel)).toEqual(['واحد عزم', 'اتنين عزموا', '٣ عزموا', '١٢ واحد عزموا'])
  })
  it('finds the InstaPay link in the shared text, and only that', () => {
    expect(instapayLink('https://ipn.eg/S/some.one/instapay/2DcFGv\nClick the link to send money to\nsome.one@instapay')).toBe('https://ipn.eg/S/some.one/instapay/2DcFGv')
    for (const bad of [undefined, '', 'someone@instapay', 'http://ipn.eg/S/a/instapay/1', 'https://ipn.eg.evil.com/S/a/instapay/1', 'javascript:alert(1)']) expect(instapayLink(bad)).toBeNull()
  })
  it('keeps the draft and drops a broken one', () => {
    saveDraft({ id: 'abcd', treat: 'tea' })
    expect(readDraft()).toEqual({ id: 'abcd', treat: 'tea' })
    localStorage.setItem('qeshta-support-draft', '{"id":"x","treat":"foul"}')
    expect(readDraft()).toBeNull()
    saveDraft(null)
    expect(readDraft()).toBeNull()
  })
})
