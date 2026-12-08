import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ConsentLevel, EventName, EventProps } from '@asteby/storefront/analytics'
import { createAnalytics, type Analytics, type AnalyticsOptions, type AnalyticsPage } from './client.js'

export type AnalyticsProviderProps = Omit<AnalyticsOptions, 'endpoint'> & {
  /** Same-origin collection URL (default `/_a`). */
  endpoint?: string
  /** Where the shopper is: `{ route, path, status? }` from the router (route id and path TEMPLATE, never the concrete URL). Each change emits `page.view`. */
  page?: AnalyticsPage | null
  children?: ReactNode
}

export type TrackFn = <N extends EventName>(name: N, props?: EventProps<N>) => void
type Api = { track: TrackFn; consent: ConsentLevel; setConsent: (level: ConsentLevel) => void }

const noop: Api = { track: () => {}, consent: 'none', setConsent: () => {} }
const Ctx = createContext<Api>(noop)

/** Run `fn` when the browser is idle; nothing here may delay hydration or LCP. */
function whenIdle(fn: () => void): () => void {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void }
  if (w.requestIdleCallback) {
    const h = w.requestIdleCallback(fn, { timeout: 2000 })
    return () => w.cancelIdleCallback?.(h)
  }
  const h = setTimeout(fn, 2000)
  return () => clearTimeout(h)
}

/**
 * First-party analytics for the store. Mount it once in the root, outside the checkout chrome (checkout events are emitted
 * by the server). It renders nothing, starts from an idle callback, sends batches by `sendBeacon` and, without consent or
 * with DNT/GPC on, sends nothing and stores nothing. SSR-safe: on the server it only provides the context.
 */
export function AnalyticsProvider({ page, children, endpoint = '/_a', consent: consentProp = 'essential', ...options }: AnalyticsProviderProps) {
  const [consent, setLevel] = useState<ConsentLevel>(consentProp)
  const [client, setClient] = useState<Analytics | null>(null)
  const opts = useRef(options)
  opts.current = options

  // The client is created once per store/market/endpoint; the other options are read when it is created.
  const { store, market } = options
  useEffect(() => {
    const a = createAnalytics({ ...opts.current, endpoint, consent: consentProp })
    setClient(a)
    const cancel = whenIdle(() => a.start())
    return () => {
      cancel()
      a.stop()
      setClient(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- consent changes go through `setConsent`, not a new client
  }, [endpoint, store, market])

  useEffect(() => setLevel(consentProp), [consentProp])
  useEffect(() => client?.setConsent(consent), [client, consent])
  const route = page?.route
  const path = page?.path
  const status = page?.status
  useEffect(() => {
    if (client && route !== undefined && path !== undefined) client.page({ route, path, status })
  }, [client, route, path, status])

  const track = useCallback<TrackFn>((name, props) => client?.track(name, props), [client])
  const api = useMemo<Api>(() => ({ track, consent, setConsent: setLevel }), [track, consent])
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

/** `track('cart.add', { handle, qty, ... })`: a no-op without a provider, on the server or without consent. */
export function useTrack(): TrackFn {
  return useContext(Ctx).track
}

/** The store's consent level and its setter: the store draws the banner, this only records the answer. */
export function useAnalyticsConsent(): { consent: ConsentLevel; setConsent: (level: ConsentLevel) => void } {
  const { consent, setConsent } = useContext(Ctx)
  return { consent, setConsent }
}
