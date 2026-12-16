import { navigate } from '@/lib/router'

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => navigate('/')}
      className="inline-flex items-center gap-2 rounded-xl"
      aria-label="لَمّة، الصفحة الرئيسية"
    >
      <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className={compact ? 'size-8' : 'size-11'} />
      <span className={compact ? 'text-xl font-bold' : 'text-3xl font-bold'}>لَمّة</span>
    </button>
  )
}
