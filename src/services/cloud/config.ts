export function cloudConfiguration(url?: string, key?: string) {
  if (!url?.trim() && !key?.trim()) return { state: 'unconfigured' } as const
  try {
    const endpoint = new URL(url ?? '')
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)
    const credential = key?.trim() ?? ''
    let publicKey = /^sb_publishable_[\w-]{10,}$/.test(credential)
    if (!publicKey && local && /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(credential)) {
      const claims = JSON.parse(atob(credential.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')))
      publicKey = claims.role === 'anon'
    }
    if (publicKey && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash &&
        endpoint.pathname === '/' && (endpoint.protocol === 'https:' || (local && endpoint.protocol === 'http:'))) {
      return { state: 'configured', url: endpoint.origin, key: credential } as const
    }
  } catch { /* A bad configuration leaves the guest workspace usable. */ }
  return { state: 'invalid' } as const
}

export const cloudConfig = cloudConfiguration(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
export const googleEnabled = import.meta.env.VITE_SUPABASE_GOOGLE_ENABLED === 'true'
export const authStorageKey = cloudConfig.state === 'configured' ? `kidquill.auth.${new URL(cloudConfig.url).host}` : ''
