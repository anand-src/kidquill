import { isAdminPath, isDeprecatedAdminPath } from '../admin/routes'
import { studentAuthPaths } from './routing'

const destinationKey = 'kidquill.auth-destination.v1'

/** Only same-origin student routes are valid post-authentication destinations. */
export function safeDestination(raw: string | null | undefined): string | undefined {
  if (!raw) return
  let value = raw
  try { value = decodeURIComponent(raw) } catch { return }
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || /[\t\r\n]/.test(value)) return
  const pathname = new URL(value, 'https://kidquill.invalid').pathname.toLowerCase().replace(/\/+$/, '')
  if (isAdminPath(pathname) || isDeprecatedAdminPath(pathname) || pathname === '/auth' || pathname.startsWith('/auth/')) return
  if (pathname === '/account' || studentAuthPaths.includes(pathname)) return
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
