import { fillText } from '../tracking/messages.js'

/**
 * Texts of the destination pieces (switcher, language toggle, suggestion, cart notices, payment block). Spanish by default,
 * English with `en*`; any key can be overridden with `messages` (a partial map) on the provider or on each component, so a
 * store never needs its own copy and no brand text lives here. Placeholders: `{destination}`, `{country}`, `{count}`,
 * `{currency}`, `{cartCurrency}`.
 */
const ES = {
  'switcher.label': 'Cambiar de destino',
  'switcher.title': 'Elige tu destino',
  'switcher.description': 'Verás el catálogo, los precios y los envíos de ese destino.',
  'switcher.current': '(actual)',
  'language.label': 'Idioma',
  'cart.notice.one': 'Tienes {count} pieza en {destination}. Tu carrito se queda allí; aquí empezarás uno nuevo.',
  'cart.notice.other': 'Tienes {count} piezas en {destination}. Tu carrito se queda allí; aquí empezarás uno nuevo.',
  'cart.continue': 'Continuar a {destination}',
  'cart.stay': 'Quedarme aquí',
  'cart.mismatch': 'Tu carrito pertenece a otro destino y no se puede usar aquí.',
  'cart.rehome': 'Pasar mis productos a {destination}',
  'cart.rehoming': 'Pasando tus productos…',
  'cart.skipped.one': '{count} producto no está disponible en {destination} y no se pasó.',
  'cart.skipped.other': '{count} productos no están disponibles en {destination} y no se pasaron.',
  'suggest.country': 'Parece que nos visitas desde {country}. ¿Quieres ver {destination}?',
  'suggest.language': 'Tu idioma sugiere {destination}. ¿Quieres verlo?',
  'suggest.go': 'Ir a {destination}',
  'suggest.stay': 'Quedarme aquí',
  'payment.destination': 'Este pedido corresponde a otro destino y no se puede cobrar aquí.',
  'payment.none': 'No hay un método de pago disponible en este destino.',
  'payment.currency': 'Tu carrito está en {cartCurrency} y este destino cobra en {currency}. No convertimos importes: arma tu carrito aquí.',
} as const

export type DestinationMessageKey = keyof typeof ES
export type DestinationMessages = Record<DestinationMessageKey, string>

const EN: DestinationMessages = {
  'switcher.label': 'Change destination',
  'switcher.title': 'Choose your destination',
  'switcher.description': 'You will see the catalog, prices and shipping of that destination.',
  'switcher.current': '(current)',
  'language.label': 'Language',
  'cart.notice.one': 'You have {count} item in {destination}. Your cart stays there; here you will start a new one.',
  'cart.notice.other': 'You have {count} items in {destination}. Your cart stays there; here you will start a new one.',
  'cart.continue': 'Continue to {destination}',
  'cart.stay': 'Stay here',
  'cart.mismatch': 'Your cart belongs to another destination and cannot be used here.',
  'cart.rehome': 'Move my items to {destination}',
  'cart.rehoming': 'Moving your items…',
  'cart.skipped.one': '{count} item is not available in {destination} and was not moved.',
  'cart.skipped.other': '{count} items are not available in {destination} and were not moved.',
  'suggest.country': 'It looks like you are visiting from {country}. Do you want to see {destination}?',
  'suggest.language': 'Your language suggests {destination}. Do you want to see it?',
  'suggest.go': 'Go to {destination}',
  'suggest.stay': 'Stay here',
  'payment.destination': 'This order belongs to another destination and cannot be charged here.',
  'payment.none': 'There is no payment method available in this destination.',
  'payment.currency': 'Your cart is in {cartCurrency} and this destination charges in {currency}. We do not convert amounts: build your cart here.',
}

export function destinationMessages(locale?: string | null, overrides?: Partial<DestinationMessages> | null): DestinationMessages {
  const base: DestinationMessages = (locale ?? 'es').toLowerCase().startsWith('en') ? EN : { ...ES }
  return overrides ? { ...base, ...overrides } : base
}

/** Fills `{placeholders}` of a message (same helper as the tracking texts). */
export const fillMessage = fillText

/** `cart.notice` → `cart.notice.one` / `.other` by the plural rule of `locale`; `other` is the fallback for any category. */
export function pluralKey(prefix: 'cart.notice' | 'cart.skipped', count: number, locale: string): DestinationMessageKey {
  let category = 'other'
  try {
    category = new Intl.PluralRules(locale).select(count)
  } catch {
    /* unknown locale: other */
  }
  return category === 'one' ? `${prefix}.one` : `${prefix}.other`
}
