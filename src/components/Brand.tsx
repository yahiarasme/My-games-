import { navigate } from '@/lib/router'

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => navigate('/')}
      className="inline-flex items-center gap-2 rounded-xl"
      aria-label="قِشطة، الصفحة الرئيسية"
    >
      <img src={`${import.meta.env.BASE_URL}avatars/cream.webp`} alt="" className={compact ? 'size-8' : 'size-11'} />
      <span className={compact ? 'text-xl font-bold' : 'text-3xl font-bold'}>قِشطة</span>
    </button>
  )
}
