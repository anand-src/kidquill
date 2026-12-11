import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AlertCircle, Check, CircleHelp, LoaderCircle, ShieldCheck, Sparkles, Trophy } from 'lucide-react'
import { AVATARS } from '../engine/profile'
import {
  USERNAME_COOLDOWN_DAYS, normalizeUsername, publicIdentity, usernameCooldownRemaining, usernameProblem,
  type UsernameStatus,
} from '../engine/username'
import { checkUsername, saveProfile, type GamificationProfile } from '../api'
import { Avatar } from './Bits'

const statusLabel: Record<Exclude<UsernameStatus, 'invalid'>, string> = {
  available: 'Available', taken: 'Already taken', reserved: 'Reserved', checking: 'Checking…', error: 'Could not check',
}

function cooldownLabel(seconds: number) {
  if (seconds <= 0) return ''
  const days = Math.floor(seconds / 86_400)
  const hours = Math.floor(seconds % 86_400 / 3_600)
  return `${days} day${days === 1 ? '' : 's'}${hours ? ` ${hours} h` : ''}`
}

export function ProfileForm({ mode, profile, onSaved, onCancel }: {
  mode: 'onboarding' | 'editor'
  profile?: GamificationProfile | null
  onSaved?: (profile: GamificationProfile) => void
  onCancel?: () => void
}) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '')
  const [username, setUsername] = useState(profile?.username ?? '')
  const [avatarKey, setAvatarKey] = useState(profile?.avatarKey ?? 'quill')
  const [leaderboard, setLeaderboard] = useState(profile?.leaderboardEnabled ?? false)
  const [publicProfile, setPublicProfile] = useState(profile?.publicProfileEnabled ?? false)
  const [hideDisplayName, setHideDisplayName] = useState(profile?.hideDisplayName ?? false)
  const [hideStats, setHideStats] = useState(profile?.hideStats ?? false)
  const [cooldown, setCooldown] = useState(profile?.cooldownSeconds ?? 0)
  const [availability, setAvailability] = useState<UsernameStatus>('available')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const request = useRef(0)

  const normalized = normalizeUsername(username)
  const localProblem = usernameProblem(normalized)
  const unchanged = Boolean(profile && normalized === profile.username)
  const cooling = unchanged ? 0 : cooldown

  // Availability is debounced and every response is checked against the
  // request that produced it, so a slow answer cannot overwrite a newer name.
  useEffect(() => {
    if (!normalized) { setAvailability('available'); return }
    if (localProblem) { setAvailability('invalid'); return }
    if (unchanged) { setAvailability('available'); return }
    const ticket = ++request.current
    setAvailability('checking')
    const timer = setTimeout(() => {
      void checkUsername(normalized).then(value => {
        if (request.current !== ticket) return
        setAvailability(value === 'available' ? 'available' : value === 'taken' ? 'taken' : value === 'reserved' ? 'reserved' : 'invalid')
      }, () => { if (request.current === ticket) setAvailability('error') })
    }, 400)
    return () => clearTimeout(timer)
  }, [normalized, localProblem, unchanged])

  const usernameProblemText = useMemo(() => localProblem
    ?? (availability === 'taken' ? 'That username is already taken.' : availability === 'reserved' ? 'That username is reserved.' : ''), [localProblem, availability])
  const canSave = Boolean(normalized) && !usernameProblemText && availability !== 'checking' && availability !== 'error'
    && cooling === 0 && !busy

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave) return
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await saveProfile({
        username: normalized, displayName: displayName.trim() || null, avatarKey,
        leaderboard, publicProfile, hideDisplayName, hideStats,
      })
      if (result.status === 'saved' && result.profile) {
        setCooldown(result.profile.cooldownSeconds)
        setMessage(mode === 'onboarding' ? 'Profile created. Welcome to Kidquill!' : 'Profile saved.')
        onSaved?.(result.profile)
      } else if (result.status === 'cooldown') {
        setCooldown(result.retryAfterSeconds ?? 0)
        setError(`You can change your username once every ${USERNAME_COOLDOWN_DAYS} days. Try again in ${cooldownLabel(result.retryAfterSeconds ?? 0)}.`)
      } else if (result.status === 'taken') {
        setAvailability('taken'); setError('That username was just taken. Choose another.')
      } else {
        setError('That username cannot be used. Check the format and try again.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The profile could not be saved. Check your connection and try again.')
    } finally { setBusy(false) }
  }

  const statusTone = localProblem || availability === 'taken' || availability === 'reserved' || availability === 'error'
    ? 'bad' : availability === 'available' ? 'ok' : 'checking'
  return <form className="gamify-form" onSubmit={event => void submit(event)} aria-label={mode === 'onboarding' ? 'Create your learner profile' : 'Edit your learner profile'}>
    <div className="gamify-identity">
      <Avatar name={displayName || normalized} avatarKey={avatarKey} size="lg" />
      <div className="gamify-identity-copy">
        <h2>{mode === 'onboarding' ? 'Create your learner profile' : 'Your public identity'}</h2>
        <p>{normalized ? publicIdentity(normalized) : 'A unique username represents you on leaderboards.'}</p>
      </div>
    </div>
    <label>Display name <span className="field-note">Optional, shown on your profile</span>
      <input className="input" value={displayName} maxLength={40} autoComplete="nickname" onChange={event => setDisplayName(event.target.value)} />
    </label>
    <label>Username <span className="field-note">3–20 lowercase letters, numbers or underscores</span>
      <span className="username-field">
        <input className="input" value={username} maxLength={20} autoComplete="username" spellCheck={false}
          aria-describedby="username-help" onChange={event => setUsername(event.target.value)} />
        {normalized && !localProblem && <span className={`username-status ${statusTone}`} aria-live="polite">
          {availability === 'checking' ? <LoaderCircle size={12} className="spin" aria-hidden="true" /> : statusTone === 'ok' ? <Check size={12} aria-hidden="true" /> : <AlertCircle size={12} aria-hidden="true" />}
          {availability === 'invalid' ? 'Invalid' : statusLabel[availability]}
        </span>}
      </span>
    </label>
    <p id="username-help" className="muted" style={{ margin: 0, fontSize: 11.5 }}>
      {usernameProblemText || (cooling > 0 ? `Username changes unlock in ${cooldownLabel(cooling)}.` : `Your username is your minimum public identity. You can change it once every ${USERNAME_COOLDOWN_DAYS} days.`)}
    </p>
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>Avatar</legend>
      <div className="avatar-picker">
        {AVATARS.map(option => <button key={option.key} type="button" className="avatar-choice" aria-pressed={avatarKey === option.key}
          aria-label={`${option.label} avatar`} onClick={() => setAvatarKey(option.key)}>
          <Avatar name={option.label} avatarKey={option.key} />
        </button>)}
      </div>
    </fieldset>
    <div className="gamify-toggles">
      <label className="gamify-toggle"><input type="checkbox" checked={leaderboard} onChange={event => setLeaderboard(event.target.checked)} />
        <span>Join the leaderboard<small>Show your username, level and XP in rankings. You can leave at any time.</small></span>
        <Trophy size={16} aria-hidden="true" />
      </label>
      <label className="gamify-toggle"><input type="checkbox" checked={publicProfile} onChange={event => setPublicProfile(event.target.checked)} />
        <span>Public profile<small>Let anyone with your link see your approved public statistics.</small></span>
        <ShieldCheck size={16} aria-hidden="true" />
      </label>
      <label className="gamify-toggle"><input type="checkbox" checked={hideDisplayName} onChange={event => setHideDisplayName(event.target.checked)} />
        <span>Hide my display name publicly<small>Your username stays visible; your display name does not.</small></span>
      </label>
      <label className="gamify-toggle"><input type="checkbox" checked={hideStats} onChange={event => setHideStats(event.target.checked)} />
        <span>Hide optional statistics<small>Hide streak and course totals from your public profile.</small></span>
      </label>
    </div>
    {message && <p role="status" className="ok-text">{message}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
    <div className="dialog-actions">
      {onCancel && <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>}
      <button className="button primary" disabled={!canSave}>
        {busy ? 'Saving…' : mode === 'onboarding' ? 'Create profile' : 'Save profile'}
      </button>
    </div>
    {mode === 'onboarding' && <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>
      <CircleHelp size={12} aria-hidden="true" /> You can keep learning without a profile. A username is required only for the leaderboard.
    </p>}
    {mode === 'editor' && <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>
      <Sparkles size={12} aria-hidden="true" /> Changing your username never resets XP, levels, streaks or achievements.
    </p>}
  </form>
}

/** Dismissible prompt for existing accounts that do not have a username yet. */
export function useProfilePrompt(scope: string | null, hasProfile: boolean) {
  const key = scope ? `kidquill.profile-prompt.${scope}` : ''
  const [dismissed, setDismissed] = useState(() => {
    try { return Boolean(key && localStorage.getItem(key)) } catch { return false }
  })
  useEffect(() => {
    try { setDismissed(Boolean(key && localStorage.getItem(key))) } catch { setDismissed(false) }
  }, [key])
  return {
    visible: Boolean(scope) && !hasProfile && !dismissed,
    dismiss() {
      setDismissed(true)
      try { if (key) localStorage.setItem(key, '1') } catch { /* storage can be unavailable */ }
    },
  }
}

export function cooldownText(profile: GamificationProfile | null | undefined) {
  if (!profile) return ''
  const remaining = usernameCooldownRemaining(profile.usernameChangedAt)
  return remaining > 0 ? `Next username change in ${cooldownLabel(Math.floor(remaining / 1000))}.` : 'You can change your username now.'
}
