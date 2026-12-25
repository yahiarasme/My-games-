import { BookOpen, ScrollText, Feather, Check, Flame, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Character } from '@/components/Character'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { SoundButton } from '@/components/RoomSound'
import { Screen } from '@/components/Screen'
import { Timer } from '@/components/Timer'
import { useAction } from '@/hooks/useAction'
import { useCountdown } from '@/hooks/useCountdown'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { api } from '@/lib/api'
import type { RoomSnapshot, WagerView } from '@/lib/types'

const levels = {
  easy: ['سهل', 'bean'], medium: ['متوسط', 'tea'], hard: ['صعب', 'slipper'],
} as const

type Props = { snap: RoomSnapshot; wager: WagerView; refresh: () => Promise<void> }

export function Wager(props: Props) {
  return <Stage key={props.wager.stage} {...props} />
}

function Stage({ snap, wager, refresh }: Props) {
  const remaining = useCountdown(wager.deadline_at)
  const { busy, error, run } = useAction(refresh)
  const { room, players } = snap
  const voting = wager.stage === 'vote'
  const first = useFirstSeen(`decider:${room.id}:${room.session_number}:${wager.stage}`)
  const who = room.game_type === 'who_am_i'
  const risk = who ? 5 : 20
  const level = wager.difficulty
  const safe = !voting && wager.my_stake === 0
  const locked = new Set(wager.locked_ids)
  const reel = level ? [...wager.available, ...wager.available, level] : []
  return (
    <Screen brand="wager" className="duel">
      <header className="flex items-center justify-between">
        <SoundButton />
        <h1 className={first && voting ? 'slam' : undefined}>سؤال الحسم 🔥</h1>
        <Timer remainingMs={remaining} totalMs={(who ? voting ? 10 : 15 : room.settings.wager_seconds ?? 20) * 1000} />
      </header>
      <div className="duel-art" aria-hidden>
        <Character id="cream" play={first && voting} />
        {safe && <svg viewBox="0 0 100 100" className="cool">
          <path fill="#101b35" d="M21 32h26q4 17-11 17Q24 49 21 32M54 32h26q-3 17-16 17-13 0-10-17"/>
          <path stroke="#101b35" strokeWidth="4" d="M17 33h67"/>
          <path stroke="white" strokeWidth="2" d="m29 40 4-4m27 4 4-4"/>
        </svg>}
        {!voting && wager.my_stake === risk && <span className="heat"><Flame aria-hidden/></span>}
      </div>
      <div className="text-center">
        {voting ? <p className="duel-caption">الجد جد بقى!</p> :
          <div className={who ? 'reel !w-fit min-w-28 px-4' : 'reel'} aria-label={level ? (wager.categories?.[level] ?? levels[level][0]) : ''}>
            <div className={first ? 'spin' : ''} aria-hidden>{reel.map((d,i) => <div key={i}>{wager.categories?.[d] ?? levels[d][0]}</div>)}</div>
          </div>}
        <h2>{who ? (voting ? 'نلعب في أنهي تصنيف؟' : 'هتخاطر بـ٥ نقاط؟') : voting ? 'هتصعّبها قد إيه؟' : level === 'hard' ? 'إنتوا اللي جبتوه لنفسكم!' : 'قلبك جامد؟'}</h2>
      </div>
      {who && <p className="text-center text-sm">{voting ? 'السؤال واحد للكل. لو اتعادلت الأصوات هنختار بالقرعة.' : 'تلميح واحد متوسط للكل. لو خاطرت، الصح يكسبك ٥ والغلط أو فوات الوقت يخسّرك ٥.'}</p>}
      {!wager.i_am_eligible ? <p className="text-center">لحقت سؤال الحسم! اتفرّج معانا وهتلعب الجيم الجاي.</p> :
        <fieldset disabled={busy || remaining <= 0} className="duel-options">
          <legend className="sr-only">{voting ? who ? 'تصنيف سؤال الحسم' : 'صعوبة سؤال الحسم' : 'هتعملها ريسك؟'}</legend>
          {voting ? wager.available.map(d => (
            <button key={d} aria-pressed={wager.my_vote === d} onClick={() => run(() => api.voteFinalDifficulty(room.id,d))}>
              {who ? <span className="grid size-12 place-items-center rounded-full bg-[#ffda83]">
                {d === 'easy' ? <ScrollText aria-hidden /> : d === 'medium' ? <BookOpen aria-hidden /> : <Feather aria-hidden />}
              </span> : <Character id={levels[d][1]} play={wager.my_vote === d} />}
              {wager.categories?.[d] ?? levels[d][0]}
              {wager.my_vote === d && <Check aria-hidden/>}
            </button>
          )) : ([risk,0] as const).map(n => (
            <button key={n} aria-pressed={wager.my_stake === n} onClick={() => run(() => api.setFinalStake(room.id,n))}>
              <span aria-hidden className="risk-token" data-value={n}>{n ? <Flame/> : <ShieldCheck/>}</span>
              <span>{n ? who ? 'أخاطر' : 'ريسك' : 'في السليم'}{' '}<small className="block text-[0.8em] opacity-75">{n ? who ? 'أكسب أو أخسر ٥' : '٢٠ نقطة' : '٠ نقطة'}</small></span>
              {wager.my_stake === n && <Check aria-hidden/>}
            </button>
          ))}
        </fieldset>}
      {error && <p role="alert" className="text-center text-error">{error}</p>}
      <div className="text-center text-sm">
        {voting ? 'صوّتوا' : 'خدوا قرار الريسك'} <bdi className="num">{wager.done_count}/{wager.eligible_count}</bdi>
        {!voting && wager.eligible_ids && <div className="mt-3 flex flex-wrap justify-center gap-3">
          {players.filter(p => wager.eligible_ids?.includes(p.id)).map(p =>
            <span className="relative" key={p.id} title={p.display_name}>
              <span className="sr-only">{p.display_name} {locked.has(p.id) ? 'اختار' : 'لسه'}</span>
              <PlayerAvatar seed={p.id} avatar={p.avatar} size="sm"/>
              {locked.has(p.id) && <LockKeyhole aria-hidden className="seal"/>}
            </span>)}
        </div>}
      </div>
    </Screen>
  )
}
