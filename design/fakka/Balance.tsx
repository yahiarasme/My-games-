import { ArrowLeft, ArrowRight, Crown, Ticket } from 'lucide-react'
import { Friends } from '@/components/Character'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'

export const digits = (n: number) => n.toLocaleString('ar-EG')

// Temporary face from brand/qaf.svg until B01 lands.
export function Coin({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="34" r="28" fill="#e58319" stroke="var(--navy)" strokeWidth="3" />
      <circle cx="32" cy="30" r="28" fill="#ffcd33" stroke="var(--navy)" strokeWidth="3" />
      <path d="M8 30A24 24 0 0 1 32 6" stroke="#fff7ad" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="32" cy="30" r="21" fill="#ffdf60" stroke="#df8a15" strokeWidth="2" />
      <g transform="translate(14 12) scale(.13)" fill="var(--navy)">
        <path d="M131 36 160 7 189 36 160 65ZM196 36 225 7 254 36 225 65Z" />
        <path
          fillRule="evenodd"
          d="M30 120 84 107C75 160 81 172 126 172Q177 172 202 160L204 146C106 174 98 100 153 77C218 50 267 91 250 157Q237 222 117 226C39 230 5 198 30 120ZM205 118C198 85 151 100 160 116Q168 126 205 118Z"
        />
        <path fill="#FF512D" d="M91 244 211 221 198 253 78 277Z" />
      </g>
    </svg>
  )
}

export function Balance({ amount, open }: { amount: number; open: () => void }) {
  return (
    <button
      aria-label={'رصيدك ' + digits(amount) + ' فكّة، افتح المحفظة'}
      onClick={open}
      className="flex min-h-11 w-24 shrink-0 items-center justify-center gap-1 rounded-full bg-ink text-sm font-bold text-white focus-visible:outline-offset-4"
    >
      <Coin />
      <bdi dir="ltr">{digits(amount)}</bdi>
    </button>
  )
}

export function LobbyPreview({
  amount,
  open,
  profile,
  switchPage,
  play,
  name,
}: {
  amount: number
  open: () => void
  profile: boolean
  switchPage: () => void
  play: () => void
  name: string
}) {
  const wallet = <Balance amount={amount} open={open} />
  const logo = <img src="/brand/eshta.png" alt="قِشطة" className="w-16 shrink-0" />
  if (profile)
    return (
      <Screen
        brand="profile"
        footer={
          <Button block onClick={play}>
            يلا نلعب ماتش
          </Button>
        }
      >
        <header className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={switchPage}>
            <ArrowRight size={18} />
            رجوع
          </Button>
          {logo}
        </header>
        <section className="profile-hero rounded-3xl p-4 text-white">
          <div className="flex items-center gap-3">
            <PlayerAvatar avatar="falafel" seed="demo" size="xl" className="portrait" />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold">{name}</h1>
              <span className="mt-2 inline-block rounded-full bg-reward px-3 py-1 text-sm font-bold text-ink">
                نجم اللمّة
              </span>
            </div>
          </div>
          <div className="mt-4 flex justify-between rounded-2xl bg-white/10 p-4 text-sm">
            <p>
              <b className="block text-2xl">٢٤</b>ماتش لعبتهم
            </p>
            <p>
              <b className="block text-2xl text-sky-200">٨</b>شارات
            </p>
          </div>
        </section>
        <div className="chunky flex items-center justify-between bg-white p-3">
          <h2 className="font-bold">رصيدك من فكّة</h2>
          {wallet}
        </div>
        <h2 className="text-lg font-bold">إحصائياتك</h2>
        <div className="grid grid-cols-2 gap-3">
          {['١٢ فوز', '٥٠٪ نسبة الفوز'].map((t) => (
            <p key={t} className="rounded-2xl bg-white p-4 text-center font-semibold">
              {t}
            </p>
          ))}
        </div>
      </Screen>
    )
  return (
    <Screen brand="home">
      <header className="flex items-center gap-2 pt-1">
        {logo}
        <div className="flex-1" />
        {wallet}
        <button
          onClick={switchPage}
          aria-label={'بروفايلي، ' + name}
          className="flex min-h-11 min-w-0 items-center gap-1 rounded-2xl bg-white p-1 pe-2 ring-2 ring-ink"
        >
          <PlayerAvatar avatar="falafel" seed="demo" size="sm" className="shrink-0" />
          <span className="max-w-24 truncate text-[13px] font-semibold">{name}</span>
        </button>
      </header>
      <div className="flex flex-1 flex-col justify-center gap-4 py-2">
        <Friends />
        <h1 className="text-center font-extrabold">نلعب إيه النهارده؟</h1>
        <p className="text-center text-sm text-ink-soft">كل واحد يمسك موبايله ويلا بينا!</p>
      </div>
      {(
        [
          ['لمّ الشلة', 'اختار لعبة وابعت الكود لصحابك', Crown, 'bg-primary'],
          ['ادخل مع صحابك', 'معاك كود؟ اكتبه وادخل', Ticket, 'bg-ink text-white'],
        ] as const
      ).map(([title, hint, Icon, color]) => (
        <button
          key={title}
          onClick={play}
          className={'entry flex items-center gap-3 rounded-2xl p-3 text-start ' + color}
        >
          <span className="grid size-10 -rotate-6 place-items-center rounded-xl bg-white text-ink">
            <Icon />
          </span>
          <span className="flex-1">
            <strong className="block text-lg">{title}</strong>
            <span className="text-xs">{hint}</span>
          </span>
          <ArrowLeft size={20} />
        </button>
      ))}
    </Screen>
  )
}
