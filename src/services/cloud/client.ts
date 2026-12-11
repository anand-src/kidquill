import { createClient } from '@supabase/supabase-js'
import { authRedirectTarget, type AuthMode, type AuthWorkspace } from '../../features/auth/routing'
import { authStorageKey, cloudConfig } from './config'
import type { Database } from './database.types'

export function authRedirect(mode: AuthMode, workspace: AuthWorkspace = 'student') {
  // Every flow returns through the rewritten /auth/callback route, which
  // preserves the Supabase code/token before the app routes onward.
  return new URL(authRedirectTarget(mode, workspace), location.origin).href
}

export function workspaceAuthKey(workspace: AuthWorkspace) {
  return workspace === 'studio' && authStorageKey ? `${authStorageKey}.studio` : authStorageKey
}

const clients: Partial<Record<AuthWorkspace, ReturnType<typeof createClient<Database>>>> = {}
export function cloudClient(workspace: AuthWorkspace = 'student') {
  if (cloudConfig.state !== 'configured') throw new Error('Cloud accounts are not configured.')
  return clients[workspace] ??= createClient<Database>(cloudConfig.url, cloudConfig.key, {
    auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey: workspaceAuthKey(workspace), persistSession: true },
    global: { fetch: (input, options) => {
      const limit = AbortSignal.timeout(12_000)
      const signal = options?.signal ? AbortSignal.any([options.signal, limit]) : limit
      return fetch(input, { ...options, signal })
    } },
  })
}

export const studioClient = () => cloudClient('studio')
