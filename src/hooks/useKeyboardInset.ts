import { useEffect } from 'react'

/**
 * Keeps pinned footers above the on-screen keyboard. Browsers that resize the layout viewport
 * (Chrome with interactive-widget=resizes-content) need nothing; on iOS the keyboard overlays the page,
 * so the gap between the layout and visual viewport is exposed as --kb-inset for the footer to sit on.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const root = document.documentElement
    const update = () => {
      root.style.setProperty('--visible-height', Math.round(vv.height) + 'px')
      root.style.setProperty('--visible-top', Math.round(vv.offsetTop) + 'px')
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      root.style.setProperty('--kb-inset', `${Math.round(inset)}px`)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      root.style.removeProperty('--kb-inset')
      root.style.removeProperty('--visible-height')
      root.style.removeProperty('--visible-top')
    }
  }, [])
}
