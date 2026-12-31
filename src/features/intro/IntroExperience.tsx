import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { useLocation } from 'react-router-dom'
import { authStorageKey } from '../../services/cloud/config'
import {
  hasStoredSession, introAlreadyPlayed, markIntroPlayed, prefersReducedMotion, shouldPlayIntro,
} from './intro-gate'
import { markIntroFinished } from './intro-signal'
import './intro.css'

const symbols = ['{ }', '</>', '01', ';', 'C', 'Java', 'Python', '<>', '()', '[]', 'if', 'else', 'return', '++', '==', '&&']
const letters = ['K', 'i', 'd', 'q', 'u', 'i', 'l', 'l']

// A tiny deterministic generator keeps every entrance identical (and lets the
// layout stay stable across renders without storing anything).
function pseudoRandom(seed: number) {
  let value = seed
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296
    return value / 4294967296
  }
}

function buildGlyphs() {
  const random = pseudoRandom(0x4b696471)
  const compact = window.innerWidth <= 540
  const columns = compact ? 4 : 7
  const rows = compact ? 5 : 6
  return Array.from({ length: columns * rows }, (_, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    return {
      text: symbols[index % symbols.length],
      x: ((column + 1) / (columns + 1)) * 100 + (random() - 0.5) * 5,
      y: ((row + 1) / (rows + 1)) * 100 + (random() - 0.5) * 5,
      size: 11 + random() * 10,
      opacity: 0.07 + random() * 0.1,
      delay: random() * 0.38,
      duration: 0.7 + random() * 0.6,
    }
  })
}

export function IntroExperience() {
  const location = useLocation()
  const [playing, setPlaying] = useState(() => shouldPlayIntro({
    pathname: location.pathname,
    search: location.search,
    hash: window.location.hash,
    motionReduced: prefersReducedMotion(),
    hasStoredSession: hasStoredSession(authStorageKey),
    alreadyPlayed: introAlreadyPlayed(),
  }))

  const glyphs = useMemo(() => playing ? buildGlyphs() : [], [playing])
  useEffect(() => {
    if (!playing) {
      markIntroFinished()
      return
    }
    markIntroPlayed()
    const root = document.documentElement
    // The phone curtains reveal the already-painted dashboard. Avoid a
    // second animation across the navigation and offscreen card grids.
    const entrance = window.innerWidth > 540
      ? window.setTimeout(() => { root.dataset.kqEntrance = 'on' }, 520) : undefined
    // The overlay is removable by a timer, never by an animation event alone:
    // a failed mask or an interrupted frame must not leave a blocking screen.
    const finish = window.setTimeout(() => setPlaying(false), 950)
    return () => {
      window.clearTimeout(entrance)
      window.clearTimeout(finish)
    }
  }, [playing])

  useEffect(() => {
    if (playing) return
    markIntroFinished()
    const root = document.documentElement
    if (!root.dataset.kqEntrance) return
    // Leave the homepage entrance running after the overlay is gone.
    const cleanup = window.setTimeout(() => { delete root.dataset.kqEntrance }, 1000)
    return () => window.clearTimeout(cleanup)
  }, [playing])

  if (!playing) return null
  return <div className="kq-intro" aria-hidden="true" data-testid="kq-intro">
    <span className="kq-intro-curtain top" />
    <span className="kq-intro-curtain bottom" />
    <div className="kq-intro-grid">
      {glyphs.map((glyph, index) => <span key={index} className="kq-intro-glyph" style={{
        '--x': `${glyph.x}%`, '--y': `${glyph.y}%`, '--size': `${glyph.size}px`,
        '--o': glyph.opacity, '--delay': `${glyph.delay}s`, '--dur': `${glyph.duration}s`,
      } as CSSProperties}>{glyph.text}</span>)}
    </div>
    <div className="kq-intro-brand">
      <img className="kq-intro-icon" src="/icon.svg" alt="" width={76} height={76} />
      <span className="kq-intro-wordmark">
        {letters.map((letter, index) => <span key={index} className="kq-intro-letter"
          style={{ '--i': index } as CSSProperties}>{letter}</span>)}
        <span className="kq-intro-letter kq-intro-dot" style={{ '--i': letters.length } as CSSProperties}>.</span>
      </span>
    </div>
  </div>
}
