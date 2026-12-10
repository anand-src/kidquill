import { useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { cloudConfig } from '../../services/cloud/config'
import { useAccount } from '../../services/cloud/account'

const dismissalKey = 'kidquill.account-prompt.v1'

/**
 * Optional account discovery for guests. It never blocks learning, never opens
 * automatically and stays dismissed once the learner says no.
 */
export function GuestAccountPrompt() {
  const user = useAccount(state => state.user)
  const [hidden, setHidden] = useState(() => {
    try { return window.localStorage.getItem(dismissalKey) === '1' } catch { return false }
  })
  if (cloudConfig.state !== 'configured' || user || hidden) return null
  function dismiss() {
    setHidden(true)
    try { window.localStorage.setItem(dismissalKey, '1') } catch { /* local preference only */ }
  }
  return <section className="guest-prompt" aria-label="Account">
    <div>
      <strong>Keep your learning progress</strong>
      <p>Create a free account to synchronize supported activity across devices. Guest practice stays available without one.</p>
    </div>
    <div className="guest-prompt-actions">
      <Link className="button primary" to="/sign-up">Create account</Link>
      <Link className="button secondary" to="/sign-in">Sign in</Link>
      <button className="icon-button" type="button" aria-label="Dismiss account prompt" onClick={dismiss}><X size={16} aria-hidden="true" /></button>
    </div>
  </section>
}
