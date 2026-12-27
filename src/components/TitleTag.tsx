import { cn } from '@/lib/cn'

/** A title under a name. Text only, so it reads the same in a lobby, on a podium and in the shop. */
export function TitleTag({ children, className }: { children: string; className?: string }) {
  return (
    <span className={cn('inline-block max-w-full truncate rounded-full bg-reward/70 px-2 py-0.5 text-xs font-bold text-ink', className)}>
      {children}
    </span>
  )
}
