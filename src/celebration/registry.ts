import { ibnBalad } from './ibn-balad'
import { king } from './king'
import { knockout } from './knockout'
import { noPlayers } from './no-players'
import { oneHand } from './one-hand'
import { suiii } from './suiii'
import type { CelebrationDef } from './types'

/** To add a celebration: a folder with its definition, one line here, and its catalog row. */
export const CELEBRATIONS: readonly CelebrationDef[] = [noPlayers, suiii, king, oneHand, ibnBalad, knockout]

const bySku = new Map(CELEBRATIONS.map((c) => [c.sku, c]))

/** Undefined for none and for one that this version of the app does not know yet. */
export const getCelebration = (sku: string | null | undefined) => (sku ? bySku.get(sku) : undefined)

/** By prefix, so a celebration newer than this tab is never mistaken for a frame. */
export const isCelebrationId = (sku: string | null | undefined): sku is string => !!sku?.startsWith('celebration-')
