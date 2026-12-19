import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Bookmark, ChartNoAxesColumnIncreasing, Flame, House, ListChecks, Monitor, Moon, Sun, Trophy, UserRound, Zap } from 'lucide-react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Brand, PageSkeleton } from '../ui'
import { useSettings } from '../../stores/settings'
import { useAccount } from '../../services/cloud/account-state'
import { useGamification, useGamificationData } from '../../stores/gamification'
import { useMediaQuery } from '../../lib/use-media-query'
import { play } from '../../services/audio'

const RewardNotices = lazy(() => import('../../features/gamification/components/LevelUpToast'))
const Avatar = lazy(() => import('../../features/gamification/components/Avatar').then(module => ({ default: module.Avatar })))
const ProfileMenu = lazy(() => import('./ProfileMenu').then(module => ({ default: module.ProfileMenu })))

const links = [
  { to: '/', label: 'Home', icon: House },
  { to: '/practice', label: 'Practice', icon: ListChecks },
  { to: '/library', label: 'Quizzes', icon: Bookmark },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing },
]
// Phones keep four destinations plus the account sheet; Leaderboard stays one
// tap away inside the profile menu so nothing is lost on small screens.
const mobileLinks = links.filter(link => link.label !== 'Leaderboard')

export function AppShell() {
  const { pathname } = useLocation()
  const mobile = useMediaQuery('(max-width: 800px)')
  const theme = useSettings(state => state.preferences.theme)
  const update = useSettings(state => state.update)
  const user = useAccount(state => state.user)
  const { scope, status: profileStatus } = useGamificationData()
  const summary = useGamification(state => state.scope === scope ? state.summary : null)
  const gamificationProfile = useGamification(state => state.scope === scope ? state.profile : null)
  const [profileOpen, setProfileOpen] = useState(false)
  const desktopTrigger = useRef<HTMLButtonElement>(null)
  const mobileTrigger = useRef<HTMLButtonElement>(null)
  const mobileNav = useRef<HTMLElement>(null)
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'dark' ? Moon : Sun
  const closeProfile = useCallback(() => setProfileOpen(false), [])
  useEffect(() => {
    const main = document.getElementById('main')
    const target = main?.querySelector<HTMLElement>('[data-route-focus]') ?? main
    target?.focus({ preventScroll: true })
  }, [pathname])
  // Only sticky practice controls and library scrolling consume this variable.
  // Updating an inherited property on html invalidates the entire dashboard.
  const needsNavHeight = mobile && (pathname.startsWith('/practice') || pathname.startsWith('/library'))
  useEffect(() => {
    const element = mobileNav.current
    if (!element || !needsNavHeight) return
    const root = document.documentElement
    const observer = new ResizeObserver(([entry]) => {
      const height = entry.borderBoxSize?.[0]?.blockSize ?? element.getBoundingClientRect().height
      root.style.setProperty('--mobile-nav-height', `${Math.round(height)}px`)
    })
    observer.observe(element, { box: 'border-box' })
    return () => { observer.disconnect(); root.style.removeProperty('--mobile-nav-height') }
  }, [needsNavHeight])
  // A signed-in account without a completed profile is sent to the required
  // setup page. Offline learners keep practicing; account and settings remain
  // reachable so a profile error can never lock someone out.
  if (scope && profileStatus === 'ready' && !gamificationProfile?.displayName?.trim() && navigator.onLine &&
    pathname !== '/account' && pathname !== '/settings') {
    return <Navigate to={`/profile-setup?next=${encodeURIComponent(pathname)}`} replace />
  }
  function primaryLinks(items = links) {
    return items.map(({ to, label, icon: Icon }) => <NavLink to={to} key={to} end={to === '/'} onClick={() => play('click')}>
      <Icon size={18} aria-hidden="true" /><span>{label}</span></NavLink>)
  }
  return <div className="app-frame quiz-first-shell">
    <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <header className="appbar">
      <Link to="/" className="appbar-brand" aria-label="Kidquill home"><Brand /></Link>
      {!mobile && <nav className="app-tabs" aria-label="Main navigation">{primaryLinks()}</nav>}
      <div className="appbar-tools">
        {summary && <div className="header-rewards">
          <span aria-label={`${summary.streak.current}-day streak`}><Flame size={16} aria-hidden="true" />{summary.streak.current}</span>
          <Link to="/xp" aria-label={`${summary.xp} verified XP`}><Zap size={16} aria-hidden="true" />{summary.xp.toLocaleString()}</Link>
        </div>}
        {!mobile && <Link to="/bookmarks" className="icon-button desktop-profile" aria-label="Saved questions"><Bookmark size={19} aria-hidden="true" /></Link>}
        <button className="icon-button" aria-label={`Theme: ${theme}. Switch theme`} onClick={() => {
          update({ theme: theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system' }); play('click')
        }}><ThemeIcon size={19} aria-hidden="true" /></button>
        {!mobile && <button ref={desktopTrigger} type="button" className="icon-button desktop-profile" aria-label="Open profile menu" aria-haspopup="dialog" aria-expanded={profileOpen} onClick={() => setProfileOpen(current => !current)}>
          {user ? <Suspense fallback={<UserRound size={19} aria-hidden="true" />}><Avatar name={user.displayName} email={user.email} avatarKey={gamificationProfile?.avatarKey}
            avatarPath={gamificationProfile?.avatarPath} avatarUpdatedAt={gamificationProfile?.avatarUpdatedAt} /></Suspense> : <UserRound size={19} aria-hidden="true" />}
        </button>}
      </div>
    </header>
    <main id="main" tabIndex={-1} className="content app-content"><Suspense fallback={<PageSkeleton />}><Outlet /></Suspense></main>
    {mobile && <nav ref={mobileNav} className="mobile-nav" aria-label="Mobile navigation">
      {primaryLinks(mobileLinks)}
      <button ref={mobileTrigger} type="button" aria-haspopup="dialog" aria-expanded={profileOpen} onClick={() => setProfileOpen(current => !current)}>
        <UserRound size={18} aria-hidden="true" /><span>Profile</span></button>
    </nav>}
    {profileOpen && <Suspense fallback={null}><ProfileMenu open onClose={closeProfile}
      trigger={mobile ? mobileTrigger : desktopTrigger} user={user} /></Suspense>}
    {user && <Suspense fallback={null}><RewardNotices /></Suspense>}
  </div>
}
