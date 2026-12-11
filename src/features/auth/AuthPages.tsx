import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, MailCheck, ShieldCheck, UserRound } from 'lucide-react'
import { Brand } from '../../components/ui'
import { cloudConfig, googleEnabled } from '../../services/cloud/config'
import { completeWelcome, emailAction, googleSignIn, updateDisplayName, useAccount } from '../../services/cloud/account'
import { emailDomainSuggestion, friendlyAuthError, type AuthErrorLike } from './errors'
import { passwordChecks, passwordProblem } from './password'
import { maskEmail } from './otp'
import VerifyEmail from './VerifyEmail'
import { clearDestination, readDestination, saveDestination } from './destination'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const validEmail = (value: string) => emailPattern.test(value.trim())

/** Full-page auth shell. The auth surface is intentionally dark in both app themes. */
export function AuthLayout({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return <main className="auth-page" data-theme="dark">
    <div className="auth-shell">
      <Link to="/" className="auth-brand" aria-label="Kidquill home"><Brand /></Link>
      <section className="auth-panel" aria-labelledby="auth-title">
        <header className="auth-heading">
          <h1 id="auth-title">{title}</h1>
          <p className="auth-lead">{lead}</p>
        </header>
        {children}
      </section>
      <p className="auth-foot"><Link to="/">Kidquill home</Link></p>
    </div>
  </main>
}

function GoogleIcon() {
  return <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
    <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
    <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
    <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z" />
    <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z" />
  </svg>
}

function GoogleButton({ label, onError }: { label: string; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false)
  if (!googleEnabled) return null
  return <button type="button" className="auth-oauth" disabled={busy} onClick={() => {
    if (busy) return
    setBusy(true)
    void googleSignIn().catch(cause => {
      onError(friendlyAuthError(cause as AuthErrorLike, 'Google sign-in could not start. Use email instead.'))
      setBusy(false)
    })
  }}><GoogleIcon />{busy ? 'Opening Google…' : label}</button>
}

function AuthDivider({ children }: { children: ReactNode }) {
  return <div className="auth-divider"><span>{children}</span></div>
}

function AuthField({ id, label, icon, type = 'text', value, onChange, autoComplete, placeholder, inputMode,
  maxLength, disabled, describedBy, action, trailing }: {
  id: string; label: string; icon: ReactNode; type?: string; value: string; onChange: (value: string) => void
  autoComplete?: string; placeholder?: string; inputMode?: 'email' | 'text'; maxLength?: number; disabled?: boolean
  describedBy?: string; action?: ReactNode; trailing?: ReactNode
}) {
  return <div className="auth-field">
    <div className="auth-field-label"><label htmlFor={id}>{label}</label>{action}</div>
    <div className="auth-field-control">
      <span className="auth-field-icon" aria-hidden="true">{icon}</span>
      <input id={id} name={id} type={type} value={value} maxLength={maxLength} disabled={disabled}
        autoComplete={autoComplete} inputMode={inputMode} placeholder={placeholder} aria-describedby={describedBy}
        onChange={event => onChange(event.target.value)} />
      {trailing}
    </div>
  </div>
}

function PasswordField({ id, label, value, onChange, autoComplete, action, disabled }: {
  id: string; label: string; value: string; onChange: (value: string) => void
  autoComplete: string; action?: ReactNode; disabled?: boolean
}) {
  const [show, setShow] = useState(false)
  return <AuthField id={id} label={label} icon={<Lock size={17} />} type={show ? 'text' : 'password'}
    value={value} onChange={onChange} autoComplete={autoComplete} disabled={disabled} action={action}
    trailing={<button type="button" className="auth-reveal" aria-label={show ? 'Hide password' : 'Show password'}
      aria-pressed={show} onClick={() => setShow(value => !value)}>
      {show ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
    </button>} />
}

function Checks({ password }: { password: string }) {
  if (!password) return null
  return <ul className="auth-checks" aria-label="Password guidance">
    {passwordChecks(password).map(check => <li key={check.id} data-met={check.met}>{check.met ? '✓' : '•'} {check.label}</li>)}
  </ul>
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

function destinationQuery() {
  const value = readDestination()
  return value ? `?next=${encodeURIComponent(value)}` : ''
}

function useOnlineError() {
  const [error, setError] = useState('')
  const requireOnline = () => {
    if (navigator.onLine) return true
    setError('Authentication needs an internet connection. Your guest progress is unchanged.')
    return false
  }
  return { error, setError, requireOnline }
}

export function SignInPage() {
  useAuthDestination()
  const user = useAccount(state => state.user)
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const { error, setError, requireOnline } = useOnlineError()
  const writing = useRef(false)
  if (user) return <Navigate to={readDestination() ?? '/account'} replace />
  const suggestion = email ? emailDomainSuggestion(email) : undefined
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (writing.current) return
    const address = email.trim()
    if (!address) { setError('Enter your email address.'); return }
    if (!validEmail(address)) { setError('Enter a valid email address.'); return }
    if (!password) { setError('Enter your password.'); return }
    if (!requireOnline()) return
    writing.current = true
    setBusy(true)
    setError('')
    try {
      await emailAction('signin', address, password)
      const next = readDestination()
      clearDestination()
      navigate(next ?? '/account', { replace: true })
    } catch (cause) {
      const failure = cause as AuthErrorLike
      setError(friendlyAuthError(failure, 'Sign in failed. Check your details and try again.'))
      if (failure.code === 'email_not_confirmed') navigate('/verify-email')
    } finally {
      writing.current = false
      setBusy(false)
    }
  }
  return <AuthLayout title="Welcome back" lead="Sign in to continue your C and Python quiz practice.">
    {cloudConfig.state !== 'configured' ? <CloudUnavailable /> : <>
      <GoogleButton label="Continue with Google" onError={setError} />
      <AuthDivider>or sign in with email</AuthDivider>
      <form className="auth-form" onSubmit={event => void submit(event)} noValidate>
        <AuthField id="signin-email" label="Email address" icon={<Mail size={17} />} type="email" inputMode="email"
          autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} maxLength={254}
          disabled={busy} describedBy={suggestion ? 'signin-email-suggestion' : undefined} />
        {suggestion && <p className="auth-hint" id="signin-email-suggestion">Did you mean <button type="button" className="auth-linkish" onClick={() => setEmail(suggestion)}>{suggestion}</button>?</p>}
        <PasswordField id="signin-password" label="Password" value={password} onChange={setPassword}
          autoComplete="current-password" disabled={busy}
          action={<Link to={`/forgot-password${destinationQuery()}`}>Forgot password?</Link>} />
        {error && <p className="auth-alert" role="alert">{error}</p>}
        <button className="button primary auth-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} {busy ? null : <ArrowRight size={17} aria-hidden="true" />}</button>
      </form>
      <p className="auth-switch">New to Kidquill? <Link to={`/sign-up${destinationQuery()}`}>Create an account</Link></p>
      <Link className="auth-guest" to="/practice">Continue as guest <ArrowRight size={14} aria-hidden="true" /></Link>
    </>}
  </AuthLayout>
}

export function SignUpPage() {
  useAuthDestination()
  const user = useAccount(state => state.user)
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const { error, setError, requireOnline } = useOnlineError()
  const writing = useRef(false)
  if (user) return <Navigate to={readDestination() ?? '/account'} replace />
  const suggestion = email ? emailDomainSuggestion(email) : undefined
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (writing.current) return
    const address = email.trim()
    const displayName = name.trim()
    if (!displayName) { setError('Enter your name.'); return }
    if (displayName.length > 80) { setError('Use 80 characters or fewer for your name.'); return }
    if (!address) { setError('Enter your email address.'); return }
    if (!validEmail(address)) { setError('Enter a valid email address.'); return }
    const problem = passwordProblem(password, confirmation)
    if (problem) { setError(problem); return }
    if (!requireOnline()) return
    writing.current = true
    setBusy(true)
    setError('')
    try {
      await emailAction('signup', address, password, displayName)
      if (useAccount.getState().user) {
        const next = readDestination()
        clearDestination()
        navigate(next ?? '/practice', { replace: true })
      } else {
        navigate('/verify-email', { replace: true })
      }
    } catch (cause) {
      setError(friendlyAuthError(cause as AuthErrorLike, 'The account could not be created. Check your details and try again.'))
    } finally {
      writing.current = false
      setBusy(false)
    }
  }
  return <AuthLayout title="Create your account" lead="Start learning C and Python and keep your progress across devices.">
    {cloudConfig.state !== 'configured' ? <CloudUnavailable /> : <>
      <GoogleButton label="Continue with Google" onError={setError} />
      <AuthDivider>or sign up with email</AuthDivider>
      <form className="auth-form" onSubmit={event => void submit(event)} noValidate>
        <AuthField id="signup-name" label="Your name" icon={<UserRound size={17} />} value={name} onChange={setName}
          autoComplete="name" placeholder="Anand Sharma" maxLength={80} disabled={busy} />
        <AuthField id="signup-email" label="Email address" icon={<Mail size={17} />} type="email" inputMode="email"
          autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} maxLength={254}
          disabled={busy} describedBy={suggestion ? 'signup-email-suggestion' : undefined} />
        {suggestion && <p className="auth-hint" id="signup-email-suggestion">Did you mean <button type="button" className="auth-linkish" onClick={() => setEmail(suggestion)}>{suggestion}</button>?</p>}
        <PasswordField id="signup-password" label="Password" value={password} onChange={setPassword}
          autoComplete="new-password" disabled={busy} />
        <PasswordField id="signup-confirm" label="Confirm password" value={confirmation} onChange={setConfirmation}
          autoComplete="new-password" disabled={busy} />
        <Checks password={password} />
        {confirmation && passwordProblem(password, confirmation) && <p className="auth-hint">{passwordProblem(password, confirmation)}</p>}
        {error && <p className="auth-alert" role="alert">{error}</p>}
        <button className="button primary auth-submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} {busy ? null : <ArrowRight size={17} aria-hidden="true" />}</button>
      </form>
      <p className="auth-switch">Already have an account? <Link to={`/sign-in${destinationQuery()}`}>Sign in</Link></p>
      <Link className="auth-guest" to="/practice">Continue as guest <ArrowRight size={14} aria-hidden="true" /></Link>
    </>}
  </AuthLayout>
}

