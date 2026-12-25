import { describe, expect, it, vi } from 'vitest'
import { answerProblem } from './useAnswerSubmission'

vi.mock('@/lib/api', () => ({ api: {} }))

describe('answerProblem', () => {
  it('accepts an emoji-only option in امشي مع الأغلبية', () => {
    expect(answerProblem('majority', '🔥')).toBeNull()
    expect(answerProblem('majority', 'قمر')).toBeNull()
    expect(answerProblem('majority', ' ')).toBe('invalid_answer')
  })

  it('still asks typed answers for a letter or a number', () => {
    expect(answerProblem('unique_answer', '🔥')).toBe('invalid_answer')
    expect(answerProblem('unique_answer', 'مصر')).toBeNull()
  })
})
