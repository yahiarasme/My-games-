import { useEffect, useState } from 'react'
import { adminApi } from './adminApi'
import type { FakkaHealth } from './types'
import { Banner } from './ui'

export const ALERT_LABEL: Record<string, string> = {
  wallet_mismatch: 'رصيد محفظة لا يطابق السجل',
  reward_stuck: 'مكافآت مباريات متأخرة عن التسليم',
  delivery_stopped: 'مهمة تسليم المكافآت متوقفة',
  evidence_unresolved: 'مباريات بلا بيانات كافية لحساب المكافأة',
  check_failed: 'فشل فحص المراقبة نفسه',
}

/** The lines to show: one per open alert, plus one when the monitor itself has stopped. Empty when all is well. */
export function healthLines(h: FakkaHealth): string[] {
  const lines = h.open.map((a) => ALERT_LABEL[a.kind] ?? a.kind)
  if (h.monitor_stale) lines.push('مراقب الفكّة نفسه لم يشتغل من أكتر من ١٥ دقيقة')
  return lines
}

export function FakkaHealthBanner() {
  const [health, setHealth] = useState<FakkaHealth | null>(null)
  useEffect(() => {
    let live = true
    const load = () => adminApi.fakkaHealth().then((h) => live && setHealth(h)).catch(() => {})
    void load()
    const t = window.setInterval(() => void load(), 60_000)
    return () => {
      live = false
      window.clearInterval(t)
    }
  }, [])
  if (!health) return null
  const lines = healthLines(health)
  if (lines.length === 0) return null
  return (
    <Banner tone="error">
      <strong>تنبيه الفكّة:</strong> {lines.join(' · ')}
    </Banner>
  )
}
