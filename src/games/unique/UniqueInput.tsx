import { Check, Loader2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { SubmitStatus } from '@/hooks/useAnswerSubmission'
import { cn } from '@/lib/cn'

export function UniqueInput({
  value,
  onChange,
  onSubmit,
  status,
  locked,
}: {
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  status: SubmitStatus
  locked: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const editable = status === 'editing' && !locked

  useEffect(() => {
    if (editable) ref.current?.focus({ preventScroll: true })
  }, [editable])

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (editable) onSubmit()
      }}
    >
      <label htmlFor="answer" className="text-sm font-medium text-ink-soft">
        إجابتك
      </label>
      <div
        className={cn(
          'relative flex items-center rounded-3xl bg-surface ring-2 transition',
          status === 'confirmed' ? 'ring-success' : editable ? 'ring-ink' : 'ring-line',
        )}
      >
        <input
          ref={ref}
          id="answer"
          dir="auto"
          inputMode="text"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={60}
          value={value}
          disabled={!editable}
          onChange={(e) => onChange(e.target.value)}
          placeholder="اكتب إجابة محدش هيفكر فيها"
          className="min-h-16 w-full rounded-3xl bg-transparent px-12 text-center text-xl font-bold outline-none placeholder:text-base placeholder:font-normal placeholder:text-ink-soft/50 disabled:text-ink"
          aria-describedby="answer-hint"
        />
        <AnimatePresence>
          {status === 'confirmed' && (
            <motion.span
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 20 }}
              className="absolute end-4 grid size-9 place-items-center rounded-full bg-success text-white"
            >
              <Check className="size-5" strokeWidth={3} aria-hidden />
            </motion.span>
          )}
          {status === 'pending' && (
            <span className="absolute end-4 grid size-9 place-items-center">
              <Loader2 className="size-6 animate-spin text-ink-soft motion-reduce:animate-none" aria-hidden />
            </span>
          )}
        </AnimatePresence>
      </div>
      <p id="answer-hint" className="text-center text-xs text-ink-soft">
        التشكيل والهمزات والمسافات مش بتفرق. لو حد كتب نفس إجابتك، الاتنين ما ياخدوش نقط.
      </p>
      <button type="submit" hidden aria-hidden tabIndex={-1} />
    </form>
  )
}
