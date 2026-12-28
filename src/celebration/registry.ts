import { king } from './king'
import { noPlayers } from './no-players'
import { suiii } from './suiii'
import type { CelebrationDef } from './types'

/** To add a celebration: a folder with its definition, one line here, and its catalog row. */
export const CELEBRATIONS: readonly CelebrationDef[] = [noPlayers, suiii, king]

const bySku = new Map(CELEBRATIONS.map((c) => [c.sku, c]))

/** Undefined for none and for one that this version of the app does not know yet. */
export const getCelebration = (sku: string | null | undefined) => (sku ? bySku.get(sku) : undefined)

/** By prefix, so a celebration newer than this tab is never mistaken for a frame. */
export const isCelebrationId = (sku: string | null | undefined): sku is string => !!sku?.startsWith('celebration-')
