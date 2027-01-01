import { useState, type ReactNode, type RefObject } from 'react'
import { X, Gamepad2, CirclePlay, ShieldCheck, History, Gift } from 'lucide-react'
import { Coin } from './Coin'
import { slideAway } from './sheetMotion'
import { digits } from './digits'
import { EarnCards } from './EarnCards'
import { Button } from '@/components/ui/button'
import { isCelebrationId } from '@/celebration/registry'
import { getFrame } from '@/economy/frames'
import { getTitle, isTitleId } from '@/economy/titles'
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
  /** Ways to earn with real progress. */
  earn?: ReactNode
}

export type WalletSection = 'history' | 'earn'
const TITLES: Record<WalletSection, string> = { history: 'سجل العمليات', earn: 'ألمّ فكّة إزاي؟' }

const when = (iso: string) =>
  new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))

function describe(e: WalletEntry) {
  if (e.kind === 'purchase') return { icon: Gift, title: isCelebrationId(e.sku) ? 'اشتريت احتفال' : isTitleId(e.sku) ? ['اشتريت لقب', getTitle(e.sku)?.name].filter(Boolean).join(' ') : 'اشتريت ' + (getFrame(e.sku)?.name ?? 'إطار') }
  if (e.kind === 'correction') return { icon: Gift, title: 'هدية من قشطة' }
  if (e.kind === 'ad') return { icon: CirclePlay, title: e.components.double ? 'ضاعفت المكافأة' : 'اتفرّجت على إعلان' }
  return { icon: Gamepad2, title: Number(e.components.welcome) > 0 ? 'أول ماتش' : 'مكافأة ماتش' }
}

const fixtureAd = (
  <p className="flex items-center gap-3 rounded-2xl bg-ink p-3 font-bold text-white">
    <CirclePlay size={36} />شاهد إعلان<span className="ms-auto flex items-center gap-1"><bdi dir="ltr">+{digits(20)}</bdi><Coin size={32} /></span>
  </p>
)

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
  const close = () => slideAway(dialog.current, () => { dialog.current?.close(); onClose?.() })
  const [earnTab, setEarnTab] = useState(false)
  const methods = section ? section === 'earn' : earnTab
  const [localFailed, setFailed] = useState(scenario === 'error')
  const failed = live ? live.failed : localFailed
  const capped = scenario === 'capped'
  const ads = scenario !== 'unavailable' && scenario !== 'offline'
  const empty = live ? live.entries.length === 0 : amount === 0
  const rows = live
    ? live.entries.map(e => ({ ...describe(e), time: when(e.posted_at), value: e.delta }))
    : ledger
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onCancel={e => { e.preventDefault(); close() }}
      aria-labelledby="wallet-title"
      className="sheet-up fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[94dvh] w-full max-w-md rounded-t-3xl bg-white text-ink backdrop:bg-ink/60 overscroll-contain data-[section=earn]:bg-bg"
      data-section={section}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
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
            onClick={() => close()}
          >
            <X />
          </Button>
        </header>
        <div className="px-4">
          {section !== 'earn' && <div className="flex items-center justify-center gap-4 rounded-2xl bg-ink py-4 text-white">
            <Coin size={56} />
            <div>
              <p className="text-sm">رصيدك</p>
              <p className="text-2xl font-bold">
                <bdi className="text-reward">{digits(amount)}</bdi> فكّة
              </p>
            </div>
          </div>}
          {guest && section !== 'earn' && (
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
            live?.earn ?? <EarnCards games={capped ? 5 : empty ? 0 : 2} wins={capped ? 3 : 0} welcome={empty} ad={ads && fixtureAd} />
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
