import { useEffect, useState } from 'react'
import { Bookmark, RotateCcw, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { languages, loadBank } from '../../data/curriculum'
import type { Question } from '../../data/schema'
import { play } from '../../services/audio'
import { toggleBookmark } from '../../services/database'
import { startVerifiedSession } from '../gamification/session'

export default function Bookmarks({ saved }: { saved: Set<string> }) {
  const [bank, setBank] = useState<Question[]>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [query, setQuery] = useState('')
  const [courseFilter, setCourseFilter] = useState('all')
  const navigate = useNavigate()
  const hasSaved = saved.size > 0
  useEffect(() => {
    if (!hasSaved) return
    let mounted = true
    void loadBank().then(value => { if (mounted) setBank(value) }).catch(() => { if (mounted) setError('Could not load saved questions.') })
    return () => { mounted = false }
  }, [hasSaved])
  async function practice(q: Question) {
    setPending(true)
    try {
      const session = await startVerifiedSession(q.language, q.topic, [q.id], 'review')
      navigate(`/quiz/${session.id}`)
    } catch { setError('Could not start practice.') }
    finally { setPending(false) }
  }
  const rows = [...saved].map(id => {
    const q = bank?.find(item => item.id === id)
    const topic = languages.find(l => l.id === q?.language)?.topics.find(t => t.id === q?.topic)
    return { id, q, topic }
  }).filter(({ q, topic }) => (!query.trim() || `${q?.question} ${topic?.title}`.toLowerCase().includes(query.trim().toLowerCase())) &&
    (courseFilter === 'all' || q?.language === courseFilter))
  return <div className="page-enter">
    <header className="page-heading"><h1>Saved questions</h1><p>Revisit the questions you want to remember.</p></header>
    {error && <p role="alert" className="error-text">{error}</p>}
    {!saved.size ? <section className="card empty"><Bookmark size={26} /><h2>No saved questions</h2><p>Use Save during a quiz to keep a question for later.</p><Link to="/learn" className="button primary">Explore lessons</Link></section> :
      !bank ? !error && <p role="status">Loading saved questions…</p> :
        <section className="roadmap" aria-label="Saved questions">
          <div className="saved-controls">
            <label className="saved-filter">Filter by question or topic<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
            {languages.length > 1 && <label className="saved-filter">Course<select value={courseFilter} onChange={event => setCourseFilter(event.target.value)}>
              <option value="all">All courses</option>
              {languages.map(course => <option key={course.id} value={course.id}>{course.name}</option>)}
            </select></label>}
          </div>
          {rows.length === 0 && <p role="status">No saved questions match that search.</p>}
          {rows.map(({ id, q, topic }) => {
          return <article className="card topic-row saved-row" key={id}><span className="topic-copy"><strong>{q?.question ?? 'Unavailable question'}</strong><small>{topic?.title}{q && ` · ${q.difficulty}`}</small></span>
            {q && <button className="button secondary" disabled={pending} onClick={() => { play('click'); void practice(q) }}><RotateCcw size={16} /> Practice</button>}
            <button className="icon-button" aria-label={`Remove saved question: ${q?.question ?? id}`} onClick={() => { play('click'); void toggleBookmark(id).catch(() => setError('Could not remove this question.')) }}><Trash2 size={17} /></button>
          </article>
        })}</section>}
  </div>
}