export function VerifyEmailPage() {
  const user = useAccount(state => state.user)
  const pending = useAccount(state => state.verification)
  const navigate = useNavigate()
  if (user && !pending) return <Navigate to={readDestination() ?? '/account'} replace />
  return <AuthLayout title="Verify your email" lead="Enter the six-digit code we sent to your inbox.">
    <VerifyEmail embedded
      onChangeEmail={() => navigate('/sign-in')}
      onVerified={purpose => {
        if (purpose === 'recovery') { navigate('/reset-password', { replace: true }); return }
        const next = readDestination()
        const account = useAccount.getState().user
        const recent = account?.createdAt ? Date.now() - new Date(account.createdAt).getTime() < 10 * 60_000 : false
        clearDestination()
        navigate(!account?.welcomeCompleted && recent && !account?.displayName ? '/welcome' : next ?? '/practice', { replace: true })
      }} />
  </AuthLayout>
}

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const { error, setError, requireOnline } = useOnlineError()
  const pending = useAccount(state => state.verification)
  const address = sent ? pending?.email ?? email : email
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = email.trim()
    if (!value) { setError('Enter your email address.'); return }
    if (!validEmail(value)) { setError('Enter a valid email address.'); return }
    if (!requireOnline()) return
    setBusy(true)
    setError('')
    try {
      await emailAction('recover', value, '')
      setSent(true)
    } catch (cause) {
      setError(friendlyAuthError(cause as AuthErrorLike, 'The reset code could not be sent. Check your connection and try again.'))
    } finally { setBusy(false) }
  }
  return <AuthLayout title={sent ? 'Check your email' : 'Reset your password'}
    lead={sent ? 'Enter the six-digit code, or open the reset link in the email.' : 'We will email you a six-digit code to choose a new password.'}>
    {sent ? <div className="auth-done">
      <span className="auth-done-icon"><MailCheck size={22} aria-hidden="true" /></span>
      <p>If <strong>{maskEmail(address)}</strong> has an account, a reset code is on its way.</p>
      <button className="button primary auth-submit" onClick={() => navigate('/verify-email')}>Enter reset code <ArrowRight size={17} aria-hidden="true" /></button>
      <Link className="auth-guest" to="/sign-in"><ArrowLeft size={14} aria-hidden="true" /> Back to sign in</Link>
    </div> : <form className="auth-form" onSubmit={event => void submit(event)} noValidate>
      <AuthField id="forgot-email" label="Email address" icon={<Mail size={17} />} type="email" inputMode="email"
        autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} maxLength={254} disabled={busy} />
      {error && <p className="auth-alert" role="alert">{error}</p>}
      <button className="button primary auth-submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset code'} {busy ? null : <ArrowRight size={17} aria-hidden="true" />}</button>
      <Link className="auth-guest" to="/sign-in"><ArrowLeft size={14} aria-hidden="true" /> Back to sign in</Link>
    </form>}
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
      <AuthField id="welcome-name" label="What should we call you?" icon={<UserRound size={17} />} value={name}
        onChange={setName} autoComplete="nickname" placeholder="Your display name" maxLength={80}
        action={<span className="auth-optional">Optional</span>} describedBy="welcome-note" />
      <p className="auth-hint" id="welcome-note">You can change this later in your profile. No other personal details are needed.</p>
      {error && <p className="auth-alert" role="alert">{error}</p>}
      <button className="button primary auth-submit" disabled={busy}>{busy ? 'Saving…' : 'Start learning'} {busy ? null : <ArrowRight size={16} aria-hidden="true" />}</button>
      <button className="button quiet auth-skip" type="button" disabled={busy} onClick={() => void finish(false)}>Skip for now</button>
    </form>
    <p className="auth-foot-note"><CheckCircle2 size={14} aria-hidden="true" /> Verified accounts sync progress across devices.</p>
  </AuthLayout>
}
