import type { ReactNode } from 'react'
import { Check, Gamepad2, Gift, Trophy, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Coin } from './Coin'
import { digits } from './digits'

/** Daily rewards in order (docs/economy/rules.md). */
const GAMES = [20, 15, 10, 10, 5]
const WINS = [10, 10, 10]

/** Today's rewards as coins: ticked ones are collected, the ringed one is next. */
export function EarnCards({ games, wins, welcome = false, ad }: {
  /** How many were collected today. Undefined until the server answers: nothing is ticked or ringed. */
  games?: number
  wins?: number
  /** The one-time first match gift is still waiting. */
  welcome?: boolean
  ad?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 pt-1 text-start">
      <Card icon={Gamepad2} title="العب مع صحابك">
        {welcome && (
          <p className="mb-3 flex items-center gap-2 rounded-xl bg-mine px-3 py-2 text-sm font-bold">
            <Gift size={20} aria-hidden />هدية أول ماتش
            <span className="ms-auto flex items-center gap-1"><bdi dir="ltr">+{digits(50)}</bdi><Coin size={20} /></span>
          </p>
        )}
        <Steps label="مكافآت الماتشات" amounts={GAMES} done={games} />
      </Card>
      <Card icon={Trophy} title="اطلع الأول" inline>
        <Steps label="مكافآت الفوز" amounts={WINS} done={wins} />
      </Card>
      {ad}
      <p className="text-center text-xs text-ink-soft">بتتجدد كل يوم ١٢ بالليل</p>
    </div>
  )
}

function Card({ icon: Icon, title, inline, children }: { icon: LucideIcon; title: string; inline?: boolean; children: ReactNode }) {
  return (
    <section className={cn('rounded-2xl bg-white p-3 ring-2 ring-line', inline && 'flex items-center justify-between gap-2')}>
      <h2 className={cn('flex items-center gap-2 text-base font-bold', !inline && 'mb-3')}><Icon size={22} aria-hidden />{title}</h2>
      {children}
    </section>
  )
}

function Steps({ label, amounts, done }: { label: string; amounts: number[]; done?: number }) {
  return (
    <ol className={cn('gap-1', amounts.length > 3 ? 'grid grid-cols-5' : 'flex shrink-0')} aria-label={label}>
      {amounts.map((amount, i) => {
        const taken = done !== undefined && i < done
        const next = i === done
        return (
          <li key={i} className="flex flex-col items-center gap-1">
            <span className={cn('grid size-12 place-items-center rounded-full',
              taken ? 'bg-[var(--success-surface)] text-success' : 'bg-bg', next && 'ring-2 ring-ink')}>
              {taken ? <Check size={24} aria-hidden /> : <Coin size={32} />}
            </span>
            <span className={cn('text-sm font-bold', taken && 'text-ink-soft')}>
              <bdi dir="ltr">+{digits(amount)}</bdi>
              <span className="sr-only">{taken ? ' فكّة، خدتها' : next ? ' فكّة، الجاية' : ' فكّة'}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
