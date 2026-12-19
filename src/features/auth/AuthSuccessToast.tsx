import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useAccount } from '../../services/cloud/account'
import { Avatar } from '../gamification/components/Avatar'
import { consumePendingWelcome } from './session-flags'
import './success.css'

interface Welcome { id: string; name?: string; email?: string }

/**
 * A small, self-dismissing confirmation after a real sign-in. It only appears
 * when the auth flow marked the sign-in as fresh, so restoring a stored session
 * on a normal page load stays silent.
 */
export function AuthSuccessToast() {
  const ready = useAccount(state => state.ready)
  const user = useAccount(state => state.user)
  const seen = useRef<string | null>(null)
  const [welcome, setWelcome] = useState<Welcome | null>(null)

  useEffect(() => {
    if (!ready) return
    if (!user) { seen.current = null; return }
    if (seen.current === user.id) return
    seen.current = user.id
    if (!consumePendingWelcome()) return
    setWelcome({ id: user.id, name: user.displayName, email: user.email })
  }, [ready, user])

  useEffect(() => {
    if (!welcome) return
    const timer = window.setTimeout(() => setWelcome(null), 2500)
    return () => window.clearTimeout(timer)
  }, [welcome])

  if (!welcome) return null
  const firstName = welcome.name?.trim().split(/\s+/)[0]
  return <div className="kq-auth-success" role="status" aria-live="polite">
    <span className="kq-auth-success-avatar"><Avatar name={welcome.name} email={welcome.email} /></span>
    <span className="kq-auth-success-copy">
      <strong>{firstName ? `Welcome back, ${firstName}!` : 'Welcome back!'}</strong>
      <small>You are signed in.</small>
    </span>
    <span className="kq-auth-success-check" aria-hidden="true"><Check size={13} strokeWidth={3} /></span>
  </div>
}
