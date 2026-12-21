/** The 4–5 words of a طلّع المشترك round, shown as chips above the answer box and on the reveal. */
export function CommonWords({ words }: { words: string[] }) {
  return (
    <ul aria-label="الكلمات" className="flex flex-wrap justify-center gap-2" dir="rtl">
      {words.map(word => (
        <li key={word}
          className="min-h-10 rounded-xl bg-primary/25 px-3 py-1.5 text-lg font-bold text-ink ring-1 ring-line wrap-anywhere">
          <bdi>{word}</bdi>
        </li>
      ))}
    </ul>
  )
}
