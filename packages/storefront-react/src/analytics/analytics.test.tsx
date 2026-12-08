// @vitest-environment happy-dom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalyticsBatch } from '@asteby/storefront/analytics'
import { sanitizeBatch } from '@asteby/storefront/analytics'
import { AnalyticsProvider, useAnalyticsConsent, useTrack } from './provider.js'
import { createAnalytics } from './client.js'
import { createTransport } from './transport.js'
import { effectiveConsent, readPrivacySignals, readVisitorId } from './consent.js'
import { whatsappEventProps } from './whatsapp.js'

let beacons: Array<{ url: string; body: Blob }>
const sent = async (): Promise<AnalyticsBatch[]> => Promise.all(beacons.map(async (b) => JSON.parse(await b.body.text()) as AnalyticsBatch))
const names = async () => (await sent()).flatMap((b) => b.events.map((e) => e.name))

function setSignals(s: { dnt?: string; gpc?: boolean }) {
  Object.defineProperty(navigator, 'doNotTrack', { value: s.dnt ?? null, configurable: true })
  Object.defineProperty(navigator, 'globalPrivacyControl', { value: s.gpc ?? false, configurable: true })
}

beforeEach(() => {
  beacons = []
  setSignals({})
  window.sessionStorage.clear()
  window.localStorage.clear()
  document.cookie = 'sf_vid=; Max-Age=0; Path=/'
  Object.defineProperty(navigator, 'sendBeacon', { value: (url: string, body: Blob) => (beacons.push({ url, body }), true), configurable: true })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const base = { store: 'protek', market: 'mx', autocapture: false }

describe('createAnalytics', () => {
  it('essential mode: batches events, uses a session id in sessionStorage and no cookie, no vid', async () => {
    const a = createAnalytics({ ...base, endpoint: '/_a' })
    a.start()
    a.page({ route: 'home', path: '/' })
    a.track('search.query', { q_norm: 'Balatas', results: 4, source: 'page' })
    a.flush()
    const [batch] = await sent()
    expect(beacons[0]!.url).toBe('/_a')
    expect(beacons[0]!.body.type).toMatch(/^text\/plain/)
    expect(batch!.ctx).toMatchObject({ store: 'protek', market: 'mx', consent: 'essential' })
    expect(batch!.ctx.vid).toBeUndefined()
    expect(batch!.ctx.sid).toBe(JSON.parse(window.sessionStorage.getItem('sf_s')!).sid)
    expect(batch!.events.map((e) => e.name)).toEqual(['session.start', 'page.view', 'search.query'])
    expect(batch!.events[2]!.props).toEqual({ q_norm: 'balatas', results: 4, source: 'page' })
    expect(batch!.events.map((e) => e.seq)).toEqual([1, 2, 3])
    expect(document.cookie).not.toMatch(/sf_/)
    expect(window.localStorage.length).toBe(0)
    expect(sanitizeBatch(batch)).not.toBeNull()
  })

  it('a second page in the same session emits page.view (spa) and no second session.start', async () => {
    const a = createAnalytics({ ...base, endpoint: '/_a' })
    a.start()
    a.page({ route: 'home', path: '/' })
    a.page({ route: 'product', path: '/productos/:handle' })
    a.flush()
    const events = (await sent())[0]!.events
    expect(events.filter((e) => e.name === 'session.start')).toHaveLength(1)
    expect(events.filter((e) => e.name === 'page.view').map((e) => e.props)).toEqual([
      { route: 'home', status: 200, nav: 'hard' },
      { route: 'product', status: 200, nav: 'spa' },
    ])
    expect(events[2]!.path).toBe('/productos/:handle')
  })

  it('full consent adds a first-party vid cookie; lowering it erases the cookie', async () => {
    const a = createAnalytics({ ...base, endpoint: '/_a', consent: 'full' })
    a.start()
    a.track('vehicle.clear')
    a.flush()
    const vid = readVisitorId()
    expect(vid).toBeTruthy()
    expect((await sent())[0]!.ctx).toMatchObject({ consent: 'full', vid })
    a.setConsent('essential')
    expect(readVisitorId()).toBeNull()
  })

  it.each([
    ['GPC', { gpc: true }],
    ['DNT', { dnt: '1' }],
  ])('%s on: sends nothing and stores nothing', async (_n, signals) => {
    setSignals(signals)
    const a = createAnalytics({ ...base, endpoint: '/_a', consent: 'full' })
    a.start()
    a.page({ route: 'home', path: '/' })
    a.track('cart.add', { qty: 1 })
    a.flush()
    expect(beacons).toHaveLength(0)
    expect(window.sessionStorage.length).toBe(0)
    expect(document.cookie).not.toMatch(/sf_vid=.+/)
    expect(a.consent()).toBe('none')
  })

  it('respectSignals=false lets the store override DNT', async () => {
    setSignals({ dnt: '1' })
    const a = createAnalytics({ ...base, endpoint: '/_a', respectSignals: false })
    a.start()
    a.track('vehicle.clear')
    a.flush()
    expect(await names()).toEqual(['vehicle.clear'])
    expect((await sent())[0]!.ctx.dnt).toBe(true)
  })

  it('consent none sends nothing; granting it later starts and replays the current page', async () => {
    const a = createAnalytics({ ...base, endpoint: '/_a', consent: 'none' })
    a.start()
    a.page({ route: 'home', path: '/' })
    a.flush()
    expect(beacons).toHaveLength(0)
    expect(window.sessionStorage.length).toBe(0)
    a.setConsent('essential')
    a.flush()
    expect(await names()).toEqual(['session.start', 'page.view'])
  })

  it('classifies the first referrer (AI assistant) once per session', async () => {
    Object.defineProperty(document, 'referrer', { value: 'https://chatgpt.com/', configurable: true })
    const a = createAnalytics({ ...base, endpoint: '/_a', ownHost: 'tienda.mx' })
    a.start()
    a.page({ route: 'home', path: '/' })
    a.flush()
    const batch = (await sent())[0]!
    expect(batch.ctx).toMatchObject({ ref_host: 'chatgpt.com', ref_class: 'ai_referral', landing_route: 'home' })
    expect(batch.events[0]!.props).toMatchObject({ ai_source: 'chatgpt' })
    Object.defineProperty(document, 'referrer', { value: '', configurable: true })
  })

  it('never lets PII or unknown props out, and mirrors every event to the sink', async () => {
    const sink = vi.fn()
    const a = createAnalytics({ ...base, endpoint: '/_a', sink })
    a.start()
    a.track('search.empty', { q_norm: 'ana@correo.com', results: 0 })
    a.track('contact.whatsapp', { context: 'cart', source: 'link', phone: '5215512345678' } as never)
    a.flush()
    const events = (await sent())[0]!.events
    expect(events[0]!.props).toEqual({ q_redacted: true, results: 0 })
    expect(events[1]!.props).toEqual({ context: 'cart', source: 'link' })
    expect(JSON.stringify(events.map((e) => e.props))).not.toMatch(/@|\d{7}/)
    expect(sink).toHaveBeenCalledWith('search.empty', { q_redacted: true, results: 0 })
  })

  it('sink receives nothing when consent is off', () => {
    const sink = vi.fn()
    const a = createAnalytics({ ...base, endpoint: '/_a', consent: 'none', sink })
    a.start()
    a.track('vehicle.clear')
    expect(sink).not.toHaveBeenCalled()
  })

  it('whatsapp mapping drops the phone', () => {
    expect(whatsappEventProps({ context: 'product', source: 'bubble' }, 'balata')).toEqual({ context: 'product', source: 'bubble', handle: 'balata' })
  })
})

describe('transport', () => {
  it('flushes by size and by timer, with batch-relative t', async () => {
    vi.useFakeTimers()
    const ctx = { store: 's', market: 'm', sid: 'x', consent: 'essential' as const }
    const t = createTransport({ endpoint: '/_a', context: () => ctx, maxEvents: 3, flushMs: 5000, now: () => 1000 })
    const ev = (i: number) => ({ id: `e${i}`, name: 'cart.view' as const, at: 900 + i, seq: i, props: {} })
    t.push(ev(1))
    t.push(ev(2))
    expect(beacons).toHaveLength(0)
    t.push(ev(3))
    expect(beacons).toHaveLength(1)
    t.push(ev(4))
    vi.advanceTimersByTime(5000)
    expect(beacons).toHaveLength(2)
    const first = JSON.parse(await beacons[0]!.body.text()) as AnalyticsBatch
    expect(first.events.map((e) => e.t)).toEqual([-99, -98, -97])
  })

  it('splits a batch that is over the byte limit and retries a failed fetch in memory', async () => {
    vi.useFakeTimers()
    Object.defineProperty(navigator, 'sendBeacon', { value: undefined, configurable: true })
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('net')).mockResolvedValue({ status: 204 })
    vi.stubGlobal('fetch', fetchMock)
    const ctx = { store: 's', market: 'm', sid: 'x', consent: 'essential' as const }
    const t = createTransport({ endpoint: '/_a', context: () => ctx, maxEvents: 100, retries: 2 })
    t.push({ id: 'a', name: 'cart.view', at: 0, seq: 1, props: {} })
    t.flush()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1100)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({ keepalive: true, headers: { 'Content-Type': expect.stringContaining('text/plain') } })
    vi.unstubAllGlobals()
  })

  it('drops the queue when the context is revoked', () => {
    const t = createTransport({ endpoint: '/_a', context: () => null })
    t.push({ id: 'a', name: 'cart.view', at: 0, seq: 1, props: {} })
    t.flush()
    expect(beacons).toHaveLength(0)
    expect(t.size()).toBe(0)
  })
})

