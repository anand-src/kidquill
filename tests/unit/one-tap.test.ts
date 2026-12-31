// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { webcrypto } from 'node:crypto'
import {
  clearOneTapSuppression, hashNonce, markOneTapDismissed, oneTapRouteEligible, oneTapSuppressed,
  randomNonce, suppressOneTap,
} from '../../src/features/auth/one-tap'
import { consumePendingWelcome, markPendingWelcome } from '../../src/features/auth/session-flags'

beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto)
  sessionStorage.clear()
})
afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe('Google One Tap helpers', () => {
  it('only offers One Tap on ordinary learner routes', () => {
    for (const pathname of ['/', '/practice', '/practice/c', '/library', '/leaderboard', '/progress']) {
      expect(oneTapRouteEligible(pathname)).toBe(true)
    }
    for (const pathname of ['/quiz/abc', '/results/abc', '/account', '/sign-in', '/sign-up', '/verify-email', '/forgot-password', '/reset-password', '/auth/callback', '/kq-studio-7x9m4v2p']) {
      expect(oneTapRouteEligible(pathname)).toBe(false)
    }
  })

  it('creates a random nonce and a different SHA-256 hash', async () => {
    const first = randomNonce()
    const second = randomNonce()
    expect(first).toMatch(/^[0-9a-f]{64}$/)
    expect(first).not.toBe(second)
    const hashed = await hashNonce(first)
    expect(hashed).toMatch(/^[0-9a-f]{64}$/)
    expect(hashed).not.toBe(first)
    expect(await hashNonce(first)).toBe(hashed)
  })

  it('suppresses One Tap after an explicit sign-out', () => {
    const now = 1_700_000_000_000
    suppressOneTap(30 * 60_000, now)
    expect(oneTapSuppressed(now + 1000)).toBe(true)
    expect(oneTapSuppressed(now + 30 * 60_000 + 1)).toBe(false)
    clearOneTapSuppression()
    expect(oneTapSuppressed(now + 1000)).toBe(false)
  })

  it('respects a dismissal for the rest of the tab', () => {
    markOneTapDismissed()
    expect(oneTapSuppressed()).toBe(true)
    clearOneTapSuppression()
    expect(oneTapSuppressed()).toBe(false)
  })

  it('consumes the welcome marker exactly once', () => {
    expect(consumePendingWelcome()).toBe(false)
    markPendingWelcome()
    expect(consumePendingWelcome()).toBe(true)
    expect(consumePendingWelcome()).toBe(false)
  })
})
