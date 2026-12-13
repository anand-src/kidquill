// Authentication URL handling shared by the Supabase client, the router and
// the regression tests. All helpers are pure so the redirect contract stays
// verifiable without a live project.

export type AuthMode = 'confirm' | 'recovery' | 'oauth'
export type AuthWorkspace = 'student' | 'studio'

export const authCallbackPath = '/auth/callback'
export const resetPasswordPath = '/auth/reset-password'
export const studentAuthPaths = ['/sign-up', '/sign-in', '/verify-email', '/forgot-password', '/reset-password', '/welcome', '/profile-setup']

/** Relative redirect target handed to Supabase for every email/OAuth flow. */
export function authRedirectTarget(mode: AuthMode, workspace: AuthWorkspace = 'student'): string {
  return `${authCallbackPath}?kidquill_auth=${mode}${workspace === 'studio' ? '&workspace=studio' : ''}`
}

export function callbackWorkspace(url: URL): AuthWorkspace {
  return url.pathname === authCallbackPath && url.searchParams.get('workspace') === 'studio' ? 'studio' : 'student'
}

/** Absolute redirect URL for the current deployment origin. */
export function authRedirectUrl(origin: string, mode: AuthMode): string {
  return new URL(authRedirectTarget(mode), origin).href
}

/** True for any /auth URL that must be served the SPA instead of a 404. */
export function isAuthPath(pathname: string): boolean {
  return pathname === '/auth' || pathname.startsWith('/auth/')
}

export interface AuthFragment {
  accessToken?: string
  refreshToken?: string
  type?: string
}

/**
 * Reads implicit-flow credentials from a URL fragment
 * (#access_token=…&refresh_token=…&type=recovery). They must be consumed by
 * Supabase before the hash router can treat the fragment as a route.
 */
export function readAuthFragment(hash: string): AuthFragment {
  const params = new URLSearchParams(hash.replace(/^#\/?/, ''))
  const accessToken = params.get('access_token') ?? undefined
  const refreshToken = params.get('refresh_token') ?? undefined
  if (!accessToken && !refreshToken) return {}
  return { accessToken, refreshToken, type: params.get('type') ?? undefined }
}

export interface AuthQuery {
  code?: string
  tokenHash?: string
  mode?: AuthMode
  providerError: boolean
}

/** Reads PKCE / OTP / provider-error parameters from the query string. */
export function readAuthQuery(search: string): AuthQuery {
  const params = new URLSearchParams(search)
  const mode = params.get('kidquill_auth')
  return {
    code: params.get('code') ?? undefined,
    tokenHash: params.get('token_hash') ?? undefined,
    mode: mode === 'confirm' || mode === 'recovery' || mode === 'oauth' ? mode : undefined,
    providerError: params.has('error') || params.has('error_code'),
  }
}
