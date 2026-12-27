import { useLayoutEffect, useRef } from 'react'

/** One line of a player's name, as large as it can be. Names run to 24 characters, and some are all wide ones. */
export function FitText({ text, max, min, width, className }: {
  text: string; max: number; min: number; width: number; className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    const fit = () => {
      node.style.maxWidth = 'none'
      // Its own width, not what the box around it would allow.
      node.style.width = 'max-content'
      node.style.fontSize = max + 'px'
      const size = Math.max(min, Math.min(max, (max * width) / node.offsetWidth))
      node.style.fontSize = size + 'px'
      node.style.width = ''
      // Whatever still does not fit at the smallest size ends in an ellipsis.
      node.style.maxWidth = width + 1 + 'px'
    }
    fit()
    // The webfont may land after the first measure.
    let live = true
    void document.fonts?.ready.then(() => {
      if (live) fit()
    })
    return () => {
      live = false
    }
  }, [text, max, min, width])
  return <span ref={ref} dir="auto" className={'fit-text ' + (className ?? '')}>{text}</span>
}
