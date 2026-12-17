export function LegalFooter() {
  return (
    <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 pb-3 text-xs text-ink-soft">
      <a className="underline underline-offset-4" href={`${import.meta.env.BASE_URL}privacy/`}>سياسة الخصوصية / Privacy</a>
      <a className="underline underline-offset-4" href={`${import.meta.env.BASE_URL}terms/`}>شروط الاستخدام / Terms</a>
    </footer>
  )
}
