import { Suspense, useEffect, useRef, useState } from 'react'
import {
  BookOpen, ChartNoAxesColumnIncreasing, House, Settings2, Bookmark, Monitor, Moon, Sun, UserRound, ListChecks, ChevronDown, Cloud, LogOut, WifiOff, Menu, Volume2, VolumeX, Check, Trophy,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Brand, PageSkeleton } from '../ui'
import { CourseMark } from '../CourseMark'
import { useSettings } from '../../stores/settings'
import { useCourse } from '../../stores/course'
import { languages } from '../../data/curriculum'
import { useAccount, signOut } from '../../services/cloud/account'
import { initials } from '../../features/shared/identity'
import { play } from '../../services/audio'
import { LevelUpToast, AchievementToast } from '../../features/gamification/components/LevelUpToast'

const links = [
  { to: '/', label: 'Overview', icon: House },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/adaptive', label: 'Practice', icon: ListChecks },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/bookmarks', label: 'Saved', icon: Bookmark },
]
const syncLabels: Record<string, string> = {
  connecting: 'Connecting', syncing: 'Syncing', synced: 'Up to date', offline: 'Offline', retrying: 'Needs attention',
}

function ProfileMenu({ name, email }: { name?: string; email?: string }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const sync = useAccount(state => state.sync)
  const sound = useSettings(state => state.preferences.sound)
  const update = useSettings(state => state.update)
  const navigate = useNavigate()
  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() }
    }
    function onPointer(event: PointerEvent) { if (!wrap.current?.contains(event.target as Node)) setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPointer) }
  }, [open])
  const label = name || 'Learner'
  return <div className="profile-menu" ref={wrap}>
    <button ref={trigger} type="button" className="profile-trigger" aria-haspopup="menu" aria-expanded={open}
      aria-label={`Profile menu for ${label}`} onClick={() => setOpen(value => !value)}>
      <span className="avatar" aria-hidden="true">{initials(name, email)}</span>
      <span className="profile-trigger-name">{label.split(' ')[0]}</span>
      <ChevronDown size={14} aria-hidden="true" />
    </button>
    {open && <div className="profile-dropdown" role="menu" aria-label="Profile menu">
      <div className="profile-dropdown-head">
        <span className="avatar" aria-hidden="true">{initials(name, email)}</span>
        <div><strong>{label}</strong><span>{email ?? 'Kidquill account'}</span></div>
      </div>
      <Link role="menuitem" to="/account" className="profile-menu-item" onClick={() => setOpen(false)}><UserRound size={15} aria-hidden="true" /> My profile</Link>
      <div className="profile-menu-sync" role="status">
        {sync?.status === 'offline' ? <WifiOff size={15} aria-hidden="true" /> : <Cloud size={15} aria-hidden="true" />}
        <span>{sync ? syncLabels[sync.status] ?? 'Connecting' : 'Connecting'}{sync?.pending ? ` · ${sync.pending} waiting` : ''}</span>
      </div>
      <button role="menuitemcheckbox" aria-checked={sound} type="button" className="profile-menu-item"
        onClick={() => { update({ sound: !sound }); if (!sound) play('click') }}>
        {sound ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
        Sound effects <span className="menu-switch" data-on={sound} aria-hidden="true" />
      </button>
      <Link role="menuitem" to="/settings" className="profile-menu-item" onClick={() => setOpen(false)}><Settings2 size={15} aria-hidden="true" /> Settings</Link>
      <button role="menuitem" type="button" className="profile-menu-item" onClick={() => { setOpen(false); void signOut().then(() => navigate('/')) }}><LogOut size={15} aria-hidden="true" /> Sign out</button>
    </div>}
  </div>
}

