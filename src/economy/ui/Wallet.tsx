import { useState, type ReactNode, type RefObject } from 'react'
import { X, Gamepad2, Trophy, CirclePlay, ShieldCheck, History, Gift } from 'lucide-react'
import { Coin } from './Coin'
import { digits } from './digits'
import { Button } from '@/components/ui/button'
import { getFrame } from '@/economy/frames'
import type { DailyLimits, WalletEntry } from '@/economy/types'

/** Real wallet data. When given, it replaces the fixture ledger, counters and failure scenarios. */
export interface WalletLive {
  entries: WalletEntry[]
  limits: DailyLimits | null
  failed: boolean
  loading: boolean
  retry: () => void
  /** Present while an older page exists. */
  more: (() => void) | null
  /** Present while ads can be offered: today's remaining slots and the button. */
  ads?: { remaining: number; button: ReactNode }
}

export type WalletSection = 'history' | 'earn'
const TITLES: Record<WalletSection, string> = { history: 'سجل العمليات', earn: 'ألمّ فكّة إزاي؟' }

const when = (iso: string) =>
  new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))

function describe(e: WalletEntry) {
  if (e.kind === 'purchase') return { icon: Gift, title: 'اشتريت ' + (getFrame(e.sku)?.name ?? 'إطار') }
  if (e.kind === 'ad') return { icon: CirclePlay, title: e.components.double ? 'ضاعفت المكافأة' : 'اتفرّجت على إعلان' }
  return { icon: Gamepad2, title: Number(e.components.welcome) > 0 ? 'أول ماتش' : 'مكافأة ماتش' }
}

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
  live,
  section,
  onClose,
}: {
  dialog: RefObject<HTMLDialogElement | null>
  amount: number
  guest: boolean
  scenario: string
  live?: WalletLive
  /** Show one part only, named in the title. Without it, tabs switch between the two. */
  section?: WalletSection
  onClose?: () => void
}) {
  const [earnTab, setEarnTab] = useState(false)
  const methods = section ? section === 'earn' : earnTab
  const [localFailed, setFailed] = useState(scenario === 'error')
  const failed = live ? live.failed : localFailed
  const capped = scenario === 'capped'
  const ads = live ? !!live.ads : scenario !== 'unavailable' && scenario !== 'offline'
  const empty = live ? live.entries.length === 0 : amount === 0
  const entries = [
    {
      icon: Gamepad2,
      title: 'كمّل ماتشات',
      copy: '٢٠، ١٥، ١٠، ١٠، ٥ فكّة بالترتيب. الماتشات مع بوتات مبتتحسبش.',
      left: live ? live.limits?.games.remaining : empty ? 5 : 3,
      max: 5,
    },
    {
      icon: Trophy,
      title: 'اطلع الأول',
      copy: '١٠ فكّة لكل فوز، حتى لو خلّصت مكافآت الماتشات.',
      left: live ? live.limits?.wins.remaining : 3,
      max: 3,
    },
    ...(ads
      ? [
          {
            icon: CirclePlay,
            title: 'اتفرّج على إعلان',
            copy: '٢٠ فكّة أو ضاعف مكافأة اللعب والفوز بعد الماتش. الاتنين من نفس الحد.',
            left: live ? live.ads?.remaining : empty ? 5 : 4,
            max: 5,
            action: live?.ads?.button,
          },
        ]
      : []),
  ]
  const rows = live
    ? live.entries.map(e => ({ ...describe(e), time: when(e.posted_at), value: e.delta }))
    : ledger
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="wallet-title"
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[94dvh] w-full max-w-md rounded-t-3xl bg-white text-ink backdrop:bg-ink/60 overscroll-contain"
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close()
      }}
    >
      <div className="pb-[max(env(safe-area-inset-bottom),1rem)]">
        <header className="sticky top-0 z-10 flex items-center justify-between bg-white px-4 py-2">
          <h1 id="wallet-title" className="text-xl font-bold">
            {section ? TITLES[section] : 'محفظتي'}
          </h1>
          <Button
            aria-label={section ? 'اقفل ' + TITLES[section] : 'اقفل المحفظة'}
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
          {!section && <div className="my-3 flex rounded-2xl bg-mine p-1" role="group" aria-label="تفاصيل المحفظة">
            {[TITLES.history, TITLES.earn].map((label, i) => (
              <button
                key={label}
                aria-pressed={methods === !!i}
                onClick={() => setEarnTab(!!i)}
                className="min-h-11 flex-1 rounded-xl text-sm font-bold aria-pressed:bg-ink aria-pressed:text-white"
              >
                {label}
              </button>
            ))}
          </div>}
          {scenario === 'offline' && <p role="status">إنت أوفلاين. ده آخر رصيد محفوظ.</p>}
          {methods ? (
            <>
              <p className={section ? 'mt-3 text-sm leading-6 text-ink-soft' : 'text-sm leading-6 text-ink-soft'}>المتبقي لحد نص الليل بتوقيت القاهرة</p>
              <ul className="divide-y divide-line">
                {entries.map(({ title, icon: Icon, copy, max, left, ...rest }) => (
                  <li className="py-3" key={title}>
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Icon size={20} />
                      {title}
                      {left !== undefined && <span className="ms-auto text-info">
                        {digits(capped ? 0 : left)} من {digits(max)}
                      </span>}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-ink-soft">{copy}</p>
                    {'action' in rest && rest.action}
                  </li>
                ))}
              </ul>
              {empty && !live?.loading && !live?.failed && (
                <p className="flex gap-2 text-sm">
                  <Gift />
                  ٥٠ فكّة ترحيب لأول ماتش مؤهّل، مرة واحدة بس.
                </p>
              )}
            </>
          ) : failed ? (
            <div role="alert" className="space-y-3 py-5 text-center">
              السجل محمّلش.
              <Button block variant="secondary" onClick={() => (live ? live.retry() : setFailed(false))}>
                جرّب تاني
              </Button>
            </div>
          ) : live?.loading && empty ? (
            <p role="status" className="py-8 text-center text-sm text-ink-soft">ثانية…</p>
          ) : empty ? (
            <p className="py-8 text-center text-sm">
              <History className="mx-auto mb-3" />
              لسه مفيش عمليات. العب أول ماتش مع صحابك!
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map(({ title, time, value, icon: Icon }) => (
                <li key={time + title + value} className="flex items-center gap-3 py-3">
                  <span className="rounded-xl bg-bg p-2">
                    <Icon size={21} />
                  </span>
                  <div>
                    <strong className="text-sm">{title}</strong>
                    <p className="mt-1 text-xs text-ink-soft">{time}</p>
                  </div>
                  <bdi dir="ltr" className={value < 0 ? 'ms-auto font-bold text-error' : 'ms-auto font-bold text-success'}>
                    {value < 0 ? '−' : '+'}{digits(Math.abs(value))}
                  </bdi>
                </li>
              ))}
            </ul>
          )}
          {!methods && live?.more && (
            <Button block variant="ghost" size="md" onClick={live.more}>أقدم من كده</Button>
          )}
        </div>
      </div>
    </dialog>
  )
}
