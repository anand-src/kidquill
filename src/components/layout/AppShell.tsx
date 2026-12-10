import { Suspense, useEffect, useRef, useState } from 'react'
import { BookOpen, ChartNoAxesColumnIncreasing, House, Settings2, Bookmark, Monitor, Moon, Sun, UserRound, ListChecks, ChevronDown, Cloud, LogOut, WifiOff } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Brand, PageSkeleton, SoundButton } from '../ui'
import { useSettings } from '../../stores/settings'
import { useAccount, signOut } from '../../services/cloud/account'
import { initials } from '../../features/shared/identity'
import { play } from '../../services/audio'

const links = [
  { to: '/', label: 'Overview', icon: House },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/adaptive', label: 'Practice', icon: ListChecks },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing },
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
      <Link role="menuitem" to="/settings" className="profile-menu-item" onClick={() => setOpen(false)}><Settings2 size={15} aria-hidden="true" /> Settings</Link>
      <div className="profile-menu-sync" role="status">
        {sync?.status === 'offline' ? <WifiOff size={15} aria-hidden="true" /> : <Cloud size={15} aria-hidden="true" />}
        <span>{sync ? syncLabels[sync.status] ?? 'Connecting' : 'Connecting'}{sync?.pending ? ` · ${sync.pending} waiting` : ''}</span>
      </div>
      <button role="menuitem" type="button" className="profile-menu-item" onClick={() => { setOpen(false); void signOut().then(() => navigate('/')) }}><LogOut size={15} aria-hidden="true" /> Sign out</button>
    </div>}
  </div>
}

export function AppShell() {
  const { pathname } = useLocation()
  const theme = useSettings(s => s.preferences.theme)
  const update = useSettings(s => s.update)
  const user = useAccount(s => s.user)
  const ready = useAccount(s => s.ready)
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'dark' ? Moon : Sun
  const next = pathname && pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : ''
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
        <button className="icon-button appbar-tool" aria-label={`Theme: ${theme}. Switch theme`} onClick={() => {
          update({ theme: theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system' }); play('click')
        }}><ThemeIcon size={19} /></button>
        <span className="appbar-tool"><SoundButton /></span>
        <Link className="icon-button appbar-tool" to="/settings" aria-label="Settings"><Settings2 size={19} aria-hidden="true" /></Link>
        {!user && <Link className="icon-button appbar-tool account-shortcut" to="/account" aria-label="Account"><UserRound size={19} aria-hidden="true" /></Link>}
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
    </nav>
    <main id="main" tabIndex={-1} className="content app-content"><Suspense fallback={<PageSkeleton />}><Outlet /></Suspense></main>
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {links.map(({ to, label, icon: Icon }) => <NavLink to={to} key={to} end={to === '/'} onClick={() => play('click')}><Icon size={20} aria-hidden="true" /><span>{label}</span></NavLink>)}
    </nav>
  </div>
}
