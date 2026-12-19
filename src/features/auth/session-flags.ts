// Small, non-sensitive markers kept for the life of the tab. They never hold a
// token, an email address or an account identifier.
const welcomeKey = 'kidquill.welcome.pending.v1'

export function markPendingWelcome(): void {
  try { sessionStorage.setItem(welcomeKey, '1') } catch { /* storage may be unavailable */ }
}

/** Returns true once, then clears the marker. */
export function consumePendingWelcome(): boolean {
  try {
    if (sessionStorage.getItem(welcomeKey) !== '1') return false
    sessionStorage.removeItem(welcomeKey)
    return true
  } catch { return false }
}

export function clearPendingWelcome(): void {
  try { sessionStorage.removeItem(welcomeKey) } catch { /* storage may be unavailable */ }
}
