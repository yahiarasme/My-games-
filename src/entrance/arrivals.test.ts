import { expect, it } from 'vitest'
import { arrivals, opening } from './arrivals'
import { getEntrance, isEntranceId, openingMs, ENTRANCES } from './registry'
import type { RoomSnapshot } from '@/lib/types'

const TUKTUK = 'entrance-tuktuk'
const ZAFFA = 'entrance-zaffa'
const SILENT = 'entrance-silent'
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

it('queues different entrances together, and ignores one this version does not know', () => {
  const mixed = {
    ...snap,
    players: [me, { id: 'z', entrance: ZAFFA }, { id: 's', entrance: SILENT }, { id: 'new', entrance: 'entrance-from-the-future' }],
  } as RoomSnapshot
  expect(arrivals(mixed, new Set()).map((p) => p.entrance)).toEqual([TUKTUK, ZAFFA, SILENT])
})

it('opens the game with whichever entrance the host wears', () => {
  for (const sku of [TUKTUK, ZAFFA, SILENT, 'entrance-from-the-future']) {
    const lobby = {
      ...snap,
      room: { ...snap.room, host_player_id: 'local', host_intro_at: '2026-12-27T12:00:00Z' },
      players: [{ ...me, lobby_entrance: sku }],
      server_now: '2026-12-27T12:00:01Z',
    } as RoomSnapshot
    expect(opening(lobby, new Set(['local']))?.lobby_entrance).toBe(getEntrance(sku)?.sku)
  }
})

it('gives every entrance its own identity and the host its own waiting time', () => {
  for (const key of ['sku', 'note', 'badge', 'active', 'sound', 'load', 'Thumb', 'Badge'] as const)
    expect(new Set(ENTRANCES.map((e) => e[key])).size).toBe(ENTRANCES.length)
  // The tuk-tuk keeps the 5.8 s it shipped with.
  expect([TUKTUK, ZAFFA, SILENT].map(openingMs)).toEqual([5800, 6150, 5650])
  expect([null, undefined, 'frame-tea', 'entrance-from-the-future'].map(openingMs)).toEqual([0, 0, 0, 0])
  expect(['entrance-from-the-future', 'frame-tea', null].map(isEntranceId)).toEqual([true, false, false])
})
