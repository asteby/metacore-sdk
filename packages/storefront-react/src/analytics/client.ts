import {
  classifyTraffic,
  normalizePath,
  sanitizeProps,
  type AnalyticsContext,
  type ConsentLevel,
  type EventName,
  type EventProps,
} from '@asteby/storefront/analytics'
import { captureUtm, type UtmSnapshot } from '@asteby/storefront/merchant'
import { startAutocapture, type Autocapture } from './autocapture.js'
import { effectiveConsent, readPrivacySignals, readVisitorId, VISITOR_COOKIE, writeVisitorId } from './consent.js'
import { createTransport, uid, type Transport, type TransportOptions } from './transport.js'

export type AnalyticsPage = { route: string; path: string; status?: number }

export type AnalyticsOptions = {
  /** Same-origin collection endpoint. */
  endpoint: string
  store: string
  market: string
  locale?: string
  /** What the store allows (default `essential`). DNT/GPC can only lower it. */
  consent?: ConsentLevel
  /** Honor Do Not Track / Global Privacy Control (default true). */
  respectSignals?: boolean
  /** Also receives every event that is sent, e.g. `useDestinationAnalytics().track` for GTM/GA4: one `track`, two sinks. */
  sink?: (name: EventName, props: Record<string, string | number | boolean>) => void
  /** Own host, to tell internal navigation from a referral (default `location.hostname`). */
  ownHost?: string
  /** Autocapture of clicks, sections and page leave (default true). */
  autocapture?: boolean
  /** `[sm, md]` viewport widths (px) that split `sm | md | lg`. */
  breakpoints?: readonly [number, number]
  /** Name of the visitor cookie (`full` consent only). */
  visitorCookie?: string
  flush?: Pick<TransportOptions, 'flushMs' | 'maxEvents' | 'retries' | 'maxQueue'>
}

export type Analytics = {
  /** Initialize now (the provider calls it from an idle callback). Safe to call twice. */
  start(): void
  track<N extends EventName>(name: N, props?: EventProps<N>): void
  /** The page changed (first render or navigation): emits `page.view` (and `session.start` on a new session). */
  page(page: AnalyticsPage): void
  setConsent(level: ConsentLevel): void
  /** The level in force after DNT/GPC. */
  consent(): ConsentLevel
  flush(): void
  stop(): void
}

type Session = { sid: string; seq: number; started: boolean; ref_host?: string; ref_class?: string; ai_source?: string; landing_route?: string }
const SESSION_KEY = 'sf_s'
const PENDING_MAX = 50

const memory = new Map<string, string>()
/** Storage that keeps nothing: the UTM of a visit never reaches `localStorage` below `full` consent. */
const NO_STORAGE = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const sessionStore = () => { try { return window.sessionStorage } catch { return NO_STORAGE } }
const store = {
  get(): Session | null {
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY) ?? memory.get(SESSION_KEY)
      return raw ? (JSON.parse(raw) as Session) : null
    } catch {
      const raw = memory.get(SESSION_KEY)
      return raw ? (JSON.parse(raw) as Session) : null
    }
  },
  set(s: Session) {
    const raw = JSON.stringify(s)
    try { window.sessionStorage.setItem(SESSION_KEY, raw) } catch { memory.set(SESSION_KEY, raw) }
  },
}

/**
 * The analytics runtime, framework-free: session in `sessionStorage` (dies with the tab, never a cookie), batching transport,
 * consent. A page without consent (or with DNT/GPC) sends nothing and stores nothing. `<AnalyticsProvider>` is a thin wrapper.
 */
