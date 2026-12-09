import { describe, expect, it } from 'vitest'
import { friendlyAuthError } from '../../src/features/auth/errors'

describe('authentication error messages', () => {
  it('explains common Supabase failures', () => {
    expect(friendlyAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials' }))
      .toMatch(/Email or password is not correct/)
    expect(friendlyAuthError({ code: 'email_not_confirmed' })).toMatch(/Confirm your email/)
    expect(friendlyAuthError({ code: 'otp_expired' })).toMatch(/invalid or has expired/)
    expect(friendlyAuthError({ message: 'Token has expired or is invalid' })).toMatch(/invalid or has expired/)
    expect(friendlyAuthError({ status: 429 })).toMatch(/Too many attempts/)
    expect(friendlyAuthError({ code: 'weak_password' })).toMatch(/stronger password/)
    expect(friendlyAuthError({ message: 'Failed to fetch' })).toMatch(/connection failed/)
    const smtp = friendlyAuthError({ status: 500, message: 'Error sending magic link email: 535 5.7.8 Username and Password not accepted' })
    expect(smtp).toBe('The email could not be delivered right now. Wait a moment and try again.')
    expect(smtp).not.toMatch(/535|smtp|gmail|password/i)
  })

  it('stays enumeration-safe and never leaks internals', () => {
    const unknown = friendlyAuthError({ code: 'unknown', message: 'relation "users" does not exist' },
      'Could not sign in. Check your details and try again.')
    expect(unknown).toBe('Could not sign in. Check your details and try again.')
    expect(unknown).not.toMatch(/users|relation|token|key/i)
  })
})
