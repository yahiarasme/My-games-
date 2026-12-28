export function LegalFooter({ compact = false }: { compact?: boolean }) {
  const link = 'underline underline-offset-4' + (compact ? ' inline-flex min-h-8 items-center px-1' : '')
  return (
    <footer className={`flex flex-wrap justify-center gap-x-5 gap-y-2 text-ink-soft ${compact ? 'text-[11px]' : 'pb-3 text-xs'}`}>
      <a className={link} href={`${import.meta.env.BASE_URL}how-to-play/`}>إزاي تلعب</a>
      <a className={link} href={`${import.meta.env.BASE_URL}privacy/`}>
        {compact ? 'الخصوصية' : 'سياسة الخصوصية / Privacy'}
      </a>
      <a className={link} href={`${import.meta.env.BASE_URL}terms/`}>
        {compact ? 'الشروط' : 'شروط الاستخدام / Terms'}
      </a>
    </footer>
  )
}
