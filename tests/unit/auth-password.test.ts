import { describe, expect, it } from 'vitest'
import { passwordChecks, passwordProblem } from '../../src/features/auth/password'

describe('password guidance', () => {
  it('reports each requirement independently', () => {
    const weak = passwordChecks('abc')
    expect(weak.find(check => check.id === 'length')?.met).toBe(false)
    const strong = passwordChecks('Correct-Horse9')
    expect(strong.every(check => check.met)).toBe(true)
  })

  it('blocks short and mismatched passwords', () => {
    expect(passwordProblem('short', 'short')).toBe('Use at least 8 characters.')
    expect(passwordProblem('longenough1', 'longenough2')).toBe('The passwords do not match.')
    expect(passwordProblem('longenough1', 'longenough1')).toBe('')
  })
})
