import { AnimatePresence, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { Bell, BellOff, Lock, LockOpen, MessageCircle, Mic, MicOff, RotateCw, SendHorizontal, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Button } from '@/components/ui/button'
import { useAction } from '@/hooks/useAction'
import { type ChatLive, type PendingMessage, useRoomChat } from '@/hooks/useRoomChat'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/numbers'
import type { ChatMessage, ChatState, RoomSnapshot } from '@/lib/types'

const MAX = 200
/** Phases where everyone can write. While answering, only players who have answered can. The server enforces both. */
const CHAT_PHASES = ['LOBBY', 'REVEAL', 'FINISHED'] as const

const time = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' })

function stored(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch { /* Storage can be disabled; unread counts then reset on reload. */ }
}

const POS_KEY = 'qeshta:chat-pos'
const EDGE = 8
const DRAG_THRESHOLD = 6
/** In the lobby the button rests in the footer row (the lobby leaves room for it), so it never covers the players. */
const LOBBY_DROP = 120

/**
 * The chat button sits at its usual spot until the player drags it somewhere else.
 * The move is kept as an offset from that spot (per phone) and clamped to the screen.
 * `drop` lowers the resting spot; a position the player chose always wins over it.
 */
function useDraggable(drop: number) {
  const ref = useRef<HTMLButtonElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const drag = useRef<{ px: number; py: number; ox: number; oy: number; rect: DOMRect; moved: boolean } | null>(null)
  const justDragged = useRef(false)

  const clamp = useCallback((nx: number, ny: number, rect: DOMRect, ox: number, oy: number) => ({
    x: Math.min(Math.max(nx, EDGE - (rect.left - ox)), window.innerWidth - EDGE - (rect.right - ox)),
    y: Math.min(Math.max(ny, EDGE - (rect.top - oy)), window.innerHeight - EDGE - (rect.bottom - oy)),
  }), [])

  useEffect(() => {
    x.set(0); y.set(drop)
    try {
      const saved = JSON.parse(stored(POS_KEY) ?? 'null') as { x: number; y: number } | null
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) { x.set(saved.x); y.set(saved.y) }
    } catch { /* Bad saved value: stay at the default spot. */ }
    const fit = () => {
      const el = ref.current
      if (!el) return
      const c = clamp(x.get(), y.get(), el.getBoundingClientRect(), x.get(), y.get())
      x.set(c.x); y.set(c.y)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [x, y, clamp, drop])

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    drag.current = { px: e.clientX, py: e.clientY, ox: x.get(), oy: y.get(), rect: e.currentTarget.getBoundingClientRect(), moved: false }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.px, dy = e.clientY - d.py
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    const c = clamp(d.ox + dx, d.oy + dy, d.rect, d.ox, d.oy)
    x.set(c.x); y.set(c.y)
  }
  const end = () => {
    const d = drag.current
    drag.current = null
    if (d?.moved) {
      justDragged.current = true
      setTimeout(() => { justDragged.current = false }, 0)
      store(POS_KEY, JSON.stringify({ x: x.get(), y: y.get() }))
    }
  }
  /** Returns true when the tap was really the end of a drag, so it must not open the chat. */
  const wasDrag = () => justDragged.current
  return { ref, x, y, onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end, wasDrag }
}

/**
 * Room chat: a floating (draggable) button with an unread count and a bottom sheet.
 * Shown in the lobby, on the waiting page after answering, on the reveal/scoreboard and after
 * the game, so it never covers a question the player is still answering. Muting here is local to this phone (no badge); the host's mute is server-side.
 */
export function RoomChat({ snap, live }: { snap: RoomSnapshot; live: ChatLive }) {
  const { room, me } = snap
  const waiting = room.phase === 'ANSWERING' && !!snap.round?.my_submission
  const visible = waiting || (CHAT_PHASES as readonly string[]).includes(room.phase)
  const { chat, pending, send, retry, discard, refresh } = useRoomChat(
    room.id, `${room.phase}:${room.session_number}:${snap.round?.id ?? ''}:${waiting}`, visible, live)
  // Remember where the sheet was opened, so a question in between closes it for good.
  // Waiting and the reveal of the same round count as one place: a message being typed survives.
  const here = `${waiting ? 'REVEAL' : room.phase}:${room.session_number}:${snap.round?.id ?? ''}`
  const [openedAt, setOpenedAt] = useState<string | null>(null)
  const open = visible && openedAt === here

  const seenKey = `qeshta:chat-seen:${room.id}`
  const quietKey = `qeshta:chat-quiet:${room.id}`
  const [seen, setSeen] = useState(() => Number(stored(seenKey) ?? 0))
  const [quiet, setQuiet] = useState(() => stored(quietKey) === '1')

  const lastId = chat?.messages.at(-1)?.id ?? 0
  // Everything up to the newest message counts as read when the sheet opens and when it closes.
  const markRead = () => {
    if (lastId > seen) {
      setSeen(lastId)
      store(seenKey, String(lastId))
    }
  }
  const show = (next: boolean) => { markRead(); setOpenedAt(next ? here : null) }

  const unread = chat && !open ? chat.messages.filter(m => m.id > seen && m.player_id !== me.player_id).length : 0
  const badge = quiet ? 0 : unread
  const dragger = useDraggable(room.phase === 'LOBBY' ? LOBBY_DROP : 0)

  if (!visible) return null
  return (
    <>
      <motion.button type="button" ref={dragger.ref} onClick={() => { if (!dragger.wasDrag()) show(true) }}
        onPointerDown={dragger.onPointerDown} onPointerMove={dragger.onPointerMove}
        onPointerUp={dragger.onPointerUp} onPointerCancel={dragger.onPointerCancel}
        data-testid="chat-button"
        aria-label={badge ? `الشات، ${formatNumber(badge)} رسالة جديدة` : 'الشات'}
        className="fixed z-30 grid size-14 place-items-center rounded-full bg-ink text-white shadow-lg ring-2 ring-white/70 touch-none select-none end-[max(1rem,calc(50vw-14rem+1rem))]"
        style={{ x: dragger.x, y: dragger.y, bottom: 'calc(max(env(safe-area-inset-bottom), 1rem) + 7.5rem)' }}
        whileTap={{ scale: 0.92 }}>
        <MessageCircle className="size-6" aria-hidden />
        <AnimatePresence>
          {badge > 0 && (
            <motion.span key="badge" aria-hidden
              initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
              className="absolute -top-1 -start-1 grid min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-ink ring-2 ring-bg">
              {badge > 9 ? '9+' : formatNumber(badge)}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      <AnimatePresence>
        {open && (
          <ChatSheet snap={snap} chat={chat} pending={pending} quiet={quiet}
            onQuiet={q => { setQuiet(q); store(quietKey, q ? '1' : null) }}
            onSend={send} onRetry={retry} onDiscard={discard} refresh={refresh} onClose={() => show(false)} />
        )}
      </AnimatePresence>
    </>
  )
}

function ChatSheet({ snap, chat, pending, quiet, onQuiet, onSend, onRetry, onDiscard, refresh, onClose }: {
  snap: RoomSnapshot
  chat: ChatState | null
  pending: PendingMessage[]
  quiet: boolean
  onQuiet: (quiet: boolean) => void
  onSend: (body: string) => void
  onRetry: (clientId: string) => void
  onDiscard: (clientId: string) => void
  refresh: () => Promise<void>
  onClose: () => void
}) {
  const { room, me } = snap
  const reduce = useReducedMotion()
  const [text, setText] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const pinned = useRef(true)
  const { busy, error, run } = useAction(refresh)
  const isHost = me.is_host

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Stay at the newest message unless the reader scrolled up.
  const count = (chat?.messages.length ?? 0) + pending.length
  const newest = chat?.messages.at(-1)?.id
  useLayoutEffect(() => {
    const el = list.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [count, newest])

  const reason = !chat ? null
    : !chat.enabled ? 'كبير القعدة قفل الشات.'
    : chat.muted ? 'كبير القعدة كتمك، تقدر تقرا بس.'
    : !chat.open ? 'الشات بيفتح تاني بعد ما تجاوب.'
    : null
  const canWrite = !!chat && !reason

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const body = text.replace(/\s+/g, ' ').trim()
    if (!body || !canWrite) return
    pinned.current = true
    onSend(body.slice(0, MAX))
    setText('')
    input.current?.focus()
  }

  return (
    <div className="fixed inset-x-0 top-0 z-40 flex items-end justify-center" style={{ bottom: 'var(--kb-inset, 0px)' }}>
      <motion.button type="button" aria-label="اقفل الشات" onClick={onClose} className="absolute inset-0 bg-ink/40"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.section role="dialog" aria-modal="true" aria-labelledby="chat-title"
        className="relative flex h-[min(42rem,calc(var(--visible-height,100dvh)-3rem))] w-full max-w-md flex-col rounded-t-3xl bg-surface shadow-xl"
        initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }}
        exit={reduce ? { opacity: 0 } : { y: '100%' }} transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}>
        <header className="flex items-center gap-1 border-b border-ink/10 px-4 py-2">
          <h2 id="chat-title" className="flex-1 text-lg font-bold">شات الأوضة</h2>
          {isHost && chat && (
            <Button size="sm" variant="secondary" className="min-h-9 px-3" disabled={busy}
              onClick={() => run(() => api.setChatEnabled(room.id, !chat.enabled))}>
              {chat.enabled ? <><Lock className="size-4" aria-hidden /> اقفل الشات</> : <><LockOpen className="size-4" aria-hidden /> افتح الشات</>}
            </Button>
          )}
          <button type="button" onClick={() => onQuiet(!quiet)} aria-pressed={quiet}
            aria-label={quiet ? 'رجّع عدّاد الرسايل' : 'اكتم عدّاد الرسايل على موبايلي'}
            className="grid size-11 place-items-center rounded-xl text-ink-soft">
            {quiet ? <BellOff className="size-5" aria-hidden /> : <Bell className="size-5" aria-hidden />}
          </button>
          <button type="button" aria-label="اقفل" onClick={onClose} className="grid size-11 place-items-center rounded-xl">
            <X aria-hidden />
          </button>
        </header>

        {isHost && !!chat?.muted_players?.length && (
          <div className="flex flex-wrap items-center gap-2 border-b border-ink/10 px-4 py-2 text-sm">
            <span className="text-ink-soft">مكتومين:</span>
            {chat.muted_players.map(p => (
              <button key={p.id} type="button" disabled={busy} onClick={() => run(() => api.muteChat(room.id, p.id, false))}
                aria-label={`رجّع الكلام لـ ${p.display_name}`}
                className="flex min-h-9 items-center gap-1 rounded-full bg-bg px-3 font-semibold">
                <bdi className="max-w-28 truncate">{p.display_name}</bdi> <Mic className="size-3.5" aria-hidden />
              </button>
            ))}
          </div>
        )}

        <ol ref={list} aria-live="polite" aria-relevant="additions"
          onScroll={e => { const el = e.currentTarget; pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48 }}
          className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-3">
          {!chat && <li className="m-auto text-sm text-ink-soft" role="status">بنحمّل الشات…</li>}
          {chat && chat.messages.length === 0 && pending.length === 0 && (
            <li className="m-auto text-center text-sm text-ink-soft">مفيش رسايل من ساعة ما دخلت. ابدأ إنت 👋</li>
          )}
          {chat?.messages.map(m => (
            <Message key={m.id} m={m} mine={m.player_id === me.player_id} host={m.player_id === room.host_player_id}
              selected={selected === m.id} canModerate={isHost} busy={busy}
              onSelect={() => setSelected(s => s === m.id ? null : m.id)}
              onDelete={() => run(async () => { await api.deleteChat(room.id, m.id); setSelected(null) })}
              onMute={() => run(async () => { await api.muteChat(room.id, m.player_id, true); setSelected(null) })} />
          ))}
          {pending.map(p => (
            <li key={p.clientId} className="flex flex-col items-start gap-1">
              <bdi dir="auto" className={cn('max-w-[85%] rounded-2xl rounded-ss-md bg-primary/25 px-3 py-2 break-words whitespace-pre-wrap',
                p.status === 'sending' && 'opacity-60')}>{p.body}</bdi>
              {p.status === 'failed' ? (
                <span className="flex flex-wrap items-center gap-2 text-xs text-error" role="alert">
                  {p.error ?? 'موصلتش.'}
                  <button type="button" className="flex min-h-9 items-center gap-1 font-bold text-ink" onClick={() => onRetry(p.clientId)}>
                    <RotateCw className="size-3.5" aria-hidden /> ابعت تاني
                  </button>
                  <button type="button" className="min-h-9 font-bold text-ink-soft" onClick={() => onDiscard(p.clientId)}>شيلها</button>
                </span>
              ) : <span className="text-xs text-ink-soft">بتتبعت…</span>}
            </li>
          ))}
        </ol>

        {error && <p role="alert" className="px-4 pb-1 text-center text-sm text-error">{error}</p>}
        <form onSubmit={submit} className="flex flex-col gap-1 border-t border-ink/10 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          {reason ? (
            <p className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-bg px-3 text-center text-sm text-ink-soft" role="status">
              {chat?.muted && <MicOff className="size-4" aria-hidden />}{reason}
            </p>
          ) : (
            <div className="flex items-center gap-2">
              <label htmlFor="chat-input" className="sr-only">اكتب رسالة</label>
              <input id="chat-input" ref={input} value={text} maxLength={MAX} disabled={!canWrite}
                onChange={e => setText(e.target.value)} placeholder="اكتب حاجة للشلة…" dir="auto" autoComplete="off" enterKeyHint="send"
                className="min-h-12 min-w-0 flex-1 rounded-xl bg-bg px-4 text-base text-ink outline-none ring-1 ring-control placeholder:text-ink-soft focus:ring-2 focus:ring-ink" />
              <Button type="submit" size="icon" className="size-12 shrink-0" disabled={!canWrite || !text.trim()} aria-label="ابعت">
                <SendHorizontal className="size-5 rtl:-scale-x-100" aria-hidden />
              </Button>
            </div>
          )}
          {!reason && text.length > MAX - 40 && (
            <span className="text-end text-xs text-ink-soft tabular-nums" aria-live="polite">{formatNumber(MAX - text.length)} حرف فاضلين</span>
          )}
        </form>
      </motion.section>
    </div>
  )
}

