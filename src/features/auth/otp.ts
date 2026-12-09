// OTP presentation helpers. Codes are only ever held in component state for
// the duration of a verification request; nothing here persists them.

export const otpLength = 6

/** Keeps only digits and caps the code at the configured token length. */
export function sanitizeOtp(value: string, length = otpLength): string {
  return value.replace(/\D/g, '').slice(0, length)
}

/** Splits a code into one character per input box. */
export function otpDigits(value: string, length = otpLength): string[] {
  const clean = sanitizeOtp(value, length)
  return Array.from({ length }, (_, index) => clean[index] ?? '')
}

/** Masks the recipient address so screenshots and shared reports stay private. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@')
  if (at <= 0) return email
  const name = email.slice(0, at)
  const domain = email.slice(at)
  const visible = name.slice(0, Math.min(2, name.length))
  return `${visible}${'•'.repeat(Math.max(1, name.length - visible.length))}${domain}`
}
