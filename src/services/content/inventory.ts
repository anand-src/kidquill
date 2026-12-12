import { z } from 'zod'
import { cloudClient } from '../cloud/client'
import { cloudConfig } from '../cloud/config'

/**
 * Aggregate question inventory from the server. Counts are unique question IDs
 * (bundled practice plus published Studio content), never quiz placements.
 * The last response is cached so Home and Practice agree offline and across
 * reloads without clearing browser data.
 */
const countSet = z.object({
  total: z.number().int().nonnegative(),
  byLanguage: z.record(z.string(), z.number().int().nonnegative()),
  byTopic: z.record(z.string(), z.number().int().nonnegative()),
})
export const questionInventorySchema = z.object({
  total: z.number().int().nonnegative(),
  byLanguage: z.record(z.string(), z.number().int().nonnegative()),
  byTopic: z.record(z.string(), z.number().int().nonnegative()),
  practice: countSet,
  published: countSet,
})
export type QuestionInventory = z.infer<typeof questionInventorySchema>

const cacheKey = cloudConfig.state === 'configured'
  ? `kidquill.question-inventory.${new URL(cloudConfig.url).host}` : ''
const ttl = 30_000
let inFlight: Promise<QuestionInventory | null> | undefined
let lastFetch = 0

export function cachedQuestionInventory(): { value: QuestionInventory; fetchedAt: number } | null {
  if (!cacheKey) return null
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey) ?? 'null') as { value: unknown; fetchedAt: number } | null
    const value = questionInventorySchema.safeParse(parsed?.value)
    return value.success ? { value: value.data, fetchedAt: parsed!.fetchedAt } : null
  } catch { return null }
}

export function resetQuestionInventoryCache() {
  inFlight = undefined
  lastFetch = 0
  try { if (cacheKey) localStorage.removeItem(cacheKey) } catch { /* storage may be unavailable */ }
}

export function loadQuestionInventory(force = false): Promise<QuestionInventory | null> {
  if (cloudConfig.state !== 'configured') return Promise.resolve(null)
  const cached = cachedQuestionInventory()
  if (!force && cached && Date.now() - cached.fetchedAt < ttl) return Promise.resolve(cached.value)
  if (inFlight) return inFlight
  if (force && Date.now() - lastFetch < 5_000) return Promise.resolve(cached?.value ?? null)
  lastFetch = Date.now()
  inFlight = (async () => {
    try {
      const { data, error } = await (await cloudClient()).rpc('kidquill_question_inventory')
      if (error) throw new Error(error.message)
      const value = questionInventorySchema.parse(data)
      try { localStorage.setItem(cacheKey, JSON.stringify({ value, fetchedAt: Date.now() })) } catch { /* memory copy still works */ }
      return value
    } catch {
      return cached?.value ?? null
    } finally { inFlight = undefined }
  })()
  return inFlight
}
