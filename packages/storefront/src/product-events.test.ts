import { afterEach, describe, expect, it, vi } from 'vitest'
import { emitProductEvent } from './product-events.js'

afterEach(() => vi.unstubAllGlobals())

describe('emitProductEvent', () => {
  it('pushes flat keys and the GA4 ecommerce object', () => {
    const browser: { dataLayer?: unknown[] } = {}
    vi.stubGlobal('window', browser)
    expect(emitProductEvent('add_to_cart', { itemId: 'v1', price: '10.50', currency: 'MXN', quantity: 2 })).toBe(true)
    expect(browser.dataLayer).toEqual([
      { ecommerce: null },
      { event: 'add_to_cart', item_id: 'v1', price: 10.5, currency: 'MXN', ecommerce: { currency: 'MXN', value: 21, items: [{ item_id: 'v1', price: 10.5, quantity: 2 }] } },
    ])
  })

  it('sends nothing with privacy signals or incomplete data', () => {
    const dataLayer: unknown[] = []
    const ok = { itemId: 'v1', price: 1, currency: 'MXN' }
    for (const navigator of [{ globalPrivacyControl: true }, { doNotTrack: '1' }]) {
      vi.stubGlobal('window', { dataLayer, navigator })
      expect(emitProductEvent('view_item', ok)).toBe(false)
    }
    vi.stubGlobal('window', { dataLayer })
    for (const bad of [{ itemId: '' }, { price: '' }, { price: 'x' }, { currency: '' }, { quantity: 0 }]) {
      expect(emitProductEvent('view_item', { ...ok, ...bad })).toBe(false)
    }
    expect(dataLayer).toEqual([])
  })
})
