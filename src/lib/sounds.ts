import { roundRanking } from './ranking'
import type { AnswerReaction, RoomSnapshot } from './types'

export const clips = ['question', 'countdown', 'heartbeat', 'time-up', 'rank-up', 'rank-down', 'decider', 'winner',
  'reaction-pro', 'reaction-laugh', 'reaction-doubt',
  'reaction-chicken', 'reaction-donkey', 'reaction-croc', 'reaction-cat', 'reaction-frog', 'reaction-rooster'] as const
export type Cue = typeof clips[number]

/** An answer other players can react to: a live answer while waiting, or a row of the reveal. */
export interface ReactionRow { player_id: string; reactions?: AnswerReaction[] }

/** Coalesce a snapshot into one sound, preferring the local player's new choice. */
export function reactionCue(before: ReactionRow[], after: ReactionRow[]): Cue | undefined {
  // Every board holds at least one answer, so an empty one is not a baseline.
  if (!before.length) return
  const previous = new Map(before.map(row => [row.player_id, row]))
  let cue: Cue | undefined
  for (const row of after) {
    // An answer missing from the baseline arrived since, so its reactions are new too.
    const old = previous.get(row.player_id)
    for (const reaction of row.reactions ?? []) {
      const prior = old?.reactions?.find(r => r.kind === reaction.kind)
      if (reaction.mine && !prior?.mine) return `reaction-${reaction.kind}`
      if (reaction.total > (prior?.total ?? 0)) cue ??= `reaction-${reaction.kind}`
    }
  }
  return cue
}

/** The answers whose reactions this player may hear now: live ones once they submitted, then the reveal until the scores. */
export function reactionBoard({ room, round }: RoomSnapshot): ReactionRow[] | undefined {
  if (!round) return
  if (room.phase === 'ANSWERING') return round.my_submission ? round.live_answers : undefined
  if (room.phase === 'REVEAL' && !round.showing_scores) return round.reveal?.results
}

/**
 * Follows one room and names the sound of each new reaction once. The baseline belongs to the round, not to the phase, so
 * ANSWERING to REVEAL repeats nothing. It is dropped while nothing can be heard (muted, offline, hidden).
 */
export class ReactionListener {
  private round?: string
  private board?: ReactionRow[]
  private last?: RoomSnapshot
  private wasVisible = true
  private stale?: RoomSnapshot

  next(snap: RoomSnapshot, { audible, visible }: { audible: boolean; visible: boolean }): Cue | undefined {
    // Snapshots stop while the page is hidden. The one on screen at the return is old: wait for a fresh one,
    // or everything sent in the meantime would sound as if it had just arrived.
    if (visible && !this.wasVisible) this.stale = this.last
    this.wasVisible = visible
    this.last = snap
    const { board: before, round: previous } = this
    this.round = `${snap.room.id}:${snap.room.session_number}:${snap.round?.id}`
    this.board = audible && visible && snap !== this.stale ? reactionBoard(snap) : undefined
    if (!before || !this.board || previous !== this.round) return
    return reactionCue(before, this.board)
  }
}

/** Only transitions can announce a screen. Snapshot refreshes never replay it. */
export function screenCue(snap: RoomSnapshot): Cue | undefined {
  const { room, round, wager } = snap
  switch (room.phase) {
    case 'ANSWERING': return round ? 'question' : undefined
    case 'REVEAL': {
      if (!round?.showing_scores || !round.reveal) return
      const gains = Object.fromEntries(round.reveal.results.map(r => [r.player_id, r.points]))
      const move = roundRanking(snap.players, gains).moves.get(snap.me.player_id) ?? 0
      return move > 0 ? 'rank-up' : move < 0 ? 'rank-down' : undefined
    }
    case 'WAGER': return wager?.stage === 'vote' ? 'decider' : undefined
    case 'FINISHED': return 'winner'
  }
}

export function soundPreference(host: boolean) {
  const key = host ? 'eshta:sound:host' : 'eshta:sound:guest'
  let enabled = host
  try {
    const saved = localStorage.getItem(key)
    if (saved !== null) enabled = saved === 'on'
  } catch { /* Private browsing may disable storage. */ }
  return { key, enabled }
}

/** One room, one audio channel. Never queue missed cues behind a download or permission prompt. */
export class RoomAudio {
  private context?: AudioContext
  private source?: AudioBufferSourceNode
  private buffers = new Map<Cue, AudioBuffer>()
  private loading = new Set<Cue>()
  private current?: Cue

  unlock = () => {
    if (document.hidden || !window.AudioContext) return
    try {
      const ctx = this.context ??= new AudioContext()
      if (ctx.state !== 'running') void ctx.resume().catch(() => {})
      for (const cue of clips) {
        if (this.buffers.has(cue) || this.loading.has(cue)) continue
        this.loading.add(cue)
        void fetch(`${import.meta.env.BASE_URL}sounds/${cue}.mp3`)
          .then(r => {
            if (!r.ok) throw new Error('audio unavailable')
            return r.arrayBuffer()
          })
          .then(data => ctx.decodeAudioData(data))
          .then(buffer => { if (ctx === this.context) this.buffers.set(cue, buffer) })
          .catch(() => {}) // A later gesture can retry a failed download.
          .finally(() => this.loading.delete(cue))
      }
    } catch { /* The game remains playable without Web Audio. */ }
  }

  clue() {
    const ctx = this.context
    if (!ctx || ctx.state !== 'running' || document.hidden) return
    const tone = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = ctx.currentTime
    tone.frequency.setValueAtTime(460, t)
    tone.frequency.exponentialRampToValueAtTime(760, t + .07)
    gain.gain.setValueAtTime(.035, t)
    gain.gain.exponentialRampToValueAtTime(.0001, t + .12)
    tone.connect(gain).connect(ctx.destination)
    tone.start(t)
    tone.stop(t + .13)
  }

  play(cue: Cue, offset = 0) {
    const buffer = this.buffers.get(cue)
    const ctx = this.context
    if (!buffer || ctx?.state !== 'running' || document.hidden || offset >= buffer.duration) return
    this.stop()
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.onended = () => { if (this.source === source) this.source = undefined }
    this.source = source
    this.current = cue
    source.start(0, offset)
  }

  /** A reaction never cuts off the last seconds of a question. It is dropped, not queued. */
  react(cue: Cue) {
    if (this.source && (this.current === 'countdown' || this.current === 'heartbeat' || this.current === 'time-up')) return
    this.play(cue)
  }

  /** `keepEnding` lets the deadline sound or a reaction finish while the answers are revealed. */
  stop(keepEnding = false) {
    if (keepEnding && (this.current === 'time-up' || this.current?.startsWith('reaction-'))) return
    this.source?.stop()
    this.source = undefined
  }

  /** Lets go of the clip that is playing over a quarter of a second, for a sound that takes over from it. */
  fade() {
    const { source, context: ctx } = this
    if (!source || !ctx) return
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(1, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25)
    source.disconnect()
    source.connect(gain).connect(ctx.destination)
    source.stop(ctx.currentTime + 0.25)
    this.source = undefined
  }

  dispose() {
    this.stop()
    void this.context?.close().catch(() => {})
    this.context = undefined
    this.buffers.clear()
  }
}
