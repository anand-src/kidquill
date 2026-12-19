// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { prefersReducedMotion, shouldPlayIntro, type IntroContext } from '../../src/features/intro/intro-gate'

const base: IntroContext = {
  pathname: '/',
  search: '',
  hash: '',
  motionReduced: false,
  hasStoredSession: false,
  alreadyPlayed: false,
}

afterEach(() => { delete document.documentElement.dataset.motion })

describe('entrance animation gate', () => {
  it('plays once for a signed-out first visit', () => {
    expect(shouldPlayIntro(base)).toBe(true)
    expect(shouldPlayIntro({ ...base, pathname: '/practice/c' })).toBe(true)
  })

  it('never replays in the same session', () => {
    expect(shouldPlayIntro({ ...base, alreadyPlayed: true })).toBe(false)
  })

  it('respects reduced motion', () => {
    expect(shouldPlayIntro({ ...base, motionReduced: true })).toBe(false)
  })

  it('skips returning authenticated learners', () => {
    expect(shouldPlayIntro({ ...base, hasStoredSession: true })).toBe(false)
  })

  it('skips the quiz player, results and account screens', () => {
    for (const pathname of ['/quiz/abc', '/results/abc', '/account']) {
      expect(shouldPlayIntro({ ...base, pathname })).toBe(false)
    }
  })

  it('skips auth pages, callbacks and recovery links', () => {
    for (const pathname of ['/sign-in', '/sign-up', '/verify-email', '/forgot-password', '/reset-password', '/auth/callback', '/auth/reset-password']) {
      expect(shouldPlayIntro({ ...base, pathname })).toBe(false)
    }
    expect(shouldPlayIntro({ ...base, pathname: '/auth/callback', search: '?kidquill_auth=oauth&code=abc' })).toBe(false)
    expect(shouldPlayIntro({ ...base, pathname: '/auth/callback', search: '?error=access_denied' })).toBe(false)
    expect(shouldPlayIntro({ ...base, hash: '#access_token=abc&refresh_token=def&type=recovery' })).toBe(false)
  })

  it('skips the Studio portal', () => {
    expect(shouldPlayIntro({ ...base, pathname: '/kq-studio-7x9m4v2p/login' })).toBe(false)
  })

  it('lets the explicit app motion setting override the OS preference', () => {
    document.documentElement.dataset.motion = 'full'
    expect(prefersReducedMotion()).toBe(false)
    document.documentElement.dataset.motion = 'reduced'
    expect(prefersReducedMotion()).toBe(true)
  })
})
