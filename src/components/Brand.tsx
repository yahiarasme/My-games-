import { navigate } from '@/lib/router'

export function Brand({ wordmark = false, compact = false }: { wordmark?: boolean; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => navigate('/')}
      className="inline-flex items-center gap-2 rounded-xl"
      aria-label="قِشطة – Eshta، الصفحة الرئيسية"
    >
      {wordmark ? <img src={`${import.meta.env.BASE_URL}brand/eshta.png`} alt="قِشطة"
        className={compact ? 'w-20 py-1.5' : 'w-28'} /> : (<>
        <img src={`${import.meta.env.BASE_URL}avatars/cream.webp`} alt="" className="size-8" />
        <span className="text-sm font-bold">قِشطة – Eshta</span>
      </>)}
    </button>
  )
}
