// Maps Supabase auth failures to actionable, enumeration-safe messages.
// It never reveals whether an account exists and never prints tokens.

export interface AuthErrorLike {
  message?: string
  code?: string
  status?: number
  error_code?: string
}

export function friendlyAuthError(error: AuthErrorLike, fallback = 'The request could not be completed. Check your connection and try again.'): string {
  const code = error.code ?? error.error_code ?? ''
  const message = error.message ?? ''
  if (error.status === 429 || /rate.?limit/i.test(message) || code.includes('rate_limit')) {
    return 'Too many attempts. Wait a few minutes before trying again.'
  }
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return 'Email or password is not correct. Check both, or reset your password.'
  }
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return 'Confirm your email address first. Enter the verification code sent to your email.'
  }
  if (code === 'otp_expired' || /token has expired or is invalid|invalid otp|otp.*expired/i.test(message)) {
    return 'This code is invalid or has expired. Request a new code.'
  }
  if (code === 'session_not_found' || code === 'session_expired') {
    return 'This link is no longer valid. Request a new one.'
  }
  if (code === 'same_password' || /different from the old password/i.test(message)) {
    return 'Choose a password different from the current one.'
  }
  if (code === 'weak_password' || /password should be/i.test(message)) {
    return 'Choose a stronger password with at least 8 characters.'
  }
  if (code === 'provider_disabled') {
    return 'This sign-in provider is unavailable. Use email and password.'
  }
  // SMTP delivery failures surface as server errors; never expose their details.
  if ((error.status ?? 0) >= 500 || /error sending|smtp|email.*(failed|not sent)/i.test(message)) {
    return 'The email could not be delivered right now. Wait a moment and try again.'
  }
  if (/failed to fetch|network|load failed|timeout/i.test(message)) {
    return 'The connection failed. Check your network and try again.'
  }
  return fallback
}
