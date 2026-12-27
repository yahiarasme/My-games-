import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, Flame, Medal, Pencil, ShieldAlert, Star, Users, X } from 'lucide-react'
import { BadgeMedal } from '@/components/BadgeMedal'
import { Brand } from '@/components/Brand'
import { LegalFooter } from '@/components/LegalFooter'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { AvatarFrame } from '@/components/AvatarFrame'
import { TitleTag } from '@/components/TitleTag'
import { useCatalog } from '@/economy/catalogStore'
import { KioskIcon } from '@/economy/ui/KioskIcon'
import { WalletBalance } from '@/economy/WalletBalance'
import { FAKKA_ON } from '@/economy/fakka'
import { useMyFrame } from '@/economy/useMyFrame'
import { Confetti } from '@/components/Podium'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { GAMES, gameMeta } from '@/games/registry'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { PlayerProfile } from '@/lib/identity'
import type { GameTypeId } from '@/lib/types'
import { formatNumber } from '@/lib/numbers'
import {
  earnedBadges, evaluateTracks, gameBreakdown, gameWinRate, type GameRow, MAX_TIER, matchCount, nextUp, playerTitle, takeNewBadges,
  TIER_NAMES, TOTAL_BADGES, winRate, type ProfileStats, type TrackState,
} from '@/lib/profileStats'
import { navigate } from '@/lib/router'