function CourseSwitcher() {
  const course = useCourse(state => state.course)
  const select = useCourse(state => state.select)
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') setOpen(false) }
    function onPointer(event: PointerEvent) { if (!wrap.current?.contains(event.target as Node)) setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPointer) }
  }, [open])
  // A one-course product gets a plain label, not a misleading selector.
  if (languages.length < 2) return <span className="appbar-context">{languages[0].name}</span>
  const active = languages.find(item => item.id === course) ?? languages[0]
  return <div className="course-switcher" ref={wrap}>
    <button className="course-switch" type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Course: ${active.name}`} onClick={() => setOpen(value => !value)}>
      <span className={`course-mark mark-${active.id}`} aria-hidden="true"><CourseMark id={active.id} size={16} /></span>
      <span className="course-switch-name">{active.name}</span><ChevronDown size={13} aria-hidden="true" />
    </button>
    {open && <div className="course-menu glass" role="menu" aria-label="Course">
      {languages.map(item => <button key={item.id} role="menuitemradio" aria-checked={item.id === active.id} type="button"
        onClick={() => { select(item.id); setOpen(false); navigate(`/learn/${item.id}`) }}>
        <span className={`course-mark mark-${item.id}`} aria-hidden="true"><CourseMark id={item.id} size={16} /></span>
        <span className="grow">{item.name}<small>{item.topics.length} topics</small></span>
        {item.id === active.id && <Check size={14} aria-hidden="true" />}
      </button>)}
    </div>}
  </div>
}

export function AppShell() {
  const { pathname } = useLocation()
  const theme = useSettings(s => s.preferences.theme)
  const update = useSettings(s => s.update)
  const user = useAccount(s => s.user)
  const ready = useAccount(s => s.ready)
  const [moreOpen, setMoreOpen] = useState(false)
  const closeMore = useRef<HTMLButtonElement>(null)
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'dark' ? Moon : Sun
  const next = pathname && pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : ''
  useEffect(() => {
    const main = document.getElementById('main')
    const target = main?.querySelector<HTMLElement>('[data-route-focus]') ?? main
    target?.focus({ preventScroll: true })
  }, [pathname])
  useEffect(() => {
    if (!moreOpen) return
    closeMore.current?.focus()
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') setMoreOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])
  return <div className="app-frame">
    <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <header className="appbar">
      <Link to="/" className="appbar-brand" aria-label="Kidquill home"><Brand /></Link>
      <span className="appbar-sep" aria-hidden="true" />
      <CourseSwitcher />
      <div className="appbar-tools">
        <button className="icon-button" aria-label={`Theme: ${theme}. Switch theme`} onClick={() => {
          update({ theme: theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system' }); play('click')
        }}><ThemeIcon size={19} /></button>
        {!ready ? <span className="auth-placeholder" aria-hidden="true" />
          : user ? <ProfileMenu name={user.displayName} email={user.email} />
            : <>
              <Link className="auth-action auth-action-quiet" to={`/sign-in${next}`}>Sign in</Link>
              <Link className="auth-action auth-action-primary" to={`/sign-up${next}`}>Sign up</Link>
            </>}
      </div>
    </header>
    <nav className="app-tabs" aria-label="Main navigation">
      {links.map(({ to, label, icon: Icon }) => <NavLink to={to} key={to} end={to === '/'} onClick={() => play('click')}><Icon size={16} aria-hidden="true" /><span>{label}</span></NavLink>)}
      <NavLink to="/settings" className="tabs-end" onClick={() => play('click')}><Settings2 size={16} aria-hidden="true" /><span>Settings</span></NavLink>
    </nav>
    <main id="main" tabIndex={-1} className="content app-content"><Suspense fallback={<PageSkeleton />}><Outlet /></Suspense></main>
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {links.slice(0, 4).map(({ to, label, icon: Icon }) => <NavLink to={to} key={to} end={to === '/'} onClick={() => play('click')}><Icon size={20} aria-hidden="true" /><span>{label}</span></NavLink>)}
      <button type="button" className={moreOpen ? 'is-active' : ''} aria-haspopup="dialog" aria-expanded={moreOpen} onClick={() => setMoreOpen(true)}><Menu size={20} aria-hidden="true" /><span>More</span></button>
    </nav>
    {moreOpen && <div className="more-sheet" role="dialog" aria-modal="true" aria-label="More navigation">
      <button type="button" className="more-backdrop" aria-label="Close menu" onClick={() => setMoreOpen(false)} />
      <div className="more-panel">
        <div className="more-head"><strong>More</strong><button ref={closeMore} className="icon-button" type="button" aria-label="Close menu" onClick={() => setMoreOpen(false)}><span aria-hidden="true">×</span></button></div>
        <Link to="/bookmarks" onClick={() => setMoreOpen(false)}><Bookmark size={18} aria-hidden="true" /> Saved</Link>
        <Link to="/leaderboard" onClick={() => setMoreOpen(false)}><Trophy size={18} aria-hidden="true" /> Leaderboard</Link>
        <Link to="/settings" onClick={() => setMoreOpen(false)}><Settings2 size={18} aria-hidden="true" /> Settings</Link>
        <Link to="/account" onClick={() => setMoreOpen(false)}><UserRound size={18} aria-hidden="true" /> Account</Link>
      </div>
    </div>}
    <LevelUpToast />
    <AchievementToast />
  </div>
}
