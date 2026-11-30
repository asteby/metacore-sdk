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
