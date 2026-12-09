// Pure helpers shared by the admin portal and its regression tests.
// The student app stays on the existing hash router; only /admin/* uses
// clean browser-history URLs so direct links, refresh and back all work.

export const adminAliases: Readonly<Record<string, string>> = {
  // The portal exposes "Courses" while Studio calls the same list "Curriculum".
  courses: 'curriculum',
}

/** Normalises the optional /admin/:section segment to a Studio section. */
export function adminSection(section?: string): string {
  if (!section) return 'overview'
  return adminAliases[section] ?? section
}

/** True when the current URL belongs to the clean-URL admin portal. */
export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

/** True for the dedicated administrator sign-in screen. */
export function isAdminLoginPath(pathname: string): boolean {
  return pathname === '/admin/login'
}
