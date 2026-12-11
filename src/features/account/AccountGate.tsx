import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CloudOff } from 'lucide-react'
import { cloudConfig } from '../../services/cloud/config'

const CloudAccount = lazy(() => import('./Account'))
export default function AccountGate() {
  if (cloudConfig.state === 'configured') return <Suspense fallback={<p role="status">Opening the account connection…</p>}><CloudAccount /></Suspense>
  return <div className="page-enter account-page">
    <header className="page-heading"><span className="eyebrow accent-text">YOUR WORKSPACE</span><h1>Account</h1><p>Practice as a guest or sign in to keep learning across devices.</p></header>
    <section className="card empty"><CloudOff size={26} aria-hidden="true" /><h2>Guest mode</h2>
      <p>{cloudConfig.state === 'invalid' ? 'The cloud connection is misconfigured. Your local learning data is still available.' : 'Cloud accounts are not configured for this installation. Your practice and bookmarks stay on this device.'}</p>
      <Link className="button primary" to="/practice">Continue to Practice <ArrowRight size={17} aria-hidden="true" /></Link>
    </section>
  </div>
}
