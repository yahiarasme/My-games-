import { CirclePlay } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Coin } from '../ui/Coin'
import { digits } from '../ui/digits'
import { requestAd, type AdPhase, type AdView } from './adStore'

const MESSAGES: Partial<Record<AdPhase, string>> = {
  pending: 'بنراجع الإعلان. تقدر تكمّل دلوقتي.',
  credited: 'مكافأة الإعلان وصلت!',
  canceled: 'قفلت الإعلان قبل ما يخلص، فمش هيتحسب.',
  retry: 'الإعلان محمّلش. جرّب تاني لو حابب.',
  offline: 'إنت أوفلاين. جرّب تاني لما النت يرجع.',
  quota: 'خلّصت إعلانات النهارده.',
}

/** The direct offer as one tappable card: watch an ad, get a fixed amount. The dots are today's remaining ads. */
export function AdButton({ ads }: { ads: AdView }) {
  if (!ads.offer?.enabled) return null
  const { amount, limit, remaining } = ads.offer
  const mine = ads.placement === 'direct'
  const message = remaining === 0 && ads.phase !== 'pending' && !(mine && ads.phase === 'credited')
    ? MESSAGES.quota : mine ? MESSAGES[ads.phase] : undefined
  const busy = ['loading', 'ready', 'playing', 'pending'].includes(ads.phase)
  return (
    <div className="flex flex-col gap-2">
      <button disabled={busy || remaining === 0} onClick={() => void requestAd('direct')}
        aria-label={`شاهد إعلان وخد ${digits(amount)} فكّة، فاضلك ${digits(remaining)} من ${digits(limit)}`}
        className="flex w-full items-center gap-3 rounded-2xl bg-ink p-3 text-start text-white disabled:opacity-60">
        <CirclePlay size={36} className="shrink-0" aria-hidden />
        <span className="flex flex-col gap-2">
          <strong className="text-base">شاهد إعلان</strong>
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: limit }, (_, i) => (
              <span key={i} className={cn('size-2 rounded-full', i < remaining ? 'bg-reward' : 'bg-white/30')} />
            ))}
          </span>
        </span>
        <span className="ms-auto flex items-center gap-1 text-xl font-bold"><bdi dir="ltr">+{digits(amount)}</bdi><Coin size={32} /></span>
      </button>
      <p role="status" className="text-center text-sm text-ink-soft empty:hidden">{message}</p>
    </div>
  )
}
