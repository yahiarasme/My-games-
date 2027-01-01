import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Crown, DoorClosed, Settings, UserMinus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GameOptionsForm } from '@/components/GameOptionsForm'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Button } from '@/components/ui/button'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import type { RoomSnapshot } from '@/lib/types'

/** Host only: hand the room to someone else or remove players (each asks for a second tap). */
export function PlayersManager({ snap, refresh }: { snap: RoomSnapshot; refresh: () => Promise<void> }) {
  const [confirm, setConfirm] = useState<string | null>(null)
  const [handOver, setHandOver] = useState<string | null>(null)
  const { busy, error, run } = useAction(refresh)
  const { room, players } = snap
  return (
    <section className="flex flex-col gap-2" aria-labelledby="manage-players">
      <h2 id="manage-players" className="font-bold">
        الشلة <span className="num text-ink-soft">({players.length})</span>
      </h2>
      {error && <p role="alert" className="text-center text-sm text-error">{error}</p>}
      <ul className="flex flex-col">
        {players.map(p => {
          const host = p.id === room.host_player_id
          return (
            <li key={p.id} className="flex min-h-14 items-center gap-3">
              <PlayerAvatar avatar={p.avatar} seed={p.id} size="sm" />
              <bdi className="min-w-0 flex-1 truncate font-semibold">{p.display_name}</bdi>
              {host ? (
                <span className="flex items-center gap-1 rounded-full bg-reward px-2 text-xs font-bold">
                  <Crown className="size-3.5" aria-hidden /> كبير القعدة
                </span>
              ) : confirm === p.id ? (
                <span className="flex gap-1">
                  <Button size="sm" variant="ghost" className="px-3" disabled={busy} onClick={() => setConfirm(null)}>لأ</Button>
                  <Button size="sm" variant="dark" className="px-3" disabled={busy}
                    onClick={() => run(async () => { await api.removePlayer(room.id, p.id); setConfirm(null) })}>
                    أيوه، خرّج
                  </Button>
                </span>
              ) : handOver === p.id ? (
                <span className="flex gap-1">
                  <Button size="sm" variant="ghost" className="px-3" disabled={busy} onClick={() => setHandOver(null)}>لأ</Button>
                  <Button size="sm" variant="dark" className="px-3" disabled={busy}
                    onClick={() => run(async () => { await api.transferHost(room.id, p.id); setHandOver(null) })}>
                    أيوه، سلّمه
                  </Button>
                </span>
              ) : (
                <span className="flex gap-1">
                  <Button size="sm" variant="secondary" className="px-3" aria-label={`خلّي ${p.display_name} كبير القعدة`}
                    onClick={() => { setConfirm(null); setHandOver(p.id) }}>
                    <Crown className="size-4" aria-hidden /> سلّمه
                  </Button>
                  <Button size="sm" variant="secondary" className="px-3" aria-label={`خرّج ${p.display_name} من الأوضة`}
                    onClick={() => { setHandOver(null); setConfirm(p.id) }}>
                    <UserMinus className="size-4" aria-hidden /> خرّج
                  </Button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-ink-soft">اللي تخرّجه يقدر يرجع بنفس الكود من غير موافقتك.</p>
    </section>
  )
}

/** Host only: ends the room for everyone. Asks for a second tap first. */
export function CloseRoom({ snap, refresh }: { snap: RoomSnapshot; refresh: () => Promise<void> }) {
  const [sure, setSure] = useState(false)
  const { busy, error, run } = useAction(refresh)
  return (
    <section className="flex flex-col gap-2" aria-labelledby="close-room">
      <h2 id="close-room" className="font-bold">قفل الأوضة</h2>
      {error && <p role="alert" className="text-center text-sm text-error">{error}</p>}
      {sure ? (
        <>
          <p className="text-sm">الأوضة هتتقفل لكل اللاعبين والكود مش هيشتغل تاني. متأكد؟</p>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" className="flex-1" disabled={busy} onClick={() => setSure(false)}>لأ، خليها</Button>
            <Button size="sm" variant="dark" className="flex-1" disabled={busy}
              onClick={() => run(async () => { await api.closeRoom(snap.room.id) })}>
              {busy ? 'لحظة…' : 'أيوه، اقفلها'}
            </Button>
          </div>
        </>
      ) : (
        <Button size="sm" variant="secondary" onClick={() => setSure(true)}>
          <DoorClosed className="size-4" aria-hidden /> اقفل الأوضة
        </Button>
      )}
    </section>
  )
}

/** In-game top bar for the host. Room options show but are locked until the next lobby. */
export function HostBar({ snap, refresh }: { snap: RoomSnapshot; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const { settings } = snap.room

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Step aside while the keyboard squeezes the screen, so the question and answer keep the room.
  const [roomy, setRoomy] = useState(() => (window.visualViewport?.height ?? innerHeight) >= 440)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => setRoomy(vv.height >= 440)
    vv.addEventListener('resize', update)
    return () => vv.removeEventListener('resize', update)
  }, [])
  const shown = snap.me.is_host && snap.room.phase !== 'LOBBY' && (roomy || open)
  // The screens below subtract --host-bar so the page still fits the viewport.
  useEffect(() => {
    if (!shown) return
    const root = document.documentElement
    root.style.setProperty('--host-bar', '3.25rem')
    return () => { root.style.removeProperty('--host-bar') }
  }, [shown])

  if (!shown) return null
  return (
    <>
      <div className="sticky top-0 z-30 bg-bg/90 backdrop-blur-sm"><div className="mx-auto flex w-full max-w-md items-center justify-between px-4 h-(--host-bar) pt-[max(env(safe-area-inset-top),0.5rem)] pb-1">
        <span className="flex items-center gap-1 text-xs font-bold text-ink-soft">
          <Crown className="size-3.5" aria-hidden /> إنت كبير القعدة
        </span>
        <Button size="sm" variant="secondary" className="min-h-9 px-3" onClick={() => setOpen(true)}>
          <Settings className="size-4" aria-hidden /> الإعدادات
        </Button>
      </div>
      </div>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-40 flex items-end justify-center">
            <motion.button type="button" aria-label="اقفل" onClick={() => setOpen(false)}
              className="absolute inset-0 bg-ink/40"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
            <motion.section role="dialog" aria-modal="true" aria-labelledby="host-settings-title"
              className="relative flex max-h-[85dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-surface p-4 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-xl"
              initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }}
              exit={reduce ? { opacity: 0 } : { y: '100%' }} transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}>
              <header className="flex items-center justify-between">
                <h2 id="host-settings-title" className="text-lg font-bold">الإعدادات</h2>
                <button type="button" aria-label="اقفل" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-xl">
                  <X aria-hidden />
                </button>
              </header>
              <section className="flex flex-col gap-2">
                <p className="break-words font-semibold">{settings.library_name}</p>
                <GameOptionsForm who={snap.room.game_type === 'who_am_i'} count={settings.library_count ?? 10} disabled onChange={() => {}}
                  options={{ rounds: settings.rounds, seconds: settings.answer_seconds }} />
                <p className="text-xs text-ink-soft">🔒 الأسئلة والوقت بيتغيروا قبل ما الجيم يبدأ بس.</p>
              </section>
              <PlayersManager snap={snap} refresh={refresh} />
              <CloseRoom snap={snap} refresh={refresh} />
            </motion.section>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}

/** Testers only: adds bots to the lobby. Hidden for everyone else. */
export function TestBots({ snap, refresh }: { snap: RoomSnapshot; refresh: () => Promise<void> }) {
  const [allowed, setAllowed] = useState(false)
  const { busy, error, run } = useAction(refresh)
  useEffect(() => {
    let live = true
    api.canUseBots().then(ok => { if (live) setAllowed(ok === true) }).catch(() => {})
    return () => { live = false }
  }, [])
  if (!allowed || snap.room.phase !== 'LOBBY') return null
  const room = 20 - snap.players.length
  return (
    <section className="flex flex-col gap-2" aria-labelledby="test-bots">
      <h2 id="test-bots" className="font-bold">بوتات للتجربة</h2>
      <p className="text-xs text-ink-soft">بتدخل أوضتك وتجاوب لوحدها عشان تجرّب اللعبة. بتظهر لك إنت بس كأدمن.</p>
      <div className="flex gap-2">
        {[3, 5, 7].map(n => (
          <Button key={n} size="sm" variant="secondary" disabled={busy || n > room}
            onClick={() => run(async () => { await api.addBots(snap.room.id, n) })}>
            + {n} بوتات
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </section>
  )
}

/** Host's tab drives the bots: after each change in the room, bots that owe an action act after a short pause. */
export function useBotDriver(snap: RoomSnapshot | null, refresh: () => Promise<void>) {
  const [allowed, setAllowed] = useState(false)
  const isHost = snap?.me.is_host === true
  useEffect(() => {
    if (!isHost) return
    let live = true
    api.canUseBots().then(ok => { if (live) setAllowed(ok === true) }).catch(() => {})
    return () => { live = false }
  }, [isHost])
  const roomId = snap?.room.id
  const phase = snap?.room.phase
  const version = snap?.room.state_version
  useEffect(() => {
    if (!allowed || !roomId || (phase !== 'ANSWERING' && phase !== 'WAGER')) return
    const timer = window.setTimeout(() => {
      api.botsPlay(roomId).then(n => { if (n > 0) void refresh() }).catch(() => {})
    }, 1500 + Math.random() * 2500)
    return () => window.clearTimeout(timer)
  }, [allowed, roomId, phase, version, refresh])
}