function Message({ m, mine, host, selected, canModerate, busy, onSelect, onDelete, onMute }: {
  m: ChatMessage
  mine: boolean
  host: boolean
  selected: boolean
  canModerate: boolean
  busy: boolean
  onSelect: () => void
  onDelete: () => void
  onMute: () => void
}) {
  const bubble = (
    <bdi dir="auto" className={cn('block overflow-hidden rounded-2xl px-3 py-2 text-start break-words whitespace-pre-wrap',
      mine ? 'rounded-ss-md bg-primary/25' : 'rounded-se-md bg-bg', selected && 'ring-2 ring-ink')}>
      {m.body}
    </bdi>
  )
  return (
    <li className={cn('flex gap-2', mine ? 'flex-row' : 'flex-row-reverse')}>
      {!mine && <PlayerAvatar avatar={m.avatar} seed={m.player_id} size="sm" className="mt-5 shrink-0" />}
      <div className={cn('flex max-w-[80%] flex-col gap-0.5', mine ? 'items-start' : 'items-end')}>
        <span className="flex items-baseline gap-1.5 px-1 text-xs text-ink-soft">
          {!mine && <bdi className="max-w-36 truncate font-bold text-ink">{m.display_name}</bdi>}
          {!mine && host && <span aria-label="كبير القعدة">👑</span>}
          <time dateTime={m.created_at}>{time.format(new Date(m.created_at))}</time>
        </span>
        {canModerate ? (
          <button type="button" onClick={onSelect} aria-expanded={selected} aria-label={`خيارات رسالة ${m.display_name}: ${m.body}`}
            className="text-start">{bubble}</button>
        ) : bubble}
        {selected && (
          <span className="flex gap-1">
            <Button size="sm" variant="secondary" className="min-h-9 px-3" disabled={busy} onClick={onDelete}>
              <Trash2 className="size-4" aria-hidden /> امسح
            </Button>
            {!mine && (
              <Button size="sm" variant="secondary" className="min-h-9 px-3" disabled={busy} onClick={onMute}>
                <MicOff className="size-4" aria-hidden /> اكتمه
              </Button>
            )}
          </span>
        )}
      </div>
    </li>
  )
}
