// Pure decisions for the one-per-session entrance animation. Keeping them here
// means the timing rules are testable without a browser or a running animation.
import { isAdminPath } from '../admin/routes'
import { isAuthPath, readAuthFragment, studentAuthPaths } from '../auth/routing'

export const introSessionKey = 'kidquill.intro.played.v1'

export interface IntroContext {
  pathname: string
  /** Query string of the current route (with or without the leading "?"). */
  search: string
  /** Browser hash, used to detect implicit auth fragments. */
  hash: string
  motionReduced: boolean
  hasStoredSession: boolean
  alreadyPlayed: boolean
}

/**
 * The entrance plays once per tab, never over an authentication callback,
 * password recovery screen, an active quiz, the Studio, or for a returning
 * signed-in learner. Everything else is a normal entrance.
 */
export function shouldPlayIntro(context: IntroContext): boolean {
  if (context.motionReduced || context.alreadyPlayed || context.hasStoredSession) return false
  const { pathname } = context
  if (isAdminPath(pathname) || isAuthPath(pathname) || studentAuthPaths.includes(pathname)) return false
  if (pathname === '/account' || pathname.startsWith('/quiz/') || pathname.startsWith('/results/')) return false
  const params = new URLSearchParams(context.search)
  if (['kidquill_auth', 'code', 'token_hash', 'error', 'error_code'].some(key => params.has(key))) return false
  if (readAuthFragment(context.hash).accessToken) return false
  return true
}

/** Reads the session marker without letting blocked storage break the app. */
export function introAlreadyPlayed(): boolean {
  try { return sessionStorage.getItem(introSessionKey) === '1' } catch { return false }
}

export function markIntroPlayed(): void {
  try { sessionStorage.setItem(introSessionKey, '1') } catch { /* private mode keeps the in-memory guard */ }
}

/** A stored Supabase session means a returning learner: skip the entrance. */
export function hasStoredSession(storageKey: string): boolean {
  if (!storageKey) return false
  try { return Boolean(localStorage.getItem(storageKey)) } catch { return false }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true
  // The app setting is authoritative (a learner can explicitly choose full
  // motion); the OS preference is only the fallback when it is unset.
  const setting = document.documentElement.dataset.motion
  if (setting === 'reduced') return true
  if (setting === 'full') return false
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
