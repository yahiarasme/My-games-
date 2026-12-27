import { expect, it } from 'vitest'
import { arrivals, opening, TUKTUK } from './arrivals'
import type { RoomSnapshot } from '@/lib/types'

const me = { display_name: 'يحيى', avatar: 'cat', score: 0, role: 'host' as const, id: 'local', entrance: TUKTUK }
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

it('reserves the host for the opening and never replays on a reload', () => {
  const host = { ...me, lobby_entrance: TUKTUK }
  const lobby = {
    ...snap,
    room: { ...snap.room, host_player_id: host.id, host_intro_at: '2026-12-27T12:00:00Z' },
    players: [host],
    server_now: '2026-12-27T12:00:01Z',
  }
  const previous = new Set([host.id])
  expect(arrivals(lobby, undefined, { room_id: 'room', player_id: me.id, code: 'ABCDEF' })).toEqual([])
  expect(opening(lobby)).toBeUndefined()
  expect(opening(lobby, previous)).toEqual(host)
  expect(opening({ ...lobby, server_now: '2026-12-27T12:00:05Z' }, previous)).toBeUndefined()
  expect(opening({ ...lobby, players: [me] }, previous)).toBeUndefined()
})
