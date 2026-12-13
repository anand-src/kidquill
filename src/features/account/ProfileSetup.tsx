import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { AuthLayout } from '../auth/AuthPages'
import { safeDestination } from '../auth/destination'
import { signOut, useAccount } from '../../services/cloud/account'
import { useGamification, useGamificationData } from '../../stores/gamification'
import { ProfileForm } from '../gamification/components/ProfileForm'

/**
 * Required identity step for signed-in accounts without a completed profile.
 * It is deliberately outside the learning shell so an unavailable profile
 * service can never trap a learner: retry, sign out and guest practice remain.
 */
export default function ProfileSetup() {
  const { ready, user } = useAccount()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = safeDestination(params.get('next')) ?? '/practice'
  const { status } = useGamificationData()
  const profile = useGamification(state => state.profile)
  const error = useGamification(state => state.error)
  const refresh = useGamification(state => state.refresh)
  const applyProfile = useGamification(state => state.applyProfile)
  if (!ready) return <p role="status">Opening your account…</p>
  if (!user) return <Navigate to={`/sign-in?next=${encodeURIComponent('/profile-setup')}`} replace />
  if (profile?.displayName?.trim()) return <Navigate to={next} replace />
  return <AuthLayout title="Complete your profile" lead="Choose how you appear to other learners. This is required once per account.">
    {status === 'error' ? <div className="auth-unavailable">
      <p role="alert"><strong>Your profile service is unavailable.</strong> {error}</p>
      <div className="auth-actions">
        <button type="button" className="button primary" onClick={() => void refresh()}>Try again</button>
      </div>
    </div> : status === 'loading' || status === 'idle' ? <p role="status">Loading your profile…</p>
      : <ProfileForm mode="onboarding" profile={profile} initialDisplayName={user.displayName}
        onSaved={value => { applyProfile(value); void refresh(); navigate(next, { replace: true }) }} />}
    <button type="button" className="auth-guest" onClick={() => void signOut()}>
      <LogOut size={14} aria-hidden="true" /> Sign out of this account
    </button>
  </AuthLayout>
}
