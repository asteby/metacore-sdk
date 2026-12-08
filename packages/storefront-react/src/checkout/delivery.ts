/**
 * Pure helpers for the "Delivery" step: how to name a carrier rate, its arrival time, which rate is the cheapest or the
 * fastest, and one human note for the quote deadline. No amounts are computed: `cost` is shown as the server sends it;
 * comparing two costs to flag the cheapest is the only arithmetic.
 */
import type { ShippingRate } from '@asteby/storefront'
import { brandName } from './brands.js'

export type DeliveryMessages = {
  /** `{n}` = business days. */
  etaOne: string
  etaMany: string
  /** `{min}` / `{max}` = business days. */
  etaRange: string
  etaUpTo: string
  etaFrom: string
  /** Combined preorder/backorder ship date + carrier transit days (`{date}`, `{n}`, `{min}`, `{max}`, `{eta}`). */
  etaShipsOne: string
  etaShipsMany: string
  etaShipsRange: string
  etaShipsUpTo: string
  etaShipsFrom: string
  etaShipsText: string
  etaShipsOnly: string
  /** Express arrival window, `{n}` / `{min}` / `{max}` = minutes (`*Min*`) or hours (`*Hours*`, up to one decimal). */
  etaMinutes: string
  etaMinutesRange: string
  etaHours: string
  etaHoursRange: string
  /** Chip of an `on_demand` rate. */
  express: string
  /** Chip of a `same_day` rate. */
  sameDay: string
  cheapest: string
  fastest: string
  free: string
  pickupTitle: string
  /** Quote deadline, `{time}` = local time. */
  quoteToday: string
  quoteTomorrow: string
  /** `{date}` = short date + time. */
  quoteLater: string
  quoteSoon: string
  partial: string
  loading: string
  /** The quote expired or changed and the rates were reloaded. */
  requoted: string
  /** Tag of the recommended rate that balances price and arrival time (`layout="recommended"`). */
  bestValue: string
  /** Toggle of the other rates, `{n}` = how many. */
  moreOptions: string
  /** Title of the group of rates without a carrier. */
  otherCarriers: string
  /** The rates could not be quoted (`error`). */
  error: string
  retry: string
  /** The order reaches the free-shipping minimum: nothing to choose. */
  freeShipping: string
  freeShippingNote: string
  /** Screen-reader status when the rates are ready (`{n}` = how many). */
  ratesReady: string
}

const ES: DeliveryMessages = {
  etaOne: 'Llega en 1 día hábil',
  etaMany: 'Llega en {n} días hábiles',
  etaRange: 'Llega en {min} a {max} días hábiles',
  etaUpTo: 'Llega en máximo {max} días hábiles',
  etaFrom: 'Llega en {min} días hábiles o más',
  etaShipsOne: 'Envío el {date} · entrega en 1 día hábil después',
  etaShipsMany: 'Envío el {date} · entrega en {n} días hábiles después',
  etaShipsRange: 'Envío el {date} · entrega en {min}–{max} días hábiles después',
  etaShipsUpTo: 'Envío el {date} · entrega en máximo {max} días hábiles después',
  etaShipsFrom: 'Envío el {date} · entrega en {min} días hábiles o más después',
  etaShipsText: 'Envío el {date} · {eta}',
  etaShipsOnly: 'Envío el {date}',
  etaMinutes: 'Llega en {n} min',
  etaMinutesRange: 'Llega en {min} a {max} min',
  etaHours: 'Llega en {n} h',
  etaHoursRange: 'Llega en {min} a {max} h',
  express: 'Exprés',
  sameDay: 'Mismo día',
  cheapest: 'Más económico',
  fastest: 'Más rápido',
  free: 'Gratis',
  pickupTitle: 'Recoger en {name}',
  quoteToday: 'Precios de envío vigentes hasta las {time}.',
  quoteTomorrow: 'Precios de envío vigentes hasta mañana a las {time}.',
  quoteLater: 'Precios de envío vigentes hasta el {date}.',
  quoteSoon: 'Los precios de envío vencen pronto ({time}).',
  partial: 'Algunas paqueterías no respondieron a tiempo; estas son las opciones disponibles.',
  loading: 'Buscando opciones de envío…',
  requoted: 'Las tarifas de envío cambiaron y ya están actualizadas. Revisa tu envío antes de pagar.',
  bestValue: 'Recomendado',
  moreOptions: 'Ver más opciones ({n})',
  otherCarriers: 'Otras opciones',
  error: 'No pudimos consultar las opciones de envío en este momento.',
  retry: 'Intentar de nuevo',
  freeShipping: 'Envío gratis',
  freeShippingNote: 'Tu pedido ya incluye el envío: no tienes que elegir paquetería.',
  ratesReady: 'Opciones de envío listas ({n}).',
}

