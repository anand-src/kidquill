import { describe, expect, it } from 'vitest'
import { maskEmail, otpDigits, otpLength, sanitizeOtp } from '../../src/features/auth/otp'

describe('email OTP helpers', () => {
  it('keeps only six digits', () => {
    expect(otpLength).toBe(6)
    expect(sanitizeOtp('12a3 4567')).toBe('123456')
    expect(sanitizeOtp('12345')).toBe('12345')
    expect(sanitizeOtp('')).toBe('')
  })

  it('maps a code onto one box per digit', () => {
    expect(otpDigits('123')).toEqual(['1', '2', '3', '', '', ''])
    expect(otpDigits('123456')).toHaveLength(6)
  })

  it('masks the recipient address without hiding the domain', () => {
    expect(maskEmail('anandsharma2464@gmail.com')).toBe('an•••••••••••••@gmail.com')
    expect(maskEmail('ab@example.com')).toBe('ab•@example.com')
    expect(maskEmail('not-an-email')).toBe('not-an-email')
  })
})
