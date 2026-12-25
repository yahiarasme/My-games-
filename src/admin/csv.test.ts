import { describe, expect, it } from 'vitest'
import { csvToQuestions, parseCsv, questionsToCsv, TEMPLATE_CSV, toCsv } from './csv'
import type { AdminQuestion } from './types'

describe('parseCsv', () => {
  it('handles BOM, quotes, escaped quotes, commas and newlines inside quotes, CRLF', () => {
    const text = '﻿a,b,c\r\n"x, y","he said ""hi""","line1\nline2"\r\n\r\n1,,3\n'
    expect(parseCsv(text)).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'he said "hi"', 'line1\nline2'],
      ['1', '', '3'],
    ])
  })

  it('round-trips through toCsv', () => {
    const rows = [['سؤال، بفاصلة', 'عادي', ' مسافة '], ['"اقتباس"', '', 'سطر\nجديد']]
    expect(parseCsv(toCsv(rows))).toEqual(rows)
  })
})

describe('csvToQuestions', () => {
  it('maps the template rows, including aliases and options', () => {
    const { rows, missing } = csvToQuestions(TEMPLATE_CSV)
    expect(missing).toEqual([])
    expect(rows).toHaveLength(5)
    expect(rows[0]).toMatchObject({ game_type: 'closest', numeric_target: '114', numeric_unit: 'سورة', status: 'published' })
    expect(rows[1].accepted_answers).toEqual([
      { answer: 'مصر', aliases: ['جمهورية مصر العربية'] },
      { answer: 'السعودية', aliases: ['المملكة العربية السعودية', 'المملكة'] },
      { answer: 'الأردن', aliases: [] },
    ])
    expect(rows[2]).toMatchObject({ game_type: 'common', options: ['تفاح', 'موز', 'برتقال', 'عنب'], accepted_answers: [{ answer: 'فاكهة', aliases: [] }] })
    expect(rows[3].game_type).toBe('who_am_i')
    expect(rows[3].options).toHaveLength(9)
    expect(rows[4]).toMatchObject({ options: ['الفطار', 'الغدا', 'العشا'], pack: 'أسئلة خفيفة' })
  })

  it('reports missing required columns', () => {
    expect(csvToQuestions('foo,bar\n1,2').missing).toEqual(['game_type', 'difficulty', 'question'])
  })

  it('exports what it imports', () => {
    const q: AdminQuestion = {
      id: '1', game_type: 'unique_answer', prompt: 'اذكر دولة عربية', difficulty: 'easy',
      status: 'draft', numeric_unit: null, options: null, source: null, pack_id: null, pack_name: 'حزمة',
      numeric_target: null, accepted_answers: [{ answer: 'مصر', aliases: ['ج.م.ع', 'مصر العربية'] }],
      times_played: 0, created_at: '', updated_at: '',
    }
    const back = csvToQuestions(questionsToCsv([q])).rows[0]
    expect(back).toMatchObject({ game_type: 'unique_answer', prompt: q.prompt, pack: 'حزمة', accepted_answers: q.accepted_answers })
  })
})

describe('أنا مين؟', () => {
  it('keeps the category and all three tiers through export and import', () => {
    const row = csvToQuestions(TEMPLATE_CSV).rows.find(q => q.game_type === 'who_am_i')!
    const entry: AdminQuestion = {
      id: 'who', game_type: 'who_am_i', prompt: row.prompt, pack_name: row.pack!, pack_id: null,
      difficulty: 'medium', status: 'draft', source: row.source!, options: row.options!,
      accepted_answers: row.accepted_answers!, numeric_target: null, numeric_unit: null,
      times_played: 0, created_at: '', updated_at: '',
    }
    const copy = csvToQuestions(questionsToCsv([entry])).rows[0]
    expect(copy.options?.[0]).toBe('صحابية')
    expect(copy.options).toEqual(row.options)
    expect(copy.accepted_answers).toEqual(row.accepted_answers)
    expect(copy.prompt).toBe(row.prompt)
  })
})