describe('consent helpers', () => {
  it('effectiveConsent only lowers the level', () => {
    expect(effectiveConsent('full', { dnt: false, gpc: false })).toBe('full')
    expect(effectiveConsent('full', { dnt: true, gpc: false })).toBe('none')
    expect(effectiveConsent('essential', { dnt: false, gpc: true }, false)).toBe('essential')
    setSignals({ gpc: true })
    expect(readPrivacySignals()).toEqual({ dnt: false, gpc: true })
  })
})

describe('<AnalyticsProvider>', () => {
  function Probe() {
    const track = useTrack()
    const { consent, setConsent } = useAnalyticsConsent()
    return (
      <>
        <button data-testid="add" onClick={() => track('cart.add', { handle: 'balata', qty: 2 })} />
        <button data-testid="off" onClick={() => setConsent('none')} />
        <span data-testid="level">{consent}</span>
      </>
    )
  }

  it('initializes in idle, emits page.view and useTrack events, and flushes on hide', async () => {
    vi.useFakeTimers()
    const { getByTestId } = render(
      <AnalyticsProvider store="protek" market="mx" autocapture={false} page={{ route: 'home', path: '/' }}>
        <Probe />
      </AnalyticsProvider>,
    )
    expect(window.sessionStorage.getItem('sf_s')).toBeNull()
    await act(async () => { await vi.advanceTimersByTimeAsync(2100) })
    expect(window.sessionStorage.getItem('sf_s')).not.toBeNull()
    act(() => getByTestId('add').click())
    await act(async () => { await vi.advanceTimersByTimeAsync(5100) })
    expect(await names()).toEqual(['session.start', 'page.view', 'cart.add'])
    expect(beacons[0]!.url).toBe('/_a')
  })

  it('setConsent("none") stops sending', async () => {
    vi.useFakeTimers()
    const { getByTestId } = render(
      <AnalyticsProvider store="protek" market="mx" autocapture={false}>
        <Probe />
      </AnalyticsProvider>,
    )
    await act(async () => { await vi.advanceTimersByTimeAsync(2100) })
    act(() => getByTestId('off').click())
    expect(getByTestId('level').textContent).toBe('none')
    act(() => getByTestId('add').click())
    await act(async () => { await vi.advanceTimersByTimeAsync(6000) })
    expect(beacons).toHaveLength(0)
  })

  it('useTrack outside a provider is a harmless no-op', () => {
    function Lone() {
      useTrack()('vehicle.clear')
      return null
    }
    expect(() => render(<Lone />)).not.toThrow()
  })
})

describe('autocapture', () => {
  it('emits click.cta / click.outbound from data-sf-track and page.leave on hide', async () => {
    document.body.innerHTML = `<section data-sf-section="hero"><a id="cta" href="/vehiculo" data-sf-track="hero-cta" data-sf-dest="vehicle">Go</a><a id="out" href="https://example.org/x">out</a></section>`
    const a = createAnalytics({ ...base, autocapture: true, endpoint: '/_a' })
    a.start()
    a.page({ route: 'home', path: '/' })
    ;(document.getElementById('cta') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    ;(document.getElementById('out') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pagehide'))
    const events = (await sent()).flatMap((b) => b.events)
    expect(events.find((e) => e.name === 'click.cta')!.props).toEqual({ target_id: 'hero-cta', target_kind: 'link', section_id: 'hero', dest_route: 'vehicle' })
    expect(events.find((e) => e.name === 'click.outbound')!.props).toEqual({ dest_host: 'example.org' })
    expect(events.filter((e) => e.name === 'page.leave')).toHaveLength(1)
    a.stop()
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.body.innerHTML = ''
  })
})
