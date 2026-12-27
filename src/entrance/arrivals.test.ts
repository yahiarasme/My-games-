import { expect, it } from 'vitest'
import { arrivals, TUKTUK } from './arrivals'
import type { RoomSnapshot } from '@/lib/types'

const me = { id: 'local', entrance: TUKTUK }
const friend = { id: 'friend', entrance: TUKTUK }
const snap = {
  room: { id: 'room' },
  me: { player_id: me.id },
  players: [me, friend, { id: 'free' }],
} as RoomSnapshot

it('only plays my own fresh arrival on first snapshot', () => {
  expect(arrivals(snap)).toEqual([])
  expect(arrivals(snap, undefined, { room_id: 'room', player_id: me.id, code: 'ABCDEF' })).toEqual([me])
  expect(arrivals(snap, undefined, { room_id: 'other', player_id: me.id, code: 'ABCDEF' })).toEqual([])
})

it('preserves simultaneous join order and ignores repeated snapshots or cosmetic changes', () => {
  expect(arrivals(snap, new Set())).toEqual([me, friend])
  expect(arrivals(snap, new Set([me.id]))).toEqual([friend])
  expect(arrivals(snap, new Set([me.id, friend.id]))).toEqual([])
})
