import { Suspense, useEffect } from 'react'
import { BookOpen, ChartNoAxesColumnIncreasing, House, Settings2, Bookmark, Monitor, Moon, Sun, UserRound } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Brand, SoundButton } from '../ui'
import { useSettings } from '../../stores/settings'
import { play } from '../../services/audio'

const links = [
  { to: '/', label: 'Overview', icon: House },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing },
  { to: '/bookmarks', label: 'Saved', icon: Bookmark },
  { to: '/settings', label: 'Settings', icon: Settings2 },
]
export function AppShell() {
  const { pathname } = useLocation()
  const theme = useSettings(s => s.preferences.theme)
  const update = useSettings(s => s.update)
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'dark' ? Moon : Sun
  useEffect(() => {
    const main = document.getElementById('main')
    const target = main?.querySelector<HTMLElement>('[data-route-focus]') ?? main
    target?.focus({ preventScroll: true })
  }, [pathname])
  return <div className="shell">
    <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <aside className="sidebar">
      <Link to="/" className="sidebar-brand" aria-label="Kidquill home"><Brand /></Link>
      <span className="eyebrow sidebar-label">WORKSPACE</span>
      <nav className="navigation" aria-label="Main navigation">
        {links.map(({ to, label, icon: Icon }) => <NavLink to={to} key={to} end={to === '/'} onClick={() => play('click')}><Icon size={19} /><span>{label}</span></NavLink>)}
      </nav>
      <div className="sidebar-note"><span className="online-dot" />Local learning workspace</div>
    </aside>
    <div className="shell-content">
      <header className="topbar">
        <Link to="/" className="mobile-brand" aria-label="Kidquill home"><Brand /></Link>
        <div className="topbar-caption"><span className="online-dot" /> Learning workspace</div>
        <div className="toolbar">
          <button className="icon-button" aria-label={`Theme: ${theme}. Switch theme`} onClick={() => {
            update({ theme: theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system' }); play('click')
          }}><ThemeIcon size={19} /></button>
          <SoundButton />
          <Link className="icon-button" to="/account" aria-label="Account"><UserRound size={19} aria-hidden="true" /></Link>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="content"><Suspense fallback={<p role="status">Loading page…</p>}><Outlet /></Suspense></main>
    </div>
  </div>
}
