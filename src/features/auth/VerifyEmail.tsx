import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { persistVerification, resendVerification, useAccount, verifyEmailOtp, type VerificationPurpose } from '../../services/cloud/account'
import { friendlyAuthError, type AuthErrorLike } from './errors'
import { maskEmail, otpLength } from './otp'
import { OtpInput } from './OtpInput'
import './auth.css'

/**
 * Native Supabase email-OTP verification for signup confirmation, unverified
 * existing accounts and password recovery. No custom OTP storage or checks.
 */
export default function VerifyEmail({ onVerified }: { onVerified?: (purpose: VerificationPurpose) => void }) {
  const pending = useAccount(state => state.verification)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [cooldown, setCooldown] = useState(0)
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(value => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])
  if (!pending) return <section className="verify-card" role="status">
    <p>No verification is in progress. <Link to="/account">Return to sign in</Link>.</p>
  </section>
  async function verify() {
    if (busy || code.length !== otpLength) return
    setBusy(true)
    setError('')
    setStatus('')
    try {
      const purpose = await verifyEmailOtp(code)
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
    try { await resendVerification(); setStatus('A new code was sent.'); setCooldown(60) }
    catch (cause) { setError(friendlyAuthError(cause as AuthErrorLike, 'A new code could not be sent. Try again later.')) }
    finally { setBusy(false) }
  }
  return <section className="verify-card" aria-labelledby="verify-title">
    <MailCheck size={26} aria-hidden="true" className="verify-icon" />
    <h2 id="verify-title">{pending.purpose === 'recovery' ? 'Enter your recovery code' : 'Verify your email'}</h2>
    <p>Enter the {otpLength}-digit code sent to <strong>{maskEmail(pending.email)}</strong>.</p>
    <form onSubmit={event => { event.preventDefault(); void verify() }}>
      <OtpInput label="Email verification code" value={code} onChange={setCode} disabled={busy} />
      {error && <p className="error-text" role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      <div className="auth-actions">
        <button className="button primary" disabled={busy || code.length !== otpLength}>{busy ? 'Checking…' : 'Verify email'}</button>
        <button type="button" className="button secondary" disabled={busy || cooldown > 0} onClick={() => void resend()}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </div>
    </form>
    <div className="auth-links">
      <button type="button" className="text-link" onClick={() => persistVerification(null)}>Change email</button>
      <Link to="/learn">Continue as guest</Link>
    </div>
  </section>
}
