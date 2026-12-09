import { Clipboard } from 'lucide-react'
import { useState } from 'react'
import { CodeBlock } from '../../components/CodeBlock'
import type { Lesson } from './content/c'

export function LessonBody({ lesson, language = 'c' }: {
  lesson: Pick<Lesson, 'explanation' | 'syntax' | 'example' | 'input' | 'output' | 'mistakes' | 'takeaway'>
  language?: string
}) {
  const [copy, setCopy] = useState('')
  async function copyExample() {
    try {
      await navigator.clipboard.writeText(lesson.example)
      setCopy('Example copied.')
    } catch { setCopy('Could not copy. Select the code to copy it manually.') }
  }
  return <>
    <section className="reading-section" aria-labelledby="lesson-how"><h2 id="lesson-how">How it works</h2>{lesson.explanation.split('\n\n').map((paragraph, index) => <p key={index}>{paragraph}</p>)}</section>
    <section className="reading-section" aria-labelledby="lesson-syntax"><h2 id="lesson-syntax">Syntax</h2><CodeBlock code={lesson.syntax} language={language} label={language === 'c' ? 'C syntax' : 'Syntax example'} /></section>
    <section className="reading-section" aria-labelledby="lesson-example">
      <div className="between reading-example-heading"><h2 id="lesson-example">Worked example</h2><button type="button" className="button secondary" onClick={() => void copyExample()}><Clipboard size={16} aria-hidden="true" /> Copy example</button></div>
      {copy && <p role="status">{copy}</p>}
      <CodeBlock code={lesson.example} language={language} label={language === 'c' ? 'C example' : 'Code example'} />
      {lesson.input && <><h3>Example input</h3><pre className="reading-output">{lesson.input}</pre></>}
      <h3>Expected output</h3><pre className="reading-output">{lesson.output}</pre>
    </section>
    <section className="reading-section" aria-labelledby="lesson-mistakes"><h2 id="lesson-mistakes">Common mistakes</h2><ul className="reading-list">{lesson.mistakes.map((mistake, index) => <li key={index}>{mistake}</li>)}</ul></section>
    <section className="card reading-card" aria-labelledby="lesson-takeaway"><h2 id="lesson-takeaway">Key takeaway</h2><p>{lesson.takeaway}</p></section>
  </>
}
