/** `view_item` / `add_to_cart` for a GTM dataLayer, readable by catalog pixels (flat keys) and by GA4 tags (`ecommerce`). */
export type ProductEvent = 'view_item' | 'add_to_cart'

export type ProductEventData = {
  /** Immutable Storefront variant ID: the same `id` the Meta CSV export publishes. */
  itemId: string
  /** Unit price as OPS sent it. */
  price: number | string
  currency: string
  quantity?: number
}

type GtmWindow = Window & { dataLayer?: unknown[] }

/**
 * Pushes `{ ecommerce: null }` and `{ event, item_id, price, currency, ecommerce }`. Creates the dataLayer when GTM has
 * not yet. Sends nothing with Do Not Track or Global Privacy Control, or with incomplete data. These are catalog facts
 * only (no buyer data); gate the advertising tags themselves in the container.
 */
export function emitProductEvent(event: ProductEvent, data: ProductEventData): boolean {
  if (typeof window === 'undefined') return false
  const browser = window as GtmWindow
  const privacy = browser.navigator as (Navigator & { globalPrivacyControl?: boolean }) | undefined
  if (privacy?.globalPrivacyControl || privacy?.doNotTrack === '1') return false
  const price = Number(data.price)
  const quantity = data.quantity ?? 1
  if (!data.itemId || data.price === '' || !Number.isFinite(price) || price < 0) return false
  if (!/^[A-Z]{3}$/.test(data.currency) || !Number.isInteger(quantity) || quantity <= 0) return false
  const value = Math.round(price * quantity * 100) / 100
  ;(browser.dataLayer ??= []).push(
    { ecommerce: null },
    {
      event,
      item_id: data.itemId,
      price,
      currency: data.currency,
      ecommerce: { currency: data.currency, value, items: [{ item_id: data.itemId, price, quantity }] },
    },
  )
  return true
}
