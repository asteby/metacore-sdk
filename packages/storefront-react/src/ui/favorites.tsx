import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cx, fillMessage, shopMessages, type ShopMessages } from './messages'

/**
 * Where the favorites of the visitor live. The SDK ships one that needs nothing (`localStorageFavorites`); a store with
 * a backend (customer account, OPS endpoint) writes its own with `createFavoritesAdapter` and the UI does not change.
 */
export type FavoritesAdapter = {
  list: () => Promise<readonly string[]> | readonly string[]
  add: (id: string) => Promise<void> | void
  remove: (id: string) => Promise<void> | void
  /** Calls back when the list changed somewhere else (another tab). Returns the unsubscribe. */
  subscribe?: (onChange: () => void) => () => void
}

/** Identity helper with the type, so a custom adapter is checked where it is written. */
export function createFavoritesAdapter(adapter: FavoritesAdapter): FavoritesAdapter {
  return adapter
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Favorites in `localStorage` (a JSON array of ids), synchronized across tabs. Never throws: with storage blocked (private
 * mode, quota) it keeps them in memory for the session. Server: an empty list.
 */
export function localStorageFavorites(key = 'sf:favorites', storage?: StorageLike): FavoritesAdapter {
  let memory: string[] = []
  const store = (): StorageLike | null => {
    if (storage) return storage
    try {
      return typeof window === 'undefined' ? null : window.localStorage
    } catch {
      return null
    }
  }
  const read = (): string[] => {
    try {
      const raw = store()?.getItem(key)
      const parsed: unknown = raw ? JSON.parse(raw) : memory
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
    } catch {
      return memory
    }
  }
  const write = (ids: string[]) => {
    memory = ids
    try {
      store()?.setItem(key, JSON.stringify(ids))
    } catch {
      /* blocked or full: memory keeps it for the session */
    }
  }
  return {
    list: read,
    add: (id) => write([...new Set([...read(), id])]),
    remove: (id) => write(read().filter((x) => x !== id)),
    subscribe: (onChange) => {
      if (typeof window === 'undefined') return () => {}
      const h = (e: StorageEvent) => {
        if (e.key === null || e.key === key) onChange()
      }
      window.addEventListener('storage', h)
      return () => window.removeEventListener('storage', h)
    },
  }
}

export type UseFavorites = {
  /** Ids saved, in the order they were added. Empty until `ready` (the server render and the hydration agree). */
  ids: readonly string[]
  /** The adapter answered at least once. */
  ready: boolean
  has: (id: string) => boolean
  /** Flips one id optimistically; resolves with the new state. On failure it goes back and `error` is set. */
  toggle: (id: string) => Promise<boolean>
  /** Last failure of the adapter (`null` after the next success). */
  error: unknown
}

/**
 * Favorites with an adapter. Optimistic (the heart answers at once, the adapter confirms), reverts on failure and follows
 * changes from other tabs. `ids` is empty on the server and in the first client render, then fills in: no hydration mismatch.
 */
export function useFavorites(adapter: FavoritesAdapter): UseFavorites {
  const [ids, setIds] = useState<readonly string[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const idsRef = useRef(ids)
  idsRef.current = ids
  const adapterRef = useRef(adapter)
  adapterRef.current = adapter

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const next = await adapter.list()
        if (alive) {
          setIds([...next])
          setReady(true)
        }
      } catch (e) {
        if (alive) {
          setError(e)
          setReady(true)
        }
      }
    }
    void load()
    const off = adapter.subscribe?.(() => void load())
    return () => {
      alive = false
      off?.()
    }
  }, [adapter])

  const toggle = useCallback(async (id: string) => {
    const before = idsRef.current
    const on = !before.includes(id)
    const next = on ? [...before, id] : before.filter((x) => x !== id)
    idsRef.current = next
    setIds(next)
    try {
      await (on ? adapterRef.current.add(id) : adapterRef.current.remove(id))
      setError(null)
      return on
    } catch (e) {
      idsRef.current = before
      setIds(before)
      setError(e)
      return !on
    }
  }, [])

  const set = useMemo(() => new Set(ids), [ids])
  return { ids, ready, has: (id) => set.has(id), toggle, error }
}

export type FavoriteButtonClassNames = Partial<Record<'root' | 'icon', string>>

export type FavoriteButtonProps = {
  pressed: boolean
  /** Called with the NEXT state. */
  onToggle: (next: boolean) => void
  /** Name of the product: the button reads "Guardar {name} en favoritos". */
  name?: string
  /** Replaces the heart. Decorative (the button has its own name). */
  icon?: ReactNode
  disabled?: boolean
  locale?: string | null
  messages?: Partial<ShopMessages>
  className?: string
  classNames?: FavoriteButtonClassNames
}

function Heart() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false">
      <path d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.9 3.6 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.4 0 5.4 3.4 4.2 6.7-1.7 4.7-9.2 9.3-9.2 9.3Z" />
    </svg>
  )
}

/**
 * Favorite toggle: a real `<button aria-pressed>` with a fixed accessible name ("Guardar X en favoritos"; the state is
 * announced by `aria-pressed`, the name does not flip). 44 px hit area; the filled heart is `[aria-pressed="true"]` in CSS.
 */
export function FavoriteButton({ pressed, onToggle, name, icon, disabled, locale, messages, className, classNames = {} }: FavoriteButtonProps) {
  const m = shopMessages(locale, messages)
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={name ? fillMessage(m['favorite.addNamed'], { name }) : m['favorite.add']}
      disabled={disabled}
      data-sf-favorite=""
      className={cx(className, classNames.root)}
      onClick={() => onToggle(!pressed)}
    >
      <span aria-hidden="true" data-sf-favorite-icon="" className={classNames.icon}>
        {icon ?? <Heart />}
      </span>
    </button>
  )
}
