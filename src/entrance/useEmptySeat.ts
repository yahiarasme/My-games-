import { useLayoutEffect } from 'react'
import type { EntranceProps } from './types'

/** The player cannot be in the room already: their own picture waits until the scene delivers it. */
export function useEmptySeat({ player, preview, landing }: EntranceProps, home: number) {
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const seat = preview ? landing?.current : document.getElementById('ride-to-' + player.id)
    // No fill: if anything interrupts the show, the picture is simply back.
    const empty = seat?.animate({ opacity: [0, 0] }, home * 1000)
    return () => empty?.cancel()
  }, [player.id, preview, landing, home])
}
