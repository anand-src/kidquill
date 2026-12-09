import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Cloud, UserRound } from 'lucide-react'
import { Modal } from '../../components/ui'
import { googleEnabled } from '../../services/cloud/config'
import { friendlyAuthError, type AuthErrorLike } from '../auth/errors'
import { deleteAccount, googleSignIn, initializeCloud, retrySync, sendEmailOtp, signOut, updatePassword, useAccount } from '../../services/cloud/account'
import { db, readAdaptiveRecords, readLearning, workspaceDatabase } from '../../services/database'
import { evidenceEnabled } from '../../services/database/evidence'
import { stageGuestLearning } from '../../services/cloud/replica'
import { workspaceScope } from '../../services/database/workspace'

const syncLabels = { connecting: 'Connecting', syncing: 'Syncing', synced: 'Up to date', offline: 'Offline', retrying: 'Connection needs attention' }

export default function Account() {
  const { ready, user, recovery, notice, sync, verification } = useAccount()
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
    if (recovery) {
      const password = String(form.get('password') ?? '')
      void perform(() => updatePassword(password),
        'Could not update the password. Try a stronger password or request a new reset link.')
      return
    }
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
  if (!ready) return <p role="status">Opening the account connection. <Link className="text-link" to="/learn">Continue to Learn</Link></p>
  if (!user && verification) return <div className="page-enter account-page">
    <header className="page-heading"><span className="eyebrow accent-text">YOUR WORKSPACE</span><h1>Account</h1></header>
    <VerifyEmail />
  </div>
  return <div className="page-enter account-page">
    <header className="page-heading"><span className="eyebrow accent-text">YOUR WORKSPACE</span><h1>Account</h1><p>Practice as a guest or sign in to keep learning across devices.</p></header>
    {recovery ? <section className="card settings-card">
      <h2>Set a new password</h2>
      <p>Your recovery link is valid. Choose a new password for this account.</p>
      <form className="account-form" onSubmit={submit} key="new">
        <label>New password<input type="password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
        <button className="button primary" disabled={busy}>Save new password</button>
      </form>
      <Link className="text-link" to="/learn">Continue learning</Link>
    </section> : !user ? <section className="card settings-card">
      <h2>Continue with email</h2>
      <p>Enter your email and we will send a six-digit code. New and returning students use the same step, and no password is needed.</p>
      <form className="account-form" onSubmit={submit}>
        <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
        <button className="button primary" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
      </form>
      <div className="account-actions">
        {googleEnabled && <button className="button secondary" disabled={busy} onClick={() => void perform(googleSignIn, 'Google sign-in could not start. You can still use email or practice as a guest.')}>Continue with Google</button>}
        <Link className="text-link" to="/admin/login">Administrator sign in</Link>
      </div>
      <Link className="text-link" to="/learn">Continue as guest</Link>
    </section> : <>
      <section className="card settings-card">
        <h2 className="account-heading"><UserRound size={20} aria-hidden="true" /> Signed in</h2>
        <p className="account-identity">{user.email ?? 'Kidquill account'}</p>
        <p role="status"><Cloud size={17} aria-hidden="true" /> {sync ? syncLabels[sync.status] : 'Connecting'}
          {sync?.pending ? ` · ${sync.pending} pending` : ''}{sync?.last ? ` · Last synced ${new Date(sync.last).toLocaleString()}` : ''}</p>
        {sync?.conflicts ? <p role="status">The cloud copy was kept for {sync.conflicts} conflicting records. Guest records were not changed.</p> : null}
        <div className="account-actions"><button className="button secondary" onClick={retrySync}>Sync now</button>
          <button className="button quiet" disabled={busy} onClick={() => void perform(signOut, 'Could not complete sign-out. Reload Kidquill before continuing.')}>Sign out</button></div>
      </section>
      {guestCount > 0 && <section className="card settings-card"><h2>Transfer guest progress</h2>
        <p>This device has {guestCount} {guestCount === 1 ? 'transferable guest record' : 'transferable guest records'}. Copy only your own activity. Existing accepted answers are preserved.</p>
        <button className="button secondary" disabled={busy} onClick={() => setDialog('transfer')}>Review transfer</button>
      </section>}
      <section className="card settings-card"><h2>Account data</h2>
        <p>Export your copy from Settings before deleting your account. Deletion removes cloud history and requires an internet connection.</p>
        <div className="account-actions"><Link className="button secondary" to="/settings">Open backup settings</Link>
          <button className="button danger" disabled={busy} onClick={() => { setConfirmation(''); setDialog('delete') }}>Delete account</button></div>
      </section>
    </>}
    {(status || notice) && <p role="status">{status || notice}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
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
