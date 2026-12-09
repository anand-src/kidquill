import { readFileSync } from 'node:fs'
import { matchesGlob } from 'node:path'
import { describe, expect, it } from 'vitest'

// Guards the root cause of the earlier Vercel failure: a bare `supabase`
// entry in .vercelignore removed the function sources the build needs.
const lines = readFileSync(new URL('../../.vercelignore', import.meta.url), 'utf8')
  .split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'))
const excluded = (path: string) => lines.some(line => {
  if (line.startsWith('!')) return false // negations re-include; none target build sources
  const rule = line.replace(/\/$/, '')
  return matchesGlob(path, rule) || path.startsWith(`${rule}/`)
})

describe('Vercel build context', () => {
  it('keeps required application and function sources', () => {
    expect(excluded('supabase/functions/delete-account/handler.ts')).toBe(false)
    expect(excluded('supabase/functions/delete-account/index.ts')).toBe(false)
    expect(excluded('tests/unit/delete-account.test.ts')).toBe(false)
    expect(excluded('src/main.tsx')).toBe(false)
    expect(excluded('package.json')).toBe(false)
  })

  it('still excludes secrets, backups and private artifacts', () => {
    expect(excluded('.env')).toBe(true)
    expect(excluded('.env.local')).toBe(true)
    expect(excluded('supabase/.env')).toBe(true)
    expect(excluded('artifacts/backup-2026-12-09/snapshot.enc')).toBe(true)
    expect(excluded('docs/plan.md')).toBe(true)
  })
})
