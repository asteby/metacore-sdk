import { afterEach, describe, expect, it, vi } from 'vitest'
import { captureUtm, clearUtm, readUtm } from './merchant.js'

function fixture() {
  const data = new Map<string, string>()
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v) }, removeItem: (k: string) => { data.delete(k) } }
  return { data, options: { store: 'gods', market: 'mx', enabled: true, storage } }
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('UTM snapshots', () => {
  it('replaces the whole tagged visit and preserves it on untagged navigation', () => {
    const { options } = fixture()
    expect(captureUtm(options, '?utm_source=google&utm_medium=cpc&utm_campaign=one&gclid=secret')).toEqual({ utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'one' })
    expect(captureUtm(options, '?utm_source=new&utm_content=creative&utm_term=search')).toEqual({ utm_source: 'new', utm_content: 'creative', utm_term: 'search' })
    expect(captureUtm(options, '?gclid=abc')).toEqual({ utm_source: 'new', utm_content: 'creative', utm_term: 'search' })
    expect(readUtm(options)).toEqual({ utm_source: 'new', utm_content: 'creative', utm_term: 'search' })
  })
  it('separates store and market even when scope strings contain separators', () => {
    const { options } = fixture()
    captureUtm(options, '?utm_source=one')
    captureUtm({ ...options, market: 'us' }, '?utm_source=two')
    expect(readUtm({ ...options, store: 'another' })).toBeNull()
    expect(readUtm(options)).toEqual({ utm_source: 'one' })
    expect(readUtm({ ...options, market: 'us' })).toEqual({ utm_source: 'two' })
    captureUtm({ ...options, store: 'a:b', market: 'c' }, '?utm_source=three')
    expect(readUtm({ ...options, store: 'a', market: 'b:c' })).toBeNull()
  })
  it('expires after 30 days or the configured TTL, without extending it on untagged visits', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    const { options } = fixture()
    captureUtm(options, '?utm_source=a')
    vi.advanceTimersByTime(29 * 86400000)
    expect(captureUtm(options, '')).toEqual({ utm_source: 'a' })
    vi.advanceTimersByTime(86400000)
    expect(readUtm(options)).toBeNull()
    captureUtm({ ...options, ttlMs: 1000 }, '?utm_source=b')
    vi.advanceTimersByTime(1000)
    expect(readUtm({ ...options, ttlMs: 1000 })).toBeNull()
    expect(captureUtm({ ...options, ttlMs: 0 }, '?utm_source=x')).toBeNull()
  })
  it('limits values, ignores other parameters and supports explicit clearing even when disabled', () => {
    const { options, data } = fixture()
    expect(captureUtm(options, `?utm_source=${'a'.repeat(300)}&fbclid=x&url=https://example.com`)).toEqual({ utm_source: 'a'.repeat(256) })
    expect([...data.values()].join('')).not.toContain('fbclid')
    clearUtm({ ...options, enabled: false })
    expect(readUtm(options)).toBeNull()
  })
  it('limits UTF-8 bytes without splitting accents or emoji, including existing stored values', () => {
    const { options, data } = fixture()
    const input = `${'a'.repeat(251)}é😀`
    const expected = `${'a'.repeat(251)}é`
    expect(captureUtm(options, `?utm_source=${encodeURIComponent(input)}&utm_medium=${encodeURIComponent('😀'.repeat(64))}`)).toEqual({ utm_source: expected, utm_medium: '😀'.repeat(64) })
    expect(readUtm(options)).toEqual({ utm_source: expected, utm_medium: '😀'.repeat(64) })
    const storedKey = [...data.keys()][0]!
    data.set(storedKey, JSON.stringify({ capturedAt: Date.now(), values: { utm_source: 'é'.repeat(129), utm_term: 'a'.repeat(255) + '😀' } }))
    expect(readUtm(options)).toEqual({ utm_source: 'é'.repeat(128), utm_term: 'a'.repeat(255) })
  })
  it('omits NUL, CR and LF in captured and stored values without retaining a previous campaign', () => {
    const { options, data } = fixture()
    captureUtm(options, '?utm_source=old&utm_campaign=old')
    expect(captureUtm(options, '?utm_source=valid&utm_campaign=bad%0Avalue&utm_medium=bad%00value&utm_term=bad%0Dvalue')).toEqual({ utm_source: 'valid' })
    expect(readUtm(options)).toEqual({ utm_source: 'valid' })
    const storedKey = [...data.keys()][0]!
    data.set(storedKey, JSON.stringify({ capturedAt: Date.now(), values: { utm_source: 'bad\nvalue', utm_medium: 'good', utm_term: '\0', utm_content: '\r' } }))
    expect(readUtm(options)).toEqual({ utm_medium: 'good' })
    expect(captureUtm(options, '?utm_campaign=bad%0Avalue')).toBeNull()
    expect(readUtm(options)).toBeNull()
  })
  it('is enabled by default, supports disabling, and handles corrupt data, inaccessible storage and SSR', () => {
    const { options, data } = fixture()
    expect(captureUtm({ ...options, enabled: false }, '?utm_source=a')).toBeNull()
    expect(data.size).toBe(0)
    expect(captureUtm({ ...options, enabled: undefined }, '?utm_source=default')).toEqual({ utm_source: 'default' })
    captureUtm(options, '?utm_source=a')
    expect(readUtm({ ...options, enabled: false })).toBeNull()
    for (const k of data.keys()) data.set(k, '{broken')
    expect(readUtm(options)).toBeNull()
    const blocked = { getItem: () => { throw Error('denied') }, setItem: () => { throw Error('denied') }, removeItem: () => { throw Error('denied') } }
    expect(captureUtm({ ...options, storage: blocked }, '?utm_source=a')).toEqual({ utm_source: 'a' })
    expect(readUtm({ ...options, storage: blocked })).toBeNull()
    expect(() => clearUtm({ ...options, storage: blocked })).not.toThrow()
    vi.stubGlobal('window', undefined)
    expect(captureUtm({ store: 's', market: 'm', enabled: true }, '?utm_source=a')).toEqual({ utm_source: 'a' })
    expect(readUtm({ store: 's', market: 'm', enabled: true })).toBeNull()
  })
  it('uses browser localStorage and location by default, including an inaccessible getter', () => {
    const { options } = fixture()
    vi.stubGlobal('window', { localStorage: options.storage, location: { search: '?utm_source=browser&utm_medium=social' } })
    const browserOptions = { store: 's', market: 'mx' }
    expect(captureUtm(browserOptions)).toEqual({ utm_source: 'browser', utm_medium: 'social' })
    expect(readUtm(browserOptions)).toEqual({ utm_source: 'browser', utm_medium: 'social' })
    vi.stubGlobal('window', { get localStorage() { throw Error('denied') }, location: { search: '?utm_source=a' } })
    expect(captureUtm(browserOptions)).toEqual({ utm_source: 'a' })
    expect(readUtm(browserOptions)).toBeNull()
    expect(() => clearUtm(browserOptions)).not.toThrow()
  })
})
