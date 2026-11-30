import { describe, expect, it, vi } from 'vitest'
import { createCookieRefresher, createSessionManager } from '../session'
import type { RefreshResult } from '../session'
import { runSignOut } from '../components/run-sign-out'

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

describe('session manager: generations and config errors', () => {
  it('a refresh that began before stop()+start() (another user) can never write its answer', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const oldTok = jwt(inMinutes(15))
    let calls = 0
    const h = harness(async () => {
      calls++
      if (calls === 1) {
        await gate
        return { kind: 'ok', token: oldTok }
      }
      return { kind: 'ok', token: jwt(inMinutes(30)) }
    }, jwt(inMinutes(-1)))
    const old = h.mgr.refreshNow()
    h.mgr.stop()
    h.mgr.start() // the next user signs in
    const fresh = h.mgr.refreshNow() // must NOT reuse the stale in-flight promise
    release()
    expect(await old).toBeNull()
    expect(await fresh).not.toBe(oldTok)
    expect(h.token()).not.toBe(oldTok)
    expect(calls).toBe(2)
    h.mgr.stop()
  })

  it('bad_origin / bad_request are configuration errors: they never sign the user out', async () => {
    for (const code of ['bad_origin', 'bad_request']) {
      const h = harness(async () => ({ kind: 'error', status: 403, code }), jwt(inMinutes(-1)))
      await h.mgr.refreshNow()
      expect(h.ended).not.toHaveBeenCalled()
      h.mgr.stop()
    }
    const h = harness(async () => ({ kind: 'error', status: 403, code: 'org_suspended' }), jwt(inMinutes(-1)))
    await h.mgr.refreshNow()
    expect(h.ended).toHaveBeenCalledTimes(1)
    h.mgr.stop()
  })

  it('the refresher sends X-Requested-With and surfaces the server code', async () => {
    const seen: Array<Record<string, string> | undefined> = []
    const client = {
      post: async (_u: string, _b: unknown, cfg: { headers?: Record<string, string> }) => {
        seen.push(cfg.headers)
        return { status: 403, data: { code: 'bad_origin' } }
      },
    }
    const res = await createCookieRefresher({ baseURL: '/api', client: client as never })()
    expect(seen[0]?.['X-Requested-With']).toBe('XMLHttpRequest')
    expect(res).toEqual({ kind: 'error', status: 403, code: 'bad_origin' })
  })
})

describe('runSignOut', () => {
  it('stops the manager BEFORE the server call, then resets; a failing server never blocks', async () => {
    const order: string[] = []
    await runSignOut({
      sessionManager: { stop: () => order.push('stop') },
      onServerSignOut: async () => {
        order.push('server')
        throw new Error('offline')
      },
      reset: () => order.push('reset'),
    })
    expect(order).toEqual(['stop', 'server', 'reset'])
  })
})
