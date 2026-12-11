import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDraft, draftStorageKey, readDraft, writeDraft } from '../../src/features/studio/engine/drafts'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() { return data.size },
    clear: () => data.clear(),
    getItem: key => data.get(key) ?? null,
    key: index => [...data.keys()][index] ?? null,
    removeItem: key => { data.delete(key) },
    setItem: (key, value) => { data.set(key, String(value)) },
  }
}

beforeEach(() => {
  vi.stubGlobal('window', { localStorage: memoryStorage() })
})

describe('Studio local draft recovery', () => {
  it('round-trips a draft and clears it', () => {
    expect(writeDraft('owner-a', 'question', 'q-1', { text: 'hello' })).toBe(true)
    expect(readDraft<{ text: string }>('owner-a', 'question', 'q-1')).toMatchObject({ owner: 'owner-a', data: { text: 'hello' } })
    clearDraft('owner-a', 'question', 'q-1')
    expect(readDraft('owner-a', 'question', 'q-1')).toBeUndefined()
  })
  it('never returns a draft written by another account', () => {
    writeDraft('owner-a', 'question', 'q-1', { text: 'private' })
    expect(readDraft('owner-b', 'question', 'q-1')).toBeUndefined()
    expect(draftStorageKey('owner-a', 'question', 'q-1')).not.toBe(draftStorageKey('owner-b', 'question', 'q-1'))
  })
  it('ignores corrupt or forged data', () => {
    const storage = window.localStorage
    storage.setItem(draftStorageKey('owner-a', 'question', 'q-1'), '{not json')
    expect(readDraft('owner-a', 'question', 'q-1')).toBeUndefined()
    storage.setItem(draftStorageKey('owner-a', 'question', 'q-1'), JSON.stringify({ owner: 'owner-b', savedAt: 1, data: {} }))
    expect(readDraft('owner-a', 'question', 'q-1')).toBeUndefined()
  })
})
