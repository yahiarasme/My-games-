import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { serverNow } from '@/lib/clock'
import { clearDraft, loadDraft, saveDraft } from '@/lib/drafts'
import { errorMessage, toApiError } from '@/lib/errors'
import { parseAnswerNumber } from '@/lib/numbers'
import type { RoundView } from '@/lib/types'
import { uuid } from '@/lib/uuid'

/**
 * editing   – local draft only, never shown as submitted
 * pending   – sent (or being retried) with a fixed idempotency key; not yet confirmed
 * confirmed – the server returned a receipt (or the snapshot shows one)
 * rejected  – the server refused it (e.g. round closed)
 */
export type SubmitStatus = 'editing' | 'pending' | 'confirmed' | 'rejected'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Mirrors the server's checks closely enough to catch obvious mistakes before sending. */
export function answerProblem(gameType: RoundView['game_type'], answer: string): string | null {
  if (gameType === 'closest') return parseAnswerNumber(answer) === null ? 'invalid_number' : null
  const text = answer.trim()
  return text.length === 0 || text.length > 60 || !/[\p{L}\p{N}]/u.test(text) ? 'invalid_answer' : null
}

export function useAnswerSubmission(round: RoundView, lowest: number | undefined, playerId: string, graceMs: number, onSettled: () => void) {
  const roundId = round.id
  const gameType = round.game_type
  const needsPick = !round.is_final && (gameType === 'closest' || gameType === 'unique_answer')
  const deadline = Date.parse(round.deadline_at)
  const confirmedAnswer = round.my_submission?.answer ?? null

  const confirmedPick = round.my_submission?.point_pick ?? null
  const [selected, setPickState] = useState<number | null>(confirmedPick)
  const pick = needsPick ? (selected ?? lowest ?? null) : null
  const [answer, setAnswerState] = useState('')
  const [status, setStatus] = useState<SubmitStatus>(confirmedAnswer !== null ? 'confirmed' : 'editing')
  const [message, setMessage] = useState<string | null>(null)

  const alive = useRef(true)
  const sending = useRef(false)
  const confirmedRef = useRef(confirmedAnswer !== null)
  const settled = useRef(onSettled)
  settled.current = onSettled

  const send = useCallback(
    async (value: string, key: string, points: number | null) => {
      if (sending.current) return
      sending.current = true
      let attempt = 0
      try {
        while (alive.current && !confirmedRef.current) {
          try {
            const receipt = await api.submitAnswer(roundId, value, key, points)
            setPickState(receipt.point_pick)
            confirmedRef.current = true
            setStatus('confirmed')
            setMessage(null)
            await clearDraft(roundId, playerId)
            settled.current()
            return
          } catch (e) {
            const err = toApiError(e)
            if (err.isNetwork) {
              if (serverNow() > deadline + graceMs) {
                // It may still have landed; the next snapshot tells us either way.
                setMessage('لم نتأكد بعد من وصول إجابتك قبل انتهاء الوقت.')
                settled.current()
                return
              }
              attempt += 1
              setMessage('الاتصال متقطع، نعيد إرسال إجابتك…')
              await sleep(Math.min(4_000, 500 * 2 ** attempt) * (0.5 + Math.random()))
              continue
            }
            if (err.code === 'already_submitted') {
              settled.current()
              return
            }
            if (['invalid_number', 'invalid_answer', 'invalid_point_pick', 'point_pick_used'].includes(err.code)) {
              const retryPick = err.code === 'invalid_number' || err.code === 'invalid_answer' ? points : null
              setPickState(retryPick)
              if (retryPick === null && needsPick) settled.current()
              setStatus('editing')
              setMessage(errorMessage(err))
              await saveDraft(roundId, playerId, { answer: value, pick: retryPick, status: 'draft', updatedAt: Date.now() })
              return
            }
            setStatus('rejected')
            setMessage(errorMessage(err))
            await clearDraft(roundId, playerId)
            settled.current()
            return
          }
        }
      } finally {
        sending.current = false
      }
    },
    [roundId, playerId, deadline, graceMs, needsPick],
  )

  // The server snapshot is the source of truth for "confirmed".
  useEffect(() => {
    if (confirmedAnswer === null) return
    confirmedRef.current = true
    setPickState(confirmedPick)
    setAnswerState(confirmedAnswer)
    setStatus('confirmed')
    setMessage(null)
    void clearDraft(roundId, playerId)
  }, [confirmedAnswer, confirmedPick, roundId, playerId])

  // Restore a local draft (or resume a pending submission) for this round.
  useEffect(() => {
    alive.current = true
    let cancelled = false
    void loadDraft(roundId, playerId).then((draft) => {
      if (cancelled || confirmedRef.current || !draft) return
      setAnswerState(draft.answer)
      setPickState(draft.pick ?? null)
      if ((draft.pick || !needsPick) && draft.status === 'pending' && draft.idempotencyKey && serverNow() <= deadline + graceMs) {
        setStatus('pending')
        void send(draft.answer, draft.idempotencyKey, needsPick ? (draft.pick ?? null) : null)
      }
    })
    return () => {
      cancelled = true
      alive.current = false
    }
  }, [roundId, playerId, deadline, graceMs, send, needsPick])

  const setAnswer = useCallback(
    (value: string) => {
      setAnswerState(value)
      setMessage(null)
      void saveDraft(roundId, playerId, { answer: value, pick, status: 'draft', updatedAt: Date.now() })
    },
    [roundId, playerId, pick],
  )

  const setPick = (value: number) => {
    setPickState(value)
    setMessage(null)
    void saveDraft(roundId, playerId, { answer, pick: value, status: 'draft', updatedAt: Date.now() })
  }

  const submit = useCallback(async () => {
    if (status !== 'editing' || serverNow() >= deadline) return
    if (needsPick && pick === null) {
      setMessage('اختر قيمة النقاط قبل الإرسال.')
      return
    }
    const problem = answerProblem(gameType, answer)
    if (problem) {
      setMessage(errorMessage(new Error(problem)))
      return
    }
    const key = uuid()
    setStatus('pending')
    await saveDraft(roundId, playerId, { answer, pick, status: 'pending', idempotencyKey: key, updatedAt: Date.now() })
    setMessage(null)
    await send(answer, key, pick)
  }, [answer, pick, needsPick, gameType, deadline, status, roundId, playerId, send])

  return { answer, setAnswer, needsPick, pick, setPick, submit, status, message }
}
