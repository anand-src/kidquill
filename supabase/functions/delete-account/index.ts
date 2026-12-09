/* global Deno */
import { createClient } from 'npm:@supabase/supabase-js@2'
import { handleDeletion } from './handler.ts'

Deno.serve(async request => {
  const allowed = (Deno.env.get('KIDQUILL_ORIGINS') ?? '').split(',').map(value => value.trim())
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  let client: ReturnType<typeof createClient> | undefined
  function trusted() {
    if (!url || !key) throw new Error('Deletion is not configured.')
    return client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  }
  return handleDeletion(request, allowed, {
    async identify(token) {
      const { data, error } = await trusted().auth.getUser(token)
      return error ? null : data.user?.id ?? null
    },
    async deleteUser(id) {
      const { error } = await trusted().auth.admin.deleteUser(id, false)
      return !error
    },
  })
})
