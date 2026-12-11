import { useState } from 'react'
import { decodeStudioRow, type Document, type StudioRow } from './engine/content'

function comparable(document: Document): Record<string, unknown> {
  if (document.kind !== 'question') return { Title: document.title, Content: document.data, Provenance: document.provenance }
  const { question: { question, options, correctOptionIds, explanation, version: _version, ...metadata }, ...attributes } = document.data
  void _version
  return {
    Title: document.title,
    'Question text': question,
    Answers: options.map(option => ({ Answer: option.text, Correct: correctOptionIds.includes(option.id) })),
    Explanation: explanation,
    Metadata: { ...metadata, ...attributes, provenance: document.provenance },
  }
}

function readable(value: unknown) {
  if (typeof value === 'string') return value
  return JSON.stringify(value, null, 2) ?? 'None'
}

export function VersionComparison({ current, versions }: { current: StudioRow; versions: StudioRow[] }) {
  const others = versions.filter(row => row.kind === current.kind && row.content_id === current.content_id && row.version !== current.version)
    .sort((a, b) => b.version - a.version)
  const [version, setVersion] = useState(others.find(row => row.version < current.version)?.version ?? others[0]?.version)
  const previous = others.find(row => row.version === version)
  const before = previous && decodeStudioRow(previous)
  const after = decodeStudioRow(current)
  const fields = before && after ? Object.entries(comparable(after)).map(([label, value]) => ({
    label, before: readable(comparable(before)[label]), after: readable(value),
  })).filter(field => field.before !== field.after) : []
  const describe = (row: StudioRow) => `Version ${row.version} · ${row.state} · Created ${new Date(row.created_at).toLocaleString()} · Author ${row.author_id ?? 'system'}${row.reviewer_id ? ` · Reviewed by ${row.reviewer_id}` : ''}`
  return <section className="studio-step" aria-label="Version comparison">
    <h3>Version comparison</h3>
    <p>{describe(current)}</p>
    {others.length > 0 ? <>
      <label>Compare with <select value={version ?? ''} onChange={event => setVersion(Number(event.target.value))}>
        {others.map(row => <option value={row.version} key={row.version}>Version {row.version} · {row.state}</option>)}
      </select></label>
      {previous && <p>{describe(previous)}</p>}
      {fields.length ? fields.map(field => <section key={field.label} className="studio-version-field">
        <h4>{field.label}</h4>
        <div className="studio-fields">
          <div><strong>Version {version}</strong><pre>{field.before}</pre></div>
          <div><strong>Version {current.version}</strong><pre>{field.after}</pre></div>
        </div>
      </section>) : <p>{before && after ? 'No content fields changed.' : 'This version could not be compared.'}</p>}
    </> : <p>No other saved versions of this item.</p>}
  </section>
}
