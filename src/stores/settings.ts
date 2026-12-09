import { create } from 'zustand'
import { themes, motionPreferences, type Preferences } from './preferences'
import { useWorkspace, workspaceScope } from '../services/database/workspace'
import { workspaceDatabase, queueRecord } from '../services/database'

export const defaults: Preferences = { theme: 'system', sound: true, volume: 0.35, motion: 'system' }
const key = 'codequiz.preferences.v1'
const scopedKey = (scope = workspaceScope()) => scope ? `${key}.account.${scope}` : key
function readPreferences() {
  if (typeof window === 'undefined') return defaults
  try {
    const value: Preferences | null = JSON.parse(window.localStorage.getItem(scopedKey()) ?? 'null')
    if (value && themes.includes(value.theme) && motionPreferences.includes(value.motion) && typeof value.sound === 'boolean' &&
        typeof value.volume === 'number' && value.volume >= 0 && value.volume <= 1) return value
    return defaults
  }
  catch { return defaults }
}
export const useSettings = create<{ preferences: Preferences; update: (value: Partial<Preferences>) => void; warning: boolean }>(set => ({
  preferences: readPreferences(),
  warning: false,
  update: patch => set(state => {
    const preferences = { ...state.preferences, ...patch }
    const scope = workspaceScope()
    if (scope) {
      const database = workspaceDatabase(scope)
      void database.transaction('rw', database.pending, database.versions, () => queueRecord(database, 'preferences', 'settings', preferences))
        .catch(() => { if (scope === workspaceScope()) set({ warning: true }) })
    }
    return { preferences, warning: !writePreferences(scope, preferences) }
  }),
}))
function writePreferences(scope: string | null, preferences: Preferences) {
  try { window.localStorage.setItem(scopedKey(scope), JSON.stringify(preferences)); return true }
  catch { return false }
}
export function cacheRemotePreferences(scope: string, preferences: Preferences) {
  const saved = writePreferences(scope, preferences)
  if (scope === workspaceScope()) useSettings.setState({ preferences, warning: !saved })
}
useWorkspace.subscribe((state, previous) => {
  if (state.scope !== previous.scope) useSettings.setState({ preferences: readPreferences(), warning: false })
})
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key === scopedKey() || event.key === null) useSettings.setState({ preferences: readPreferences() })
})
