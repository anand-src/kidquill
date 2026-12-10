import { Suspense, useEffect } from 'react'
import { BookOpen, ChartNoAxesColumnIncreasing, House, Settings2, Bookmark, Monitor, Moon, Sun, UserRound, ListChecks } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Brand, PageSkeleton, SoundButton } from '../ui'
import { useSettings } from '../../stores/settings'
import { play } from '../../services/audio'

const links = [
  { to: '/', label: 'Overview', icon: House },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/adaptive', label: 'Practice', icon: ListChecks },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing },
  { to: '/bookmarks', label: 'Saved', icon: Bookmark },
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
  return <div className="app-frame">
    <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <header className="appbar">
      <Link to="/" className="appbar-brand" aria-label="Kidquill home"><Brand /></Link>
      <span className="appbar-sep" aria-hidden="true" />
      <span className="appbar-context">C programming</span>
      <div className="appbar-tools">
        <button className="icon-button" aria-label={`Theme: ${theme}. Switch theme`} onClick={() => {
          update({ theme: theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system' }); play('click')
        }}><ThemeIcon size={19} /></button>
        <SoundButton />
        <Link className="icon-button" to="/settings" aria-label="Settings"><Settings2 size={19} aria-hidden="true" /></Link>
        <Link className="icon-button" to="/account" aria-label="Account"><UserRound size={19} aria-hidden="true" /></Link>
      </div>
    </header>
    <nav className="app-tabs" aria-label="Main navigation">
      {links.map(({ to, label, icon: Icon }) => <NavLink to={to} key={to} end={to === '/'} onClick={() => play('click')}><Icon size={16} aria-hidden="true" /><span>{label}</span></NavLink>)}
    </nav>
    <main id="main" tabIndex={-1} className="content app-content"><Suspense fallback={<PageSkeleton />}><Outlet /></Suspense></main>
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {links.map(({ to, label, icon: Icon }) => <NavLink to={to} key={to} end={to === '/'} onClick={() => play('click')}><Icon size={20} aria-hidden="true" /><span>{label}</span></NavLink>)}
    </nav>
  </div>
}
