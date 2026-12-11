const destinationKey = 'kidquill.auth-destination.v1'

/** Only same-origin student routes are valid post-authentication destinations. */
export function safeDestination(raw: string | null | undefined): string | undefined {
  if (!raw) return
  let value = raw
  try { value = decodeURIComponent(raw) } catch { return }
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return
  const route = value.replace(/^\//, '').split(/[?#]/)[0]
  if (['sign-in', 'sign-up', 'verify-email', 'welcome', 'account', 'forgot-password', 'reset-password'].includes(route) || route.startsWith('auth/')) return
  return value
}

export function saveDestination(raw: string | null | undefined) {
  const safe = safeDestination(raw)
  if (!safe) return
  try { sessionStorage.setItem(destinationKey, safe) } catch { /* session storage may be unavailable */ }
}

export function readDestination(): string | undefined {
  try { return safeDestination(sessionStorage.getItem(destinationKey)) } catch { return }
}

export function clearDestination() {
  try { sessionStorage.removeItem(destinationKey) } catch { /* ignore */ }
}
