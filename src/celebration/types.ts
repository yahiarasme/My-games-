import type { ComponentType } from 'react'

/** Someone else on the podium, measured from the winner's own origin. */
export interface Rival {
  /** The avatar. */
  node: HTMLElement
  x: number
  /** Just above everything of theirs, where a word can go. */
  top: number
}

/**
 * Where a celebration happens: the winner's own place on the podium. Units are screen pixels and the origin is the
 * middle of the top edge of the winner's step, so y grows downward and everything above the step is negative.
 */
export interface Spot {
  /** The winner's column. Its parts, and the scene's, are found by `data-k`. */
  column: HTMLElement
  /** The avatars of the other places, in reading order: right to left. */
  others: Rival[]
  /** The middle of the avatar at rest. */
  headY: number
  /** How far the name has to travel to sit on the face of the step. */
  nameDrop: number
  /** Two free places for lettering, first word first: above the heads of the others, never above the winner's. */
  words: readonly [{ x: number; y: number }, { x: number; y: number }]
}

/** Paints one moment, in seconds from the start. */
export type Draw = (t: number) => void

/** The drawn part of a celebration, loaded when it is needed. */
export interface Scene {
  /** Drawn behind the winner's avatar. */
  Back: ComponentType
  /** Drawn in front of it. */
  Front: ComponentType
  animate: (spot: Spot) => Draw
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
  /** Full length in ms. */
  duration: number
  /** public/sounds file */
  sound: string
  /** Seconds into the show of the one frame that stands in for it when the viewer asks for less motion. */
  still: number
  load: () => Promise<Scene>
  Thumb: ComponentType<{ size?: number }>
}
