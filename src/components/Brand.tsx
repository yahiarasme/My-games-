import { navigate } from '@/lib/router'

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => navigate('/')}
      className="inline-flex items-center gap-2 rounded-xl"
      aria-label="قِشطة – Eshta، الصفحة الرئيسية"
    >
      <img src={`${import.meta.env.BASE_URL}brand/eshta.png`} alt="قِشطة"
        className={compact ? 'w-20 py-1.5' : 'w-28'} />
    </button>
  )
}
