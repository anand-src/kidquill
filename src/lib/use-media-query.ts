import { useMemo, useSyncExternalStore } from 'react'

export function useMediaQuery(query: string) {
  const media = useMemo(() => {
    const list = window.matchMedia(query)
    return {
      matches: () => list.matches,
      subscribe(notify: () => void) {
        list.addEventListener('change', notify)
        return () => list.removeEventListener('change', notify)
      },
    }
  }, [query])
  return useSyncExternalStore(media.subscribe, media.matches)
}
