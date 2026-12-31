import { useEffect } from 'react'
import { PartyPopper, X } from 'lucide-react'
import { useGamification } from '../../../stores/gamification'
import { useSettings } from '../../../stores/settings'
import { levelTitle } from '../engine/levels'
import { play } from '../../../services/audio'
import { ACHIEVEMENT_BY_ID } from '../engine/achievements'
import { AchievementIcon } from './Bits'
import '../gamification.css'

export default function RewardNotices() {
  return <><LevelUpToast /><AchievementToast /></>
}

/** Small, non-blocking level-up notice. Never covers the question or the page. */
export function LevelUpToast() {
  const level = useGamification(state => state.levelUp)
  const clear = useGamification(state => state.clearLevelUp)
  const sound = useSettings(state => state.preferences.sound)
  useEffect(() => {
    if (!level) return
    if (sound) play('level')
    const timer = window.setTimeout(clear, 6_000)
    return () => window.clearTimeout(timer)
  }, [level, sound, clear])
  if (!level) return null
  return <div className="level-up-toast" role="status">
    <PartyPopper size={18} aria-hidden="true" />
    <span><strong>Level {level} · {levelTitle(level)}</strong><small>Your verified XP unlocked a new level.</small></span>
    <button type="button" className="icon-button" aria-label="Dismiss level-up notice" onClick={clear}><X size={14} /></button>
  </div>
}

/** Lightweight achievement notice; never covers the question or the page. */
export function AchievementToast() {
  const ids = useGamification(state => state.newAchievements)
  const clear = useGamification(state => state.clearNewAchievements)
  if (!ids.length) return null
  const id = ids[0]
  const definition = ACHIEVEMENT_BY_ID.get(id)
  return <div className="level-up-toast achievement-toast" role="status">
    <span className="achievement-icon" style={{ width: 30, height: 30 }}><AchievementIcon icon={definition?.icon ?? 'trophy'} size={15} /></span>
    <span><strong>Achievement unlocked · {definition?.title ?? id}</strong><small>{definition?.description ?? 'Keep learning to unlock more.'}{ids.length > 1 ? ` (+${ids.length - 1} more)` : ''}</small></span>
    <button type="button" className="icon-button" aria-label="Dismiss achievement notice" onClick={clear}><X size={14} /></button>
  </div>
}
