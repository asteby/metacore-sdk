import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/**
 * `false` on the server and during the hydration render, `true` in the browser once JavaScript runs. Use it to show
 * what only the browser knows (local time, `matchMedia`, storage) without a hydration mismatch: the first client render
 * equals the server HTML, the next one carries the browser value.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
