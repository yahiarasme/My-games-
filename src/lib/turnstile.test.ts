import { describe, expect, it } from 'vitest'
import { getCaptchaToken, turnstileEnabled } from './turnstile'
import { errorMessage } from './errors'

describe('turnstile', () => {
  it('does nothing while no site key is configured', async () => {
    expect(turnstileEnabled).toBe(false)
    await expect(getCaptchaToken()).resolves.toBeUndefined()
  })
  it('maps Supabase captcha errors to a friendly message', () => {
    expect(errorMessage(new Error('captcha verification process failed'))).toContain('روبوت')
  })
})
