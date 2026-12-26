import { ArrowLeft, ArrowRight, Crown, Ticket } from 'lucide-react'
import { Friends } from '@/components/Character'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'

import compactCoin from './coin/export/fakka-small.svg'
import fullCoin from './coin/export/fakka.svg'
import { digits } from './digits'

export function Coin({ size = 22 }: { size?: number }) {
  return (
    <img
      src={size <= 32 ? compactCoin : fullCoin}
      width={size}
      height={size}
      className="shrink-0"
      alt=""
      aria-hidden="true"
    />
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