/** Own profile: match count, stats and badges. Editing lives at /profile/edit. There is no match list. */
export function ProfileHub({ profile, isGuest, details }: { details: boolean; profile: PlayerProfile; isGuest: boolean }) {
  const [stats, setStats] = useState<ProfileStats | null>(null)
  const [covers, setCovers] = useState<Map<string, string>>(new Map())
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const myFrame = useMyFrame(FAKKA_ON)
  const catalog = useCatalog()
  const wornTitle = FAKKA_ON && catalog.status !== 'disabled' ? catalog.items.find(item => item.slot === 'title' && item.sku === catalog.title) : undefined
  const [fresh, setFresh] = useState<string[]>([])
  const [open, setOpen] = useState<TrackState | null>(null)

  useEffect(() => {
    let alive = true
    // Fetch independently so a library failure never hides the player's stats.
    if (details) api.library('', 0).then(({ rows }) => {
      if (!alive) return
      const images = new Map<string, string>()
      for (const { game_type, cover } of rows) {
        if (cover && !images.has(game_type)) images.set(game_type, cover)
      }
      setCovers(images)
    }).catch(() => { /* Keep the local icons when offline. */ })
    api.profileStats()
      .then(s => {
        if (!alive) return
        setStats(s); setFailed(false)
        if (!details) setFresh(takeNewBadges(profile.id, earnedBadges(evaluateTracks(s))))
      })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [attempt, profile.id, details])

  const loading = <>
    {failed && <div role="alert" className="chunky flex items-center justify-between gap-3 bg-surface p-4">
      <p className="text-sm">معرفناش نحمّل إحصائياتك.</p>
      <Button variant="secondary" size="sm" onClick={() => { setFailed(false); setAttempt(a => a + 1) }}>جرّب تاني</Button>
    </div>}
    {!stats && !failed && <div aria-busy="true" className="h-64 animate-pulse rounded-3xl bg-surface"><span className="sr-only">بنحمّل إحصائياتك…</span></div>}
  </>

  if (details) return <Screen brand="profile">
    <header className="flex items-center gap-3 pt-2">
      <Button variant="ghost" size="icon" aria-label="رجوع للبروفايل" onClick={() => navigate('/profile', { replace: true })}>
        <ArrowRight size={18} />
      </Button>
      <h1 className="text-xl font-bold">تفاصيل الألعاب</h1>
    </header>
    {loading}
    {stats && <ul className="flex flex-col gap-3 pb-6">
      {gameBreakdown(stats, GAMES).map(row => <li key={row.id}>
        <GameCard row={row} cover={covers.get(row.id)} />
      </li>)}
    </ul>}
  </Screen>

  const tracks = stats ? evaluateTracks(stats) : null
  const earned = tracks ? earnedBadges(tracks).length : 0
  const next = tracks ? nextUp(tracks) : null

  return <Screen brand="profile" footer={<Button block onClick={() => navigate('/')}>يلا نلعب ماتش</Button>}>
    <header className="flex items-center justify-between pt-2">
      <Button variant="ghost" size="sm" onClick={() => navigate('/')}><ArrowRight size={18}/> رجوع</Button>
      <Brand compact />
    </header>

    <section className="profile-hero relative overflow-hidden rounded-3xl p-5 text-white" aria-label="بروفايلي">
      <Button variant="secondary" size="sm" onClick={() => navigate('/profile/edit')}
        className="absolute top-3 end-3 min-h-10 gap-1 px-3 text-ink">
        <Pencil size={16}/> تعديل
      </Button>
      <div className="flex items-center gap-4">
        <AvatarFrame frameId={myFrame}><PlayerAvatar avatar={profile.avatar} seed={profile.id} size="xl" className="portrait size-20" /></AvatarFrame>
        <div className="min-w-0 flex-1">
          <h1 className="truncate pe-16 text-2xl font-bold">{profile.display_name}</h1>
          {wornTitle && <div className="mt-1"><TitleTag title={{ sku: wornTitle.sku, name: wornTitle.name }} className="text-sm" /></div>}
          <p className="mt-1 inline-block rounded-full bg-reward px-3 py-0.5 text-sm font-bold text-ink">
            {tracks ? playerTitle(tracks) : '…'}
          </p>
        </div>
      </div>
      <div className="mt-5 flex items-end justify-between gap-3 rounded-2xl bg-white/10 p-4">
        <div>
          <p className="hero-count tabular-nums">{stats ? formatNumber(stats.matches) : '–'}</p>
          <p className="text-sm text-(--cream)">{stats?.matches === 1 ? 'ماتش لعبته' : 'ماتش لعبتهم'}</p>
        </div>
        <div className="text-end">
          <p className="text-2xl font-bold tabular-nums text-(--sky)">{formatNumber(earned)}<span className="text-base text-(--cream)">/{formatNumber(TOTAL_BADGES)}</span></p>
          <p className="text-sm text-(--cream)">شارة</p>
        </div>
      </div>
    </section>

    {FAKKA_ON && <div className="chunky flex flex-wrap items-center justify-between gap-2 bg-surface p-3">
      <h2 className="me-auto font-bold">رصيدك من فكّة</h2>
      <WalletBalance />
      <Button variant="secondary" size="sm" className="flex-1" onClick={() => navigate('/shop')}><KioskIcon size={24} />الكشك</Button>
      <Button variant="secondary" size="sm" className="flex-1" onClick={() => navigate('/shop/inventory')}>مقتنياتي</Button>
    </div>}

    {loading}

    {stats && tracks && <>
      {isGuest && stats.matches > 0 && <button onClick={() => navigate('/profile/edit')}
        className="chunky flex items-center gap-3 bg-surface p-3 text-start">
        <ShieldAlert className="shrink-0 text-warning" size={22} aria-hidden/>
        <span className="flex-1 text-sm"><b>إنت لاعب ضيف.</b> اربط Google عشان شاراتك متضيعش لو غيرت الموبايل.</span>
        <ChevronLeft size={18} aria-hidden/>
      </button>}

      {next && <NextUp track={next} onOpen={() => setOpen(next)} />}

      <section aria-labelledby="stats-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="stats-title" className="text-lg font-bold">إجمالي إحصائياتك</h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/profile/games')}>
            تفاصيل الألعاب <ChevronLeft size={16} aria-hidden />
          </Button>
        </div>
        {stats.matches === 0
          ? <p className="chunky bg-surface p-4 text-center text-sm text-ink-soft">لسه ملعبتش ولا ماتش. أول ماتش تخلّصه هيبدأ يملّى الأرقام دي.</p>
          : <StatsGrid stats={stats} />}
      </section>

      <section aria-labelledby="badges-title" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 id="badges-title" className="text-lg font-bold">الشارات</h2>
          <span className="text-sm text-ink-soft">كل شارة ليها 4 مستويات</span>
        </div>
        <ul className="grid grid-cols-2 gap-3">
          {tracks.map(t => <li key={t.id}><TrackCard track={t} onOpen={() => setOpen(t)} /></li>)}
          <li className="chunky flex flex-col items-center justify-center gap-2 bg-ink p-3 text-center text-white">
            <Ring value={earned / TOTAL_BADGES} size={84} label={`${formatNumber(earned)}/${formatNumber(TOTAL_BADGES)}`} dark />
            <p className="text-sm font-bold">مجموعتك</p>
            <p className="text-xs text-(--cream)">{earned === TOTAL_BADGES ? 'جمعتهم كلهم! أسطورة.' : `فاضل ${formatNumber(TOTAL_BADGES - earned)} شارة`}</p>
          </li>
        </ul>
      </section>
    </>}
    <LegalFooter />

    <AnimatePresence>
      {open && <BadgeSheet key="sheet" track={open} onClose={() => setOpen(null)} />}
      {fresh.length > 0 && tracks && <Celebration key="party" ids={fresh} tracks={tracks} onClose={() => setFresh([])} />}
    </AnimatePresence>
  </Screen>
}

function StatsGrid({ stats }: { stats: ProfileStats }) {
  const tiles = [
    { label: 'على المنصة', value: stats.podiums, Icon: Medal, tint: 'bg-[#efeaff] text-[#5b3fd6]' },
    { label: 'أعلى نتيجة', value: stats.best_score, Icon: Star, tint: 'bg-reward/40 text-ink' },
    { label: 'أطول سلسلة فوز', value: stats.best_win_streak, Icon: Flame, tint: 'bg-[#ffe3dc] text-(--orange)' },
    { label: 'أكبر قعدة', value: stats.biggest_room, Icon: Users, tint: 'bg-(--sky)/30 text-info' },
  ]
  return <div className="grid grid-cols-2 gap-3">
    <div className="chunky col-span-2 flex items-center gap-4 bg-surface p-4">
      <Ring value={winRate(stats) / 100} size={88} label={`${formatNumber(winRate(stats))}%`} />
      <div>
        <p className="text-sm text-ink-soft">نسبة الفوز</p>
        <p className="text-xl font-bold">{formatNumber(stats.wins)} فوز</p>
        <p className="text-sm text-ink-soft">من {matchCount(stats.matches)}</p>
      </div>
    </div>
    {tiles.map(({ label, value, Icon, tint }) => <div key={label} className="chunky flex flex-col gap-2 bg-surface p-3">
      <span className={cn('grid size-9 place-items-center rounded-xl', tint)}><Icon size={20} aria-hidden/></span>
      <span className="text-2xl font-bold tabular-nums">{formatNumber(value)}</span>
      <span className="text-xs text-ink-soft">{label}</span>
    </div>)}
  </div>
}

function GameCard({ row, cover }: { row: GameRow; cover?: string }) {
  const game = gameMeta(row.id as GameTypeId)
  const [broken, setBroken] = useState<string>()
  const g = row.stats
  const head = <div className="flex items-center gap-3">
    {cover && broken !== cover
      ? <img src={cover} alt="" width={44} height={44} className="size-11 shrink-0 rounded-2xl object-cover"
          onError={() => setBroken(cover)} />
      : <span className="grid size-11 shrink-0 place-items-center rounded-2xl text-2xl"
          style={{ background: `color-mix(in oklab, ${game.accent} 22%, transparent)` }} aria-hidden>{game.emoji}</span>}
    <div className="min-w-0 flex-1">
      <h3 className="font-bold">{game.name}</h3>
      <p className="text-xs text-ink-soft">{g ? matchCount(g.matches) : game.tagline}</p>
    </div>
    {row.favorite && <span className="rounded-full bg-reward px-2.5 py-0.5 text-xs font-bold">لعبتك المفضلة</span>}
  </div>
  if (!g) return <div className="chunky flex flex-col gap-2 bg-bg p-3">
    {head}
    <p className="text-sm text-ink-soft">لسه ملعبتهاش. أول ماتش فيها هيظهر هنا.</p>
  </div>
  const rate = gameWinRate(g)
  const cells = [
    { label: 'فوز', value: formatNumber(g.wins) },
    { label: 'نسبة الفوز', value: `${formatNumber(rate)}%` },
    { label: 'على المنصة', value: formatNumber(g.podiums) },
    { label: 'أعلى نتيجة', value: formatNumber(g.best_score) },
  ]
  return <div className="chunky flex flex-col gap-3 bg-surface p-3">
    {head}
    <dl className="grid grid-cols-4 gap-1 text-center">
      {cells.map(c => <div key={c.label} className="flex flex-col-reverse gap-0.5 rounded-xl bg-bg px-1 py-2">
        <dt className="text-[11px] leading-tight text-ink-soft">{c.label}</dt>
        <dd className="text-lg font-bold tabular-nums">{c.value}</dd>
      </div>)}
    </dl>
    <p className="text-xs text-ink-soft">متوسط نقطك {formatNumber(g.avg_score)} في الماتش</p>
  </div>
}

function NextUp({ track, onOpen }: { track: TrackState; onOpen: () => void }) {
  const nextTier = track.tier + 1
  return <button onClick={onOpen} className="next-up chunky relative flex items-center gap-3 overflow-hidden p-3 text-start">
    <BadgeMedal track={track.id} tier={nextTier} size={64} className="next-medal" />
    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-xs font-bold text-(--orange)">الشارة الجاية</span>
      <span className="font-bold">{track.title} · {TIER_NAMES[nextTier]}</span>
      <span className="text-sm">{track.nudge}</span>
      <Bar value={track.ratio} />
      <span className="text-xs text-ink-soft tabular-nums">{formatNumber(track.value)} من {formatNumber(track.target ?? 0)}</span>
    </span>
  </button>
}

function TrackCard({ track, onOpen }: { track: TrackState; onOpen: () => void }) {
  const maxed = track.tier === MAX_TIER
  return <button onClick={onOpen} aria-label={`${track.title}، مستوى ${formatNumber(track.tier)} من 4`}
    className={cn('chunky flex size-full flex-col items-center gap-1.5 p-3 text-center', track.tier ? 'bg-surface' : 'bg-bg')}>
    <BadgeMedal track={track.id} tier={track.tier} size={60} />
    <span className="font-bold">{track.title}</span>
    <Pips tier={track.tier} />
    {maxed
      ? <span className="rounded-full bg-reward px-3 py-0.5 text-xs font-bold">خلّصتها!</span>
      : <span className="flex w-full flex-col gap-1">
          <Bar value={track.ratio} />
          <span className="text-xs text-ink-soft tabular-nums">{formatNumber(track.value)} من {formatNumber(track.target ?? 0)}</span>
        </span>}
  </button>
}

function BadgeSheet({ track, onClose }: { track: TrackState; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50" onClick={onClose}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.div role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={e => e.stopPropagation()}
      className="w-full max-w-md rounded-t-3xl bg-surface p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]"
      initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 120 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }}>
      <div className="flex items-center justify-between">
        <h2 id="sheet-title" className="text-xl font-bold">{track.title}</h2>
        <Button ref={close} variant="ghost" size="icon" onClick={onClose} aria-label="اقفل"><X size={20}/></Button>
      </div>
      <ol className="mt-3 flex flex-col gap-2">
        {track.goals.map((goal, i) => {
          const tier = i + 1
          const done = track.tier >= tier
          const current = track.tier + 1 === tier
          return <li key={tier} className={cn('flex items-center gap-3 rounded-2xl p-2 ring-1',
            done ? 'bg-success/5 ring-success/40' : current ? 'bg-reward/20 ring-ink' : 'ring-line')}>
            <BadgeMedal track={track.id} tier={done ? tier : 0} size={44} className={tier === track.tier ? "badge-play" : undefined} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{TIER_NAMES[tier]}</p>
              <p className="text-sm text-ink-soft">{goal}</p>
              {current && <div className="mt-1"><Bar value={track.ratio} /></div>}
            </div>
            <span className={cn('text-xs font-bold', done ? 'text-success' : 'text-ink-soft')}>
              {done ? 'اتفتحت' : current ? `${formatNumber(track.value)}/${formatNumber(track.thresholds[i])}` : 'مقفولة'}
            </span>
          </li>
        })}
      </ol>
    </motion.div>
  </motion.div>
}

