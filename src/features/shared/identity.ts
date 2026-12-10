/** Initials for the text-only avatar. Falls back to the email local part. */
export function initials(name?: string, email?: string) {
  const source = name?.trim() || email?.split('@')[0] || ''
  const parts = source.split(/[\s._-]+/).filter(Boolean)
  const value = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : source.slice(0, 2)
  return value.toUpperCase()
}