const EN: DeliveryMessages = {
  etaOne: 'Arrives in 1 business day',
  etaMany: 'Arrives in {n} business days',
  etaRange: 'Arrives in {min} to {max} business days',
  etaUpTo: 'Arrives in up to {max} business days',
  etaFrom: 'Arrives in {min}+ business days',
  etaShipsOne: 'Ships {date} · arrives in 1 business day after',
  etaShipsMany: 'Ships {date} · arrives in {n} business days after',
  etaShipsRange: 'Ships {date} · arrives in {min}–{max} business days after',
  etaShipsUpTo: 'Ships {date} · arrives in up to {max} business days after',
  etaShipsFrom: 'Ships {date} · arrives in {min}+ business days after',
  etaShipsText: 'Ships {date} · {eta}',
  etaShipsOnly: 'Ships {date}',
  etaMinutes: 'Arrives in {n} min',
  etaMinutesRange: 'Arrives in {min} to {max} min',
  etaHours: 'Arrives in {n} h',
  etaHoursRange: 'Arrives in {min} to {max} h',
  express: 'Express',
  sameDay: 'Same day',
  cheapest: 'Cheapest',
  fastest: 'Fastest',
  free: 'Free',
  pickupTitle: 'Pick up at {name}',
  quoteToday: 'Shipping prices valid until {time}.',
  quoteTomorrow: 'Shipping prices valid until tomorrow at {time}.',
  quoteLater: 'Shipping prices valid until {date}.',
  quoteSoon: 'Shipping prices expire soon ({time}).',
  partial: "We couldn't reach every carrier. These are the options available now.",
  loading: 'Looking for delivery options…',
  requoted: 'Shipping rates changed and are now up to date. Check your delivery before paying.',
  bestValue: 'Recommended',
  moreOptions: 'Show more options ({n})',
  otherCarriers: 'Other options',
  error: "We couldn't get delivery options right now.",
  retry: 'Try again',
  freeShipping: 'Free shipping',
  freeShippingNote: 'Shipping is included in your order: there is no carrier to choose.',
  ratesReady: 'Delivery options ready ({n}).',
}

/** Messages for a locale (`es*` default, `en*`), with optional overrides. */
export function deliveryMessages(locale?: string | null, overrides?: Partial<DeliveryMessages> | null): DeliveryMessages {
  const base = (locale ?? 'es-MX').toLowerCase().startsWith('en') ? EN : ES
  return overrides ? { ...base, ...overrides } : base
}

