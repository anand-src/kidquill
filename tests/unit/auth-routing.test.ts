import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { authCallbackPath, authRedirectTarget, authRedirectUrl, isAuthPath, readAuthFragment, readAuthQuery, resetPasswordPath, studentAuthPaths } from '../../src/features/auth/routing'

describe('authentication routing', () => {
  it('returns every flow through the rewritten callback route', () => {
    expect(authRedirectTarget('recovery')).toBe('/auth/callback?kidquill_auth=recovery')
    expect(authRedirectTarget('confirm')).toBe('/auth/callback?kidquill_auth=confirm')
    expect(authRedirectUrl('https://learn-kidquill.vercel.app', 'oauth'))
      .toBe('https://learn-kidquill.vercel.app/auth/callback?kidquill_auth=oauth')
    expect(authCallbackPath).toBe('/auth/callback')
    expect(resetPasswordPath).toBe('/auth/reset-password')
  })

  it('recognises auth paths but not look-alikes', () => {
    for (const path of ['/auth', '/auth/callback', '/auth/reset-password']) expect(isAuthPath(path), path).toBe(true)
    for (const path of ['/', '/account', '/author', '/admin']) expect(isAuthPath(path), path).toBe(false)
  })

  it('rewrites clean auth entry points to the SPA on Vercel', () => {
    const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8'))
    for (const source of [...studentAuthPaths, '/auth/:path*', '/kq-studio-7x9m4v2p/:path*']) {
      expect(rewrites).toContainEqual({ source, destination: '/index.html' })
    }
  })

  it('reads implicit-flow recovery credentials from the fragment', () => {
    expect(readAuthFragment('#access_token=abc&refresh_token=def&type=recovery'))
      .toEqual({ accessToken: 'abc', refreshToken: 'def', type: 'recovery' })
    expect(readAuthFragment('#/access_token=abc&refresh_token=def&type=recovery').accessToken).toBe('abc')
    expect(readAuthFragment('#/learn')).toEqual({})
    expect(readAuthFragment('')).toEqual({})
  })

  it('reads PKCE, OTP and provider errors from the query', () => {
    expect(readAuthQuery('?kidquill_auth=recovery&code=xyz'))
      .toMatchObject({ mode: 'recovery', code: 'xyz', providerError: false })
    expect(readAuthQuery('?kidquill_auth=confirm&token_hash=abc'))
      .toMatchObject({ mode: 'confirm', tokenHash: 'abc' })
    expect(readAuthQuery('?error=access_denied').providerError).toBe(true)
    expect(readAuthQuery('?kidquill_auth=other').mode).toBeUndefined()
  })
})
