import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { initializeCloud, useAccount } from '../../services/cloud/account'
import { cloudClient } from '../../services/cloud/client'
import { cloudConfig, googleClientId, oneTapEnabled } from '../../services/cloud/config'
import { introFinished } from '../intro/intro-signal'
import { hashNonce, loadGoogleIdentity, markOneTapDismissed, oneTapRouteEligible, oneTapSuppressed, randomNonce } from './one-tap'
import type { GoogleCredentialResponse, GoogleIdApi } from './one-tap'
import { clearPendingWelcome, markPendingWelcome } from './session-flags'

// Per page load: GIS may only be initialized and prompted once. Later route
// changes never reopen it, which is also how Google's throttling behaves.
let initializedOnce = false
let promptedOnce = false

function startOneTap(api: GoogleIdApi, rawNonce: string, hashedNonce: string) {
  if (initializedOnce) return
  initializedOnce = true
  api.initialize({
    client_id: googleClientId,
    nonce: hashedNonce,
    auto_select: false,
    cancel_on_tap_outside: true,
    use_fedcm_for_prompt: true,
    itp_support: true,
    context: 'signin',
    callback: (response: GoogleCredentialResponse) => {
      api.cancel()
      // Marked before the session lands so the welcome toast cannot miss the
      // auth-state update; cleared again if Supabase rejects the credential.
      markPendingWelcome()
      void cloudClient()
        .then(client => client.auth.signInWithIdToken({ provider: 'google', token: response.credential, nonce: rawNonce }))
        .then(({ error }) => { if (error) clearPendingWelcome() })
        // Never surface a token or a provider payload in the console.
        .catch(() => clearPendingWelcome())
    },
  })
  if (promptedOnce) return
  promptedOnce = true
  api.prompt(notification => {
    if (notification.isNotDisplayed() || notification.isSkippedMoment() || notification.isDismissedMoment()) markOneTapDismissed()
  })
}

/**
 * Shows Google's own One Tap prompt to an eligible signed-out visitor after
 * the entrance animation and Supabase session restoration. It renders nothing
 * itself and never blocks guest practice.
 */
export function OneTapSignIn() {
  const { pathname } = useLocation()
  const ready = useAccount(state => state.ready)
  const user = useAccount(state => state.user)

  useEffect(() => {
    if (!oneTapEnabled || cloudConfig.state !== 'configured') return
    if (!ready || user) return
    if (!oneTapRouteEligible(pathname)) {
      window.google?.accounts?.id?.cancel()
      return
    }
    if (oneTapSuppressed()) return
    let active = true
    void (async () => {
      await introFinished
      if (!active) return
      await initializeCloud().catch(() => {})
      if (!active || oneTapSuppressed() || useAccount.getState().user) return
      const api = await loadGoogleIdentity()
      if (!active || oneTapSuppressed() || useAccount.getState().user) return
      const rawNonce = randomNonce()
      const hashedNonce = await hashNonce(rawNonce)
      if (!active || oneTapSuppressed() || useAccount.getState().user) return
      startOneTap(api, rawNonce, hashedNonce)
    })().catch(() => {})
    return () => { active = false }
  }, [pathname, ready, user])

  return null
}
