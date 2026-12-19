import { afterEach, describe, expect, it, vi } from 'vitest'
import { emitMetaCatalog, metaCatalogItem, metaCatalogPayload } from './merchant.js'

const items = [metaCatalogItem('variant-1', 2, { amount: '150.50', currency_code: 'MXN' })]

describe('Meta catalog events', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('uses variant IDs and validates the currency and line details', () => {
    expect(metaCatalogPayload(items, 'MXN', 301)).toEqual({
      content_ids: ['variant-1'],
      content_type: 'product',
      contents: [{ id: 'variant-1', quantity: 2, item_price: 150.5 }],
      currency: 'MXN',
      value: 301,
    })
    expect(metaCatalogPayload([{ ...items[0]!, id: '' }], 'MXN', 301)).toBeNull()
    expect(metaCatalogPayload(items, 'MXN', NaN)).toBeNull()
    expect(metaCatalogPayload([], 'MXN', 301)).toBeNull()
  })

  it('requires explicit advertising consent and respects DNT and GPC', () => {
    const push = vi.fn()
    const browser = { dataLayer: { push }, navigator: { globalPrivacyControl: true, doNotTrack: '1' } }
    vi.stubGlobal('window', browser)
    const track = (advertisingConsent: boolean) => emitMetaCatalog('Purchase', items, 'MXN', 301, { advertisingConsent, eventId: 'order-1' })
    expect(track(true)).toBe(false)
    browser.navigator.globalPrivacyControl = false
    expect(track(true)).toBe(false)
    browser.navigator.doNotTrack = '0'
    expect(track(false)).toBe(false)
    expect(push).not.toHaveBeenCalled()
    expect(track(true)).toBe(true)
    expect(push).toHaveBeenCalledWith({
      event: 'storefront_meta_catalog',
      meta_catalog_event: 'Purchase',
      meta_catalog: metaCatalogPayload(items, 'MXN', 301),
      meta_catalog_event_id: 'order-1',
    })
  })
})
