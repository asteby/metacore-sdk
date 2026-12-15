import { describe, expect, it, vi } from 'vitest'
import { createSessionManager, SESSION_REQUEST_HEADERS } from '../session'
import type { RefreshResult } from '../session'

function jwt(expSec: number) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b64({ alg: 'HS256' })}.${b64({ exp: expSec })}.sig`
}

describe('retry cadence after a transient refresh failure', () => {
  it('retries IMMEDIATELY once (inside the server grace window), then backs off 30 s, 60 s', async () => {
    vi.useFakeTimers()
    try {
      const calls: number[] = []
      let token = jwt(Math.floor(Date.now() / 1000) - 60)
      const mgr = createSessionManager({
        refresh: async (): Promise<RefreshResult> => {
          calls.push(Date.now())
          return { kind: 'error', status: 503 }
        },
        getToken: () => token,
        setToken: (t) => {
          token = t
        },
        onSessionEnded: vi.fn(),
      })
      const t0 = Date.now()
      await mgr.refreshNow() // 1st failure -> schedules the retry at +0
      await vi.advanceTimersByTimeAsync(1)
      expect(calls.length).toBe(2)
      expect(calls[1] - t0).toBeLessThan(1000)
      await vi.advanceTimersByTimeAsync(29_000)
      expect(calls.length).toBe(2) // 2nd failure waits 30 s
      await vi.advanceTimersByTimeAsync(2_000)
      expect(calls.length).toBe(3)
      mgr.stop()
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not keep retrying a configuration answer (sessions switched off server-side)', async () => {
    vi.useFakeTimers()
    try {
      let calls = 0
      const mgr = createSessionManager({
        refresh: async (): Promise<RefreshResult> => {
          calls++
          return { kind: 'error', status: 400, code: 'bad_request' }
        },
        getToken: () => jwt(Math.floor(Date.now() / 1000) + 3600),
        setToken: () => undefined,
        onSessionEnded: vi.fn(),
      })
      await mgr.refreshNow()
      await vi.advanceTimersByTimeAsync(600_000)
      expect(calls).toBe(1)
      mgr.stop()
    } finally {
      vi.useRealTimers()
    }
  })

  it('the session request header is the contract the server checks', () => {
    expect(SESSION_REQUEST_HEADERS['X-Metacore-Session']).toBe('1')
  })
})
