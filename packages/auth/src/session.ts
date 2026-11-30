import axios from 'axios'
import type { AxiosInstance } from 'axios'

/**
 * Silent session refresh for apps that sign in with a short-lived access token
 * plus a rotating, HttpOnly refresh cookie ("Recuérdame" / persistent sessions,
 * metacore-kernel `auth/session`).
 *
 * What it guarantees:
 *  - ONE refresh in flight per browser: a per-tab single flight, a cross-tab
 *    Web Lock, and a BroadcastChannel that hands the new token to the other
 *    tabs/PWA windows. Rotating refresh tokens make a second concurrent refresh
 *    a (benign) conflict, not a logout.
 *  - Refresh BEFORE the token expires (timer + on visible/online, because timers
 *    freeze while a laptop sleeps or a PWA is backgrounded).
 *  - A transient failure (network, 5xx, in-flight conflict) NEVER ends the
 *    session; only a definitive 401 from the refresh endpoint does.
 *
 * Fail-closed: when the server says the session ended, `onSessionEnded` runs and
 * no token is kept.
 */

export type RefreshResult =
  | { kind: 'ok'; token: string }
  | { kind: 'ended' }
  | { kind: 'retry' }
  | { kind: 'error' }

export interface SessionManagerOptions {
  /** Performs one refresh round trip (see `createCookieRefresher`). */
  refresh: () => Promise<RefreshResult>
  /** Current access token (e.g. from the auth store). */
  getToken: () => string | null | undefined
  /** Persist a new access token (e.g. `auth.setAccessToken`). */
  setToken: (token: string) => void
  /** The server ended the session for good: clear state and go to sign-in. */
  onSessionEnded: () => void
  /** Refresh this long before expiry. Default 60 s. */
  leewaySeconds?: number
  /** Web Lock name, shared by every tab of the origin. */
  lockName?: string
  /** BroadcastChannel name, shared by every tab of the origin. */
  channelName?: string
  /** Retries after an in-flight conflict. Default 3. */
  maxRetries?: number
  /** Test seam. */
  now?: () => number
}

export interface SessionManager {
  /** Refresh now (single flight). Resolves the new token, or null when the session ended or could not be refreshed. */
  refreshNow: () => Promise<string | null>
  /** Refresh only if the token is missing or expires within the leeway. */
  ensureFresh: () => Promise<string | null>
  /** Arm the timer and the visibility/online/channel listeners. Returns a disposer. */
  start: () => () => void
}

/** Decode the `exp` claim (ms epoch) of a JWT without verifying it. */
export function jwtExpiryMs(token: string | null | undefined): number | null {
  if (!token) return null
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const json = typeof atob === 'function' ? atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')) : ''
    const exp = (JSON.parse(json) as { exp?: unknown }).exp
    return typeof exp === 'number' ? exp * 1000 : null
  } catch {
    return null
  }
}

