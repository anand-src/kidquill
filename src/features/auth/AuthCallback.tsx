import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Brand } from '../../components/ui'
import { initializeCloud, useAccount } from '../../services/cloud/account'
import { resetPasswordPath } from './routing'
import './auth.css'

/**
 * Single landing point for email confirmation, recovery and OAuth returns.
 * It waits for Supabase to finish exchanging the credentials, then routes:
 * recovery → reset screen, signed in → account, otherwise a clear error.
 */
export default function AuthCallback() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void initializeCloud().then(() => {
      if (!active) return
      const state = useAccount.getState()
      if (state.recovery) navigate(resetPasswordPath, { replace: true })
      else if (state.user) navigate('/account', { replace: true })
      else setError(state.notice || 'This sign-in link could not be used.')
    }).catch(() => { if (active) setError('The account connection could not open. Check your network.') })
    return () => { active = false }
  }, [navigate])
  return <main className="auth-screen">
    <section className="auth-card" aria-labelledby="auth-callback-title">
      <Brand />
      {error ? <>
        <h1 id="auth-callback-title">Sign-in link unavailable</h1>
        <p role="alert">{error}</p>
        <div className="auth-actions">
          <Link className="button primary" to="/account">Request a new link</Link>
          <Link className="button secondary" to="/">Continue as guest</Link>
        </div>
      </> : <>
        <h1 id="auth-callback-title">Completing sign-in…</h1>
        <p role="status">Verifying your link securely. Keep this page open.</p>
      </>}
    </section>
  </main>
}
