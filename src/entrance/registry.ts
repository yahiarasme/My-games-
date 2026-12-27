import { biker } from './biker'
import { silent } from './silent'
import { superstar } from './superstar'
import { tuktuk } from './tuktuk'
import type { EntranceDef } from './types'
import { zaffa } from './zaffa'

/** To add an entrance: a folder with its definition, one line here, and its catalog row. */
export const ENTRANCES: readonly EntranceDef[] = [tuktuk, zaffa, silent, superstar, biker]

const bySku = new Map(ENTRANCES.map((e) => [e.sku, e]))

/** Undefined for no entrance and for one that this version of the app does not know yet. */
export const getEntrance = (sku: string | null | undefined) => (sku ? bySku.get(sku) : undefined)

/** By prefix, so an entrance newer than this tab is never mistaken for a frame. */
export const isEntranceId = (sku: string | null | undefined): sku is string => !!sku?.startsWith('entrance-')

// Time for the cue to reach the other phones before the first question replaces the lobby.
const SPREAD_MS = 650
export const openingMs = (sku: string | null | undefined) => {
  const entrance = getEntrance(sku)
  return entrance ? entrance.duration + SPREAD_MS : 0
}
