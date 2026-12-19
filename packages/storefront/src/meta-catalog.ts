export type MetaCatalogEvent = 'ViewContent' | 'AddToCart' | 'Purchase'

export type MetaCatalogItem = { id: string; quantity: number; item_price: number }

/** Use an immutable Storefront variant ID, which is also the ID used by the Meta CSV export. */
export function metaCatalogItem(variantId: string, quantity: number, price: { amount: string; currency_code: string }): MetaCatalogItem {
  return { id: variantId, quantity, item_price: Number(price.amount) }
}

/** Builds Meta's standard catalog parameters for both browser and server integrations. */
export function metaCatalogPayload(contents: readonly MetaCatalogItem[], currency: string, value: number) {
  if (!contents.length || !Number.isFinite(value) || value < 0 || !/^[A-Z]{3}$/.test(currency)) return null
  if (contents.some(({ id, quantity, item_price }) =>
    typeof id !== 'string' || !id.trim() || !Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(item_price) || item_price < 0,
  )) return null
  return {
    content_ids: [...new Set(contents.map(({ id }) => id))],
    content_type: 'product' as const,
    contents: contents.map(({ id, quantity, item_price }) => ({ id, quantity, item_price })),
    currency,
    value,
  }
}

export type MetaCatalogGtmOptions = {
  /** Read the current advertising permission from the store's consent manager at the time of the event. */
  advertisingConsent: boolean
  /** GTM custom-event name. Defaults to storefront_meta_catalog. */
  dataLayerEvent?: string
  /** Stable ID for deduplication with a second event source, when applicable. */
  eventId?: string
}

type GtmWindow = Window & { dataLayer?: unknown[] }

/** Pushes a catalog event into an existing GTM dataLayer only with explicit advertising consent. */
export function emitMetaCatalog(
  event: MetaCatalogEvent,
  contents: readonly MetaCatalogItem[],
  currency: string,
  value: number,
  options: MetaCatalogGtmOptions,
): boolean {
  if (!options.advertisingConsent || typeof window === 'undefined') return false
  const browser = window as GtmWindow
  const privacy = browser.navigator as Navigator & { globalPrivacyControl?: boolean }
  if (!browser.dataLayer || privacy.globalPrivacyControl || privacy.doNotTrack === '1') return false
  const payload = metaCatalogPayload(contents, currency, value)
  if (!payload) return false
  browser.dataLayer.push({
    event: options.dataLayerEvent ?? 'storefront_meta_catalog',
    meta_catalog_event: event,
    meta_catalog: payload,
    meta_catalog_event_id: options.eventId ?? null,
  })
  return true
}
