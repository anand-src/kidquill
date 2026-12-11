import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Cloud, Download, LogOut, Settings2, ShieldCheck, UserRound, WifiOff } from 'lucide-react'
import { Modal } from '../../components/ui'
import { googleEnabled } from '../../services/cloud/config'
import { friendlyAuthError, type AuthErrorLike } from '../auth/errors'
import { deleteAccount, googleSignIn, initializeCloud, retrySync, sendEmailOtp, signOut, updateDisplayName, updatePassword, useAccount } from '../../services/cloud/account'
import { db, readAdaptiveRecords, readLearning, workspaceDatabase } from '../../services/database'
import { evidenceEnabled } from '../../services/database/evidence'
import { stageGuestLearning } from '../../services/cloud/replica'
import { workspaceScope } from '../../services/database/workspace'
import { initials } from '../shared/identity'
import { AccountGamification } from '../gamification/components/AccountGamification'

const syncLabels = { connecting: 'Connecting', syncing: 'Syncing', synced: 'Up to date', offline: 'Offline', retrying: 'Connection needs attention' }

export default function Account() {
  const { ready, user, recovery, notice, sync, verification } = useAccount()
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<'transfer' | 'delete' | null>(null)
  const [guestCount, setGuestCount] = useState(0)
  const [confirmation, setConfirmation] = useState('')
  const [name, setName] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  const scope = user?.scope
  useEffect(() => { setName(user?.displayName ?? '') }, [user?.displayName])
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
    if (recovery) {
      const password = String(form.get('password') ?? '')
      void perform(() => updatePassword(password),
        'Could not update the password. Try a stronger password or request a new reset link.')
      return
    }
    const email = String(form.get('email') ?? '').trim()
    void perform(async () => setStatus(await sendEmailOtp(email, 'signup')),
      'The code could not be sent. Check your connection and try again.')
  }
  function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void perform(async () => { await updateDisplayName(name); setStatus('Profile saved.') },
      'The profile could not be saved. Your existing name is unchanged.')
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
  if (!ready) return <p role="status">Opening the account connection. <Link className="text-link" to="/practice">Continue to Practice</Link></p>
  if (!user && verification) return <div className="page-enter account-page">
    <header className="page-heading"><h1>Account</h1></header>
    <VerifyEmail />
  </div>
  if (!user) return <div className="page-enter account-page">
    <header className="page-heading"><h1>Account</h1><p>Practice as a guest or sign in to keep learning across devices.</p></header>
    {recovery ? <section className="card settings-card">
      <h2>Set a new password</h2>
      <p>Your recovery link is valid. Choose a new password for this account.</p>
      <form className="account-form" onSubmit={submit} key="new">
        <label>New password<input type="password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
        <button className="button primary" disabled={busy}>Save new password</button>
      </form>
      <Link className="text-link" to="/practice">Continue to Practice</Link>
    </section> : <section className="card settings-card">
      <h2>Continue with email</h2>
      <p>Enter your email and we will send a six-digit code. New and returning students use the same step, and no password is needed.</p>
      <form className="account-form" onSubmit={submit}>
        <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
        <button className="button primary" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
      </form>
      <div className="account-actions">
        {googleEnabled && <button className="button secondary" disabled={busy} onClick={() => void perform(googleSignIn, 'Google sign-in could not start. You can still use email or practice as a guest.')}>Continue with Google</button>}
        <Link className="button secondary" to="/sign-up">Create an account</Link>
      </div>
      <Link className="text-link" to="/practice">Continue as guest</Link>
    </section>}
    {(status || notice) && <p role="status">{status || notice}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
  </div>
  return <div className="page-enter account-page profile-page">
    <header className="profile-identity">
      <span className="avatar avatar-lg" aria-hidden="true">{initials(user.displayName, user.email)}</span>
      <div className="profile-identity-copy">
        <h1>{user.displayName || 'Your profile'}</h1>
        <p>{user.email ?? 'Kidquill account'}</p>
        <span className={`status-badge ${user.emailVerified ? 'ok' : 'warn'}`}><ShieldCheck size={13} aria-hidden="true" /> {user.emailVerified ? 'Email verified' : 'Email not verified'}</span>
      </div>
      <button className="button secondary profile-edit" type="button" onClick={() => nameInput.current?.focus()}>Edit profile</button>
    </header>
    <AccountGamification />
    {(status || notice) && <p role="status">{status || notice}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
    <div className="profile-grid">
      <section className="panel profile-panel" aria-labelledby="personal-title">
        <div className="panel-head"><h2 id="personal-title">Personal information</h2></div>
        <form className="account-form" onSubmit={saveName}>
          <label>Account display name <span className="muted">Optional, private to your account header</span>
            <input ref={nameInput} value={name} maxLength={80} autoComplete="nickname" onChange={event => setName(event.target.value)} />
          </label>
          <label>Email address
            <input value={user.email ?? ''} readOnly aria-describedby="email-note" />
          </label>
          <p className="muted" id="email-note">Changing your email is not available yet.</p>
          <button className="button primary" disabled={busy}>Save changes</button>
        </form>
      </section>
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
      <section className="panel profile-panel" aria-labelledby="privacy-title">
        <div className="panel-head"><h2 id="privacy-title">Privacy and data</h2></div>
        <p className="muted">Leaderboard participation and public-profile visibility are optional and controlled in your learning identity above. A public profile shows only your username, approved statistics and unlocked achievements. Email addresses, account IDs and private quiz history are never published. Export a copy of your learning data before deleting your account.</p>
        <div className="profile-inline-actions">
          <Link className="button secondary" to="/settings">Export data</Link>
          <button className="button danger" disabled={busy} onClick={() => { setConfirmation(''); setDialog('delete') }}>Delete account</button>
        </div>
      </section>
      <section className="panel profile-panel profile-span" aria-labelledby="session-title">
        <div className="panel-head"><h2 id="session-title">Signed in</h2></div>
        <div className="profile-session">
          <span className="muted"><UserRound size={15} aria-hidden="true" /> {user.email ?? 'Kidquill account'} on this device</span>
          <button className="button secondary" disabled={busy} onClick={() => void perform(signOut, 'Could not complete sign-out. Reload Kidquill before continuing.')}><LogOut size={15} aria-hidden="true" /> Sign out</button>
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
import { isHostedBookmark, isHostedPractice } from '../../data/curriculum'
import VerifyEmail from '../auth/VerifyEmail'
