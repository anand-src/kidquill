import { useEffect, useState } from 'react'
import { cachedQuestionInventory, loadQuestionInventory, type QuestionInventory } from '../../services/content'

/** Shared, cached question counts. Refreshes on focus/online, never per render. */
export function useQuestionInventory(): QuestionInventory | null {
  const [inventory, setInventory] = useState<QuestionInventory | null>(() => cachedQuestionInventory()?.value ?? null)
  useEffect(() => {
    let active = true
    const apply = (value: QuestionInventory | null) => { if (active && value) setInventory(value) }
    // Show the cached counts immediately, then revalidate once per mount and
    // again when the tab regains focus or the network returns.
    const refresh = () => { void loadQuestionInventory(true).then(apply) }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [])
  return inventory
}
