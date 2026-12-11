import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck, ShieldAlert, Loader2 } from 'lucide-react'
import { Brand } from '../../components/ui'
import { googleEnabled } from '../../services/cloud/config'
import { cloudConfig } from '../../services/cloud/config'
import { studioAccount } from '../../services/cloud/account'
import { studioClient } from '../../services/cloud/client'
import { adminPaths } from './routes'
import { emailDomainSuggestion, friendlyAuthError, type AuthErrorLike } from '../auth/errors'
import VerifyEmail from '../auth/VerifyEmail'
import './admin.css'

type Access = { state: 'idle' | 'checking' | 'allowed' | 'denied' | 'failed' | 'expired' }
const { emailAction, googleSignIn, initializeCloud, signOut, useAccount } = studioAccount

/**
 * Dedicated administrator sign-in. It is intentionally outside the student
 * shell: no learner navigation, no dashboard layout. Authorization is decided
 * only by the backend kidquill_is_admin RPC for the real authenticated session.
 */
export default function AdminLogin({ initialMode = 'signin' }: { initialMode?: 'signin' | 'recover' }) {
  const navigate = useNavigate()
  const ready = useAccount(state => state.ready)
  const user = useAccount(state => state.user)
  const verification = useAccount(state => state.verification)
  const recovery = useAccount(state => state.recovery)
  const [access, setAccess] = useState<Access>({ state: 'idle' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'signin' | 'recover'>(initialMode)
  const [status, setStatus] = useState('')
  const [email, setEmail] = useState('')
  const [reveal, setReveal] = useState(false)
  const pending = useRef(false)
  const suggestion = emailDomainSuggestion(email)

  useEffect(() => {
    if (cloudConfig.state !== 'configured') return
    void initializeCloud().catch(() => setError('The account connection could not open. Check your network and try again.'))
  }, [])

  useEffect(() => {
    if (!user || !ready) return
    if (recovery) { navigate(adminPaths.resetPassword, { replace: true }); return }
    const controller = new AbortController()
    let active = true
    // Never leave the operator on an indefinite loading indicator.
    const timer = setTimeout(() => { if (active) { setAccess({ state: 'failed' }); controller.abort() } }, 20_000)
    setAccess({ state: 'checking' })
    void studioClient().then(client => client.rpc('kidquill_is_admin').abortSignal(controller.signal)).then(({ data, error }) => {
      if (!active) return
      if (error) {
        // A rejected JWT is a session problem, not a permission decision.
        const expired = error.code === 'PGRST301' || error.code === '401' || /jwt|token|session/i.test(error.message)
        setAccess({ state: expired ? 'expired' : 'failed' })
        return
      }
      if (data === true) {
        setAccess({ state: 'allowed' })
        navigate(adminPaths.dashboard, { replace: true })
      } else setAccess({ state: 'denied' })
    }, () => { if (active) setAccess({ state: 'failed' }) })
    return () => { active = false; clearTimeout(timer); controller.abort() }
  }, [user, ready, recovery, navigate])

  async function perform(action: () => Promise<unknown>, message: string) {
    if (pending.current) return
    pending.current = true
    setError('')
    setStatus('')
    setBusy(true)
    try { await action() }
    catch (cause) { setError(friendlyAuthError(cause as AuthErrorLike, message)) }
    finally { pending.current = false; setBusy(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    if (mode === 'recover') {
      void perform(async () => setStatus(await emailAction('recover', email, '')),
        'Could not send the reset link. Check the connection and try again.')
      return
    }
    void perform(() => emailAction('signin', email, password),
      'Could not sign in. Check the administrator email, password, email verification and connection.')
  }

  const body = (() => {
    if (cloudConfig.state !== 'configured') return <section className="admin-login-card">
      <ShieldAlert className="admin-login-icon" aria-hidden="true" />
      <h2>Sign-in unavailable</h2>
      <p>{cloudConfig.state === 'invalid' ? 'The account connection is misconfigured. Contact the deployment owner.' : 'Accounts are not configured for this installation.'}</p>
    </section>
    if (!user && verification) return <VerifyEmail studio onVerified={purpose => {
      if (purpose === 'recovery') navigate(adminPaths.resetPassword, { replace: true })
    }} />
    if (user && access.state !== 'denied' && access.state !== 'failed' && access.state !== 'expired') return <section className="admin-login-card" role="status">
      <Loader2 className="admin-login-icon admin-spin" aria-hidden="true" />
      <h2>Checking administrator access…</h2>
      <p>Verifying your role with the Kidquill backend.</p>
    </section>
    if (user && (access.state === 'denied' || access.state === 'failed' || access.state === 'expired')) return <section className="admin-login-card" role="alert">
      <ShieldAlert className="admin-login-icon" aria-hidden="true" />
      <h2>{access.state === 'expired' ? 'Session expired' : access.state === 'failed' ? 'Access could not be verified' : 'Not an administrator'}</h2>
      <p>{access.state === 'expired'
        ? 'Your sign-in session is no longer valid. Sign in again to continue.'
        : access.state === 'failed'
          ? 'The administrator check did not complete. Confirm your connection and try again.'
          : 'This account is signed in but has not been provisioned as an administrator. Ask the project owner for access.'}</p>
      <div className="admin-login-actions">
        <button className="button secondary" disabled={busy} onClick={() => void perform(signOut, 'Sign-out could not complete. Reload the page.')}>Sign out</button>
      </div>
    </section>
    return <section className="admin-login-card">
      <ShieldCheck className="admin-login-icon" aria-hidden="true" />
      <h2>{mode === 'recover' ? 'Reset administrator password' : 'Administrator sign in'}</h2>
      <p>{mode === 'recover'
        ? 'Enter the administrator email. If it has an account, a reset link will arrive by email.'
        : 'Provisioned administrators only. There is no public administrator registration.'}</p>
      <form className="admin-login-form" onSubmit={submit}>
        <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254}
          spellCheck={false} autoCapitalize="none" value={email} onChange={event => setEmail(event.target.value)}
          aria-describedby={suggestion ? 'studio-email-suggestion' : undefined} /></label>
        {suggestion && <p id="studio-email-suggestion" role="status">Did you mean <strong>{suggestion}</strong>? Check the address before submitting.</p>}
        {mode === 'signin' && <div className="admin-password">
          <label htmlFor="studio-password">Password</label>
          <input id="studio-password" type={reveal ? 'text' : 'password'} name="password" autoComplete="current-password" required maxLength={128} />
          <button type="button" className="icon-button" aria-label={reveal ? 'Hide password' : 'Show password'}
            aria-controls="studio-password" onClick={() => setReveal(value => !value)}>
            {reveal ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>}
        <button className="button primary" disabled={busy || !ready}>{busy ? 'Working…' : mode === 'recover' ? 'Send reset link' : 'Sign in'}</button>
      </form>
      {status && <p role="status">{status}</p>}
      <div className="admin-login-actions">
        {googleEnabled && mode === 'signin' && <button className="button secondary" disabled={busy} onClick={() => void perform(googleSignIn,
          'Google sign-in could not start. You can still sign in with email.')}>Continue with Google</button>}
        <button className="text-link" type="button" onClick={() => { setMode(mode === 'recover' ? 'signin' : 'recover'); setReveal(false); setError(''); setStatus('') }}>
          {mode === 'recover' ? 'Back to sign in' : 'Forgot password?'}</button>
      </div>
    </section>
  })()

  return <>
    <meta name="robots" content="noindex, nofollow" />
    <main className="admin-login" aria-labelledby="admin-login-title">
      <header className="admin-login-brand">
        <Brand />
        <span className="eyebrow accent-text" id="admin-login-title">KIDQUILL STUDIO · ADMINISTRATOR</span>
      </header>
      {error && <p className="error-text" role="alert">{error}</p>}
      {body}
      <footer className="admin-login-footer"><span>Protected area · authorization enforced by the database</span></footer>
    </main>
  </>
}
