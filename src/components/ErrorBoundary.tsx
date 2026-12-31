import { Component, type ErrorInfo, type ReactNode } from 'react'
import { reportError } from '@/lib/errorLog'

/** A crash in one screen shows a way back instead of a blank page, and tells us about it. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError('react', error, info.componentStack?.split('\n').slice(1, 3).join(' ').trim())
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6 text-center" dir="rtl">
        <p className="text-lg font-bold">حاجة عطّلت عندنا</p>
        <p className="text-sm opacity-70">بلّغنا نفسنا بالمشكلة. ارجع للرئيسية وجرّب تاني.</p>
        <a href={import.meta.env.BASE_URL} className="rounded-2xl bg-ink px-6 py-3 font-semibold text-white">الرئيسية</a>
      </div>
    )
  }
}
