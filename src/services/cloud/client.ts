import type { SupabaseClient } from '@supabase/supabase-js'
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

const clients: Partial<Record<AuthWorkspace, Promise<SupabaseClient<Database>>>> = {}
export async function cloudClient(workspace: AuthWorkspace = 'student') {
  if (cloudConfig.state !== 'configured') throw new Error('Cloud accounts are not configured.')
  const { url, key } = cloudConfig
  return clients[workspace] ??= import('@supabase/supabase-js').then(({ createClient }) => createClient<Database>(url, key, {
    auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey: workspaceAuthKey(workspace), persistSession: true },
    global: { fetch: (input, options) => {
      const limit = AbortSignal.timeout(12_000)
      const signal = options?.signal ? AbortSignal.any([options.signal, limit]) : limit
      return fetch(input, { ...options, signal })
    } },
  })).catch(error => { delete clients[workspace]; throw error })
}

export const studioClient = () => cloudClient('studio')
