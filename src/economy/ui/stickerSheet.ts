import { useSyncExternalStore } from 'react'
import type { ReactionKind } from '@/lib/types'
import type { StickerSlot } from '@/economy/stickers'

/** What the replacement sheet is for: put this sticker somewhere, or change what sits in this slot. */
export type StickerTarget = { kind: ReactionKind } | { slot: StickerSlot }
let target: StickerTarget | null = null
const listeners = new Set<() => void>()
export const openStickerSheet = (t: StickerTarget) => { target = t; listeners.forEach(l => l()) }
export const closeStickerSheet = () => { target = null; listeners.forEach(l => l()) }
export const useStickerTarget = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => target)

/** Lets مقتنياتي send the player straight to a tab of الكشك. Read once when the shop opens. */
let wantedTab: 'frame' | 'title' | 'reaction' | null = null
export const wantShopTab = (t: 'frame' | 'title' | 'reaction') => { wantedTab = t }
export const takeShopTab = () => { const t = wantedTab; wantedTab = null; return t }
