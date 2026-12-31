// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../../src/services/cloud/config', () => ({
  authStorageKey: 'test.auth',
  cloudConfig: { state: 'configured', url: 'https://inventory.test', key: 'sb_publishable_inventory_test' },
}))
vi.mock('../../src/services/cloud/client', () => ({ cloudClient: async () => ({ rpc }) }))

const optimized = {
  total: 1234,
  byLanguage: { c: 1000, python: 234 },
  byTopic: { 'c:fundamentals': 127, 'python:py-getting-started': 214 },
  practice: { total: 1200, byLanguage: { c: 980, python: 220 }, byTopic: { 'c:fundamentals': 120 } },
  published: { total: 34, byLanguage: { c: 20, python: 14 }, byTopic: { 'c:fundamentals': 7 } },
}

async function inventoryService() {
  return import('../../src/services/content/inventory')
}

beforeEach(async () => {
  // Node 22's experimental localStorage is not available under Vitest; provide
  // the same minimal storage contract the browser uses for the offline cache.
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value) },
    removeItem: (key: string) => { storage.delete(key) },
  })
  rpc.mockReset()
  localStorage.setItem('test.auth', 'stored')
  ;(await inventoryService()).resetQuestionInventoryCache()
})

describe('question inventory RPC', () => {
  it('shares a public guest request and reuses the validated result until expiry', async () => {
    localStorage.removeItem('test.auth')
    const request = vi.fn(async () => Response.json(optimized))
    vi.stubGlobal('fetch', request)
    vi.useFakeTimers()
    try {
      const service = await inventoryService()
      const first = service.loadQuestionInventory()
      expect(service.loadQuestionInventory()).toBe(first)
      await expect(first).resolves.toEqual(optimized)
      vi.advanceTimersByTime(10_000)
      await expect(service.loadQuestionInventory()).resolves.toEqual(optimized)
      expect(request).toHaveBeenCalledTimes(1)
      expect(rpc).not.toHaveBeenCalled()
      vi.advanceTimersByTime(21_000)
      await service.loadQuestionInventory()
      expect(request).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  })

  it('parses the optimized response and caches it for offline use', async () => {
    rpc.mockResolvedValue({ data: optimized, error: null })
    const service = await inventoryService()
    await expect(service.loadQuestionInventory(true)).resolves.toEqual(optimized)
    expect(service.cachedQuestionInventory()?.value).toEqual(optimized)
  })

  it('falls back to the last cached response when the RPC fails', async () => {
    rpc.mockResolvedValueOnce({ data: optimized, error: null })
    const service = await inventoryService()
    await service.loadQuestionInventory(true)
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'statement timeout' } })
    await expect(service.loadQuestionInventory(true)).resolves.toEqual(optimized)
  })

  it('returns null when the RPC fails and nothing has been cached', async () => {
    rpc.mockRejectedValueOnce(new Error('network down'))
    const service = await inventoryService()
    await expect(service.loadQuestionInventory(true)).resolves.toBeNull()
    expect(service.cachedQuestionInventory()).toBeNull()
  })

  it('rejects a malformed response instead of showing wrong counts', async () => {
    rpc.mockResolvedValueOnce({ data: { total: -1 }, error: null })
    const service = await inventoryService()
    await expect(service.loadQuestionInventory(true)).resolves.toBeNull()
  })
})
