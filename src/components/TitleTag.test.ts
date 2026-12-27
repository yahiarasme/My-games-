import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TITLES } from '@/economy/titles'
import { TitleTag } from './TitleTag'

const render = (sku: string, name: string) => renderToStaticMarkup(createElement(TitleTag, { title: { sku, name } }))

describe('title signatures', () => {
  it('assigns nine distinct signatures while preserving SKU and readable Arabic names', () => {
    const looks = TITLES.map(item => {
      const markup = render(item.id, item.name)
      expect(markup).toContain(`data-title="${item.id}"`)
      expect(markup).toContain(item.name)
      expect(markup).toContain('aria-hidden="true"')
      return markup.match(/title-tag (tt-[^"]+)/)?.[1]
    })
    expect(looks.every(Boolean)).toBe(true)
    expect(new Set(looks).size).toBe(TITLES.length)
  })

  it('uses the editable server name and provides a neutral signature for a new SKU', () => {
    expect(render('title-basha', 'الباشا الكبير')).toContain('الباشا الكبير')
    const markup = render('title-future', 'لقب جديد')
    expect(markup).toContain('tt-neutral')
    expect(markup).toContain('لقب جديد')
  })
})
