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
    QRCode.toString(url, { type: 'svg', margin: 4, color: { dark: '#142343', light: '#ffffff' } })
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
    <Card className="invite flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-sm text-ink-soft">كود الأوضة</span>
          <span className="num invite-code font-extrabold" aria-label={code.split('').join(' ')}>
            {code}
          </span>
        </div>
        {qr && (
          <div
            className="invite-qr shrink-0 overflow-hidden rounded-xl bg-white"
            role="img"
            aria-label="امسح الكود عشان تدخل الأوضة"
            dangerouslySetInnerHTML={{ __html: qr }}
          />
        )}
      </div>
      <div className="invite-actions grid grid-cols-2 gap-2 border-t border-white/20 pt-3">
        <Button size="sm" className="gap-1.5 rounded-xl px-2 ring-0" variant="secondary" onClick={share}>
          <Share2 className="size-4 shrink-0" aria-hidden /> اعزم صحابك
        </Button>
        <Button size="sm" className="invite-copy gap-1.5 rounded-xl px-2" variant="ghost" onClick={copy} aria-label={copied ? 'اتنسخ اللينك' : 'انسخ اللينك'}>
          {copied ? <Check className="size-4 shrink-0 text-success" aria-hidden /> : <Copy className="size-4 shrink-0" aria-hidden />}
          <span aria-live="polite">{copied ? 'اتنسخ' : 'انسخ اللينك'}</span>
        </Button>
      </div>
    </Card>
  )
}