// A value that already ends in a period ("9:39 p.m.") does not get a second one from the template.
const fill = (tpl: string, vars: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')).replace(/\.\.$/, '.')

/** Commercial carrier name of a rate (`fedex` → "FedEx"); `null` without carrier. */
export function rateCarrier(rate: Pick<ShippingRate, 'carrier'>): string | null {
  return brandName(rate.carrier)
}

/**
 * Service name without the carrier repeated: "FedEx Express Saver" with carrier `fedex` → "Express Saver". Falls back
 * to the title when stripping would leave nothing.
 */
export function rateService(rate: Pick<ShippingRate, 'title' | 'carrier'>): string {
  const title = rate.title.trim()
  const carrier = rateCarrier(rate)
  if (!carrier) return title
  for (const prefix of [carrier, rate.carrier ?? '']) {
    if (!prefix) continue
    if (title.toLowerCase().startsWith(prefix.toLowerCase())) {
      const rest = title.slice(prefix.length).replace(/^[\s·:|-]+/, '')
      if (rest) return rest
    }
  }
  return title
}

function formatShipDay(value: string | null | undefined, locale: string): string | null {
  if (!value) return null
  const trimmed = value.trim()
  const bareDate = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
  const d = bareDate ? new Date(`${trimmed}T00:00:00Z`) : new Date(trimmed)
  if (Number.isNaN(d.getTime())) return null
  if (bareDate && d.toISOString().slice(0, 10) !== trimmed) return null
  try {
    return new Intl.DateTimeFormat(locale || 'es', { dateStyle: 'long', timeZone: 'UTC' }).format(d)
  } catch {
    return d.toISOString().slice(0, 10)
  }
}

/** Longest window a rate may declare (30 days, in minutes); same bound as Go `shipspec.MaxETAMinutes`. */
const MAX_ETA_MINUTES = 30 * 24 * 60
const declared = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/**
 * Express window in minutes (`x_eta_minutes_min/max`), by THE one rule shared with Go (`shipspec.ETAWindow.Validate`,
 * vector `shared/shipspec/testdata/eta.golden.json`): a one-sided pair is completed with the other bound; both bounds
 * must be whole minutes in 1..43200 and `min <= max`. A window that does not satisfy it is IGNORED (`null`), never
 * repaired (a swapped pair is not reordered). `null` too when the rate declares none.
 */
export function rateEtaWindowMinutes(rate: Pick<ShippingRate, 'x_eta_minutes_min' | 'x_eta_minutes_max'>): { min: number; max: number } | null {
  const a = declared(rate.x_eta_minutes_min) ? rate.x_eta_minutes_min : null
  const b = declared(rate.x_eta_minutes_max) ? rate.x_eta_minutes_max : null
  if (a === null && b === null) return null
  const lo = a ?? b!
  const hi = b ?? a!
  const ok = (n: number) => Number.isInteger(n) && n >= 1 && n <= MAX_ETA_MINUTES
  if (!ok(lo) || !ok(hi) || lo > hi) return null
  return { min: lo, max: hi }
}

const MINUTES_PER_DAY = 24 * 60

/**
 * One comparable arrival time in minutes: the express window when present, else business days (a day counts as 24 h:
 * only an order of magnitude, so a 90 minute rate beats any day-based one). `null` without a plazo.
 */
export function rateEtaMinutes(rate: Pick<ShippingRate, 'x_eta_minutes_min' | 'x_eta_minutes_max' | 'eta_days_min' | 'eta_days_max'>): number | null {
  const w = rateEtaWindowMinutes(rate)
  if (w) return w.max
  const d = rate.eta_days_max ?? rate.eta_days_min
  return typeof d === 'number' && Number.isFinite(d) ? d * MINUTES_PER_DAY : null
}

/** What the chip says: `express` (`on_demand`), `same_day`, or `null` (door, branch, pickup, legacy values and unknown ones). */
export type RateSpeed = 'express' | 'same_day'

export function rateSpeed(rate: Pick<ShippingRate, 'delivery_type'>): RateSpeed | null {
  const t = (rate.delivery_type ?? '').trim().toLowerCase()
  return t === 'on_demand' ? 'express' : t === 'same_day' ? 'same_day' : null
}

function etaFromMinutes(w: { min: number; max: number }, messages: DeliveryMessages, locale: string): string {
  const hours = w.max >= 120
  const f = (n: number) => {
    const v = hours ? Math.round((n / 60) * 10) / 10 : Math.round(n)
    try {
      return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v)
    } catch {
      return String(v)
    }
  }
  const lo = f(w.min)
  const hi = f(w.max)
  if (lo === hi) return fill(hours ? messages.etaHours : messages.etaMinutes, { n: hi })
  return fill(hours ? messages.etaHoursRange : messages.etaMinutesRange, { min: lo, max: hi })
}

