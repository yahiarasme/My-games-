import { roundRanking } from './ranking'
import type { RevealResult, RoomSnapshot } from './types'

export const clips = ['question', 'countdown', 'heartbeat', 'time-up', 'rank-up', 'rank-down', 'decider', 'winner',
  'reaction-pro', 'reaction-laugh', 'reaction-doubt'] as const
export type Cue = typeof clips[number]

/** Coalesce a snapshot into one sound, preferring the local player's new choice. */
export function reactionCue(before: RevealResult[], after: RevealResult[]): Cue | undefined {
  const previous = new Map(before.map(row => [row.player_id, row]))
  let cue: Cue | undefined
  for (const row of after) {
    const old = previous.get(row.player_id)
    if (!old) continue
    for (const reaction of row.reactions ?? []) {
      // Premium stickers have no sound clip yet.
      if (reaction.kind !== 'pro' && reaction.kind !== 'laugh' && reaction.kind !== 'doubt') continue
      const prior = old.reactions?.find(r => r.kind === reaction.kind)
      if (reaction.mine && !prior?.mine) return `reaction-${reaction.kind}`
      if (reaction.total > (prior?.total ?? 0)) cue ??= `reaction-${reaction.kind}`
    }
  }
  return cue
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

  stop(keepEnding = false) {
    if (keepEnding && this.current === 'time-up') return
    this.source?.stop()
    this.source = undefined
  }

  dispose() {
    this.stop()
    void this.context?.close().catch(() => {})
    this.context = undefined
    this.buffers.clear()
  }
}
