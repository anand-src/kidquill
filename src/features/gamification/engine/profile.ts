/** Built-in avatars: no uploads, no extra storage service, no external images. */
export interface AvatarOption { key: string; label: string; tone: string }

export const AVATARS: readonly AvatarOption[] = [
  { key: 'quill', label: 'Quill', tone: 'indigo' },
  { key: 'compass', label: 'Compass', tone: 'teal' },
  { key: 'spark', label: 'Spark', tone: 'amber' },
  { key: 'leaf', label: 'Leaf', tone: 'green' },
  { key: 'rocket', label: 'Rocket', tone: 'violet' },
  { key: 'terminal', label: 'Terminal', tone: 'slate' },
  { key: 'moon', label: 'Moon', tone: 'blue' },
  { key: 'sun', label: 'Sun', tone: 'orange' },
]

export const DEFAULT_AVATAR = AVATARS[0].key

export function avatarOption(key: string | null | undefined): AvatarOption {
  return AVATARS.find(item => item.key === key) ?? AVATARS[0]
}

export function isValidAvatar(key: unknown): key is string {
  return typeof key === 'string' && AVATARS.some(item => item.key === key)
}

export function initials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.split('@')[0] || ''
  const parts = source.split(/[\s._-]+/).filter(Boolean)
  const value = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : source.slice(0, 2)
  return value.toUpperCase() || 'KQ'
}
