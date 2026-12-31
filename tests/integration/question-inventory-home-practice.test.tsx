// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { languages } from '../../src/data/curriculum'
import type { QuestionInventory } from '../../src/services/content'

// The shape returned by the optimized public.kidquill_question_inventory()
// RPC: unique question IDs split into the full practice bank and the subset
// that only exists inside published Studio quizzes.
const optimizedInventory: QuestionInventory = {
  total: 1234,
  byLanguage: { c: 1000, python: 234 },
  byTopic: { 'c:fundamentals': 127, 'c:operators': 93, 'python:py-getting-started': 214 },
  practice: {
    total: 1200,
    byLanguage: { c: 980, python: 220 },
    byTopic: { 'c:fundamentals': 120, 'c:operators': 80, 'python:py-getting-started': 200 },
  },
  published: {
    total: 34,
    byLanguage: { c: 20, python: 14 },
    byTopic: { 'c:fundamentals': 7, 'c:operators': 13, 'python:py-getting-started': 14 },
  },
}

const inventory = vi.hoisted(() => ({ current: null as QuestionInventory | null }))
vi.mock('../../src/features/shared/use-question-inventory', () => ({
  useQuestionInventory: () => inventory.current,
}))

import { Dashboard } from '../../src/features/dashboard/Dashboard'
import Practice from '../../src/features/practice/Practice'

beforeEach(() => {
  inventory.current = optimizedInventory
  // Home only observes the weekly preview; it is not part of these assertions.
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    disconnect() {}
    unobserve() {}
  })
})
afterEach(() => { cleanup(); inventory.current = null; vi.unstubAllGlobals() })

describe('question inventory on Home and Practice', () => {
  it('Home shows the server totals instead of the bundled counts', () => {
    const bundledJava = languages.find(language => language.id === 'java')!
      .topics.reduce((sum, topic) => sum + topic.questionCount, 0)
    render(<MemoryRouter><Dashboard sessions={[]} /></MemoryRouter>)
    expect(screen.getByText(
      `${(1234 + bundledJava).toLocaleString('en-IN')} questions · C (1,000) · Python (234) · Java (${bundledJava.toLocaleString('en-IN')})`)).toBeTruthy()
    expect(screen.getByText(/^1000 questions · \d+ topics$/)).toBeTruthy()
    expect(screen.getByText(/^234 questions · \d+ topics$/)).toBeTruthy()
  })

  it('Home falls back to bundled metadata when the inventory is unavailable', () => {
    inventory.current = null
    const bundled = (id: string) => languages.find(language => language.id === id)!
      .topics.reduce((sum, topic) => sum + topic.questionCount, 0)
    const total = languages.reduce((sum, language) =>
      sum + language.topics.reduce((count, topic) => count + topic.questionCount, 0), 0)
    const summary = languages.map(language => `${language.name.replace(' Programming', '')} (${bundled(language.id).toLocaleString('en-IN')})`)
    render(<MemoryRouter><Dashboard sessions={[]} /></MemoryRouter>)
    expect(screen.getByText(
      `${total.toLocaleString('en-IN')} questions · ${summary.join(' · ')}`)).toBeTruthy()
  })

  it('Practice reports published quiz questions for the scoped topic', async () => {
    render(<MemoryRouter initialEntries={['/practice/c/fundamentals']}>
      <Routes><Route path="/practice/:language/:topic" element={<Practice sessions={[]} lessons={[]} saved={new Set()} />} /></Routes>
    </MemoryRouter>)
    const label = await screen.findByText('In published quizzes')
    expect(label.nextElementSibling?.textContent).toBe('7')
  })
})
