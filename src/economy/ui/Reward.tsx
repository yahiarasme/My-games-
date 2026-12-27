import { useFirstSeen } from '@/hooks/useFirstSeen'
import { Collection } from './Collection'
import { CoinSpin } from './CoinSpin'
import { useState } from 'react'
import { Gift, Trophy, Gamepad2, CirclePlay, Check, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Coin } from './Coin'
import { digits } from './digits'

/** Confirmed amounts from get_match_reward. When present, simulated scenarios and ad controls are not used. */
export interface RewardLive { base: number; victory: number; welcome: number; total: number
  /** The doubling offer for this receipt. Absent when there is nothing to double or ads are off. */
  ad?: { amount: number; state: 'offer' | 'busy' | 'pending' | 'canceled' | 'offline' | 'retry' | 'quota' | 'verified'; watch: () => void }
}

export function Reward({ scenario, done, balance, receipt, live }: { scenario: string; done: (amount: number) => void; balance: number; receipt: string; live?: RewardLive }) {
  const [simulated, setState] = useState(scenario)
  const state: string = live ? live.ad?.state ?? '' : simulated
  const capped = live ? live.total === 0 : scenario === 'capped'
  const returning = scenario === 'returning'
  const bonus = live ? live.ad?.amount ?? 0 : returning ? 15 : 30
  const extra = state === 'verified'
  const total = live ? live.total + (extra ? bonus : 0) : capped ? 0 : (returning ? 15 : 80) + (extra ? bonus : 0)
  const first = useFirstSeen(capped ? null : (live ? 'fakka-reward:' : 'fakka-demo:') + receipt)
  const lines = live ? [
    { icon: Gift, text: 'هدية الترحيب', value: live.welcome },
    { icon: Gamepad2, text: 'كمّلت الماتش', value: live.base },
    { icon: Trophy, text: 'المركز الأول', value: live.victory },
    { icon: CirclePlay, text: 'مضاعفة المكافأة', value: extra ? bonus : 0 },
  ] : [
    { icon: Gift, text: 'هدية الترحيب', value: returning || capped ? 0 : 50 },
    { icon: Gamepad2, text: 'كمّلت الماتش', value: capped ? 0 : returning ? 15 : 20 },
    { icon: Trophy, text: 'المركز الأول', value: returning || capped ? 0 : 10 },
    { icon: CirclePlay, text: 'مضاعفة المكافأة', value: extra ? bonus : 0 },
  ]
  const messages: Record<string, string> = {
    pending: 'بنراجع الإعلان. تقدر تكمّل دلوقتي.',
    canceled: 'قفلت الإعلان. مكافأتك الأصلية محفوظة.',
    offline: 'إنت أوفلاين. مكافأتك الأصلية محفوظة.',
    retry: 'الإعلان محمّلش. جرّب تاني لو حابب.',
    quota: 'خلّصت إعلانات النهارده.',
    verified: 'المكافأة الإضافية وصلت!',
  }
  const offer = (!live || !!live.ad) && !capped && !['unavailable', 'busy', 'pending', 'quota', 'offline', 'verified'].includes(state)
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-6 text-center">
      <div className="relative">
        <Collection before={balance} after={balance + total} play={first && !extra} />
      </div>
      <section className="overflow-hidden rounded-3xl border-2 border-ink bg-white shadow-[0_4px_var(--navy)]">
        <div className="bg-ink flex flex-col items-center gap-3 px-3 py-6 text-white">
          <div className="flex items-center gap-4 text-reward">
            <Sparkles size={20} />
            {!first || capped ? <Coin size={64} /> : <CoinSpin />}
            <Sparkles size={20} />
          </div>
          <h1 className="text-2xl font-extrabold">
            {capped ? (
              'كده تمام لليوم!'
            ) : (
              <>
                لمّيت <span className="text-reward">{digits(total)}</span> فكّة
              </>
            )}
          </h1>
          {!capped && (
            <p className="flex items-center gap-1 text-sm">
              <Check size={18} />
              اتضافت لرصيدك تلقائي
            </p>
          )}
        </div>
        {capped ? (
          <p className="p-6 leading-8">
            خدت مكافآت الـ٥ ماتشات والـ٣ مرات فوز. تقدر تلمّ فكّة تاني بعد نص الليل بتوقيت القاهرة.
          </p>
        ) : (
          <ul className="divide-y divide-line px-5 py-2">
            {lines
              .filter((l) => l.value)
              .map(({ icon: Icon, text, value }) => (
                <li className="flex items-center gap-3 py-4 text-sm font-medium" key={text}>
                  <Icon size={21} />
                  {text}
                  <bdi dir="ltr" className="ms-auto text-lg font-bold text-success">
                    +{digits(value)}
                  </bdi>
                </li>
              ))}
          </ul>
        )}
      </section>
      <div className="flex flex-col gap-2">
        <p role="status" className="text-sm text-ink-soft">
          {messages[state]}
        </p>
        {offer && (
          <Button
            block
            variant="secondary"
            size="md"
            className="px-2 text-sm"
            onClick={() => (live ? live.ad?.watch() : setState('pending'))}
          >
            <CirclePlay size={20} />
            {state === 'retry' ? 'جرّب تاني' : 'شاهد إعلان'} وخد {digits(bonus)} كمان
          </Button>
        )}
        {!live && state === 'pending' && (
          <div className="flex justify-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setState('verified')}>
              محاكاة التأكيد
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setState('canceled')}>
              إلغاء
            </Button>
          </div>
        )}
        <Button block onClick={() => done(balance + total)}>
          كمّل
        </Button>
      </div>
    </main>
  )
}
