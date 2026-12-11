import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, MailCheck, ShieldCheck } from 'lucide-react'
import { Brand } from '../../components/ui'
import { cloudConfig } from '../../services/cloud/config'
import { completeWelcome, sendEmailOtp, updateDisplayName, useAccount } from '../../services/cloud/account'
import { friendlyAuthError, type AuthErrorLike } from './errors'
import VerifyEmail from './VerifyEmail'
import { clearDestination, readDestination, saveDestination } from './destination'

export function AuthLayout({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return <main className="auth-page">
    <div className="auth-page-inner">
      <Link to="/" className="auth-brand" aria-label="Kidquill home"><Brand /></Link>
      <section className="auth-panel" aria-labelledby="auth-title">
        <h1 id="auth-title">{title}</h1>
        <p className="auth-lead">{lead}</p>
        {children}
      </section>
      <p className="auth-foot"><Link to="/practice">Continue as guest</Link><span aria-hidden="true">·</span><Link to="/">Kidquill home</Link></p>
    </div>
  </main>
}

function CloudUnavailable() {
  return <div className="auth-unavailable">
    <p><strong>Accounts are not available in this installation.</strong> Your practice still works and stays on this device.</p>
    <Link className="button primary" to="/practice">Continue to Practice <ArrowRight size={16} /></Link>
  </div>
}

function useAuthDestination() {
  const [params] = useSearchParams()
  useEffect(() => { saveDestination(params.get('next')) }, [params])
}

function EmailForm({ mode }: { mode: 'signup' | 'signin' }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const writing = useRef(false)
  const navigate = useNavigate()
  if (cloudConfig.state !== 'configured') return <CloudUnavailable />
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (writing.current) return
    const address = email.trim()
    if (!address) { setError('Enter your email address.'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setError('Enter a valid email address.'); return }
    if (!navigator.onLine) { setError('Authentication needs an internet connection. Your guest progress is unchanged.'); return }
    writing.current = true
    setBusy(true)
    setError('')
    try {
      await sendEmailOtp(address, mode)
      navigate('/verify-email')
    } catch (cause) {
      const message = friendlyAuthError(cause as AuthErrorLike, '')
      // Rate limits and connection problems are safe, actionable public errors.
      if (/rate|too many|limit|network|connect|offline/i.test(message)) setError(message || 'The code could not be sent. Check your connection and try again.')
      else {
        // Unknown addresses must look the same as known ones. The verify screen
        // remains the only place a code can be entered.
        navigate('/verify-email')
      }
    } finally {
      writing.current = false
      setBusy(false)
    }
  }
  return <>
    <form className="auth-form" onSubmit={event => void submit(event)} noValidate>
      <label htmlFor={`${mode}-email`}>Email address
        <input id={`${mode}-email`} name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none"
          spellCheck={false} placeholder="you@example.com" value={email} maxLength={254} required
          aria-describedby={`${mode}-email-note`} onChange={event => setEmail(event.target.value)} />
      </label>
      <p className="auth-hint" id={`${mode}-email-note`}>{mode === 'signup' ? 'No password required. We will email you a six-digit code.' : 'We will email you a six-digit sign-in code.'}</p>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="button primary auth-submit" disabled={busy}>{busy ? 'Sending…' : mode === 'signup' ? 'Send verification code' : 'Send sign-in code'} {busy ? null : <ArrowRight size={16} aria-hidden="true" />}</button>
    </form>
    <p className="auth-switch">{mode === 'signup' ? 'Already have an account?' : 'New to Kidquill?'} <Link to={`/${mode === 'signup' ? 'sign-in' : 'sign-up'}${destinationQuery()}`}>{mode === 'signup' ? 'Sign in' : 'Create an account'}</Link></p>
    <Link className="auth-guest" to="/practice">Continue as guest <ArrowRight size={14} /></Link>
  </>
}

function destinationQuery() {
  const value = readDestination()
  return value ? `?next=${encodeURIComponent(value)}` : ''
}

export function SignUpPage() {
  useAuthDestination()
  const user = useAccount(state => state.user)
  if (user) return <Navigate to={readDestination() ?? '/account'} replace />
  return <AuthLayout title="Create your account" lead="Start learning C programming and save your progress across devices.">
    <EmailForm mode="signup" />
  </AuthLayout>
}

export function SignInPage() {
  useAuthDestination()
  const user = useAccount(state => state.user)
  if (user) return <Navigate to={readDestination() ?? '/account'} replace />
  return <AuthLayout title="Welcome back" lead="Enter your email to continue learning where you left off.">
    <EmailForm mode="signin" />
  </AuthLayout>
}

export function VerifyEmailPage() {
  const user = useAccount(state => state.user)
  const navigate = useNavigate()
  if (user) return <Navigate to={readDestination() ?? '/account'} replace />
  return <AuthLayout title="Verify your email" lead="We sent a six-digit code to your email address.">
    <VerifyEmail embedded
      onChangeEmail={() => navigate('/sign-in')}
      onVerified={() => {
        const next = readDestination()
        const account = useAccount.getState().user
        const recent = account?.createdAt ? Date.now() - new Date(account.createdAt).getTime() < 10 * 60_000 : false
        clearDestination()
        navigate(!account?.welcomeCompleted && recent ? '/welcome' : next ?? '/account', { replace: true })
      }} />
  </AuthLayout>
}

export function WelcomePage() {
  const user = useAccount(state => state.user)
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!user) return <Navigate to="/sign-in" replace />
  async function finish(saveName: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (saveName && name.trim()) await updateDisplayName(name)
      await completeWelcome()
      navigate(readDestination() ?? '/practice', { replace: true })
    } catch (cause) {
      setError(friendlyAuthError(cause as AuthErrorLike, 'Your workspace could not be updated. Try again.'))
    } finally { setBusy(false) }
  }
  return <AuthLayout title="Welcome to Kidquill" lead="Let’s get your learning workspace ready.">
    <div className="welcome-points">
      <p><ShieldCheck size={15} aria-hidden="true" /> Your progress is saved to your account.</p>
      <p><MailCheck size={15} aria-hidden="true" /> Your email is verified.</p>
    </div>
    <form className="auth-form" onSubmit={event => { event.preventDefault(); void finish(true) }}>
      <label htmlFor="welcome-name">What should we call you? <span className="auth-optional">Optional</span>
        <input id="welcome-name" type="text" autoComplete="nickname" maxLength={80} value={name} placeholder="Your display name"
          onChange={event => setName(event.target.value)} aria-describedby="welcome-note" />
      </label>
      <p className="auth-hint" id="welcome-note">You can change this later in your profile. No other personal details are needed.</p>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="button primary auth-submit" disabled={busy}>{busy ? 'Saving…' : 'Start learning'} <ArrowRight size={16} aria-hidden="true" /></button>
      <button className="button quiet auth-skip" type="button" disabled={busy} onClick={() => void finish(false)}>Skip for now</button>
    </form>
  </AuthLayout>
}
