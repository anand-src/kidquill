// Google Identity Services (One Tap) helpers. This module never logs a
// credential or a nonce, and every failure is recoverable: the existing email
// and Google OAuth buttons keep working when One Tap cannot start.
import { isAdminPath } from '../admin/routes'
import { isAuthPath, studentAuthPaths } from './routing'

const scriptSource = 'https://accounts.google.com/gsi/client'
const suppressionKey = 'kidquill.oneTap.suppressedUntil.v1'
const dismissalKey = 'kidquill.oneTap.dismissed.v1'

export interface GoogleCredentialResponse { credential: string }
export interface OneTapNotification {
  isDisplayed(): boolean
  isNotDisplayed(): boolean
  isSkippedMoment(): boolean
  isDismissedMoment(): boolean
}
export interface GoogleIdApi {
  initialize(configuration: {
    client_id: string
    callback: (response: GoogleCredentialResponse) => void
    nonce?: string
    auto_select?: boolean
    cancel_on_tap_outside?: boolean
    use_fedcm_for_prompt?: boolean
    itp_support?: boolean
    context?: 'signin' | 'signup' | 'use'
  }): void
  prompt(listener?: (notification: OneTapNotification) => void): void
  cancel(): void
  disableAutoSelect(): void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdApi } }
  }
}

let loading: Promise<GoogleIdApi> | null = null

/** Loads the official SDK exactly once per page load. */
export function loadGoogleIdentity(): Promise<GoogleIdApi> {
  const ready = window.google?.accounts?.id
  if (ready) return Promise.resolve(ready)
  if (loading) return loading
  loading = new Promise<GoogleIdApi>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = scriptSource
    script.async = true
    script.defer = true
    script.onload = () => {
      const api = window.google?.accounts?.id
      if (api) resolve(api)
      else reject(new Error('Google Identity Services did not initialize.'))
    }
    script.onerror = () => reject(new Error('Google Identity Services could not load.'))
    document.head.appendChild(script)
  }).catch(error => {
    loading = null
    throw error
  })
  return loading
}

/** One Tap is only offered on ordinary learner routes, never mid-quiz. */
export function oneTapRouteEligible(pathname: string): boolean {
  if (isAdminPath(pathname) || isAuthPath(pathname) || studentAuthPaths.includes(pathname)) return false
  if (pathname === '/account' || pathname.startsWith('/quiz/') || pathname.startsWith('/results/')) return false
  return true
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
}

/** Cryptographically random, URL-safe raw nonce. Kept in memory only. */
export function randomNonce(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return hex(bytes)
}

/** SHA-256 of the nonce, hex encoded. Google receives this; Supabase gets the raw value. */
export async function hashNonce(nonce: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))
  return hex(new Uint8Array(digest))
}

/**
 * Called on an explicit sign-out. `disableAutoSelect` is Google's own way to
 * stop an automatic One Tap sign-in, and the timestamp keeps this tab quiet
 * even before the SDK is loaded.
 */
export function suppressOneTap(durationMs = 30 * 60_000, now = Date.now()): void {
  try { sessionStorage.setItem(suppressionKey, String(now + durationMs)) } catch { /* storage may be unavailable */ }
  if (typeof window !== 'undefined') {
    window.google?.accounts?.id?.cancel()
    window.google?.accounts?.id?.disableAutoSelect()
  }
}

export function oneTapSuppressed(now = Date.now()): boolean {
  try {
    if (sessionStorage.getItem(dismissalKey) === '1') return true
    const until = Number(sessionStorage.getItem(suppressionKey))
    return Number.isFinite(until) && until > now
  } catch { return false }
}

/** A dismissal is respected for the rest of the tab. */
export function markOneTapDismissed(): void {
  try { sessionStorage.setItem(dismissalKey, '1') } catch { /* storage may be unavailable */ }
}

export function clearOneTapSuppression(): void {
  try {
    sessionStorage.removeItem(suppressionKey)
    sessionStorage.removeItem(dismissalKey)
  } catch { /* storage may be unavailable */ }
}
