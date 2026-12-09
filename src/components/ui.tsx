import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Feather, Volume2, VolumeX, X } from 'lucide-react'
import { useSettings } from '../stores/settings'
import { play } from '../services/audio'

export function Brand() {
  return <span className="brand"><span className="brand-mark"><Feather size={21} aria-hidden="true" /></span>Kidquill<span className="brand-dot">.</span></span>
}
export function ProgressBar({ value, label }: { value: number; label: string }) {
  return <div className="progress-track" role="progressbar" aria-label={label} aria-valuenow={value}><span style={{ transform: `scaleX(${value / 100})` }} /></div>
}
export function PageSkeleton({ label = 'Loading page' }: { label?: string }) {
  return <div className="skeleton-stack" role="status" aria-label={label}>
    <div className="skeleton skeleton-line short" />
    <div className="skeleton skeleton-card" />
    <div className="skeleton skeleton-card" />
    <span className="accessible-text">{label}…</span>
  </div>
}
export function SoundButton() {
  const sound = useSettings(s => s.preferences.sound)
  const update = useSettings(s => s.update)
  return <button type="button" className="icon-button" aria-label={sound ? 'Mute sound' : 'Unmute sound'} onClick={() => { update({ sound: !sound }); play('click') }}>
    {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
  </button>
}
export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} onCancel={event => { event.preventDefault(); close() }} aria-labelledby="dialog-title">
    <header className="between"><h2 id="dialog-title">{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={close}><X size={19} /></button></header>
    {children}
  </dialog>
}
