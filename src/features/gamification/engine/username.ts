/**
 * Public username rules. The database enforces the same pattern and the same
 * reserved list, so availability can never be decided by this module alone.
 */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_]{2,19}$/
export const USERNAME_MIN = 3
export const USERNAME_MAX = 20
export const USERNAME_COOLDOWN_DAYS = 30

/** Names that would imply Kidquill staff or system authority. */
export const RESERVED_USERNAMES: readonly string[] = [
  'admin', 'administrator', 'kidquill', 'support', 'moderator', 'official', 'system', 'root', 'staff',
]

export type UsernameStatus = 'available' | 'taken' | 'invalid' | 'reserved' | 'checking' | 'error'

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase()
}

export function usernameProblem(value: string): string | null {
  const name = normalizeUsername(value)
  if (!name) return 'Choose a username.'
  if (name.length < USERNAME_MIN) return `Use at least ${USERNAME_MIN} characters.`
  if (name.length > USERNAME_MAX) return `Use at most ${USERNAME_MAX} characters.`
  if (!USERNAME_PATTERN.test(name)) return 'Use lowercase letters, numbers and underscores. Start with a letter or number.'
  if (RESERVED_USERNAMES.includes(name)) return 'That username is reserved. Choose another.'
  if (name.includes('@') || name.includes('.') || name.includes('/')) return 'Enter a username, not an email address or link.'
  return null
}

export function isValidUsername(value: string): boolean {
  return usernameProblem(value) === null
}

/** Deterministic public identity used in the interface and public profile URL. */
export function publicIdentity(username: string): string {
  return `@${normalizeUsername(username)}`
}

export function usernameCooldownRemaining(changedAt: string | null | undefined, now = Date.now()): number {
  if (!changedAt) return 0
  const changed = new Date(changedAt).getTime()
  if (!Number.isFinite(changed)) return 0
  const ready = changed + USERNAME_COOLDOWN_DAYS * 86_400_000
  return Math.max(0, ready - now)
}
