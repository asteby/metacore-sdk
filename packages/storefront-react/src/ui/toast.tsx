import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cx, shopMessages, type ShopMessages } from './messages'

export type ToastTone = 'neutral' | 'success' | 'error'

export type ToastOptions = {
  /** Same id replaces the toast in place (e.g. "cart-added" for repeated adds) instead of stacking. */
  id?: string
  message: ReactNode
  /** The reversible action ("Undo"). Runs once, then the toast closes. */
  action?: { label?: string; onAction: () => void }
  /** Milliseconds on screen; `0` stays until dismissed. Default: the provider's (6000). Pauses under the pointer and with focus inside. */
  duration?: number
  tone?: ToastTone
}

type ToastItem = ToastOptions & { id: string }

export type ToastApi = {
  /** Shows a toast; returns its id. */
  toast: (options: ToastOptions) => string
  /** Closes one toast (or all with no id). */
  dismiss: (id?: string) => void
}

const NOOP: ToastApi = { toast: () => '', dismiss: () => {} }
const ToastContext = createContext<ToastApi>(NOOP)

/** `{ toast, dismiss }`. Outside a `<ToastProvider>` both do nothing (a story or a test never crashes). */
export function useToast(): ToastApi {
  return useContext(ToastContext)
}

export type ToastClassNames = Partial<Record<'viewport' | 'toast' | 'message' | 'action' | 'close', string>>

export type ToastProviderProps = {
  children?: ReactNode
  /** Toasts on screen at once; the oldest leaves first. Default 3. */
  max?: number
  /** Default duration in ms. Default 6000. */
  duration?: number
  locale?: string | null
  messages?: Partial<ShopMessages>
  className?: string
  classNames?: ToastClassNames
}

let counter = 0

/**
 * Toasts with an "Undo" action. The viewport is a labelled region that exists from the server render (a live region has
 * to be there BEFORE it speaks), every toast is a polite `status` that never steals focus, the timer pauses under the
 * pointer and while focus is inside it (WCAG 2.2.1), and motion respects `prefers-reduced-motion`. Position:
 * `--sf-toast-offset` (default 1.5rem) above the bottom edge; with `BottomNav` it sits above the bar on phones.
 */
export function ToastProvider({ children, max = 3, duration = 6000, locale, messages, className, classNames = {} }: ToastProviderProps) {
  const [items, setItems] = useState<ToastItem[]>([])
  const m = shopMessages(locale, messages)

  const dismiss = useCallback((id?: string) => setItems((list) => (id === undefined ? [] : list.filter((t) => t.id !== id))), [])
  const toast = useCallback(
    (options: ToastOptions) => {
      const id = options.id ?? `sf-toast-${++counter}`
      setItems((list) => {
        const next: ToastItem = { duration, ...options, id }
        const at = list.findIndex((t) => t.id === id)
        const merged = at >= 0 ? list.map((t, i) => (i === at ? next : t)) : [...list, next]
        return merged.slice(-Math.max(1, max))
      })
      return id
    },
    [duration, max],
  )
  const api = useMemo<ToastApi>(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div role="region" aria-label={m['toast.region']} data-sf-toast-viewport="" className={cx(className, classNames.viewport)}>
        {items.map((t) => (
          <ToastView key={t.id} item={t} dismissLabel={m['toast.dismiss']} undoLabel={m['toast.undo']} onClose={() => dismiss(t.id)} classNames={classNames} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastView({ item, onClose, dismissLabel, undoLabel, classNames }: { item: ToastItem; onClose: () => void; dismissLabel: string; undoLabel: string; classNames: ToastClassNames }) {
  const [paused, setPaused] = useState({ hover: false, focus: false })
  const stopped = paused.hover || paused.focus
  const left = useRef(item.duration ?? 0)
  const startedAt = useRef(0)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // Replacing a toast (same id) restarts its clock.
  const key = `${item.duration}|${typeof item.message === 'string' ? item.message : ''}`
  useEffect(() => {
    left.current = item.duration ?? 0
  }, [key, item.duration])

  useEffect(() => {
    if (!left.current || stopped) return
    startedAt.current = Date.now()
    const timer = setTimeout(() => closeRef.current(), left.current)
    return () => {
      clearTimeout(timer)
      left.current = Math.max(0, left.current - (Date.now() - startedAt.current))
    }
  }, [stopped, key])

  return (
    <div
      role="status"
      data-sf-toast=""
      data-tone={item.tone ?? 'neutral'}
      className={classNames.toast}
      onMouseEnter={() => setPaused((p) => ({ ...p, hover: true }))}
      onMouseLeave={() => setPaused((p) => ({ ...p, hover: false }))}
      onFocus={() => setPaused((p) => ({ ...p, focus: true }))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused((p) => ({ ...p, focus: false }))
      }}
    >
      <span data-sf-toast-message="" className={classNames.message}>
        {item.message}
      </span>
      {item.action ? (
        <button
          type="button"
          data-sf-toast-action=""
          className={classNames.action}
          onClick={() => {
            item.action!.onAction()
            onClose()
          }}
        >
          {item.action.label ?? undoLabel}
        </button>
      ) : null}
      <button type="button" aria-label={dismissLabel} data-sf-toast-close="" className={classNames.close} onClick={onClose}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  )
}
