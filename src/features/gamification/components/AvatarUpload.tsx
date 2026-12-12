import { useEffect, useRef, useState } from 'react'
import { Camera, LoaderCircle, Trash2 } from 'lucide-react'
import { useGamification } from '../../../stores/gamification'
import { setAvatar, type GamificationProfile } from '../api'
import { prepareAvatar, removeAvatarObject, uploadAvatar } from '../avatar'
import { Avatar } from './Bits'

/** Owner-scoped photo upload with a browser-side preview and metadata strip. */
export function AvatarUpload({ profile }: { profile: GamificationProfile }) {
  const applyProfile = useGamification(state => state.applyProfile)
  const input = useRef<HTMLInputElement>(null)
  const [prepared, setPrepared] = useState<{ blob: Blob; preview: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  useEffect(() => () => { if (prepared) URL.revokeObjectURL(prepared.preview) }, [prepared])
  async function choose(file?: File) {
    if (!file || busy) return
    setError(''); setStatus('')
    try {
      const next = await prepareAvatar(file)
      setPrepared(previous => { if (previous) URL.revokeObjectURL(previous.preview); return next })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That image could not be used.')
    } finally { if (input.current) input.current.value = '' }
  }
  async function save() {
    if (!prepared || busy) return
    if (!profile.avatarFolder) { setError('Your profile folder is unavailable. Reload and try again.'); return }
    setBusy(true); setError(''); setStatus('')
    try {
      const path = await uploadAvatar(profile.avatarFolder, prepared.blob)
      const result = await setAvatar(path)
      if (result.profile) applyProfile(result.profile)
      setPrepared(null)
      setStatus('Profile photo updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The photo could not be uploaded.')
    } finally { setBusy(false) }
  }
  async function remove() {
    if (!profile.avatarPath || busy) return
    setBusy(true); setError(''); setStatus('')
    try {
      const previous = profile.avatarPath
      const result = await setAvatar(null)
      if (result.profile) applyProfile(result.profile)
      await removeAvatarObject(previous)
      setStatus('Profile photo removed.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The photo could not be removed.')
    } finally { setBusy(false) }
  }
  return <div className="avatar-editor">
    <div className="avatar-editor-preview">
      {prepared ? <span className="avatar avatar-lg"><img src={prepared.preview} alt="New profile photo preview" /></span>
        : <Avatar name={profile.displayName || profile.username} avatarKey={profile.avatarKey}
          avatarPath={profile.avatarPath} avatarUpdatedAt={profile.avatarUpdatedAt} size="lg" />}
      <div className="avatar-editor-copy">
        <strong>Profile photo</strong>
        <span className="muted">JPEG, PNG or WebP. Cropped to a square and re-encoded without metadata.</span>
      </div>
    </div>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden
      onChange={event => void choose(event.target.files?.[0])} />
    <div className="avatar-editor-actions">
      <button type="button" className="button secondary" disabled={busy} onClick={() => input.current?.click()}>
        <Camera size={15} aria-hidden="true" /> {prepared ? 'Choose another' : 'Choose photo'}
      </button>
      {prepared && <button type="button" className="button primary" disabled={busy} onClick={() => void save()}>
        {busy ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : null} {busy ? 'Uploading…' : 'Upload photo'}</button>}
      {prepared && <button type="button" className="button quiet" disabled={busy} onClick={() => setPrepared(null)}>Cancel</button>}
      {!prepared && profile.avatarPath && <button type="button" className="button quiet" disabled={busy} onClick={() => void remove()}>
        <Trash2 size={15} aria-hidden="true" /> Remove photo</button>}
    </div>
    {error && <p className="error-text" role="alert">{error}</p>}
    {status && <p className="ok-text" role="status">{status}</p>}
  </div>
}
