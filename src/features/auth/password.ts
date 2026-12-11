// Password guidance shared by the auth screens, the reset screen and tests.

export interface PasswordCheck {
  id: string
  label: string
  met: boolean
}

export function passwordChecks(password: string): PasswordCheck[] {
  return [
    { id: 'length', label: 'At least 8 characters', met: password.length >= 8 },
    { id: 'long', label: '12 or more characters is stronger', met: password.length >= 12 },
    { id: 'lower', label: 'A lowercase letter', met: /[a-z]/.test(password) },
    { id: 'upper', label: 'An uppercase letter', met: /[A-Z]/.test(password) },
    { id: 'digit', label: 'A number', met: /\d/.test(password) },
    { id: 'symbol', label: 'A symbol', met: /[^A-Za-z0-9]/.test(password) },
  ]
}

/**
 * Returns the blocking problem for a new password, or an empty string.
 * The minimum rules are deliberately modest (Supabase may enforce more):
 * length, at least one letter and one number, and a matching confirmation.
 */
export function passwordProblem(password: string, confirmation: string): string {
  if (password.length < 8) return 'Use at least 8 characters.'
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use at least one letter and one number.'
  if (password !== confirmation) return 'The passwords do not match.'
  return ''
}
