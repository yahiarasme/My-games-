import type { ComponentType, RefObject } from 'react'
import type { Entrant } from '@/entrance/types'

export type Winner = Entrant

export interface CelebrationProps {
  player: Winner
  sound: boolean
  /** The show is over, or the viewer skipped it. Called once. */
  done: () => void
  /** Played on request in the shop or the inventory, never for a real match. */
  preview?: boolean
  /** Where the avatar ends its trip in a preview. In a match it is the winner's place on the podium. */
  landing?: RefObject<HTMLElement | null>
  /** The moment the scene starts to give way to the results. The screen behind it starts its own reveal here. */
  reveal?: () => void
}

/** Everything the app may know about a celebration before it is played. Artwork, timeline and sound stay behind `load`. */
export interface CelebrationDef {
  sku: string
  /** Arabic name. The shop shows the server's name; this one is for places that have no catalog. */
  name: string
  /** One sentence for the shop card and the item sheet. */
  note: string
  /** Confirmation after wearing it. */
  active: string
  /** Full length in ms. The runner ends the show here: a purchased show is never shortened. */
  duration: number
  /** Second, from the start, at which the results begin to show through. */
  reveal: number
  /** Files in public/sounds. */
  sounds: readonly string[]
  /** Seconds into the show of the one frame that stands in for it when the viewer asks for less motion. */
  still: number
  load: () => Promise<{ default: ComponentType<CelebrationProps> }>
  Thumb: ComponentType<{ size?: number }>
}
