// Single source of truth for the private administrator portal. Changing the
// prefix here updates routing, navigation, guards and tests together. The
// obscure path is only a way to keep the portal out of public navigation; the
// real authorization remains the server-side kidquill_is_admin() check.

export const adminBase = '/kq-studio-7x9m4v2p'
export const adminPaths = {
  login: `${adminBase}/login`,
  dashboard: adminBase,
  recovery: `${adminBase}/recovery`,
  resetPassword: `${adminBase}/reset-password`,
} as const

/** Absolute href for a Studio section (dashboard when omitted). */
export function adminHref(section?: string): string {
  return section ? `${adminBase}/${section}` : adminBase
}

/** React Router wants a route-relative path without the leading slash. */
export function adminRoute(href: string): string {
  return href.replace(/^\//, '')
}

export const adminAliases: Readonly<Record<string, string>> = {
  // The portal exposes "Courses" while Studio calls the same list "Curriculum".
  courses: 'curriculum',
}

/** Normalises the optional :section segment to a Studio section. */
export function adminSection(section?: string): string {
  if (!section) return 'overview'
  return adminAliases[section] ?? section
}

/** True when the URL belongs to the private administrator portal. */
export function isAdminPath(pathname: string): boolean {
  return pathname === adminBase || pathname.startsWith(`${adminBase}/`)
}

/** True for the dedicated administrator sign-in screen. */
export function isAdminLoginPath(pathname: string): boolean {
  return pathname === adminPaths.login
}

/** Old public /admin URLs: shown as not found, never redirected to the portal. */
export function isDeprecatedAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}
