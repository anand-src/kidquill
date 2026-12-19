import { create } from 'zustand'
import { useEffect } from 'react'
import { useAccount } from '../services/cloud/account-state'
import type { GamificationProfile, GamificationSummary } from '../features/gamification/api'

type Status = 'idle' | 'loading' | 'ready' | 'error'

interface GamificationState {
  scope: string | null
  status: Status
  error: string
  profile: GamificationProfile | null
  summary: GamificationSummary | null
  levelUp: number | null
  newAchievements: string[]
  load: (scope: string, force?: boolean) => Promise<void>
  refresh: () => Promise<void>
  applyProfile: (profile: GamificationProfile) => void
  clearLevelUp: () => void
  clearNewAchievements: () => void
  reset: () => void
}

let inFlight: Promise<void> | undefined
let inFlightScope: string | null = null

export const useGamification = create<GamificationState>((set, get) => ({
  scope: null, status: 'idle', error: '', profile: null, summary: null, levelUp: null, newAchievements: [],
  async load(scope, force = false) {
    if (!scope) return
    const state = get()
    if (!force && state.scope === scope && (state.status === 'ready' || state.status === 'loading')) {
      return inFlightScope === scope ? inFlight : undefined
    }
    if (inFlight && inFlightScope === scope) return inFlight
    set({ scope, status: state.scope === scope && state.summary ? state.status : 'loading', error: '' })
    inFlightScope = scope
    inFlight = (async () => {
      try {
        const { readMyProfile, readSummary } = await import('../features/gamification/api')
        if (get().scope !== scope) return
        const [profile, summary] = await Promise.all([readMyProfile(), readSummary()])
        if (get().scope !== scope) return
        const previousLevel = get().summary?.level
        const previousAchievements = new Set(get().summary?.achievements.recent.map(item => item.id) ?? [])
        const fresh = get().summary
          ? summary.achievements.recent.map(item => item.id).filter(id => !previousAchievements.has(id))
          : []
        set({ status: 'ready', profile: profile.profile, summary, error: '',
          levelUp: previousLevel && summary.level > previousLevel ? summary.level : get().levelUp,
          newAchievements: fresh.length ? fresh : get().newAchievements })
      } catch (cause) {
        if (get().scope !== scope) return
        set({ status: 'error', error: cause instanceof Error ? cause.message : 'Learning rewards are unavailable right now.' })
      } finally {
        if (inFlightScope === scope) { inFlight = undefined; inFlightScope = null }
      }
    })()
    return inFlight
  },
  async refresh() {
    const scope = get().scope
    if (scope) await get().load(scope, true)
  },
  applyProfile(profile) { set({ profile }) },
  clearLevelUp() { set({ levelUp: null }) },
  clearNewAchievements() { set({ newAchievements: [] }) },
  reset() { set({ scope: null, status: 'idle', error: '', profile: null, summary: null, levelUp: null, newAchievements: [] }) },
}))

/** Loads the signed-in student's profile and summary once per account scope. */
export function useGamificationData() {
  const scope = useAccount(state => state.user?.scope ?? null)
  const status = useGamification(state => state.status)
  const load = useGamification(state => state.load)
  const reset = useGamification(state => state.reset)
  useEffect(() => {
    if (scope) void load(scope)
    else reset()
  }, [scope, load, reset])
  return { scope, status, ready: status === 'ready' }
}
