/** Trims and validates an optional student display name. Never used for roles. */
export function normalizeDisplayName(value: string): string {
  const name = value.trim()
  if (name.length > 80) throw new Error('Display names can be at most 80 characters.')
  if ([...name].some(character => { const code = character.codePointAt(0) ?? 0; return code < 32 || code === 127 })) {
    throw new Error('Display names cannot contain control characters.')
  }
  return name
}
