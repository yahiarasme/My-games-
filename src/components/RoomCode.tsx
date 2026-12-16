import { Check, Copy, Share2 } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { roomUrl } from '@/lib/router'

export function RoomCode({ code }: { code: string }) {
  const url = roomUrl(code)
  const [qr, setQr] = useState<string | null>(null)
  const [manual, setManual] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    QRCode.toString(url, { type: 'svg', margin: 0, color: { dark: '#212121', light: '#0000' } })
      .then((svg) => !cancelled && setQr(svg))
      .catch(() => setQr(null))
    return () => {
      cancelled = true
    }
  }, [url])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setManual(false)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setManual(true)
    }
  }

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'لَمّة', text: `تعال العب معنا! رمز الغرفة: ${code}`, url })
        return
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    await copy()
  }

  return (
    <Card className="flex flex-wrap items-center gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm text-ink-soft">رمز الغرفة</span>
        <span className="num text-start text-4xl font-bold tracking-[0.2em]" aria-label={code.split('').join(' ')}>
          {code}
        </span>
        <div className="mt-2 flex gap-2 whitespace-nowrap">
          <Button size="sm" variant="secondary" onClick={share}>
            <Share2 className="size-4" aria-hidden /> دعوة
          </Button>
          <Button size="sm" variant="ghost" onClick={copy} aria-label="نسخ الرابط">
            {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? 'تم' : 'نسخ'}
          </Button>
        </div>
      </div>
      {qr && (
        <div
          className="size-28 shrink-0 rounded-2xl bg-bg p-2.5"
          role="img"
          aria-label="رمز QR للانضمام إلى الغرفة"
          dangerouslySetInnerHTML={{ __html: qr }}
        />
      )}
      {manual && (
        <label className="flex w-full flex-col gap-2 text-sm">
          تعذّر النسخ التلقائي. انسخ رابط الدعوة من هنا
          <input dir="ltr" className="rounded-xl bg-bg p-3" readOnly value={url} onFocus={e => e.target.select()} />
        </label>
      )}
    </Card>
  )
}
