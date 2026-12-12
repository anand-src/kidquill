import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Brand } from '../../components/ui'
import { initializeCloud, studioAccount, useAccount } from '../../services/cloud/account'
import { adminPaths } from '../admin/routes'
import { callbackWorkspace, resetPasswordPath } from './routing'
import { clearDestination, readDestination } from './destination'
import './auth.css'

/**
 * Single landing point for email confirmation, recovery and OAuth returns.
 * It waits for Supabase to finish exchanging the credentials, then routes:
 * recovery → reset screen, signed in → account, otherwise a clear error.
 */
export default function AuthCallback() {
  const navigate = useNavigate()
  const [studio] = useState(() => callbackWorkspace(new URL(location.href)) === 'studio')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const initialize = studio ? studioAccount.initializeCloud : initializeCloud
    void initialize().then(() => {
      if (!active) return
      const state = (studio ? studioAccount.useAccount : useAccount).getState()
      if (state.recovery) navigate(studio ? adminPaths.resetPassword : resetPasswordPath, { replace: true })
      else if (state.user) {
        const next = studio ? undefined : readDestination()
        if (!studio) clearDestination()
        if (studio) navigate(adminPaths.login, { replace: true })
        else if (location.pathname === '/auth/callback') location.replace(`/#${next ?? '/account'}`)
        else navigate(next ?? '/account', { replace: true })
      } else setError(state.notice || 'This sign-in link could not be used.')
    }).catch(() => { if (active) setError('The account connection could not open. Check your network.') })
    return () => { active = false }
  }, [navigate, studio])
  return <main className="auth-screen" data-theme="dark">
    <section className="auth-card" aria-labelledby="auth-callback-title">
      <Brand />
      {error ? <>
        <h1 id="auth-callback-title">Sign-in link unavailable</h1>
        <p role="alert">{error}</p>
        <div className="auth-actions">
          {studio
            ? <Link className="button primary" to={adminPaths.recovery}>Request a new link</Link>
            : <a className="button primary" href="/#/forgot-password">Request a new link</a>}
          {!studio && <a className="button secondary" href="/#/practice">Continue as guest</a>}
        </div>
      </> : <>
        <h1 id="auth-callback-title">Completing sign-in…</h1>
        <p role="status">Verifying your link securely. Keep this page open.</p>
      </>}
    </section>
  </main>
}
