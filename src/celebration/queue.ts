import type { CelebrationEvent, RoomSnapshot } from '@/lib/types'
import { getCelebration } from './registry'

/** How long after the server settled a match its celebrations may still start. Matches the server's window. */
export const FRESH_MS = 30_000

/**
 * The celebrations this snapshot asks a phone to play, in the order the server gave. Only a settled, fresh match
 * qualifies, only winners who are still in the room, and only shows this version of the app has. The client never
 * ranks anyone: it plays what the server named.
 */
export function dueCelebrations(snap: Pick<RoomSnapshot, 'room' | 'celebrations' | 'players' | 'server_now'>): CelebrationEvent[] {
  if (snap.room.phase !== 'FINISHED' || !snap.celebrations?.length) return []
  const now = Date.parse(snap.server_now)
  return snap.celebrations.filter(
    (c) => getCelebration(c.sku) && now - Date.parse(c.at) < FRESH_MS && snap.players.some((p) => p.id === c.player_id),
  )
}

/** Events not yet taken by this tab, and the set that remembers them. An event is taken once, however often it arrives. */
export function takeNew(events: readonly CelebrationEvent[], taken: Set<string>, firstSeen: (id: string) => boolean): CelebrationEvent[] {
  const fresh: CelebrationEvent[] = []
  for (const event of events) {
    if (taken.has(event.id)) continue
    taken.add(event.id)
    // The tab's own memory survives a refresh: a reload inside the window must not play it again.
    if (firstSeen(event.id)) fresh.push(event)
  }
  return fresh
}
