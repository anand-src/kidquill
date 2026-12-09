import { createClient } from '@supabase/supabase-js'
import { authStorageKey, cloudConfig } from './config'
import type { Database } from './database.types'

export function authRedirect(mode: 'confirm' | 'recovery' | 'oauth') {
  // OAuth returns to the dedicated callback path that Vercel rewrites to the SPA.
  const target = mode === 'oauth' ? new URL('/auth/callback', location.origin) : new URL(location.pathname, location.origin)
  target.searchParams.set('kidquill_auth', mode)
  return target.href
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
