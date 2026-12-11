export interface StoredDraft<T = unknown> {
  owner: string
  savedAt: number
  data: T
}

const prefix = 'kidquill.studio-draft.v1'

function storage(): Storage | undefined {
  try {
    if (typeof window === 'undefined') return undefined
    return window.localStorage
  } catch {
    return undefined
  }
}

/** The account ID is part of the key so drafts never cross accounts. */
export function draftStorageKey(owner: string, kind: string, id: string) {
  return `${prefix}:${owner}:${kind}:${id}`
}

export function readDraft<T>(owner: string, kind: string, id: string): StoredDraft<T> | undefined {
  try {
    const raw = storage()?.getItem(draftStorageKey(owner, kind, id))
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as StoredDraft<T>
    if (parsed.owner !== owner || typeof parsed.savedAt !== 'number') return undefined
    return parsed
  } catch {
    return undefined
  }
}

export function writeDraft<T>(owner: string, kind: string, id: string, data: T): boolean {
  try {
    const area = storage()
    if (!area) return false
    const saved: StoredDraft<T> = { owner, savedAt: Date.now(), data }
    area.setItem(draftStorageKey(owner, kind, id), JSON.stringify(saved))
    return true
  } catch {
    return false
  }
}

export function clearDraft(owner: string, kind: string, id: string) {
  try {
    storage()?.removeItem(draftStorageKey(owner, kind, id))
  } catch {
    /* local draft cleanup is best effort */
  }
}
