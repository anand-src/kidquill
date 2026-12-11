const idPattern = /^[a-z0-9-]{1,128}$/
/** The reserved prefix used by questions authored inline inside a quiz. */
export const inlinePrefix = 'inline-'

export function isValidStableId(value: string) {
  return idPattern.test(value)
}

/** Lowercase, hyphenated, ASCII-only text suitable for a stable identifier. */
export function slugify(value: string, fallback = 'question') {
  const slug = value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '')
  return slug || fallback
}

/**
 * Deterministic stable ID from the course, topic and question text. Collisions
 * are resolved with a numeric suffix against every identifier already in use.
 */
export function generateStableId(
  seed: { language?: string; topic?: string; text: string },
  taken: Iterable<string> = [],
): string {
  const used = new Set(taken)
  const parts = [seed.language, seed.topic, slugify(seed.text)]
    .filter((part): part is string => Boolean(part && part.trim()))
  let base = parts.join('-').slice(0, 120).replace(/-+$/g, '')
  if (!base) base = 'question'
  if (/^[0-9-]/.test(base)) base = `q-${base}`
  if (base.startsWith(inlinePrefix)) base = `q-${base}`
  if (!used.has(base)) return base
  for (let suffix = 2; suffix < 10_000; suffix++) {
    const candidate = `${base}-${suffix}`
    if (!used.has(candidate)) return candidate
  }
  return `${base}-${Date.now().toString(36)}`
}
