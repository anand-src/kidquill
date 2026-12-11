import { Suspense, useEffect, useState } from 'react'
import { Bookmark, ChartNoAxesColumnIncreasing, Flame, House, ListChecks, LogOut, Monitor, Moon, Settings2, Sun, Trophy, UserRound, Zap } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Brand, Modal, PageSkeleton } from '../ui'
import { useSettings } from '../../stores/settings'
import { useAccount, signOut } from '../../services/cloud/account'
import { useGamification, useGamificationData } from '../../stores/gamification'
import { initials } from '../../features/shared/identity'
import { play } from '../../services/audio'
import { LevelUpToast, AchievementToast } from '../../features/gamification/components/LevelUpToast'

const links = [
  { to: '/', label: 'Home', icon: House },
  { to: '/practice', label: 'Practice', icon: ListChecks },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing },
]

export function AppShell() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const theme = useSettings(state => state.preferences.theme)
  const update = useSettings(state => state.update)
  const user = useAccount(state => state.user)
  const { scope } = useGamificationData()
  const summary = useGamification(state => state.scope === scope ? state.summary : null)
  const [profileOpen, setProfileOpen] = useState(false)
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'dark' ? Moon : Sun
  const next = pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : ''
  const close = () => setProfileOpen(false)
  useEffect(() => {
    const main = document.getElementById('main')
    const target = main?.querySelector<HTMLElement>('[data-route-focus]') ?? main
    target?.focus({ preventScroll: true })
  }, [pathname])
  function primaryLinks() {
    return links.map(({ to, label, icon: Icon }) => <NavLink to={to} key={to} end={to === '/'} onClick={() => play('click')}>
      <Icon size={18} aria-hidden="true" /><span>{label}</span></NavLink>)
  }
  return <div className="app-frame quiz-first-shell">
    <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <header className="appbar">
      <Link to="/" className="appbar-brand" aria-label="Kidquill home"><Brand /></Link>
      <nav className="app-tabs" aria-label="Main navigation">{primaryLinks()}</nav>
      <div className="appbar-tools">
        {summary && <div className="header-rewards">
          <span aria-label={`${summary.streak.current}-day streak`}><Flame size={16} aria-hidden="true" />{summary.streak.current}</span>
          <Link to="/xp" aria-label={`${summary.xp} verified XP`}><Zap size={16} aria-hidden="true" />{summary.xp.toLocaleString()}</Link>
        </div>}
        <Link to="/bookmarks" className="icon-button desktop-profile" aria-label="Saved questions"><Bookmark size={19} aria-hidden="true" /></Link>
        <button className="icon-button" aria-label={`Theme: ${theme}. Switch theme`} onClick={() => {
          update({ theme: theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system' }); play('click')
        }}><ThemeIcon size={19} aria-hidden="true" /></button>
        <button type="button" className="icon-button desktop-profile" aria-label="Open profile menu" aria-haspopup="dialog" aria-expanded={profileOpen} onClick={() => setProfileOpen(true)}>
          {user ? <span className="avatar" aria-hidden="true">{initials(user.displayName, user.email)}</span> : <UserRound size={19} aria-hidden="true" />}
        </button>
      </div>
    </header>
    <main id="main" tabIndex={-1} className="content app-content"><Suspense fallback={<PageSkeleton />}><Outlet /></Suspense></main>
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {primaryLinks()}
      <button type="button" aria-haspopup="dialog" aria-expanded={profileOpen} onClick={() => setProfileOpen(true)}>
        <UserRound size={18} aria-hidden="true" /><span>Profile</span></button>
    </nav>
    {profileOpen && <Modal title={user?.displayName || 'Profile'} close={close}>
      <nav className="profile-links" aria-label="Profile links">
        {user ? <Link to="/account" onClick={close}><UserRound size={17} /> Account</Link> : <div className="guest-auth-actions">
          <Link className="button primary" to={`/sign-in${next}`} onClick={close}><UserRound size={17} aria-hidden="true" /> Sign in</Link>
          <Link className="button secondary" to={`/sign-up${next}`} onClick={close}>Create an account</Link>
        </div>}
        <Link to="/bookmarks" onClick={close}><Bookmark size={17} /> Saved Questions</Link>
        <Link to="/achievements" onClick={close}><Trophy size={17} /> Achievements</Link>
        <Link to="/settings" onClick={close}><Settings2 size={17} /> Settings</Link>
        {user && <button className="button secondary" onClick={() => { close(); void signOut().then(() => navigate('/')) }}><LogOut size={17} /> Sign out</button>}
      </nav>
    </Modal>}
    <LevelUpToast />
    <AchievementToast />
  </div>
}
