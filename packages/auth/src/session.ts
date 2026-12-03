import axios from 'axios'
import { unwrapEnvelope } from '@asteby/metacore-lib/envelope'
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
  | { kind: 'error'; status?: number; code?: string }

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
  /** Arm the timer and the visibility/online/channel listeners. Returns a disposer (same as `stop`). */
  start: () => () => void
  /**
   * Disarm everything and refuse to refresh until `start()` is called again.
   * Idempotent. Call it BEFORE signing out so a pending timer, a wake-up event
   * or an in-flight refresh can never re-authenticate a signed-out user.
   */
  stop: () => void
}

/** True when a JWT carries a persistent-session id (`sid`). */
export function tokenHasSession(token: string | null | undefined): boolean {
  const part = token?.split('.')[1]
  if (!part) return false
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='))) as { sid?: unknown }
    return typeof claims.sid === 'string' && claims.sid !== ''
  } catch {
    return false
  }
}

/**
 * Headers (or send `session: true` in the login body) that ask the server for a
 * persistent session. Only clients that can refresh silently may send them: any
 * other client keeps the long-lived token it always had.
 */
export const SESSION_REQUEST_HEADERS = { 'X-Metacore-Session': '1' } as const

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

/** Server codes that mean "this client is misconfigured", not "the session is over". */
const CONFIG_ERROR_CODES = ['bad_origin', 'bad_request']

type ChannelMessage = { type: 'token'; token: string } | { type: 'ended' }

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function createSessionManager(opts: SessionManagerOptions): SessionManager {
  const leewayMs = (opts.leewaySeconds ?? 60) * 1000
  const lockName = opts.lockName ?? 'metacore-auth-refresh'
  const channelName = opts.channelName ?? 'metacore-auth'
  const maxRetries = opts.maxRetries ?? 3
  const now = opts.now ?? (() => Date.now())

  let stopped = false
  // Bumped on every stop() and start(): a refresh that began under an older
  // generation (a previous user's session) can never write its answer.
  let generation = 0
  let inflightGen = -1
  let failures = 0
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

  async function roundTrip(startedWith: string | null | undefined, gen: number): Promise<string | null> {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      // Another tab may have refreshed while we waited for the lock / retried.
      const current = opts.getToken()
      if (current && current !== startedWith && isFresh(current)) return current

      if (stopped || gen !== generation) return null
      let res: RefreshResult
      try {
        res = await opts.refresh()
      } catch {
        res = { kind: 'error' }
      }
      // Signed out while the request was in flight: drop the answer.
      if (stopped || gen !== generation) return null
      switch (res.kind) {
        case 'ok':
          failures = 0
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
        default: {
          // A 4xx other than a rotation conflict (409) or rate limit (429) while
          // the access token is ALREADY expired cannot be retried into health
          // (bad origin, forbidden, gone): end the session instead of leaving a
          // broken app. Network errors and 5xx stay transient.
          // Configuration errors (wrong origin, missing header) are NOT the user's
          // credentials failing: they must never sign anyone out.
          const status = res.kind === 'error' ? res.status : undefined
          const code = res.kind === 'error' ? res.code : undefined
          const expired = (jwtExpiryMs(opts.getToken()) ?? 0) <= now()
          const configError = code !== undefined && CONFIG_ERROR_CODES.includes(code)
          if (status !== undefined && status >= 400 && status < 500 && status !== 409 && status !== 429 && expired && !configError) {
            post({ type: 'ended' })
            opts.onSessionEnded()
            return null
          }
          // Transient: keep the session and retry later with backoff (30 s,
          // 60 s ... capped at 5 min) instead of waiting for the next wake-up.
          // A configuration answer (e.g. the server has persistent sessions switched
          // off: 400 bad_request) will not heal by retrying: stop pestering it.
          if (!configError && status !== 400) {
            failures++
            scheduleRetry()
          }
          return null
        }
      }
    }
    return null
  }

  function refreshNow(): Promise<string | null> {
    // No local session (signed out, or never signed in): nothing to refresh.
    // A refresh cookie alone must never sign anyone back in.
    if (stopped || !opts.getToken()) return Promise.resolve(null)
    if (inflight && inflightGen === generation) return inflight
    const startedWith = opts.getToken()
    const gen = generation
    const run = async () => {
      const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined
      if (locks?.request) {
        return locks.request(lockName, () => roundTrip(startedWith, gen))
      }
      return roundTrip(startedWith, gen)
    }
    const p: Promise<string | null> = run().finally(() => {
      if (inflight === p) inflight = null
    })
    inflight = p
    inflightGen = gen
    return p
  }

  function ensureFresh(): Promise<string | null> {
    const token = opts.getToken()
    if (stopped || !token) return Promise.resolve(null)
    if (isFresh(token)) return Promise.resolve(token)
    return refreshNow()
  }

  function scheduleRetry() {
    if (stopped) return
    if (timer) clearTimeout(timer)
    // First retry IMMEDIATE (a lost response must be retried well inside the
    // server's grace window), then 30 s, 60 s ... capped at 5 min.
    const delay = failures <= 1 ? 0 : Math.min(30_000 * 2 ** (failures - 2), 300_000)
    timer = setTimeout(() => void refreshNow(), delay)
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

  let offWake: (() => void) | null = null

  function stop() {
    stopped = true
    generation++
    if (timer) clearTimeout(timer)
    timer = null
    offWake?.()
    offWake = null
    channel?.close()
    channel = null
  }

  function start(): () => void {
    stop() // idempotent restart: never stack listeners
    stopped = false
    generation++
    failures = 0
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
    offWake = () => {
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onWake)
      if (typeof window !== 'undefined') window.removeEventListener('online', onWake)
    }
    onWake()
    return stop
  }

  return { refreshNow, ensureFresh, start, stop }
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
  /**
   * Hard timeout of the refresh request in ms (default 8 000). The refresh runs
   * inside a cross-tab Web Lock: a hung request must not hold every tab hostage.
   * Keep it BELOW the server's reuse-grace window (60 s by default): a response
   * lost in flight must be retried while the retry is still a retry.
   */
  timeoutMs?: number
}

const defaultPick = (body: unknown): string | undefined => {
  let t: unknown
  try {
    t = (unwrapEnvelope<{ token?: unknown } | null>(body) ?? {}).token
  } catch {
    return undefined
  }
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
      // X-Requested-With is a non-simple header: it forces a CORS preflight for any
      // cross-site caller, which the server uses as CSRF protection for the cookie.
      const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
      // The legacy bearer is only for the one-time upgrade of a pre-sessions token:
      // a token that already carries a session must refresh through its cookie.
      const legacy = o.getLegacyBearer?.()
      if (legacy && !tokenHasSession(legacy)) headers.Authorization = `Bearer ${legacy}`
      const res = await http.post(url, {}, {
        withCredentials: true,
        headers,
        validateStatus: () => true,
        timeout: o.timeoutMs ?? 8_000,
      })
      if (res.status === 200) {
        const token = pick(res.data)
        return token ? { kind: 'ok', token } : { kind: 'error' }
      }
      if (res.status === 401) return { kind: 'ended' }
      if (res.status === 409) return { kind: 'retry' }
      const code = (res.data as { code?: unknown } | null)?.code
      return { kind: 'error', status: res.status, code: typeof code === 'string' ? code : undefined }
    } catch {
      return { kind: 'error' }
    }
  }
}