export type RateEtaOptions = {
  /** Scheduled ship date (`YYYY-MM-DD` or RFC 3339) for preorder/backorder carts. */
  shipsOn?: string | null
  /** Locale for formatting `shipsOn` (defaults to `en` if English messages, else `es`). */
  locale?: string
}

/**
 * Arrival time of a rate: business days from the provider, else the server `eta` text as is.
 * When `options.shipsOn` is present (preorder/backorder), combines the scheduled ship date with
 * the carrier transit window instead of showing a misleading immediate-arrival estimate.
 */
export function rateEta(
  rate: Pick<ShippingRate, 'eta' | 'eta_days_min' | 'eta_days_max'> & Partial<Pick<ShippingRate, 'x_eta_minutes_min' | 'x_eta_minutes_max'>>,
  messages: DeliveryMessages = ES,
  options?: RateEtaOptions,
): string | null {
  // Express window (minutes/hours) wins over business days, unless the cart waits for a ship date (preorder/backorder).
  const window = options?.shipsOn ? null : rateEtaWindowMinutes(rate)
  if (window) return etaFromMinutes(window, messages, options?.locale ?? (messages === EN ? 'en' : 'es'))
  const { eta_days_min: min, eta_days_max: max } = rate
  const shipLocale = options?.locale ?? (messages === EN ? 'en' : 'es')
  const shipDate = options?.shipsOn ? formatShipDay(options.shipsOn, shipLocale) : null
  if (shipDate) {
    if (typeof min === 'number' && typeof max === 'number') {
      if (min === max) return min === 1 ? fill(messages.etaShipsOne, { date: shipDate }) : fill(messages.etaShipsMany, { date: shipDate, n: min })
      return fill(messages.etaShipsRange, { date: shipDate, min, max })
    }
    if (typeof max === 'number') return max === 1 ? fill(messages.etaShipsOne, { date: shipDate }) : fill(messages.etaShipsUpTo, { date: shipDate, max })
    if (typeof min === 'number') return min === 1 ? fill(messages.etaShipsOne, { date: shipDate }) : fill(messages.etaShipsFrom, { date: shipDate, min })
    if (rate.eta) return fill(messages.etaShipsText, { date: shipDate, eta: rate.eta })
    return fill(messages.etaShipsOnly, { date: shipDate })
  }
  if (typeof min === 'number' && typeof max === 'number') {
    if (min === max) return min === 1 ? messages.etaOne : fill(messages.etaMany, { n: min })
    return fill(messages.etaRange, { min, max })
  }
  if (typeof max === 'number') return max === 1 ? messages.etaOne : fill(messages.etaUpTo, { max })
  if (typeof min === 'number') return min === 1 ? messages.etaOne : fill(messages.etaFrom, { min })
  return rate.eta ?? null
}

export type RateBadge = 'cheapest' | 'fastest'

const costOf = (r: ShippingRate) => {
  const n = Number(r.cost.amount)
  return Number.isFinite(n) ? n : null
}
const daysOf = rateEtaMinutes

/**
 * Badges per rate id. Only with two or more rates, only when one rate is strictly the cheapest (same currency) or
 * strictly the fastest: a tie gets no badge, so the badge always tells the buyer something.
 */
export function rateBadges(rates: readonly ShippingRate[]): Map<string, RateBadge[]> {
  const out = new Map<string, RateBadge[]>()
  if (rates.length < 2) return out
  const add = (id: string, b: RateBadge) => out.set(id, [...(out.get(id) ?? []), b])
  const unique = (values: Array<[string, number | null]>) => {
    const known = values.filter((v): v is [string, number] => v[1] !== null)
    if (known.length < 2) return null
    const min = Math.min(...known.map((v) => v[1]))
    const winners = known.filter((v) => v[1] === min)
    return winners.length === 1 ? winners[0]![0] : null
  }
  const currencies = new Set(rates.map((r) => r.cost.currency_code))
  if (currencies.size === 1) {
    const id = unique(rates.map((r) => [r.id, costOf(r)]))
    if (id) add(id, 'cheapest')
  }
  const fast = unique(rates.map((r) => [r.id, daysOf(r)]))
  if (fast) add(fast, 'fastest')
  return out
}

