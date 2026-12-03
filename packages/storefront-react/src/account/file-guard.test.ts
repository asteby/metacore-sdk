import { beforeEach, describe, expect, it, vi } from 'vitest'
import { invoiceFileResponse } from './server.js'
import { once, resetFileGuard } from './file-guard.js'

const file = { filename: 'f.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.4 hello') }
const client = (impl: (...a: unknown[]) => Promise<unknown>) => ({ customer: { invoiceFile: impl } }) as never
beforeEach(() => resetFileGuard())

describe('invoiceFileResponse guard', () => {
  it('shares one upstream call between identical concurrent requests and remembers it', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const upstream = vi.fn(async () => (await gate, file))
    const sf = client(upstream)
    const opts = { storefront: sf, orderId: 'o1', invoiceId: 'i1', kind: 'pdf', guard: { buyer: 'tok-A', now: () => 1000 } }
    const all = Promise.all([1, 2, 3, 4, 5].map(() => invoiceFileResponse(opts)))
    release()
    const res = await all
    expect(res.every((r) => r.status === 200)).toBe(true)
    expect(upstream).toHaveBeenCalledTimes(1)
    await invoiceFileResponse(opts) // inside the 60 s: from memory
    expect(upstream).toHaveBeenCalledTimes(1)
    expect(res[0]!.headers.get('Cache-Control')).toContain('no-store') // the browser never caches it
  })

  it('shares an upstream request while it is still in flight even with caching disabled', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const upstream = vi.fn(async () => { await gate; return file })
    const first = once('same-key', 0, 1000, upstream)
    const second = once('same-key', 0, 1001, upstream)
    expect(upstream).toHaveBeenCalledTimes(1)
    release()
    expect(await Promise.all([first, second])).toEqual([file, file])
    await once('same-key', 0, 1002, upstream)
    expect(upstream).toHaveBeenCalledTimes(2)
  })

  it('counts and caches using the time after asynchronous key hashing completes', async () => {
    let release!: () => void
    let started!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const firstDigestStarted = new Promise<void>((resolve) => { started = resolve })
    const digest = globalThis.crypto.subtle.digest.bind(globalThis.crypto.subtle)
    let calls = 0
    const spy = vi.spyOn(globalThis.crypto.subtle, 'digest').mockImplementation(async (...args) => {
      if (++calls === 1) { started(); await gate }
      return digest(...args)
    })
    let time = 1000
    const upstream = vi.fn(async () => file)
    const opts = { storefront: client(upstream), orderId: 'o1', invoiceId: 'i1', kind: 'pdf', guard: { buyer: 'tok-A', now: () => time } }
    try {
      const first = invoiceFileResponse(opts)
      await firstDigestStarted
      time = 1001
      const second = await invoiceFileResponse(opts)
      expect(second.status).toBe(200)
      release()
      expect((await first).status).toBe(200)
      expect(upstream).toHaveBeenCalledTimes(1)
      // Both requests must count, even though the earlier hash completed later.
      for (let i = 0; i < 4; i++) expect((await invoiceFileResponse(opts)).status).toBe(200)
      expect((await invoiceFileResponse(opts)).status).toBe(429)
    } finally {
      release()
      spy.mockRestore()
    }
  })

  it('never serves one buyer from another buyer\'s memory', async () => {
    const upstream = vi.fn(async () => file)
    const sf = client(upstream)
    await invoiceFileResponse({ storefront: sf, orderId: 'o1', invoiceId: 'i1', kind: 'pdf', guard: { buyer: 'tok-A' } })
    await invoiceFileResponse({ storefront: sf, orderId: 'o1', invoiceId: 'i1', kind: 'pdf', guard: { buyer: 'tok-B' } })
    expect(upstream).toHaveBeenCalledTimes(2)
  })

  it('answers 429 with Retry-After after 6 requests a minute and does not reach OPS', async () => {
    const upstream = vi.fn(async () => file)
    let t = 1_000_000
    const opts = { storefront: client(upstream), orderId: 'o1', invoiceId: 'i1', kind: 'xml', guard: { buyer: 'tok-A', now: () => t, cacheMs: 0 } }
    for (let i = 0; i < 6; i++) expect((await invoiceFileResponse(opts)).status).toBe(200)
    const calls = upstream.mock.calls.length
    const res = await invoiceFileResponse(opts)
    expect(res.status).toBe(429)
    expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0)
    const body = await res.json()
    expect(body.error.message).toContain('Estamos preparando tu factura')
    expect(JSON.stringify(body)).not.toMatch(/o1|i1|base64/)
    expect(upstream.mock.calls.length).toBe(calls)
    t += 61_000
    expect((await invoiceFileResponse(opts)).status).toBe(200)
  })

  it('does not cache failures and is off without a buyer', async () => {
    const upstream = vi.fn(async () => file)
    const opts = { storefront: client(upstream), orderId: 'o1', invoiceId: 'i1', kind: 'pdf' }
    await invoiceFileResponse(opts)
    await invoiceFileResponse(opts)
    expect(upstream).toHaveBeenCalledTimes(2)
    const bad = vi.fn(async () => {
      throw new Error('x')
    })
    const g = { buyer: 'tok-C' }
    expect((await invoiceFileResponse({ storefront: client(bad), orderId: 'o', invoiceId: 'i', kind: 'pdf', guard: g })).status).toBe(502)
    expect((await invoiceFileResponse({ storefront: client(upstream), orderId: 'o', invoiceId: 'i', kind: 'pdf', guard: g })).status).toBe(200)
  })
})
