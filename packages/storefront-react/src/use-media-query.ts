import { useEffect, useState } from 'react'

/**
 * Whether a media query matches, kept in sync with its `change` event. `initial` is what the server and the hydration
 * render use (the browser value arrives after, so the first client render equals the server HTML). `query` empty:
 * always `initial`.
 */
export function useMediaQuery(query: string | undefined, initial = false): boolean {
  const [matches, setMatches] = useState(initial)
  useEffect(() => {
    if (!query || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      setMatches(initial)
      return
    }
    const mq = window.matchMedia(query)
    const sync = () => setMatches(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [query, initial])
  return matches
}
