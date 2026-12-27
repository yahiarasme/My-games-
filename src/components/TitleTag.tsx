import { Crown, Dices, Flame, Gem, Laugh, Sparkles, Star, Trophy, Zap, type LucideIcon } from 'lucide-react'
import type { WornTitle } from '@/economy/titles'
import { cn } from '@/lib/cn'
import './titleTag.css'

/** Art direction is keyed to the stable SKU, not the editable catalog name or tier. */
const SIGNATURES: Record<string, { look: string; Mark: LucideIcon }> = {
  'title-mewalaaha': { look: 'ember', Mark: Flame },
  'title-mahadesh': { look: 'champion', Mark: Trophy },
  'title-aksab': { look: 'victory', Mark: Star },
  'title-basha': { look: 'pasha', Mark: Crown },
  'title-rayes': { look: 'chief', Mark: Gem },
  'title-prince': { look: 'night', Mark: Sparkles },
  'title-lasaa': { look: 'volt', Mark: Zap },
  'title-ghaltan': { look: 'cheeky', Mark: Laugh },
  'title-hazz': { look: 'luck', Mark: Dices },
}
const FALLBACK = { look: 'neutral', Mark: Star }

/** Public title signature. The title remains actual Arabic text at every size. */
export function TitleTag({ title, className }: { title: WornTitle; className?: string }) {
  const { look, Mark } = SIGNATURES[title.sku] ?? FALLBACK
  return (
    <span className={cn('title-tag', `tt-${look}`, className)} data-title={title.sku} dir="rtl">
      <span className="tt-plate">
        <Mark className="tt-mark" aria-hidden="true" strokeWidth={2.2} />
        <span className="tt-text" dir="auto">{title.name}</span>
      </span>
    </span>
  )
}
