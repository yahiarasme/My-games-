import { beforeEach, expect, it, vi } from 'vitest'
import { ApiError, errorMessage } from '@/lib/errors'
import type { ReactionKind } from '@/lib/types'
import type { StickerSlot, StickerSnapshot } from './stickers'

vi.mock('@/lib/supabase', () => ({
  ensureSession: async () => {},
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-a' } } }, error: null }),
      onAuthStateChange: () => {},
    },
  },
}))
const api = vi.hoisted(() => ({ stickers: vi.fn(), replaceSticker: vi.fn(), reactToAnswer: vi.fn() }))
vi.mock('@/lib/api', () => ({ api }))

const wearing = (...kinds: ReactionKind[]) => ({
  slots: 3, owned: [], available: [],
  equipped: kinds.map((kind, i) => ({ slot: (i + 1) as StickerSlot, kind, free: true, sku: null, name: kind })),
}) as unknown as StickerSnapshot

async function boot() {
  vi.resetModules()
  const store = await import('./stickerStore')
  api.stickers.mockResolvedValueOnce(wearing('pro', 'laugh', 'doubt'))
  await store.loadStickers()
  return { ...store, worn: () => store.equippedKinds(store.getStickers()) }
}
beforeEach(() => { for (const f of Object.values(api)) f.mockReset() })

it.each(['sticker_not_equipped', 'not_owned'])('re-reads the worn stickers before reporting %s', async code => {
  const s = await boot()
  api.reactToAnswer.mockRejectedValue(new ApiError(code))
  api.stickers.mockResolvedValueOnce(wearing('chicken', 'laugh', 'doubt'))
  await expect(s.sendReaction('r', 't', 'pro')).rejects.toMatchObject({ code })
  expect(s.worn()).toEqual(['chicken', 'laugh', 'doubt'])
})

it('falls back to the free three when the shop closed meanwhile, and keeps the original error', async () => {
  const s = await boot()
  api.reactToAnswer.mockRejectedValue(new ApiError('sticker_not_equipped'))
  api.stickers.mockRejectedValueOnce(new ApiError('shop_disabled'))
  await expect(s.sendReaction('r', 't', 'pro')).rejects.toMatchObject({ code: 'sticker_not_equipped' })
  expect(s.getStickers().status).toBe('disabled')
  expect(s.worn()).toEqual(['pro', 'laugh', 'doubt'])
})

it('reads nothing on success, on removal or on other errors', async () => {
  const s = await boot()
  await s.sendReaction('r', 't', 'pro')
  await s.sendReaction('r', 't', null)
  api.reactToAnswer.mockRejectedValue(new ApiError('invalid_phase'))
  await expect(s.sendReaction('r', 't', 'pro')).rejects.toMatchObject({ code: 'invalid_phase' })
  expect(api.stickers).toHaveBeenCalledTimes(1)
  expect(api.reactToAnswer).toHaveBeenNthCalledWith(2, 'r', 't', null)
})

it('has its own Arabic message', () => {
  expect(errorMessage(new ApiError('sticker_not_equipped'))).toContain('مش من التلاتة اللي لابسهم')
  expect(errorMessage(new Error('sticker_not_equipped'))).toContain('مش من التلاتة اللي لابسهم')
})
