import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Check, Eye, EyeOff } from 'lucide-react'
import { Brand } from '../../components/ui'
import { adminPaths } from '../admin/routes'
import { initializeCloud, studioAccount, updatePassword, useAccount } from '../../services/cloud/account'
import { friendlyAuthError, type AuthErrorLike } from './errors'
import { passwordChecks, passwordProblem } from './password'
import './auth.css'

type Phase = 'loading' | 'ready' | 'invalid' | 'done'

/**
 * New-password screen reached from a recovery link. It never updates a
 * password without a verified recovery session.
 */
export default function ResetPassword({ workspace = 'student' }: { workspace?: 'student' | 'studio' }) {
  const studio = workspace === 'studio'
  const [phase, setPhase] = useState<Phase>('loading')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const checks = passwordChecks(password)
  const problem = passwordProblem(password, confirmation)
  useEffect(() => {
    let active = true
    const initialize = studio ? studioAccount.initializeCloud : initializeCloud
    void initialize().then(() => {
      if (!active) return
      const state = (studio ? studioAccount.useAccount : useAccount).getState()
      setPhase(state.recovery && state.user ? 'ready' : 'invalid')
    }).catch(() => { if (active) setPhase('invalid') })
    return () => { active = false }
  }, [studio])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || problem) return
    setBusy(true)
    setError('')
    try { await (studio ? studioAccount.updatePassword : updatePassword)(password); setPhase('done') }
    catch (cause) { setError(friendlyAuthError(cause as AuthErrorLike, 'The password could not be updated. Request a new reset link.')) }
    finally { setBusy(false) }
  }
  return <main className="auth-screen" data-theme="dark">
    <section className="auth-card" aria-labelledby="reset-title">
      <Brand />
      {phase === 'loading' && <>
        <h1 id="reset-title">Checking your reset link…</h1>
        <p role="status">One moment while the link is verified.</p>
      </>}
      {phase === 'invalid' && <>
        <h1 id="reset-title">This reset link is invalid or expired</h1>
        <p role="alert">Recovery links can be used once and expire quickly. Request a new one to continue.</p>
        <div className="auth-actions">
          {studio ? <>
            <Link className="button primary" to={adminPaths.recovery}>Request a new link</Link>
            <Link className="button secondary" to={adminPaths.login}>Administrator sign in</Link>
          </> : <a className="button primary" href="/#/forgot-password">Request a new link</a>}
        </div>
      </>}
      {phase === 'ready' && <>
        <h1 id="reset-title">Set a new password</h1>
        <p>Choose a password you have not used here before.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>New password
            <span className="auth-input">
              <input type={reveal ? 'text' : 'password'} value={password} required minLength={8} maxLength={128}
                autoComplete="new-password" onChange={event => setPassword(event.target.value)} />
              <button type="button" className="auth-reveal" aria-label={reveal ? 'Hide password' : 'Show password'}
                aria-pressed={reveal} onClick={() => setReveal(value => !value)}>
                {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          <label>Confirm new password
            <span className="auth-input">
              <input type={reveal ? 'text' : 'password'} value={confirmation} required maxLength={128}
                autoComplete="new-password" onChange={event => setConfirmation(event.target.value)} />
            </span>
          </label>
          <ul className="auth-checks" aria-label="Password guidance">
            {checks.map(check => <li key={check.id} data-met={check.met}>{check.met ? <Check size={14} aria-hidden="true" /> : '•'} {check.label}</li>)}
          </ul>
          {confirmation && problem && <p className="error-text" role="alert">{problem}</p>}
          {error && <p className="error-text" role="alert">{error}</p>}
          <button className="button primary" disabled={busy || Boolean(problem)}>{busy ? 'Updating…' : 'Update password'}</button>
        </form>
        <div className="auth-links">
          {studio ? <Link to={adminPaths.login}>Back to sign in</Link> : <>
            <a href="/#/sign-in">Back to sign in</a>
            <a href="/#/forgot-password">Request a new link</a>
          </>}
        </div>
      </>}
      {phase === 'done' && <>
        <h1 id="reset-title">Password updated</h1>
        <p role="status">Your new password is active. Sign in with it on this device or any other.</p>
        <div className="auth-actions">
          {!studio && <a className="button primary" href="/#/sign-in">Sign in</a>}
          {studio && <Link className="button secondary" to={adminPaths.login}>Administrator sign in</Link>}
        </div>
      </>}
    </section>
  </main>
}
