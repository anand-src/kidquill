import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Modal } from '../../components/ui'
import { initializeCloud, useAccount } from '../../services/cloud/account'
import { cloudClient } from '../../services/cloud/client'

const categories = [
  ['answer', 'Incorrect answer'], ['explanation', 'Incorrect explanation'], ['code', 'Invalid code'],
  ['ambiguity', 'Ambiguous question'], ['typo', 'Typographical error'], ['other', 'Other'],
]
export default function QuestionReport({ id, version, close }: { id: string; version: number; close: () => void }) {
  const [reason, setReason] = useState('answer')
  const [message, setMessage] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed' | 'signin'>('idle')
  const request = useRef<string | undefined>(undefined)
  const user = useAccount(value => value.user)
  async function submit() {
    setState('sending')
    try {
      await initializeCloud()
      if (!useAccount.getState().user) { setState('signin'); return }
      request.current ??= crypto.randomUUID()
      const { data, error } = await (await cloudClient()).rpc('kidquill_report_question', {
        report_id: request.current, item_id: id, item_version: version, reason, message,
      })
      setState(data === true && !error ? 'sent' : 'failed')
    } catch { setState('failed') }
  }
  return <Modal title="Report a question" close={close}>
    {state === 'sent' ? <p role="status">Report received.</p> : <>
      <p>Reports go to the content review team. Avoid including personal information.</p>
      {state === 'signin' || !user ? <p><Link className="text-link" to="/account">Sign in to report</Link></p> :
        <form className="studio-report-form" onSubmit={event => { event.preventDefault(); if (state !== 'sending') void submit() }}>
          <label>Category<select value={reason} onChange={event => setReason(event.target.value)}>
            {categories.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label>Optional detail<textarea maxLength={800} rows={3} value={message} onChange={event => setMessage(event.target.value)} /></label>
          <button className="button primary" type="submit" disabled={state === 'sending'}>Send report</button>
        </form>}
      {state === 'failed' && <p role="alert">Report could not be sent. Check your connection or try later; reports are rate limited.</p>}
    </>}
  </Modal>
}
