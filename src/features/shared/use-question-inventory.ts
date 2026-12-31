import { useEffect, useState } from 'react'
import { cachedQuestionInventory, loadQuestionInventory, type QuestionInventory } from '../../services/content/inventory'

/** Shared, cached question counts. Refreshes on focus/online, never per render. */
export function useQuestionInventory(): QuestionInventory | null {
  const [inventory, setInventory] = useState<QuestionInventory | null>(() => cachedQuestionInventory()?.value ?? null)
  useEffect(() => {
    let active = true
    const apply = (value: QuestionInventory | null) => { if (active && value) setInventory(value) }
    const refresh = () => { void loadQuestionInventory().then(apply) }
    const reconnect = () => { void loadQuestionInventory(true).then(apply) }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('online', reconnect)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', reconnect)
    }
  }, [])
  return inventory
}