type ChannelMessage = { type: 'token'; token: string } | { type: 'ended' }

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function createSessionManager(opts: SessionManagerOptions): SessionManager {
  const leewayMs = (opts.leewaySeconds ?? 60) * 1000
  const lockName = opts.lockName ?? 'metacore-auth-refresh'
  const channelName = opts.channelName ?? 'metacore-auth'
  const maxRetries = opts.maxRetries ?? 3
  const now = opts.now ?? (() => Date.now())

  let inflight: Promise<string | null> | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let channel: BroadcastChannel | null = null

  const post = (m: ChannelMessage) => {
    try {
      channel?.postMessage(m)
    } catch {
      /* channel closed */
    }
  }

  const isFresh = (token: string | null | undefined) => {
    const exp = jwtExpiryMs(token)
    return !!token && exp !== null && exp - now() > leewayMs
  }

  async function roundTrip(startedWith: string | null | undefined): Promise<string | null> {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      // Another tab may have refreshed while we waited for the lock / retried.
      const current = opts.getToken()
      if (current && current !== startedWith && isFresh(current)) return current

      let res: RefreshResult
      try {
        res = await opts.refresh()
      } catch {
        res = { kind: 'error' }
      }
      switch (res.kind) {
        case 'ok':
          opts.setToken(res.token)
          post({ type: 'token', token: res.token })
          schedule(res.token)
          return res.token
        case 'ended':
          post({ type: 'ended' })
          opts.onSessionEnded()
          return null
        case 'retry':
          // The winner of the race rotated the cookie; give it a moment to
          // broadcast its token, with jitter, then look again.
          await sleep(250 + Math.random() * 500 * (attempt + 1))
          continue
        default:
          return null // transient: keep the session, try again later
      }
    }
    return null
  }

  function refreshNow(): Promise<string | null> {
    if (inflight) return inflight
    const startedWith = opts.getToken()
    const run = async () => {
      const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined
      if (locks?.request) {
        return locks.request(lockName, () => roundTrip(startedWith))
      }
      return roundTrip(startedWith)
    }
    inflight = run().finally(() => {
      inflight = null
    })
    return inflight
  }

  function ensureFresh(): Promise<string | null> {
    const token = opts.getToken()
    if (isFresh(token)) return Promise.resolve(token ?? null)
    return refreshNow()
  }

  function schedule(token: string | null | undefined) {
    if (timer) clearTimeout(timer)
    timer = null
    const exp = jwtExpiryMs(token)
    if (exp === null) return
    // setTimeout caps at ~24.8 days; tokens are minutes long, but stay safe.
    const delay = Math.min(Math.max(exp - now() - leewayMs, 5_000), 2_000_000_000)
    timer = setTimeout(() => void refreshNow(), delay)
  }

  function start(): () => void {
    schedule(opts.getToken())
    const onWake = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      void ensureFresh()
    }
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onWake)
    if (typeof window !== 'undefined') window.addEventListener('online', onWake)
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(channelName)
      channel.onmessage = (ev: MessageEvent<ChannelMessage>) => {
        const m = ev.data
        if (m?.type === 'token' && typeof m.token === 'string') {
          opts.setToken(m.token)
          schedule(m.token)
        } else if (m?.type === 'ended') {
          opts.onSessionEnded()
        }
      }
    }
    // First paint after a long absence (installed PWA, restored tab): refresh now if stale.
    onWake()
    return () => {
      if (timer) clearTimeout(timer)
      timer = null
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onWake)
      if (typeof window !== 'undefined') window.removeEventListener('online', onWake)
      channel?.close()
      channel = null
    }
  }

  return { refreshNow, ensureFresh, start }
}

export interface CookieRefresherOptions {
  /** Base URL of the API, e.g. `/api`. */
  baseURL: string
  /** Refresh path. Default `/auth/refresh`. */
  path?: string
  /**
   * Legacy bearer to send while the browser has no refresh cookie yet (the
   * one-time in-place upgrade of a pre-sessions login). Omit once upgraded.
   */
  getLegacyBearer?: () => string | null | undefined
  /** Pull the access token out of the response body. Default: `data.data.token`. */
  pickToken?: (body: unknown) => string | undefined
  /** A bare axios instance (no interceptors), to avoid refresh loops. */
  client?: AxiosInstance
}

const defaultPick = (body: unknown): string | undefined => {
  const t = (body as { data?: { token?: unknown } } | null)?.data?.token
  return typeof t === 'string' && t ? t : undefined
}

/**
 * Refresher for the kernel cookie flow: POST `{baseURL}/auth/refresh` with
 * credentials. 200 → ok, 401 → ended (the only definitive answer), 409 → retry
 * (another tab rotated first), anything else → transient error.
 */
export function createCookieRefresher(o: CookieRefresherOptions): () => Promise<RefreshResult> {
  const http = o.client ?? axios.create()
  const url = o.baseURL.replace(/\/$/, '') + (o.path ?? '/auth/refresh')
  const pick = o.pickToken ?? defaultPick
  return async () => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      const legacy = o.getLegacyBearer?.()
      if (legacy) headers.Authorization = `Bearer ${legacy}`
      const res = await http.post(url, {}, { withCredentials: true, headers, validateStatus: () => true })
      if (res.status === 200) {
        const token = pick(res.data)
        return token ? { kind: 'ok', token } : { kind: 'error' }
      }
      if (res.status === 401) return { kind: 'ended' }
      if (res.status === 409) return { kind: 'retry' }
      return { kind: 'error' }
    } catch {
      return { kind: 'error' }
    }
  }
}