/** Earliest `expires_at` of the rates (the deadline of the whole list), or `null`. */
export function quoteDeadline(rates: readonly Pick<ShippingRate, 'expires_at'>[]): Date | null {
  let best: Date | null = null
  for (const r of rates) {
    if (!r.expires_at) continue
    const d = new Date(r.expires_at)
    if (Number.isNaN(d.getTime())) continue
    if (!best || d < best) best = d
  }
  return best
}

export type QuoteNote = { text: string; soon: boolean }

/**
 * One human note for the quote deadline, in the buyer's time zone (or `timeZone`): "valid until 9:39 p.m.", "until
 * tomorrow at…", "until Oct 24, …", or "expire soon" within `soonMinutes` (default 15). `null` when already past.
 */
export function quoteNote(
  deadline: Date | null,
  opts: { locale?: string; now?: Date; timeZone?: string; soonMinutes?: number; messages?: DeliveryMessages } = {},
): QuoteNote | null {
  if (!deadline) return null
  const now = opts.now ?? new Date()
  const left = deadline.getTime() - now.getTime()
  if (left <= 0) return null
  const m = opts.messages ?? ES
  const locale = opts.locale ?? 'es-MX'
  const tz = opts.timeZone ? { timeZone: opts.timeZone } : {}
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', ...tz }).format(deadline)
  if (left <= (opts.soonMinutes ?? 15) * 60_000) return { text: fill(m.quoteSoon, { time }), soon: true }
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', ...tz }).format(d)
  if (day(deadline) === day(now)) return { text: fill(m.quoteToday, { time }), soon: false }
  if (day(deadline) === day(new Date(now.getTime() + 86_400_000))) return { text: fill(m.quoteTomorrow, { time }), soon: false }
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', ...tz }).format(deadline)
  return { text: fill(m.quoteLater, { date }), soon: false }
}

/** Error codes a server uses (or will use) when the chosen rate is no longer quotable. */
const QUOTE_CODES = new Set(['quote_expired', 'rate_expired', 'rate_changed', 'rate_unavailable', 'rate_not_found', 'stale_rate', 'invalid_rate'])

/**
 * `true` when saving a shipping rate failed because the quote expired or the rates changed, so the shop should reload
 * the rates (and keep the address) instead of showing a generic failure. Recognizes the explicit codes
 * (`quote_expired`, `rate_expired`…, any status), a `409`, and the generic `422` on the rate field that older servers
 * answer when the provider re-quoted with new ids. 5xx and other 4xx stay real failures.
 */
export function isQuoteChange(err: { status?: number; code?: string | null; field?: string | null } | null | undefined): boolean {
  if (!err) return false
  if (err.code && QUOTE_CODES.has(err.code)) return true
  if (err.status === 409) return true
  return err.status === 422 && (err.field === 'rate_id' || err.field === 'delivery' || err.field === 'delivery.rate_id' || !err.field)
}

/**
 * The rate of a fresh quote that matches the one the buyer had chosen (same carrier and service), so a re-quote keeps
 * the choice even though the provider issued new ids. `null` when that service is no longer offered.
 */
export function matchRate<R extends Pick<ShippingRate, 'id' | 'carrier' | 'service_code' | 'title'>>(previous: Pick<ShippingRate, 'carrier' | 'service_code' | 'title'> | null | undefined, rates: readonly R[]): R | null {
  if (!previous) return null
  const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
  const sameCarrier = (r: R) => norm(r.carrier) === norm(previous.carrier)
  if (previous.service_code) {
    const hit = rates.find((r) => sameCarrier(r) && norm(r.service_code) === norm(previous.service_code))
    if (hit) return hit
  }
  return rates.find((r) => sameCarrier(r) && norm(r.title) === norm(previous.title)) ?? null
}
