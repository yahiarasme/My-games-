import { useState, type RefObject } from 'react'
import { X, Gamepad2, Trophy, CirclePlay, ShieldCheck, History, Gift } from 'lucide-react'
import { Coin } from './Balance'
import { digits } from './digits'
import { Button } from '@/components/ui/button'

const ledger = [
  { icon: CirclePlay, title: 'اتفرّجت على إعلان', time: 'النهارده · ٩:٣٠ م', value: 20 },
  { icon: Gamepad2, title: 'الماتش التاني', time: 'النهارده · ٩:٢٨ م', value: 15 },
  { icon: Gamepad2, title: 'أول ماتش', time: 'النهارده · ٩:١٥ م', value: 20 },
  { icon: Gamepad2, title: 'أول ماتش', time: 'امبارح · ٨:٠٥ م', value: 20 },
]
export function Wallet({
  dialog,
  amount,
  guest,
  scenario,
}: {
  dialog: RefObject<HTMLDialogElement | null>
  amount: number
  guest: boolean
  scenario: string
}) {
  const [methods, setMethods] = useState(false)
  const [failed, setFailed] = useState(scenario === 'error')
  const capped = scenario === 'capped'
  const ads = scenario !== 'unavailable' && scenario !== 'offline'
  const empty = amount === 0
  const entries = [
    {
      icon: Gamepad2,
      title: 'كمّل ماتشات',
      copy: '٢٠، ١٥، ١٠، ١٠، ٥ فكّة بالترتيب. الماتشات مع بوتات مبتتحسبش.',
      left: empty ? 5 : 3,
      max: 5,
    },
    {
      icon: Trophy,
      title: 'اطلع الأول',
      copy: '١٠ فكّة لكل فوز، حتى لو خلّصت مكافآت الماتشات.',
      left: 3,
      max: 3,
    },
    ...(ads
      ? [
          {
            icon: CirclePlay,
            title: 'اتفرّج على إعلان',
            copy: '٢٠ فكّة أو ضاعف مكافأة اللعب والفوز بعد الماتش. الاتنين من نفس الحد.',
            left: empty ? 5 : 4,
            max: 5,
          },
        ]
      : []),
  ]
  return (
    <dialog
      ref={dialog}
      aria-labelledby="wallet-title"
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[94dvh] w-full max-w-md rounded-t-3xl bg-white text-ink backdrop:bg-ink/60 overscroll-contain"
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close()
      }}
    >
      <div className="pb-[max(env(safe-area-inset-bottom),1rem)]">
        <header className="sticky top-0 z-10 flex items-center justify-between bg-white px-4 py-2">
          <h1 id="wallet-title" className="text-xl font-bold">
            محفظتي
          </h1>
          <Button
            aria-label="اقفل المحفظة"
            size="icon"
            variant="ghost"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </Button>
        </header>
        <div className="px-4">
          <div className="flex items-center justify-center gap-4 rounded-2xl bg-ink py-4 text-white">
            <Coin size={56} />
            <div>
              <p className="text-sm">رصيدك</p>
              <p className="text-2xl font-bold">
                <bdi className="text-reward">{digits(amount)}</bdi> فكّة
              </p>
            </div>
          </div>
          {guest && (
            <p className="my-3 flex gap-2 rounded-xl bg-bg p-3 text-sm leading-6">
              <ShieldCheck className="shrink-0" size={20} />
              بتلعب كضيف؟ اربط حسابك بجوجل من البروفايل عشان ترجع رصيدك لو غيّرت موبايلك.
            </p>
          )}
          <div className="my-3 flex rounded-2xl bg-mine p-1" role="group" aria-label="تفاصيل المحفظة">
            {['سجل العمليات', 'ألمّ فكّة إزاي؟'].map((label, i) => (
              <button
                key={label}
                aria-pressed={methods === !!i}
                onClick={() => setMethods(!!i)}
                className="min-h-11 flex-1 rounded-xl text-sm font-bold aria-pressed:bg-ink aria-pressed:text-white"
              >
                {label}
              </button>
            ))}
          </div>
          {scenario === 'offline' && <p role="status">إنت أوفلاين. ده آخر رصيد محفوظ.</p>}
          {methods ? (
            <>
              <p className="text-sm leading-6 text-ink-soft">المتبقي لحد نص الليل بتوقيت القاهرة</p>
              <ul className="divide-y divide-line">
                {entries.map(({ title, icon: Icon, copy, max, left }) => (
                  <li className="py-3" key={title}>
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Icon size={20} />
                      {title}
                      <span className="ms-auto text-info">
                        {digits(capped ? 0 : left)} من {digits(max)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-ink-soft">{copy}</p>
                  </li>
                ))}
              </ul>
              {empty && (
                <p className="flex gap-2 text-sm">
                  <Gift />
                  ٥٠ فكّة ترحيب لأول ماتش مؤهّل، مرة واحدة بس.
                </p>
              )}
            </>
          ) : failed ? (
            <div role="alert" className="space-y-3 py-5 text-center">
              السجل محمّلش.
              <Button block variant="secondary" onClick={() => setFailed(false)}>
                جرّب تاني
              </Button>
            </div>
          ) : empty ? (
            <p className="py-8 text-center text-sm">
              <History className="mx-auto mb-3" />
              لسه مفيش عمليات. العب أول ماتش مع صحابك!
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {ledger.map(({ title, time, value, icon: Icon }) => (
                <li key={time} className="flex items-center gap-3 py-3">
                  <span className="rounded-xl bg-bg p-2">
                    <Icon size={21} />
                  </span>
                  <div>
                    <strong className="text-sm">{title}</strong>
                    <p className="mt-1 text-xs text-ink-soft">{time}</p>
                  </div>
                  <bdi dir="ltr" className="ms-auto font-bold text-success">
                    +{digits(value)}
                  </bdi>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  )
}
