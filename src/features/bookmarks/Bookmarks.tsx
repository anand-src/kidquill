import { useEffect, useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { languages, loadBank } from '../../data/curriculum'
import { Illustration } from '../../components/Illustration'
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
  const [topicFilter, setTopicFilter] = useState('all')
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
  }).filter(({ q, topic }) => q && (!query.trim() || `${q.question} ${topic?.title}`.toLowerCase().includes(query.trim().toLowerCase())) &&
    (courseFilter === 'all' || q.language === courseFilter) && (topicFilter === 'all' || `${q.language}/${q.topic}` === topicFilter))
  const topics = languages.filter(language => courseFilter === 'all' || language.id === courseFilter)
    .flatMap(language => language.topics.filter(topic => bank?.some(q => saved.has(q.id) && q.language === language.id && q.topic === topic.id))
      .map(topic => ({ key: `${language.id}/${topic.id}`, title: `${topic.title} · ${language.mark}` })))
  const scope = topicFilter === 'all' ? (courseFilter === 'all' ? '' : `/${courseFilter}`) : `/${topicFilter}`
  return <div className="page-enter">
    <header className="page-heading with-art"><div><h1>Saved questions</h1><p>Revisit the questions you want to remember.</p></div>
      <Illustration name="books" size={104} /></header>
    {error && <p role="alert" className="error-text">{error}</p>}
    {!saved.size ? <section className="card empty saved-empty">
      <Illustration name="books" size={132} />
      <h2>Your collection starts here</h2>
      <p>Choose Save during a quiz to keep a question here. You can return to it for another attempt.</p>
      <div className="page-actions">
        {languages.map(language => <Link key={language.id} className="button secondary" to={`/practice/${language.id}`}>{language.name}</Link>)}
        <Link to="/practice" className="button primary">Explore Practice</Link>
      </div>
    </section> :
      !bank ? !error && <p role="status">Loading saved questions…</p> :
        <section className="roadmap" aria-label="Saved questions">
          <div className="saved-controls">
            <label className="saved-filter">Filter by question or topic<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
            {languages.length > 1 && <label className="saved-filter">Language<select value={courseFilter} onChange={event => { setTopicFilter('all'); setCourseFilter(event.target.value) }}>
              <option value="all">All languages</option>
              {languages.map(course => <option key={course.id} value={course.id}>{course.name}</option>)}
            </select></label>}
            <label className="saved-filter">Topic<select value={topicFilter} onChange={event => setTopicFilter(event.target.value)}>
              <option value="all">All topics</option>{topics.map(topic => <option key={topic.key} value={topic.key}>{topic.title}</option>)}
            </select></label>
          </div>
          {rows.length > 0 && <div><Link className="button primary" to={`/practice${scope}?status=bookmarked`}>Practice bookmarked questions</Link></div>}
          {rows.length === 0 && <p role="status">No saved questions match that search.</p>}
          {rows.map(({ id, q, topic }) => {
          return <article className="card topic-row saved-row" key={id}><span className="topic-copy"><strong>{q?.question ?? 'Unavailable question'}</strong><small>{topic?.title}{q && ` · ${q.difficulty}`}</small></span>
            {q && <button className="button secondary" disabled={pending} onClick={() => { play('click'); void practice(q) }}><RotateCcw size={16} /> Practice</button>}
            <button className="icon-button" aria-label={`Remove saved question: ${q?.question ?? id}`} onClick={() => { play('click'); void toggleBookmark(id).catch(() => setError('Could not remove this question.')) }}><Trash2 size={17} /></button>
          </article>
        })}</section>}
  </div>
}
