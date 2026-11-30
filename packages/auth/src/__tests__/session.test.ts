import { describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { createApiClient } from '../api-client'
import { createSessionManager, jwtExpiryMs } from '../session'
import type { RefreshResult } from '../session'

function jwt(expSec: number) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b64({ alg: 'HS256' })}.${b64({ exp: expSec })}.sig`
}
const inMinutes = (m: number) => Math.floor(Date.now() / 1000) + m * 60

function harness(refresh: () => Promise<RefreshResult>, initial: string) {
  let token = initial
  const ended = vi.fn()
  const mgr = createSessionManager({
    refresh,
    getToken: () => token,
    setToken: (t) => {
      token = t
    },
    onSessionEnded: ended,
    maxRetries: 2,
  })
  return { mgr, ended, token: () => token }
}

describe('jwtExpiryMs', () => {
  it('reads exp and tolerates garbage', () => {
    expect(jwtExpiryMs(jwt(1000))).toBe(1_000_000)
    expect(jwtExpiryMs('nope')).toBeNull()
    expect(jwtExpiryMs('')).toBeNull()
  })
})

describe('createSessionManager', () => {
  it('runs ONE refresh for concurrent callers (single flight)', async () => {
    const fresh = jwt(inMinutes(15))
    const refresh = vi.fn(async (): Promise<RefreshResult> => ({ kind: 'ok', token: fresh }))
    const h = harness(refresh, jwt(inMinutes(-1)))
    const results = await Promise.all([h.mgr.refreshNow(), h.mgr.refreshNow(), h.mgr.refreshNow()])
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(results).toEqual([fresh, fresh, fresh])
    expect(h.token()).toBe(fresh)
  })

  it('a definitive 401 ends the session; a transient error does not', async () => {
    const h1 = harness(async () => ({ kind: 'ended' }), jwt(inMinutes(-1)))
    expect(await h1.mgr.refreshNow()).toBeNull()
    expect(h1.ended).toHaveBeenCalledTimes(1)

    const h2 = harness(async () => ({ kind: 'error' }), jwt(inMinutes(-1)))
    expect(await h2.mgr.refreshNow()).toBeNull()
    expect(h2.ended).not.toHaveBeenCalled()

    const h3 = harness(async () => {
      throw new Error('network')
    }, jwt(inMinutes(-1)))
    expect(await h3.mgr.refreshNow()).toBeNull()
    expect(h3.ended).not.toHaveBeenCalled()
  })

  it('an in-flight conflict retries, then succeeds without ending the session', async () => {
    const fresh = jwt(inMinutes(15))
    const seq: RefreshResult[] = [{ kind: 'retry' }, { kind: 'ok', token: fresh }]
    const h = harness(async () => seq.shift() ?? { kind: 'error' }, jwt(inMinutes(-1)))
    expect(await h.mgr.refreshNow()).toBe(fresh)
    expect(h.ended).not.toHaveBeenCalled()
  })

  it('ensureFresh skips the network while the token is comfortably valid', async () => {
    const refresh = vi.fn(async (): Promise<RefreshResult> => ({ kind: 'error' }))
    const valid = jwt(inMinutes(15))
    const h = harness(refresh, valid)
    expect(await h.mgr.ensureFresh()).toBe(valid)
    expect(refresh).not.toHaveBeenCalled()
  })
})

describe('createApiClient — refresh on 401', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})

  function adapterFor(seen: string[]): AxiosAdapter {
    return async (config: InternalAxiosRequestConfig) => {
      const auth = String(config.headers.get?.('Authorization') ?? '')
      seen.push(auth)
      const ok = auth === 'Bearer fresh'
      const response = {
        data: ok ? { ok: true } : { error: 'nope' },
        status: ok ? 200 : 401,
        statusText: '',
        headers: new AxiosHeaders({ 'content-type': 'application/json' }),
        config,
        request: {},
      }
      if (ok) return response
      throw new AxiosError('401', 'ERR_BAD_REQUEST', config, {}, response)
    }
  }

  it('replays the request ONCE with the refreshed token and does not log out', async () => {
    const seen: string[] = []
    const onUnauthorized = vi.fn()
    const refreshToken = vi.fn(async () => 'fresh')
    const api = createApiClient({
      baseURL: '/api',
      getToken: () => 'stale',
      onUnauthorized,
      refreshToken,
      axiosConfig: { adapter: adapterFor(seen) },
    })
    const res = await api.get('/things')
    expect(res.data).toEqual({ ok: true })
    expect(seen).toEqual(['Bearer stale', 'Bearer fresh'])
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('falls through to onUnauthorized when the refresh yields no token, and never loops', async () => {
    const seen: string[] = []
    const onUnauthorized = vi.fn()
    const refreshToken = vi.fn(async () => null)
    const api = createApiClient({
      baseURL: '/api',
      getToken: () => 'stale',
      onUnauthorized,
      refreshToken,
      axiosConfig: { adapter: adapterFor(seen) },
    })
    await expect(api.get('/things')).rejects.toBeTruthy()
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('a replay that 401s again is not refreshed twice', async () => {
    const seen: string[] = []
    const refreshToken = vi.fn(async () => 'still-bad')
    const onUnauthorized = vi.fn()
    const api = createApiClient({
      baseURL: '/api',
      getToken: () => 'stale',
      onUnauthorized,
      refreshToken,
      axiosConfig: { adapter: adapterFor(seen) },
    })
    await expect(api.get('/things')).rejects.toBeTruthy()
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('requests that never carried a bearer are not refreshed', async () => {
    const refreshToken = vi.fn(async () => 'fresh')
    const api = createApiClient({ baseURL: '/api', refreshToken, axiosConfig: { adapter: adapterFor([]) } })
    await expect(api.get('/public')).rejects.toBeTruthy()
    expect(refreshToken).not.toHaveBeenCalled()
  })
})

describe('session manager: stop, backoff and timeout', () => {
  it('stop() makes refresh and ensureFresh inert (no re-auth after sign-out)', async () => {
    const refresh = vi.fn(async (): Promise<RefreshResult> => ({ kind: 'ok', token: jwt(inMinutes(15)) }))
    const h = harness(refresh, jwt(inMinutes(-1)))
    h.mgr.stop()
    h.mgr.stop() // idempotent
    expect(await h.mgr.refreshNow()).toBeNull()
    expect(await h.mgr.ensureFresh()).toBeNull()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('does not refresh without a local token (a cookie alone never signs in)', async () => {
    const refresh = vi.fn(async (): Promise<RefreshResult> => ({ kind: 'ok', token: jwt(inMinutes(15)) }))
    const h = harness(refresh, '')
    expect(await h.mgr.refreshNow()).toBeNull()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('an answer that lands after stop() is dropped', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const fresh = jwt(inMinutes(15))
    const h = harness(async () => {
      await gate
      return { kind: 'ok', token: fresh }
    }, jwt(inMinutes(-1)))
    const p = h.mgr.refreshNow()
    h.mgr.stop()
    release()
    expect(await p).toBeNull()
    expect(h.token()).not.toBe(fresh)
  })

  it('start() after stop() re-enables the manager', async () => {
    const fresh = jwt(inMinutes(15))
    const h = harness(async () => ({ kind: 'ok', token: fresh }), jwt(inMinutes(-1)))
    h.mgr.stop()
    h.mgr.start()
    expect(await h.mgr.refreshNow()).toBe(fresh)
    h.mgr.stop()
  })

  it('a transient failure re-arms a backoff timer', async () => {
    vi.useFakeTimers()
    try {
      let calls = 0
      const fresh = jwt(inMinutes(15))
      const h = harness(async () => (++calls === 1 ? { kind: 'error' } : { kind: 'ok', token: fresh }), jwt(inMinutes(-1)))
      expect(await h.mgr.refreshNow()).toBeNull()
      await vi.advanceTimersByTimeAsync(31_000)
      expect(calls).toBe(2)
      expect(h.token()).toBe(fresh)
      h.mgr.stop()
    } finally {
      vi.useRealTimers()
    }
  })

  it('the cookie refresher times out instead of hanging and never sends a bearer that has a sid', async () => {
    const seen: Array<{ timeout?: number; auth?: string }> = []
    const client = {
      post: async (_u: string, _b: unknown, cfg: { timeout?: number; headers?: Record<string, string> }) => {
        seen.push({ timeout: cfg.timeout, auth: cfg.headers?.Authorization })
        return { status: 200, data: { data: { token: 't' } } }
      },
    }
    const withSid = `x.${Buffer.from(JSON.stringify({ sid: 'abc' })).toString('base64url')}.y`
    const legacy = `x.${Buffer.from(JSON.stringify({ exp: 1 })).toString('base64url')}.y`
    const { createCookieRefresher } = await import('../session')
    await createCookieRefresher({ baseURL: '/api', client: client as never, getLegacyBearer: () => withSid, timeoutMs: 5000 })()
    await createCookieRefresher({ baseURL: '/api', client: client as never, getLegacyBearer: () => legacy })()
    expect(seen[0]).toEqual({ timeout: 5000, auth: undefined })
    expect(seen[1].timeout).toBe(12_000)
    expect(seen[1].auth).toBe(`Bearer ${legacy}`)
  })
})

describe('session manager: dead-end 4xx', () => {
  it('ends the session on a non-retryable 4xx when the token already expired', async () => {
    const h = harness(async () => ({ kind: 'error', status: 403 }), jwt(inMinutes(-1)))
    expect(await h.mgr.refreshNow()).toBeNull()
    expect(h.ended).toHaveBeenCalledTimes(1)
  })

  it('keeps the session on 409/429/5xx or while the token is still valid', async () => {
    for (const status of [409, 429, 500, 503]) {
      const h = harness(async () => ({ kind: 'error', status }), jwt(inMinutes(-1)))
      await h.mgr.refreshNow()
      expect(h.ended).not.toHaveBeenCalled()
      h.mgr.stop()
    }
    const valid = harness(async () => ({ kind: 'error', status: 403 }), jwt(inMinutes(10)))
    await valid.mgr.refreshNow()
    expect(valid.ended).not.toHaveBeenCalled()
    valid.mgr.stop()
  })
})
