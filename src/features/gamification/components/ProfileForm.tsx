import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowLeft, Check, CircleHelp, LoaderCircle, ShieldCheck, Sparkles, Trophy } from 'lucide-react'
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

export function ProfileForm({ mode, profile, initialDisplayName, onSaved, onCancel }: {
  mode: 'onboarding' | 'editor'
  profile?: GamificationProfile | null
  initialDisplayName?: string
  onSaved?: (profile: GamificationProfile) => void
  onCancel?: () => void
}) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? initialDisplayName ?? '')
  const [username, setUsername] = useState(profile?.username ?? '')
  const [publicProfile, setPublicProfile] = useState(profile?.publicProfileEnabled ?? false)
  const [cooldown, setCooldown] = useState(profile?.cooldownSeconds ?? 0)
  const [availability, setAvailability] = useState<UsernameStatus>('available')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const request = useRef(0)

  const normalized = normalizeUsername(username)
  const localProblem = usernameProblem(normalized)
  const cleanName = displayName.trim()
  const nameProblem = !cleanName ? 'Enter a display name.' : cleanName.length > 40 ? 'Use 40 characters or fewer.' : ''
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
    ?? (availability === 'taken' ? 'That username is already taken.' : availability === 'reserved' ? 'That username is reserved.' : ''),
  [localProblem, availability])
  const canSave = Boolean(normalized) && !usernameProblemText && !nameProblem
    && availability !== 'checking' && availability !== 'error' && cooling === 0 && !busy

  async function save() {
    if (!canSave) return
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await saveProfile({
        username: normalized, displayName: cleanName, avatarKey: profile?.avatarKey ?? 'quill',
        publicProfile,
      })
      if (result.status === 'saved' && result.profile) {
        setCooldown(result.profile.cooldownSeconds)
        setMessage(mode === 'onboarding' ? 'Profile created.' : 'Profile saved.')
        setConfirming(false)
        onSaved?.(result.profile)
      } else if (result.status === 'cooldown') {
        setCooldown(result.retryAfterSeconds ?? 0)
        setError(`You can change your username once every ${USERNAME_COOLDOWN_DAYS} days. Try again in ${cooldownLabel(result.retryAfterSeconds ?? 0)}.`)
      } else if (result.status === 'taken') {
        setAvailability('taken'); setError('That username was just taken. Choose another.'); setConfirming(false)
      } else {
        setError('That username cannot be used. Check the format and try again.'); setConfirming(false)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The profile could not be saved. Check your connection and try again.')
      setConfirming(false)
    } finally { setBusy(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave) return
    if (mode === 'onboarding') { setConfirming(true); return }
    void save()
  }

  const statusTone = localProblem || availability === 'taken' || availability === 'reserved' || availability === 'error'
    ? 'bad' : availability === 'available' ? 'ok' : 'checking'

  if (mode === 'onboarding' && confirming) return <section className="profile-review" aria-labelledby="profile-review-title">
    <Avatar name={cleanName} avatarKey={profile?.avatarKey} avatarPath={profile?.avatarPath}
      avatarUpdatedAt={profile?.avatarUpdatedAt} size="lg" />
    <div>
      <h2 id="profile-review-title">Confirm your profile</h2>
      <p className="muted">This is how other learners will see you on leaderboards and public profiles.</p>
    </div>
    <dl className="profile-review-list">
      <div><dt>Display name</dt><dd>{cleanName}</dd></div>
      <div><dt>Username</dt><dd>{publicIdentity(normalized)}</dd></div>
    </dl>
    <p className="muted profile-review-note"><Trophy size={14} aria-hidden="true" /> You will be added to the leaderboard. Your username, display name, avatar, level, XP and streak become public. Your email address is never shown.</p>
    {error && <p role="alert" className="error-text">{error}</p>}
    <div className="dialog-actions">
      <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirming(false)}>
        <ArrowLeft size={15} aria-hidden="true" /> Edit details</button>
      <button type="button" className="button primary" disabled={busy} onClick={() => void save()}>
        {busy ? 'Creating profile…' : 'Confirm and continue'}</button>
    </div>
  </section>

  return <form className="gamify-form" onSubmit={submit} aria-label={mode === 'onboarding' ? 'Complete your learner profile' : 'Edit your learner profile'}>
    <div className="gamify-identity">
      <Avatar name={cleanName || normalized} avatarKey={profile?.avatarKey} avatarPath={profile?.avatarPath}
        avatarUpdatedAt={profile?.avatarUpdatedAt} size="lg" />
      <div className="gamify-identity-copy">
        <h2>{mode === 'onboarding' ? 'Set up your learner profile' : 'Your public identity'}</h2>
        <p>{normalized ? publicIdentity(normalized) : 'Choose the name other learners will see.'}</p>
      </div>
    </div>
    <label>Display name <span className="field-note">Required · shown on your profile</span>
      <input className="input" value={displayName} maxLength={40} autoComplete="nickname" required
        aria-describedby={nameProblem ? 'display-name-help' : undefined}
        onChange={event => setDisplayName(event.target.value)} />
    </label>
    {nameProblem && <p id="display-name-help" className="muted" style={{ margin: 0, fontSize: 11.5 }}>{nameProblem}</p>}
    <label>Username <span className="field-note">3–20 lowercase letters, numbers or underscores</span>
      <span className="username-field">
        <input className="input" value={username} maxLength={20} autoComplete="username" spellCheck={false}
          required aria-describedby="username-help" onChange={event => setUsername(event.target.value)} />
        {normalized && !localProblem && <span className={`username-status ${statusTone}`} aria-live="polite">
          {availability === 'checking' ? <LoaderCircle size={12} className="spin" aria-hidden="true" /> : statusTone === 'ok' ? <Check size={12} aria-hidden="true" /> : <AlertCircle size={12} aria-hidden="true" />}
          {availability === 'invalid' ? 'Invalid' : statusLabel[availability]}
        </span>}
      </span>
    </label>
    <p id="username-help" className="muted" style={{ margin: 0, fontSize: 11.5 }}>
      {usernameProblemText || (cooling > 0 ? `Username changes unlock in ${cooldownLabel(cooling)}.` : `Your username is unique and public. You can change it once every ${USERNAME_COOLDOWN_DAYS} days.`)}
    </p>
    {mode === 'editor' && <div className="gamify-toggles">
      <label className="gamify-toggle"><input type="checkbox" checked={publicProfile} onChange={event => setPublicProfile(event.target.checked)} />
        <span>Public profile<small>Let anyone with your link see your approved public statistics.</small></span>
        <ShieldCheck size={16} aria-hidden="true" />
      </label>
    </div>}
    {message && <p role="status" className="ok-text">{message}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
    <div className="dialog-actions">
      {onCancel && <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>}
      <button className="button primary" disabled={!canSave}>
        {busy ? 'Saving…' : mode === 'onboarding' ? 'Review profile' : 'Save profile'}
      </button>
    </div>
    {mode === 'onboarding' && <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>
      <CircleHelp size={12} aria-hidden="true" /> Required once per account. You can change these details later.
    </p>}
    {mode === 'editor' && <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>
      <Sparkles size={12} aria-hidden="true" /> Changing your username never resets XP, levels, streaks or achievements.
    </p>}
  </form>
}

export function cooldownText(profile: GamificationProfile | null | undefined) {
  if (!profile) return ''
  const remaining = usernameCooldownRemaining(profile.usernameChangedAt)
  return remaining > 0 ? `Next username change in ${cooldownLabel(Math.floor(remaining / 1000))}.` : 'You can change your username now.'
}
