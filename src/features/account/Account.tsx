import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Cloud, Download, LogOut, Settings2, ShieldCheck, Trophy, UserRound, WifiOff, Zap } from 'lucide-react'
import { Modal } from '../../components/ui'
import { googleEnabled } from '../../services/cloud/config'
import { friendlyAuthError, type AuthErrorLike } from '../auth/errors'
import { deleteAccount, googleSignIn, initializeCloud, retrySync, sendEmailOtp, signOut, useAccount } from '../../services/cloud/account'
import { db, readAdaptiveRecords, readLearning, workspaceDatabase } from '../../services/database'
import { evidenceEnabled } from '../../services/database/evidence'
import { stageGuestLearning } from '../../services/cloud/replica'
import { workspaceScope } from '../../services/database/workspace'
import { isHostedBookmark, isHostedPractice } from '../../data/curriculum'
import { useGamification } from '../../stores/gamification'
import { acknowledgeVisibility } from '../gamification/api'
import { Avatar } from '../gamification/components/Bits'
import { AvatarUpload } from '../gamification/components/AvatarUpload'
import { AccountGamification } from '../gamification/components/AccountGamification'
import VerifyEmail from '../auth/VerifyEmail'

const syncLabels = { connecting: 'Connecting', syncing: 'Syncing', synced: 'Up to date', offline: 'Offline', retrying: 'Connection needs attention' }

