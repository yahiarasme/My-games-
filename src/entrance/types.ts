import type { ComponentType, RefObject } from 'react'
import type { PlayerView } from '@/lib/types'

export type Entrant = Pick<PlayerView, 'id' | 'avatar' | 'display_name' | 'frame' | 'title'>

export interface EntranceProps {
  player: Entrant
  sound: boolean
  done: () => void
  /** Played on request, over the shop or a profile. */
  preview?: boolean
  /** Where the avatar ends its trip in a preview. In the lobby it is the player's own row. */
  landing?: RefObject<HTMLElement | null>
}

/** Everything the app may know about an entrance. Artwork, timeline and exit stay behind `load`. */
export interface EntranceDef {
  sku: string
  /** One sentence for the shop card and the item sheet. The name and the price come from the server. */
  note: string
  /** Label of the lobby badge. */
  badge: string
  /** Confirmation after equipping it. */
  active: string
  /** Full length in ms. The runner ends the show here, and the host's opening waits for it. */
  duration: number
  /** File in public/sounds. */
  sound: string
  load: () => Promise<{ default: ComponentType<EntranceProps> }>
  Thumb: ComponentType<{ size?: number }>
  Badge: ComponentType
  /** Classes of the round badge behind `Badge`. */
  badgeClass: string
}
