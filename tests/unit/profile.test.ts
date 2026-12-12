import { describe, expect, it } from 'vitest'
import { normalizeDisplayName } from '../../src/lib/profile'
import { safeDestination } from '../../src/features/auth/destination'

describe('display name metadata', () => {
  it('trims, preserves Unicode and allows an empty optional name', () => {
    expect(normalizeDisplayName('  Ananya Learner  ')).toBe('Ananya Learner')
    expect(normalizeDisplayName('अनन्या')).toBe('अनन्या')
    expect(normalizeDisplayName('李雷')).toBe('李雷')
    expect(normalizeDisplayName('   ')).toBe('')
  })
  it('rejects names over 80 characters and control characters', () => {
    expect(() => normalizeDisplayName('a'.repeat(81))).toThrow(/80/)
    expect(normalizeDisplayName('a'.repeat(80))).toHaveLength(80)
    expect(() => normalizeDisplayName('bad\u0000name')).toThrow(/control/)
    expect(() => normalizeDisplayName('line\nbreak')).toThrow(/control/)
  })
})

describe('post-authentication destinations', () => {
  it('accepts only internal student routes', () => {
    expect(safeDestination('/learn/c')).toBe('/learn/c')
    expect(safeDestination(encodeURIComponent('/quiz/abc?x=1'))).toBe('/quiz/abc?x=1')
    expect(safeDestination('/')).toBe('/')
  })
  it('rejects external, protocol-relative, auth-loop and malformed destinations', () => {
    expect(safeDestination('https://evil.example')).toBeUndefined()
    expect(safeDestination('//evil.example')).toBeUndefined()
    expect(safeDestination('/\\evil')).toBeUndefined()
    expect(safeDestination('/sign-in')).toBeUndefined()
    expect(safeDestination('/sign-up?next=%2Flearn')).toBeUndefined()
    expect(safeDestination('/verify-email')).toBeUndefined()
    expect(safeDestination('/welcome')).toBeUndefined()
    expect(safeDestination('/auth/callback')).toBeUndefined()
    expect(safeDestination('/practice/../kq-studio-7x9m4v2p/login')).toBeUndefined()
    expect(safeDestination('/VERIFY-EMAIL/')).toBeUndefined()
    expect(safeDestination('/\n/evil.example')).toBeUndefined()
    expect(safeDestination('')).toBeUndefined()
    expect(safeDestination(undefined)).toBeUndefined()
  })
})