export default function Account() {
  const { ready, user, recovery, notice, sync, verification } = useAccount()
  const profile = useGamification(state => state.profile)
  const summary = useGamification(state => state.summary)
  const applyProfile = useGamification(state => state.applyProfile)
  const refreshProfile = useGamification(state => state.refresh)
  const [visibilityDismissed, setVisibilityDismissed] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<'transfer' | 'delete' | null>(null)
  const [guestCount, setGuestCount] = useState(0)
  const [confirmation, setConfirmation] = useState('')
  const scope = user?.scope
  useEffect(() => {
    void initializeCloud().catch(() => setError('The account connection could not open. Guest practice is available.'))
  }, [])
  useEffect(() => {
    if (!scope) return
    let active = true
    void Promise.all([readLearning(db), evidenceEnabled ? readAdaptiveRecords(db) : undefined]).then(([guest, evidence]) => {
      if (active) setGuestCount((evidenceEnabled ? guest.sessions.length + guest.lessons.length : guest.sessions.filter(isHostedPractice).length) +
        guest.bookmarks.filter(bookmark => isHostedBookmark(bookmark.questionId)).length + (evidence?.hints.length ?? 0) + (evidence?.postponements.length ?? 0))
    }).catch(() => {})
    return () => { active = false }
  }, [scope])
  async function perform(action: () => Promise<void>, message: string) {
    if (busy) return
    setError(''); setStatus(''); setBusy(true)
    try { await action() }
    catch (cause) { setError(friendlyAuthError(cause as AuthErrorLike, message)) }
    finally { setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    void perform(async () => setStatus(await sendEmailOtp(email)),
      'The code could not be sent. Check your connection and try again.')
  }
  function transfer() {
    if (!scope || workspaceScope() !== scope) return
    const database = workspaceDatabase(scope)
    void perform(async () => {
      const queued = await stageGuestLearning(database)
      setStatus(queued ? `${queued} ${queued === 1 ? 'record' : 'records'} queued. Your original guest records remain on this device.` : 'There are no new guest records to transfer.')
      setDialog(null)
      retrySync()
    }, 'Could not prepare the transfer. Guest records were not changed.')
  }
  function acknowledgePublicIdentity() {
    void perform(async () => {
      const result = await acknowledgeVisibility()
      if (result.profile) applyProfile(result.profile)
      await refreshProfile()
      setStatus('Public profile settings updated.')
    }, 'Your visibility settings could not be updated. Nothing changed.')
  }
  if (!ready) return <p role="status">Opening the account connection. <Link className="text-link" to="/practice">Continue to Practice</Link></p>
  if (recovery && user) return <Navigate to="/reset-password" replace />
  if (!user && verification) return <div className="page-enter account-page">
    <header className="page-heading"><h1>Account</h1></header>
    <VerifyEmail />
  </div>
  if (!user) return <div className="page-enter account-page">
    <header className="page-heading"><h1>Account</h1><p>Practice as a guest or sign in to keep learning across devices.</p></header>
    <section className="card settings-card">
      <h2>Continue with email</h2>
      <p>Already use email codes? Sign in to your existing account with a six-digit code.</p>
      <form className="account-form" onSubmit={submit}>
        <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
        <button className="button primary" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
      </form>
      <div className="account-actions">
        {googleEnabled && <button className="button secondary" disabled={busy} onClick={() => void perform(googleSignIn, 'Google sign-in could not start. You can still use email or practice as a guest.')}>Continue with Google</button>}
        <Link className="button secondary" to="/forgot-password">Set or reset your password</Link>
        <Link className="button secondary" to="/sign-up">Create an account</Link>
      </div>
      <Link className="text-link" to="/practice">Continue as guest</Link>
    </section>
    {(status || notice) && <p role="status">{status || notice}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
  </div>
  const displayName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Your profile'
  return <div className="page-enter account-page profile-page">
    <header className="profile-hero panel">
      <Avatar name={displayName} email={user.email} avatarKey={profile?.avatarKey}
        avatarPath={profile?.avatarPath} avatarUpdatedAt={profile?.avatarUpdatedAt} size="lg" />
      <div className="profile-hero-copy">
        <p className="eyebrow accent-text">YOUR PROFILE</p>
        <h1>{displayName}</h1>
        <p className="profile-handle">{profile ? `@${profile.username}` : user.email}</p>
        <div className="profile-hero-badges">
          <span className={`status-badge ${user.emailVerified ? 'ok' : 'warn'}`}>
            <ShieldCheck size={13} aria-hidden="true" /> {user.emailVerified ? 'Email verified' : 'Email not verified'}</span>
          {summary && <span className="status-badge"><Zap size={13} aria-hidden="true" /> Level {summary.level} · {summary.xp.toLocaleString('en-IN')} XP</span>}
          {profile?.leaderboardEnabled && <span className="status-badge ok"><Trophy size={13} aria-hidden="true" /> Leaderboard</span>}
        </div>
      </div>
      <div className="profile-hero-actions">
        {profile && <Link className="button secondary" to={`/u/${profile.username}`}>Public profile</Link>}
        <button className="button quiet" disabled={busy} onClick={() => void perform(signOut, 'Could not complete sign-out. Reload Kidquill before continuing.')}>
          <LogOut size={15} aria-hidden="true" /> Sign out</button>
      </div>
    </header>
    {profile && profile.visibilityAcknowledgedAt == null && !visibilityDismissed &&
      <section className="panel profile-visibility" aria-labelledby="visibility-title">
        <div className="panel-head"><h2 id="visibility-title">Your public identity</h2></div>
        <p>Public profiles now show a learner’s confirmed display name, streak and course statistics. <strong>Your current settings are still in effect</strong> until you choose.</p>
        <ul className="profile-visibility-list">
          {profile.hideDisplayName && <li>Your display name is currently hidden.</li>}
          {profile.hideStats && <li>Your streak and course statistics are currently hidden.</li>}
          {!profile.leaderboardEnabled && <li>You are currently not on the leaderboard.</li>}
          <li>If you acknowledge: your display name, username, avatar, level, XP and streak become public, and you join the leaderboard.</li>
        </ul>
        <div className="profile-inline-actions">
          <button className="button primary" disabled={busy} onClick={acknowledgePublicIdentity}>Acknowledge and use public profile</button>
          <button className="button quiet" disabled={busy} onClick={() => setVisibilityDismissed(true)}>Keep my current settings</button>
        </div>
      </section>}
    <AccountGamification />
    {(status || notice) && <p role="status">{status || notice}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
    <div className="profile-grid">
      {profile && <section className="panel profile-panel" aria-labelledby="photo-title">
        <div className="panel-head"><h2 id="photo-title">Profile photo</h2></div>
        <AvatarUpload profile={profile} />
      </section>}
      <section className="panel profile-panel" aria-labelledby="sync-title">
        <div className="panel-head"><h2 id="sync-title">Learning sync</h2>
          <span className={`status-badge ${sync?.status === 'synced' ? 'ok' : sync?.status === 'offline' ? 'warn' : ''}`}>
            {sync?.status === 'offline' ? <WifiOff size={13} aria-hidden="true" /> : <Cloud size={13} aria-hidden="true" />}
            {sync ? syncLabels[sync.status] : 'Connecting'}
          </span>
        </div>
        <p className="muted">{sync?.pending ? `${sync.pending} changes waiting to sync.` : sync?.last ? `Last synchronized ${new Date(sync.last).toLocaleString()}.` : 'Checking synchronization status.'}</p>
        {sync?.conflicts ? <p role="status">The cloud copy was kept for {sync.conflicts} conflicting records. Guest records were not changed.</p> : null}
        <div className="profile-inline-actions">
          <button className="button secondary" type="button" onClick={retrySync}>Sync now</button>
          {sync?.status === 'retrying' && <button className="button quiet" type="button" onClick={retrySync}>Retry</button>}
        </div>
        {guestCount > 0 && <div className="transfer-card">
          <p><strong>You have learning progress saved on this device.</strong> Would you like to add it to your account?</p>
          <div className="profile-inline-actions"><button className="button secondary" disabled={busy} onClick={() => setDialog('transfer')}>Review progress</button><button className="button quiet" type="button" onClick={() => setGuestCount(0)}>Not now</button></div>
        </div>}
      </section>
      <section className="panel profile-panel" aria-labelledby="preferences-title">
        <div className="panel-head"><h2 id="preferences-title">Preferences</h2></div>
        <ul className="profile-links">
          <li><Link to="/settings"><span>Appearance, sound and motion</span><Settings2 size={15} aria-hidden="true" /></Link></li>
          <li><Link to="/settings"><span>Backup and restore</span><Download size={15} aria-hidden="true" /></Link></li>
        </ul>
      </section>
      <section className="panel profile-panel" aria-labelledby="security-title">
        <div className="panel-head"><h2 id="security-title">Account and data</h2></div>
        <p className="muted"><UserRound size={14} aria-hidden="true" /> {user.email ?? 'Kidquill account'} · {user.emailVerified ? 'verified' : 'not verified'}</p>
        <p className="muted">Your display name, username and approved statistics can appear on leaderboards and public profiles. Email addresses, account identifiers and private learning history are never published.</p>
        <div className="profile-inline-actions">
          <Link className="button secondary" to="/settings">Export data</Link>
          <button className="button danger" disabled={busy} onClick={() => { setConfirmation(''); setDialog('delete') }}>Delete account</button>
        </div>
      </section>
    </div>
    {dialog && <Modal title={dialog === 'transfer' ? 'Copy guest progress?' : 'Permanently delete your account?'} close={() => { if (!busy) setDialog(null) }}>
      {dialog === 'transfer' ? <p>Only transfer records you created. The account copy will sync when online and the original guest records will stay here.</p> :
        <label className="account-form">Type DELETE to confirm<input value={confirmation} autoComplete="off" onChange={e => setConfirmation(e.target.value)} /></label>}
      {error && <p role="alert" className="error-text">{error}</p>}
      <div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={() => setDialog(null)}>Cancel</button>
        {dialog === 'transfer' ? <button className="button primary" disabled={busy} onClick={transfer}>Copy my progress</button> :
          <button className="button danger" disabled={busy || confirmation !== 'DELETE'} onClick={() => void perform(deleteAccount, 'Deletion was not confirmed. Check the connection and try again.')}>Confirm deletion</button>}</div>
    </Modal>}
  </div>
}
