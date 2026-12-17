import { Check, Copy, Share2 } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { roomUrl } from '@/lib/router'

export function RoomCode({ code }: { code: string }) {
  const url = roomUrl(code)
  const [qr, setQr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    QRCode.toString(url, { type: 'svg', margin: 0, color: { dark: '#142343', light: '#0000' } })
      .then((svg) => !cancelled && setQr(svg))
      .catch(() => setQr(null))
    return () => {
      cancelled = true
    }
  }, [url])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable: the code is visible anyway */
    }
  }

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'قِشطة', text: `تعالى نلعب قِشطة! كود الأوضة ${code}`, url })
        return
      } catch {
        /* cancelled */
      }
    }
    await copy()
  }

  return (
    <Card className="invite flex items-center gap-3 p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm text-ink-soft">كود الأوضة</span>
        <span className="num text-start text-[clamp(1.25rem,7vw,2rem)] font-extrabold tracking-[0.08em]" aria-label={code.split('').join(' ')}>
          {code}
        </span>
        <div className="mt-2 flex flex-wrap gap-2 whitespace-nowrap">
          <Button size="sm" className="px-2" variant="secondary" onClick={share}>
            <Share2 className="size-4" aria-hidden /> اعزم صحابك
          </Button>
          <Button size="sm" className="px-2" variant="ghost" onClick={copy} aria-label="انسخ اللينك">
            {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? 'اتنسخ' : 'انسخ اللينك'}
          </Button>
        </div>
      </div>
      {qr && (
        <div
          className="size-28 shrink-0 rounded-xl bg-white p-3"
          role="img"
          aria-label="امسح الكود عشان تدخل الأوضة"
          dangerouslySetInnerHTML={{ __html: qr }}
        />
      )}
    </Card>
  )
}
