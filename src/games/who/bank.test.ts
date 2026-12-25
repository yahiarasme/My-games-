import { describe, it, expect } from 'vitest'
import { csvToQuestions } from '@/admin/csv'
import bank from '../../../supabase/seed/who_am_i.csv?raw'

describe('who_am_i starter bank', () => {
  const { rows, missing } = csvToQuestions(bank)
  it('reserves a three-category final after twenty distinct people', () => {
    expect(missing).toEqual([])
    expect(new Set(rows.map(row => row.accepted_answers?.[0].answer)).size).toBe(23)
    expect(new Set(rows.map(row => row.options?.[0])).size).toBe(3)
  })
  it('validates all 207 hints, sources and pack labels', () => {
    for (const row of rows) {
      expect(row.game_type).toBe('who_am_i')
      expect(row.pack).toBe('أنا مين؟ · شخصيات إسلامية')
      expect(row.accepted_answers).toHaveLength(1)
      expect(row.source).toBeTruthy()
      const clues = [row.prompt, ...(row.options ?? []).slice(1)]
      expect(clues).toHaveLength(9)
      expect(new Set(clues).size).toBe(9)
      expect(clues.every(c => !!c.trim() && c.length <= 200)).toBe(true)
    }
  })
})
