import { useState } from 'react'
import { avatarOption, initials } from '../engine/profile'
import { avatarUrl } from '../avatar'

export function Avatar({ name, email, avatarKey, avatarPath, avatarUpdatedAt, size, className = '' }: {
  name?: string | null; email?: string | null; avatarKey?: string | null
  avatarPath?: string | null; avatarUpdatedAt?: string | null; size?: 'lg'; className?: string
}) {
  const option = avatarOption(avatarKey)
  const [failed, setFailed] = useState(false)
  const photo = failed ? undefined : avatarUrl(avatarPath, avatarUpdatedAt)
  return <span className={`avatar avatar-tone-${option.tone} ${size === 'lg' ? 'avatar-lg' : ''} ${className}`.trim()}
    aria-hidden="true">{photo ? <img src={photo} alt="" onError={() => setFailed(true)} /> : initials(name, email)}</span>
}
