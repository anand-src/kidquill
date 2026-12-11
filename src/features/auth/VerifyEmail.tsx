import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { persistVerification, resendVerification, restoreVerification, useAccount, verifyEmailOtp, type VerificationPurpose } from '../../services/cloud/account'
import { studioAccount } from '../../services/cloud/account'
import { adminPaths } from '../admin/routes'
import { friendlyAuthError, type AuthErrorLike } from './errors'
import { maskEmail, otpLength } from './otp'
import { OtpInput } from './OtpInput'
import './auth.css'

/**
 * Native Supabase email-OTP verification for signup confirmation, unverified
 * existing accounts and password recovery. No custom OTP storage or checks.
 */
const studentVerification = { persistVerification, resendVerification, restoreVerification, useAccount, verifyEmailOtp }

export default function VerifyEmail({ onVerified, onChangeEmail, embedded, studio = false }: {
  onVerified?: (purpose: VerificationPurpose) => void
  onChangeEmail?: () => void
  embedded?: boolean
  studio?: boolean
}) {
  const account = studio ? studioAccount : studentVerification
  const pending = account.useAccount(state => state.verification)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [cooldown, setCooldown] = useState(0)
  useEffect(() => { account.restoreVerification() }, [account])
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(value => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])
  const surface = embedded ? 'verify-panel' : 'auth-card'
  if (!pending) return <section className={surface} role="status">
    <p>No verification is in progress. <Link to={studio ? adminPaths.login : '/sign-in'}>Return to sign in</Link>.</p>
  </section>
  async function verify() {
    if (busy || code.length !== otpLength) return
    setBusy(true)
    setError('')
    setStatus('')
    try {
      const purpose = await account.verifyEmailOtp(code)
      setCode('')
      setStatus('Email verified.')
      onVerified?.(purpose)
    } catch (cause) {
      setError(friendlyAuthError(cause as AuthErrorLike, 'The code could not be verified. Request a new code.'))
    } finally { setBusy(false) }
  }
  async function resend() {
    if (busy || cooldown > 0) return
    setBusy(true)
    setError('')
    setStatus('')
    try { await account.resendVerification(); setStatus('If eligible, a new code will arrive shortly.'); setCooldown(60) }
    catch (cause) { setError(friendlyAuthError(cause as AuthErrorLike, 'A new code could not be sent. Try again later.')) }
    finally { setBusy(false) }
  }
  return <section className={surface} aria-labelledby="verify-title">
    <div className="auth-verify-head">
      <span className="auth-done-icon"><MailCheck size={22} aria-hidden="true" /></span>
      <h2 id="verify-title">{pending.purpose === 'recovery' ? 'Enter your recovery code' : 'Check your inbox'}</h2>
      <p>Enter the {otpLength}-digit code sent to <strong>{maskEmail(pending.email)}</strong>.</p>
    </div>
    <form className="auth-form" onSubmit={event => { event.preventDefault(); void verify() }}>
      <OtpInput label="Email verification code" value={code} onChange={setCode} disabled={busy} />
      {error && <p className="auth-alert" role="alert">{error}</p>}
      {status && <p className="auth-status" role="status">{status}</p>}
      <button className="button primary auth-submit" disabled={busy || code.length !== otpLength}>{busy ? 'Checking…' : 'Verify and continue'}</button>
      <button type="button" className="button secondary auth-resend" disabled={busy || cooldown > 0} onClick={() => void resend()}>
        {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
      </button>
    </form>
    <div className="auth-links">
      <button type="button" className="text-link" onClick={() => { account.persistVerification(null); onChangeEmail?.() }}>Change email</button>
      <Link to={studio ? adminPaths.login : '/sign-in'}>Back to sign in</Link>
      {!studio && <Link to="/practice">Continue as guest</Link>}
    </div>
    <div className="auth-help">
      <p><strong>Didn’t get the email?</strong></p>
      <ul>
        <li>Check your inbox and spam folder.</li>
        <li>Confirm the address shown above is correct.</li>
        <li>Request a new code when the resend timer allows.</li>
      </ul>
    </div>
  </section>
}
