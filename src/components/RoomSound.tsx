import { Volume2, VolumeX } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { RANK_SWAP_MS } from '@/lib/ranking'
import { serverNow } from '@/lib/clock'
import { dueCelebrations } from '@/celebration/queue'
import { ReactionListener, RoomAudio, screenCue, soundPreference, type Cue } from '@/lib/sounds'
import type { RoomSnapshot } from '@/lib/types'

const Sound = createContext<{ enabled: boolean; toggle: () => void; cue: (cue: Cue) => void } | null>(null)

export function useRoomSoundEnabled() { return useContext(Sound)?.enabled ?? false }
/** Plays one of the room's own cues, when the room is audible. For a screen that held it back. */
export function useRoomCue() { return useContext(Sound)?.cue ?? (() => {}) }

export function SoundButton({ children }: { children?: ReactNode }) {
  const sound = useContext(Sound)
  if (!sound) return children ?? null
  const Icon = sound.enabled ? Volume2 : VolumeX
  const button = (
    <button type="button" aria-label="صوت اللعبة" aria-pressed={sound.enabled}
      title={sound.enabled ? 'اكتم الصوت' : 'شغّل الصوت'} onClick={sound.toggle}
      className={children ? 'absolute inset-0 rounded-full' : 'grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-ink ring-1 ring-control'}>
      <Icon size={children ? 22 : 19} aria-hidden
        className={children ? 'absolute -end-1 -bottom-1 rounded-full bg-surface p-1 text-ink ring-1 ring-control' : undefined} />
    </button>
  )
  // Keep the live timer accessible separately from the mute control.
  return children ? <div className="relative shrink-0 self-start">{children}{button}</div> : button
}

export function RoomSound({ snap, online, children }: {
  snap: RoomSnapshot; online: boolean; children: ReactNode
}) {
  const [preference] = useState(() => soundPreference(snap.me.is_host))
  const [enabled, setEnabled] = useState(preference.enabled)
  const [audio] = useState(() => new RoomAudio())
  const { room, round } = snap
  const cue = screenCue(snap)
  // The winner's own celebration plays first. The room's fanfare is played by the screen when it has finished.
  const held = cue === 'winner' && dueCelebrations(snap).length > 0
  const reduce = useReducedMotion()
  const standings = room.phase === 'REVEAL' && !!round?.showing_scores
  const event = `${room.id}:${room.session_number}:${round?.id}:${standings ? 'scores' : cue}`
  const seen = useRef(new Set<string>())
  const lastOnline = useRef(false)
  const deadline = cue === 'question' && round ? Date.parse(round.deadline_at) : 0
  const review = room.phase === 'REVEAL' && !standings
  const [visible, setVisible] = useState(!document.hidden)

  useEffect(() => {
    const hide = () => { audio.stop(); setVisible(false) }
    const visibility = () => document.hidden ? hide() : setVisible(true)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', visibility)
    document.addEventListener('visibilitychange', visibility)
    // A dropped connection is an absence too: a read already on its way can still land and look connected.
    window.addEventListener('offline', hide)
    window.addEventListener('online', visibility)
    return () => {
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', visibility)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('offline', hide)
      window.removeEventListener('online', visibility)
      audio.dispose()
    }
  }, [audio])

  useEffect(() => {
    if (!enabled) return
    const inputs = ['pointerdown', 'touchend', 'keydown', 'click'] as const
    inputs.forEach(type => window.addEventListener(type, audio.unlock, true))
    return () => inputs.forEach(type => window.removeEventListener(type, audio.unlock, true))
  }, [enabled, audio])

  useEffect(() => {
    const active = enabled && online && visible
    audio.stop(active && review)
    let first = !seen.current.has(event)
    if (standings) {
      try {
        const key = 'eshta:last-score-sound'
        if (sessionStorage.getItem(key) === event) first = false
        sessionStorage.setItem(key, event)
      } catch { /* In-memory deduplication still works. */ }
    }
    seen.current.add(event)
    const announce = first && lastOnline.current && active && !held
    lastOnline.current = active
    if (!active || !cue) return
    if (standings) {
      if (!announce) return
      const swap = window.setTimeout(() => audio.play(cue), reduce ? 0 : RANK_SWAP_MS)
      return () => clearTimeout(swap)
    }
    const remaining = deadline - serverNow()
    if (announce && (cue !== 'question' || remaining > 5500)) audio.play(cue)
    if (!deadline || remaining <= 0) return
    // Join a live countdown at the current beat, even after a lock-screen resume.
    const ticks = window.setTimeout(() => {
      const left = deadline - serverNow()
      if (left > 0) audio.play(round?.is_final ? 'heartbeat' : 'countdown', Math.max(0, 5 - left / 1000))
    }, Math.max(0, remaining - 5000))
    const end = window.setTimeout(() => {
      if (serverNow() - deadline < 400) audio.play('time-up')
    }, remaining)
    return () => { clearTimeout(ticks); clearTimeout(end) }
  }, [audio, enabled, online, visible, event, deadline, cue, review, standings, reduce, round?.is_final, held])

  const [reactions] = useState(() => new ReactionListener())
  useEffect(() => {
    const sound = reactions.next(snap, { audible: enabled && online, visible })
    if (sound) audio.react(sound)
  }, [audio, reactions, snap, enabled, online, visible])

  const clueCount = round?.question.clues?.length ?? 0
  const priorClues = useRef({ event, clueCount })
  useEffect(() => {
    const prior = priorClues.current
    if (enabled && online && visible && cue === 'question' && prior.event === event && clueCount > prior.clueCount)
      audio.clue()
    priorClues.current = { event, clueCount }
  }, [event, clueCount, enabled, online, visible, audio, cue])

  function toggle() {
    if (enabled) audio.stop()
    else audio.unlock()
    setEnabled(!enabled)
    try { localStorage.setItem(preference.key, enabled ? 'off' : 'on') } catch { /* Room-only preference. */ }
  }

  const cueNow = (name: Cue) => { if (enabled && online && visible) audio.play(name) }
  return <Sound.Provider value={{ enabled, toggle, cue: cueNow }}>{children}</Sound.Provider>
}
