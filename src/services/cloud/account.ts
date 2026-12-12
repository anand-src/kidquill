import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { setWorkspaceScope } from '../database/workspace'
import { workspaceDatabase } from '../database'
import { callbackWorkspace, readAuthFragment, type AuthWorkspace } from '../../features/auth/routing'
import { isAdminPath } from '../../features/admin/routes'
import { friendlyAuthError, type AuthErrorLike } from '../../features/auth/errors'
import { authRedirect as redirectFor, cloudClient as clientFor, workspaceAuthKey } from './client'
import { cloudConfig } from './config'
import { startSync, type SyncState } from './sync'
import { normalizeDisplayName } from '../../lib/profile'

export type VerificationPurpose = 'signup' | 'recovery' | 'email'
export interface PendingVerification { email: string; purpose: VerificationPurpose }

interface AccountState {
  ready: boolean
  user: { id: string; email?: string; scope: string; displayName?: string; welcomeCompleted?: boolean; emailVerified?: boolean; createdAt?: string } | null
  recovery: boolean
  notice: string
  sync?: SyncState
  verification: PendingVerification | null
}

async function requireSignupConfirmation() {
  if (cloudConfig.state !== 'configured') throw new Error('Cloud accounts are not configured.')
  const response = await fetch(new URL('/auth/v1/settings', cloudConfig.url), {
    headers: { apikey: cloudConfig.key },
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok || (await response.json()).mailer_autoconfirm !== false) {
    throw Object.assign(new Error('Email verification is unavailable.'), { code: 'email_confirmation_unavailable' })
  }
}

function createAccountWorkspace(workspace: AuthWorkspace) {
  const authStorageKey = workspaceAuthKey(workspace)
  const cloudClient = () => clientFor(workspace)
  const authRedirect = (mode: Parameters<typeof redirectFor>[0]) => redirectFor(mode, workspace)
  const useAccount = create<AccountState>(() => ({ ready: !hasStoredSession(), user: null, recovery: false, notice: '', verification: null }))

  // A first-time guest has no stored session to restore, so the header can show
  // its guest actions immediately. A returning learner keeps a stable placeholder
  // until initializeCloud() has restored (or rejected) the stored session.
  function hasStoredSession() {
    if (cloudConfig.state !== 'configured') return false
    try { return Boolean(localStorage.getItem(authStorageKey)) } catch { return false }
  }

  // Only the pending email and purpose are kept across refreshes (never a code,
  // password or token). sessionStorage clears when the tab closes.
  const verificationKey = cloudConfig.state === 'configured'
    ? `kidquill.verify.${new URL(cloudConfig.url).host}${workspace === 'studio' ? '.studio' : ''}` : ''
  function persistVerification(value: PendingVerification | null) {
    useAccount.setState({ verification: value })
    try {
      if (!verificationKey) return
      if (value) sessionStorage.setItem(verificationKey, JSON.stringify(value))
      else sessionStorage.removeItem(verificationKey)
    } catch { /* storage can be unavailable; the in-memory state still works */ }
  }
  function restoreVerification() {
    if (!verificationKey || useAccount.getState().verification) return
    try {
      const parsed = JSON.parse(sessionStorage.getItem(verificationKey) ?? 'null') as PendingVerification | null
      if (parsed?.email && (parsed.purpose === 'signup' || parsed.purpose === 'recovery' || parsed.purpose === 'email')) useAccount.setState({ verification: parsed })
    } catch { /* ignore malformed state */ }
  }

  let initialization: Promise<void> | undefined
  let sync: ReturnType<typeof startSync> | undefined
  let signingOut = false
  let signingUp = false
  function acceptSession(session: Session | null) {
    if (signingOut && session) return
    const previous = useAccount.getState().user?.scope ?? null
    const scope = session && cloudConfig.state === 'configured' ? `${new URL(cloudConfig.url).host}.${session.user.id}` : null
    const metadata = session?.user.user_metadata ?? {}
    const user = session && scope ? {
      id: session.user.id,
      email: session.user.email,
      scope,
      displayName: typeof metadata.display_name === 'string' ? metadata.display_name
        : typeof metadata.full_name === 'string' ? metadata.full_name
          : typeof metadata.name === 'string' ? metadata.name : undefined,
      welcomeCompleted: metadata.welcome_completed === true,
      emailVerified: Boolean(session.user.email_confirmed_at || session.user.confirmed_at),
      createdAt: session.user.created_at,
    } : null
    if (previous !== scope) {
      sync?.stop()
      sync = undefined
      if (workspace === 'student') setWorkspaceScope(scope)
      useAccount.setState({ user, ready: true, sync: undefined, recovery: false, notice: '' })
      if (user && workspace === 'student') sync = startSync(user.id, user.scope, value => useAccount.setState({ sync: value }))
    } else {
      useAccount.setState({ user, ready: true })
    }
  }

  function initializeCloud() {
    if (cloudConfig.state !== 'configured') return Promise.resolve()
    restoreVerification()
    return initialization ??= (async () => {
      const auth = (await cloudClient()).auth
      let processingCallback = true
      auth.onAuthStateChange((event, session) => {
        if (processingCallback || signingOut || signingUp) return
        acceptSession(session)
        if (event === 'PASSWORD_RECOVERY') useAccount.setState({ recovery: true })
      })
      window.addEventListener('storage', event => {
        if (event.key === authStorageKey && event.newValue === null) acceptSession(null)
      })
      const url = new URL(location.href)
      const ownsCallback = !isAdminPath(url.pathname) && callbackWorkspace(url) === workspace
      const callback = ownsCallback ? url.searchParams.get('kidquill_auth') : null
      const fragment = ownsCallback ? readAuthFragment(url.hash) : {}
      if (fragment.accessToken && fragment.refreshToken) {
        // Implicit-flow credentials (recovery/confirmation) arrive in the fragment.
        // Consume them with Supabase before the router treats the hash as a route.
        url.hash = ''
        url.searchParams.delete('kidquill_auth')
        history.replaceState(history.state, '', url)
        try {
          // Studio uses PKCE only. A bearer fragment has no workspace binding.
          if (workspace === 'studio' || callback === 'oauth' || !['/', '/auth/callback'].includes(url.pathname)) {
            throw new Error('Unsupported callback')
          }
          const response = await auth.setSession({ access_token: fragment.accessToken, refresh_token: fragment.refreshToken })
          if (response.error) throw response.error
          acceptSession(response.data.session)
          if (fragment.type === 'recovery' && response.data.session) useAccount.setState({ recovery: true })
        } catch (cause) {
          useAccount.setState({ ready: true, notice: friendlyAuthError(cause as AuthErrorLike, 'This sign-in link could not be used. Request a new link.') })
        } finally { processingCallback = false }
        return
      }
      const code = ownsCallback ? url.searchParams.get('code') : null
      const flowId = ownsCallback ? url.searchParams.get('sb_flow_id') : null
      const token = ownsCallback ? url.searchParams.get('token_hash') : null
      const providerError = ownsCallback && (url.searchParams.has('error') || url.searchParams.has('error_code'))
      const hasCallback = Boolean(callback || code || token || providerError)
      if (hasCallback) {
        for (const parameter of ['kidquill_auth', 'code', 'sb_flow_id', 'token_hash', 'type', 'error', 'error_code', 'error_description']) url.searchParams.delete(parameter)
        // Legacy hash routing lands on the account page. Clean /auth routes keep
        // their path so the callback screen can route onward without a loop.
        url.hash = url.pathname === '/' ? '/account' : ''
        history.replaceState(history.state, '', url)
        window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
      }
      try {
        if (providerError || (hasCallback && Boolean(code) === Boolean(token))) throw new Error('Callback failed')
        if (code && !['oauth', 'confirm', 'recovery'].includes(callback ?? '') ||
          token && !['recovery', 'confirm'].includes(callback ?? '')) throw new Error('Unsupported callback')
        const response = code && ['oauth', 'confirm', 'recovery'].includes(callback ?? '')
          ? await auth.exchangeCodeForSession(code, flowId === null ? undefined : { flowId })
          : token && (callback === 'recovery' || callback === 'confirm')
            ? await auth.verifyOtp({ token_hash: token, type: callback === 'recovery' ? 'recovery' : 'email' })
            : await auth.getSession()
        if (response.error) throw response.error
        acceptSession(response.data.session)
        if ((code ? 'redirectType' in response.data && response.data.redirectType === 'recovery' : token && callback === 'recovery') &&
          response.data.session) useAccount.setState({ recovery: true })
        if (hasCallback && response.data.session) persistVerification(null)
        if (callback === 'confirm' && (code || token) && response.data.session) useAccount.setState({ notice: 'Email verified. Your account is ready.' })
      } catch (cause) {
        const fallback = workspace === 'studio' ? 'The Studio session could not be restored. Sign in again.' : 'The account could not be restored. Guest practice is available.'
        useAccount.setState({ ready: true, notice: hasCallback ? friendlyAuthError(cause as AuthErrorLike, 'This sign-in link could not be used. Request a new link or sign in again.') : fallback })
      } finally { processingCallback = false }
    })().catch(error => {
      initialization = undefined
      useAccount.setState({ ready: true, notice: 'The account connection could not open. Check your network and try again.' })
      throw error
    })
  }

  async function emailAction(mode: EmailMode, email: string, password: string, displayName?: string) {
    email = email.trim()
    const auth = (await cloudClient()).auth
    if (mode === 'resend') {
      const { error } = await auth.resend({ type: 'signup', email, options: { emailRedirectTo: authRedirect('confirm') } })
      if (error) throw error
      return 'If this address is awaiting confirmation, a new code will arrive by email.'
    }
    if (mode === 'recover') {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: authRedirect('recovery') })
      if (error) throw error
      persistVerification({ email, purpose: 'recovery' })
      return 'If the address has an account, a recovery code will arrive by email.'
    }
    if (mode === 'signup') {
      await requireSignupConfirmation()
      signingUp = true
      try {
        const response = await auth.signUp({ email, password, options: {
          emailRedirectTo: authRedirect('confirm'), data: { display_name: displayName?.trim() },
        } })
        if (response.error) throw response.error
        if (response.data.session) {
          await signOut()
          throw new Error('Email verification is unavailable. Please try again later.')
        }
      } finally { signingUp = false }
      persistVerification({ email, purpose: 'signup' })
      return 'Enter the verification code sent to your email.'
    }
    const response = await auth.signInWithPassword({ email, password })
    if (response.error) {
      // Unconfirmed accounts get the OTP screen instead of a dead end.
      if (response.error.code === 'email_not_confirmed') persistVerification({ email, purpose: 'signup' })
      throw response.error
    }
    acceptSession(response.data.session)
    return 'Signed in.'
  }

  /** Confirms a signup, email or recovery code using Supabase's own OTP engine. */
  async function verifyEmailOtp(token: string): Promise<VerificationPurpose> {
    const pending = useAccount.getState().verification
    if (!pending) throw new Error('Start again from sign in.')
    const type = pending.purpose === 'recovery' ? 'recovery' : pending.purpose === 'signup' ? 'signup' : 'email'
    const { data, error } = await (await cloudClient()).auth.verifyOtp({ email: pending.email, token, type })
    if (error) throw error
    if (!data.session) throw new Error('The code did not open a session. Request a new code.')
    acceptSession(data.session)
    if (pending.purpose === 'recovery') useAccount.setState({ recovery: true })
    persistVerification(null)
    return pending.purpose
  }

  /**
   * Compatibility path for existing passwordless students.
   */
  async function sendEmailOtp(email: string) {
    const address = email.trim()
    const { error } = await (await cloudClient()).auth.signInWithOtp({
      email: address, options: { shouldCreateUser: false, emailRedirectTo: authRedirect('confirm') },
    })
    // Supabase can return this for unknown addresses when creation is disabled.
    if (error?.code === 'otp_disabled' || error?.code === 'user_not_found') {
      persistVerification({ email: address, purpose: 'email' })
      return 'If the address has an account, a six-digit code will arrive shortly.'
    }
    if (error) throw error
    persistVerification({ email: address, purpose: 'email' })
    return 'If the address has an account, a six-digit code will arrive shortly.'
  }

  /** Sends a fresh code for the pending verification using native Supabase limits. */
  async function resendVerification() {
    const pending = useAccount.getState().verification
    if (!pending) throw new Error('Start again from sign in.')
    const auth = (await cloudClient()).auth
    const { error } = pending.purpose === 'recovery'
      ? await auth.resetPasswordForEmail(pending.email, { redirectTo: authRedirect('recovery') })
      : pending.purpose === 'email'
        ? await auth.signInWithOtp({
          email: pending.email, options: { shouldCreateUser: false, emailRedirectTo: authRedirect('confirm') },
        })
        : await auth.resend({ type: 'signup', email: pending.email, options: { emailRedirectTo: authRedirect('confirm') } })
    if (pending.purpose === 'email' && (error?.code === 'otp_disabled' || error?.code === 'user_not_found')) return
    if (error) throw error
  }

  /**
   * The display name is ordinary profile metadata. It is never read for roles or
   * permissions; administrator access remains the server-side kidquill_is_admin().
   */
  async function updateDisplayName(displayName: string) {
    const name = normalizeDisplayName(displayName)
    const { error } = await (await cloudClient()).auth.updateUser({ data: { display_name: name || null } })
    if (error) throw error
    const user = useAccount.getState().user
    if (user) useAccount.setState({ user: { ...user, displayName: name || undefined } })
    return name
  }

  /** Records optional onboarding completion in account metadata (no migration). */
  async function completeWelcome() {
    const { error } = await (await cloudClient()).auth.updateUser({ data: { welcome_completed: true } })
    if (error) throw error
    const user = useAccount.getState().user
    if (user) useAccount.setState({ user: { ...user, welcomeCompleted: true } })
  }
  async function googleSignIn() {
    const { error } = await (await cloudClient()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authRedirect('oauth') } })
    if (error) throw error
  }
  async function updatePassword(password: string) {
    const state = useAccount.getState()
    if (!state.recovery || !state.user) throw new Error('Request a fresh password reset link.')
    const { error } = await (await cloudClient()).auth.updateUser({ password })
    if (error) throw error
    useAccount.setState({ recovery: false, notice: 'Password updated.' })
  }
  function retrySync() { sync?.retry() }
  async function signOut() {
    const auth = (await cloudClient()).auth
    signingOut = true
    persistVerification(null)
    acceptSession(null)
    useAccount.setState({ ready: false })
    try {
      const { error } = await auth.signOut({ scope: 'local' })
      if (error) throw error
      signingOut = false
      useAccount.setState({ ready: true })
    } catch {
      await auth.stopAutoRefresh()
      // End access on this device even if the server cannot revoke the refresh token now.
      try {
        localStorage.removeItem(authStorageKey)
        localStorage.removeItem(`${authStorageKey}-code-verifier`)
      } finally { location.reload() }
    }
  }
  async function deleteAccount() {
    const user = useAccount.getState().user
    if (!user) throw new Error('Sign in again before deleting your account.')
    const { data, error } = await (await cloudClient()).functions.invoke<{ deleted: boolean }>('delete-account', { body: { owner_id: user.id, confirmation: 'DELETE' } })
    if (error || data?.deleted !== true) throw new Error('Account deletion was not confirmed. Try again when online.')
    const sameAccount = useAccount.getState().user?.scope === user.scope
    if (sameAccount) acceptSession(null)
    try {
      await workspaceDatabase(user.scope).delete()
      localStorage.removeItem(`codequiz.preferences.v1.account.${user.scope}`)
    } finally {
      if (sameAccount && !useAccount.getState().user) await signOut()
    }
    useAccount.setState({ notice: 'Your account was deleted. Guest learning data is unchanged.' })
  }

  return { useAccount, initializeCloud, emailAction, persistVerification, restoreVerification, verifyEmailOtp,
    resendVerification, sendEmailOtp, updateDisplayName, completeWelcome, googleSignIn, updatePassword, retrySync, signOut, deleteAccount }
}

export type EmailMode = 'signin' | 'signup' | 'recover' | 'resend'
export const { useAccount, initializeCloud, emailAction, persistVerification, restoreVerification, verifyEmailOtp,
  resendVerification, sendEmailOtp, updateDisplayName, completeWelcome, googleSignIn, updatePassword, retrySync, signOut, deleteAccount } =
  createAccountWorkspace('student')
export const studioAccount = createAccountWorkspace('studio')
