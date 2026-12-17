import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/cn'

/** Countdown ring. Last 5 seconds: restrained pulse plus a text cue (never colour alone). */
export function Timer({ remainingMs, totalMs }: { remainingMs: number; totalMs: number }) {
  const reduce = useReducedMotion()
  const seconds = Math.ceil(remainingMs / 1000)
  const urgent = remainingMs > 0 && seconds <= 5
  const progress = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0
  const r = 22
  const c = 2 * Math.PI * r

  return (
    <div className="flex items-center gap-2" role="timer" aria-live={urgent ? 'assertive' : 'off'}>
      {urgent && <span className="text-sm font-semibold text-error">إلحق!</span>}
      <motion.div
        animate={urgent && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }}
        transition={urgent && !reduce ? { duration: 0.8, repeat: Infinity } : { duration: 0.2 }}
        className="relative grid size-14 place-items-center"
      >
        <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90">
          <circle cx="26" cy="26" r={r} fill="none" stroke="var(--color-line)" strokeWidth="5" />
          <circle
            cx="26"
            cy="26"
            r={r}
            fill="none"
            stroke={urgent ? 'var(--color-error)' : 'var(--color-ink)'}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - progress)}
            style={{ transition: 'stroke-dashoffset 200ms linear' }}
          />
        </svg>
        <span className={cn('num text-lg font-bold', urgent && 'text-error')}>{seconds}</span>
        <span className="sr-only">ثانية متبقية</span>
      </motion.div>
    </div>
  )
}