export function createAnalytics(o: AnalyticsOptions): Analytics {
  let level: ConsentLevel = o.consent ?? 'essential'
  let ready = false
  let wanted = false
  let latest: AnalyticsPage | null = null
  let stopped = false
  let session: Session | null = null
  let utm: UtmSnapshot | null = null
  let current: AnalyticsPage | null = null
  let pending: Array<() => void> = []
  let auto: Autocapture | null = null
  const cookie = o.visitorCookie ?? VISITOR_COOKIE
  const level$ = () => effectiveConsent(level, readPrivacySignals(), o.respectSignals ?? true)

  const context = (): AnalyticsContext | null => {
    const consent = level$()
    if (consent === 'none' || !session) return null
    const [sm, md] = o.breakpoints ?? [640, 1024]
    const w = window.innerWidth
    const signals = readPrivacySignals()
    return {
      store: o.store,
      market: o.market,
      locale: o.locale,
      sid: session.sid,
      vid: consent === 'full' ? (readVisitorId(cookie) ?? undefined) : undefined,
      consent,
      ref_host: session.ref_host,
      ref_class: session.ref_class as AnalyticsContext['ref_class'],
      utm: utm ?? undefined,
      landing_route: session.landing_route,
      viewport: w < sm ? 'sm' : w < md ? 'md' : 'lg',
      dnt: signals.dnt || signals.gpc,
    }
  }

  const transport: Transport = createTransport({ endpoint: o.endpoint, context, ...o.flush })

  const emit = <N extends EventName>(name: N, props?: EventProps<N>) => {
    if (level$() === 'none') return
    if (!ready || !session) {
      if (pending.length < PENDING_MAX) pending.push(() => emit(name, props))
      return
    }
    const clean = sanitizeProps(name, props as Record<string, unknown> | undefined)
    if (!clean) return
    store.set({ ...session, seq: ++session.seq })
    transport.push({ id: uid(), name, at: Date.now(), seq: session.seq, route: current?.route, path: current ? normalizePath(current.path) : undefined, props: clean as EventProps<N> })
    o.sink?.(name, clean)
  }

  const syncVisitor = () => {
    // The persistent id exists only with `full` consent; any lower level erases it.
    if (level$() === 'full') {
      if (!readVisitorId(cookie)) writeVisitorId(uid(), cookie)
    } else if (readVisitorId(cookie)) writeVisitorId(null, cookie)
  }

  const start = () => {
    wanted = true
    if (ready || stopped || typeof window === 'undefined' || level$() === 'none') return
    // Essential mode keeps the UTM of this visit in sessionStorage only; `full` uses the shared 30-day snapshot.
    utm = captureUtm({ store: o.store, market: o.market, storage: level$() === 'full' ? undefined : sessionStore() })
    session = store.get()
    if (!session) {
      const t = classifyTraffic({ referrer: document.referrer, utm, ownHost: o.ownHost ?? location.hostname })
      session = { sid: uid(), seq: 0, started: false, ref_host: t.ref_host ?? undefined, ref_class: t.channel, ai_source: t.ai_source ?? undefined }
      store.set(session)
    }
    ready = true
    syncVisitor()
    if (o.autocapture !== false) auto = startAutocapture({ emit, onHide: () => transport.flush() })
    const queued = pending
    pending = []
    for (const run of queued) run()
    if (latest && !current) page(latest)
  }

  const page = (next: AnalyticsPage) => {
    latest = next
    if (level$() === 'none') return
    if (!ready || !session) {
      if (pending.length < PENDING_MAX) pending.push(() => page(next))
      return
    }
    if (current && current.route === next.route && current.path === next.path) return
    const first = !current
    if (current) auto?.leave()
    current = next
    if (!session.landing_route) session.landing_route = next.route
    if (!session.started) {
      session.started = true
      emit('session.start', { landing_route: session.landing_route, ref_class: session.ref_class, ref_host: session.ref_host, ai_source: session.ai_source })
    }
    emit('page.view', { route: next.route, status: next.status ?? 200, nav: first ? 'hard' : 'spa' })
    auto?.rescan()
  }

  return {
    start,
    track: emit,
    page,
    setConsent(next) {
      level = next
      if (level$() === 'none') {
        transport.clear()
        pending = []
      }
      if (ready) syncVisitor()
      else if (wanted) start()
    },
    consent: level$,
    flush: transport.flush,
    stop() {
      stopped = true
      auto?.stop()
      transport.flush()
    },
  }
}
