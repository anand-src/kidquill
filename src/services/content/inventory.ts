import { cloudClient } from '../cloud/client'
import { authStorageKey, cloudConfig } from '../cloud/config'

/**
 * Aggregate question inventory from the server. Counts are unique question IDs
 * (bundled practice plus published Studio content), never quiz placements.
 * The last response is cached so Home and Practice agree offline and across
 * reloads without clearing browser data.
 */
interface Counts { total: number; byLanguage: Record<string, number>; byTopic: Record<string, number> }
export interface QuestionInventory extends Counts { practice: Counts; published: Counts }

// Only this small numeric projection is needed before the first paint.
// Check both disk and network JSON and discard unrecognized properties.
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
function countMap(value: unknown): value is Record<string, number> {
  return record(value) && Object.values(value).every(count)
}
function readCounts(input: Record<string, unknown>): Counts | null {
  const { total, byLanguage, byTopic } = input
  return count(total) && countMap(byLanguage) && countMap(byTopic) ? { total, byLanguage, byTopic } : null
}
export function parseInventory(input: unknown): QuestionInventory | null {
  if (!record(input) || !record(input.practice) || !record(input.published)) return null
  const all = readCounts(input)
  const practice = readCounts(input.practice)
  const published = readCounts(input.published)
  return all && practice && published ? { ...all, practice, published } : null
}

const cacheKey = cloudConfig.state === 'configured'
  ? `kidquill.question-inventory.${new URL(cloudConfig.url).host}` : ''
const ttl = 30_000
let inFlight: Promise<QuestionInventory | null> | undefined
let lastFetch = 0
let memory: { value: QuestionInventory; fetchedAt: number } | null = null

export function cachedQuestionInventory(): { value: QuestionInventory; fetchedAt: number } | null {
  if (!cacheKey || memory) return memory
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey) ?? 'null') as { value: unknown; fetchedAt: number } | null
    if (!parsed || !Number.isSafeInteger(parsed.fetchedAt) || parsed.fetchedAt < 0 || parsed.fetchedAt > Date.now()) return null
    const value = parseInventory(parsed.value)
    if (value) memory = { value, fetchedAt: parsed.fetchedAt }
    return memory
  } catch { return null }
}

export function resetQuestionInventoryCache() {
  inFlight = undefined
  lastFetch = 0
  memory = null
  try { if (cacheKey) localStorage.removeItem(cacheKey) } catch { /* storage may be unavailable */ }
}

async function requestInventory() {
  if (cloudConfig.state !== 'configured') return null
  // The aggregate is public. Guests need only the publishable key, not the
  // auth SDK or a session. Preserve the usual client for stored sessions.
  let guest = false
  try { guest = !localStorage.getItem(authStorageKey) } catch { /* use the client */ }
  if (guest && cloudConfig.key.startsWith('sb_publishable_')) {
    const response = await fetch(new URL('/rest/v1/rpc/kidquill_question_inventory', cloudConfig.url), {
      method: 'POST', headers: { apikey: cloudConfig.key, 'Content-Type': 'application/json' },
      body: '{}', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(12_000),
    })
    if (!response.ok) throw new Error('Inventory unavailable')
    return response.json()
  }
  const { data, error } = await (await cloudClient()).rpc('kidquill_question_inventory')
  if (error) throw new Error(error.message)
  return data
}

export function loadQuestionInventory(force = false): Promise<QuestionInventory | null> {
  if (cloudConfig.state !== 'configured') return Promise.resolve(null)
  const cached = cachedQuestionInventory()
  if (inFlight) return inFlight
  // A manual reload requests fresh publications even within the TTL. Keep
  // rendering the validated snapshot until that first request completes.
  const reload = !lastFetch && (performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'
  if (navigator.onLine === false || (!force && !reload && cached && Date.now() - cached.fetchedAt < ttl)) return Promise.resolve(cached?.value ?? null)
  if (force && Date.now() - lastFetch < 5_000) return Promise.resolve(cached?.value ?? null)
  lastFetch = Date.now()
  inFlight = (async () => {
    try {
      const value = parseInventory(await requestInventory())
      if (!value) return cached?.value ?? null
      memory = { value, fetchedAt: Date.now() }
      try { localStorage.setItem(cacheKey, JSON.stringify(memory)) } catch { /* memory copy still works */ }
      return value
    } catch {
      return cached?.value ?? null
    } finally { inFlight = undefined }
  })()
  return inFlight
}
