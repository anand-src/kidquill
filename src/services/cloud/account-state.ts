import { create } from 'zustand'
import { authStorageKey, cloudConfig } from './config'
import type { SyncState } from './sync'

export type VerificationPurpose = 'signup' | 'recovery' | 'email'
export interface PendingVerification { email: string; purpose: VerificationPurpose }

interface AccountState {
  ready: boolean
  user: { id: string; email?: string; scope: string; displayName?: string; welcomeCompleted?: boolean; emailVerified?: boolean; createdAt?: string } | null
  recovery: boolean
  notice: string
  sync?: SyncState
  verification: PendingVerification | null
}

export function createAccountStore(key: string) {
  let ready = true
  if (cloudConfig.state === 'configured') {
    try { ready = !localStorage.getItem(key) } catch { /* storage unavailable */ }
  }
  return create<AccountState>(() => ({ ready, user: null, recovery: false, notice: '', verification: null }))
}

// Guest views can subscribe without evaluating auth operations and sync.
export const useAccount = createAccountStore(authStorageKey)