function Celebration({ ids, tracks, onClose }: { ids: string[]; tracks: TrackState[]; onClose: () => void }) {
  const reduce = useReducedMotion()
  const ok = useRef<HTMLButtonElement>(null)
  useEffect(() => { ok.current?.focus() }, [])
  const [trackId, tierText] = ids[0].split(':')
  const tier = Number(tierText)
  const track = tracks.find(t => t.id === trackId)!
  const more = ids.length - 1
  return <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/70 p-6" onClick={onClose}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.div role="alertdialog" aria-modal="true" aria-labelledby="party-title" aria-describedby="party-desc"
      onClick={e => e.stopPropagation()}
      className="chunky relative flex w-full max-w-xs flex-col items-center gap-2 overflow-hidden bg-surface p-6 text-center"
      initial={reduce ? false : { scale: 0.7, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
      {!reduce && <Confetti />}
      <span className="party-rays" aria-hidden />
      <motion.span initial={reduce ? false : { scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 12 }} className="relative">
        <BadgeMedal track={track.id} tier={tier} size={112} className="badge-play" />
      </motion.span>
      <p className="relative text-sm font-bold text-(--orange)">شارة جديدة!</p>
      <h2 id="party-title" className="relative text-2xl font-bold">{track.title} · {TIER_NAMES[tier]}</h2>
      <p id="party-desc" className="relative text-sm text-ink-soft">
        {track.goals[tier - 1]}{more > 0 ? `، ومعاها ${more === 1 ? 'شارة تانية' : `${formatNumber(more)} شارات تانية`}` : ''}.
      </p>
      <Button ref={ok} block className="relative mt-2" onClick={onClose}>حلو أوي!</Button>
    </motion.div>
  </motion.div>
}

function Bar({ value }: { value: number }) {
  return <span className="block h-2.5 w-full overflow-hidden rounded-full bg-ink/10 ring-1 ring-ink/20" role="presentation">
    <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(value * 100)}%` }} />
  </span>
}

function Pips({ tier }: { tier: number }) {
  return <span className="flex gap-1" aria-hidden>
    {Array.from({ length: MAX_TIER }, (_, i) => <span key={i}
      className={cn('h-1.5 w-4 rounded-full', i < tier ? 'bg-ink' : 'bg-ink/15')} />)}
  </span>
}

function Ring({ value, size, label, dark = false }: { value: number; size: number; label: string; dark?: boolean }) {
  const r = 40, c = 2 * Math.PI * r
  return <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
    <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
      <circle cx="50" cy="50" r={r} fill="none" strokeWidth="12" stroke={dark ? 'rgb(255 255 255 / 18%)' : 'var(--color-line)'} />
      <circle cx="50" cy="50" r={r} fill="none" strokeWidth="12" strokeLinecap="round"
        stroke={dark ? 'var(--yellow)' : 'var(--color-primary)'} strokeDasharray={`${c * value} ${c}`} />
    </svg>
    <span className={cn("relative font-bold tabular-nums", label.length > 4 ? "text-base" : "text-lg")}>{label}</span>
  </span>
}

