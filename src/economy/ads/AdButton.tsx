import { CirclePlay } from 'lucide-react'
import { Button } from '@/components/ui/button'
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

/** The direct offer: watch one ad, get a fixed amount. */
export function AdButton({ ads }: { ads: AdView }) {
  if (!ads.offer?.enabled) return null
  const mine = ads.placement === 'direct'
  const message = ads.offer.remaining === 0 && ads.phase !== 'pending' && !(mine && ads.phase === 'credited')
    ? MESSAGES.quota : mine ? MESSAGES[ads.phase] : undefined
  const busy = ['loading', 'ready', 'playing', 'pending'].includes(ads.phase)
  return (
    <div className="mt-2 flex flex-col gap-2">
      {ads.offer.remaining > 0 && (
        <Button block variant="secondary" size="md" className="text-sm" disabled={busy} onClick={() => void requestAd('direct')}>
          <CirclePlay size={20} />شاهد إعلان وخد {digits(ads.offer.amount)} فكّة
        </Button>
      )}
      <p role="status" className="text-center text-sm text-ink-soft empty:hidden">{message}</p>
    </div>
  )
}
