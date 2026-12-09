import { createClient } from '@supabase/supabase-js'
import { authRedirectTarget, type AuthMode } from '../../features/auth/routing'
import { authStorageKey, cloudConfig } from './config'
import type { Database } from './database.types'

export function authRedirect(mode: AuthMode) {
  // Every flow returns through the rewritten /auth/callback route, which
  // preserves the Supabase code/token before the app routes onward.
  return new URL(authRedirectTarget(mode), location.origin).href
}

let client: ReturnType<typeof createClient<Database>> | undefined
export function cloudClient() {
  if (cloudConfig.state !== 'configured') throw new Error('Cloud accounts are not configured.')
  return client ??= createClient<Database>(cloudConfig.url, cloudConfig.key, {
    auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey: authStorageKey, persistSession: true },
    global: { fetch: (input, options) => {
      const limit = AbortSignal.timeout(12_000)
      const signal = options?.signal ? AbortSignal.any([options.signal, limit]) : limit
      return fetch(input, { ...options, signal })
    } },
  })
}
