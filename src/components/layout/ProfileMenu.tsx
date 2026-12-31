import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Bookmark, LogOut, Medal, Settings2, Trophy, UserRound, X } from 'lucide-react'
import { signOut } from '../../services/cloud/account'
import { useGamification } from '../../stores/gamification'
import { Avatar } from '../../features/gamification/components/Bits'
import '../../features/gamification/gamification.css'
import type { GamificationProfile, GamificationSummary } from '../../features/gamification/api'

/**
 * Account navigation. A spacious anchored popover on desktop and a bottom sheet
 * on narrow screens. Escape, outside click, Tab containment and focus return
 * are handled here rather than by the generic centred Modal.
 */
export function ProfileMenu({ open, onClose, trigger, user }: {
  open: boolean
  onClose: () => void
  trigger: RefObject<HTMLElement | null>
  user: { id: string; email?: string; displayName?: string } | null
}) {
  const panel = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ top: 68, right: 16 })
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const profile = useGamification(state => state.profile) as GamificationProfile | null
  const summary = useGamification(state => state.summary) as GamificationSummary | null
  useEffect(() => {
    if (!open) return
    const triggerElement = trigger.current
    const place = () => {
      const rect = triggerElement?.getBoundingClientRect()
      if (!rect) return
      setPosition({ top: rect.bottom + 10, right: Math.max(12, window.innerWidth - rect.right) })
    }
    place()
    window.addEventListener('resize', place)
    const first = panel.current?.querySelector<HTMLElement>('a, button')
    first?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
      if (event.key !== 'Tab' || !panel.current) return
      const focusable = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
      if (!focusable.length) return
      const firstItem = focusable[0], lastItem = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem.focus() }
      else if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem.focus() }
    }
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !triggerElement?.contains(target)) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('resize', place)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
      triggerElement?.focus({ preventScroll: true })
    }
  }, [open, onClose, trigger])
  if (!open) return null
  const displayName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Guest learner'
  const close = () => onClose()
  return <>
    <div className="profile-menu-scrim" aria-hidden="true" onClick={close} />
    <div ref={panel} className="profile-menu" role="dialog" aria-label="Account menu"
      style={{ top: position.top, right: position.right }}>
      <div className="profile-menu-head">
        <Avatar name={displayName} email={user?.email} avatarKey={profile?.avatarKey}
          avatarPath={profile?.avatarPath} avatarUpdatedAt={profile?.avatarUpdatedAt} size="lg" />
        <div className="profile-menu-identity">
          <strong>{displayName}</strong>
          {profile ? <span>@{profile.username}</span> : <span>{user ? 'Signed in' : 'Practicing as a guest'}</span>}
          {summary && <small>Level {summary.level} · {summary.xp.toLocaleString('en-IN')} XP</small>}
        </div>
        <button type="button" className="icon-button profile-menu-close" aria-label="Close account menu" onClick={close}><X size={18} /></button>
      </div>
      <nav className="profile-menu-links" aria-label="Profile links">
        {user ? <Link to="/account" onClick={close}><span><UserRound size={18} aria-hidden="true" /> Account</span><small>Profile, photo and security</small></Link>
          : <div className="profile-menu-guest">
            <Link className="button primary" to={`/sign-in${pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : ''}`} onClick={close}>Sign in</Link>
            <Link className="button secondary" to="/sign-up" onClick={close}>Create an account</Link>
          </div>}
        <Link to="/bookmarks" onClick={close}><span><Bookmark size={18} aria-hidden="true" /> Saved Questions</span></Link>
        <Link to="/leaderboard" onClick={close}><span><Trophy size={18} aria-hidden="true" /> Leaderboard</span></Link>
        <Link to="/achievements" onClick={close}><span><Medal size={18} aria-hidden="true" /> Achievements</span></Link>
        <Link to="/settings" onClick={close}><span><Settings2 size={18} aria-hidden="true" /> Settings</span></Link>
      </nav>
      {user && <div className="profile-menu-foot">
        <button type="button" className="button quiet profile-menu-signout" onClick={() => { close(); void signOut().then(() => navigate('/')) }}>
          <LogOut size={17} aria-hidden="true" /> Sign out
        </button>
      </div>}
    </div>
  </>
}
