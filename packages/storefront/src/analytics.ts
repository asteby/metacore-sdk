/**
 * First-party storefront analytics: the event CONTRACT (names, allowed props, limits, privacy rules) and the traffic
 * classifier. Pure functions, no DOM and no I/O, so the same code runs in the browser (`@asteby/storefront-react/analytics`),
 * in the store server and in tests that mirror the backend validator.
 *
 * Privacy by contract: no IP, no email/phone/name/address, no query string, no visible order number. Every prop is on an
 * allow-list with a type and a bound; whatever is not listed is dropped, whatever looks like PII is dropped. The AI-traffic
 * lists are NOT redefined here: they are the ones of the SEO kit (`seo-kit.ts`), which also drive `robots.txt`.
 */
import { AI_SEARCH_AGENTS, AI_SOURCE_NAMES, AI_TRAINING_AGENTS, AI_USER_AGENTS, WEB_SEARCH_AGENTS, aiReferrer } from './seo-kit.js'
import type { UtmSnapshot } from './utm.js'

/** Version of the envelope (`v`). */
export const ANALYTICS_VERSION = 1
/** Version of the host/UA lists and rules of `classifyTraffic`; bump it when the classification can change. */
export const CLASSIFIER_VERSION = 1

/**
 * Headers for the authenticated storefront server relay. Enable geography only
 * behind an ingress that overwrites both location headers and blocks direct
 * access to the storefront origin. Browser analytics never sets these headers.
 */
export function analyticsRelayHeaders(
  incoming: Pick<Headers, 'get'>,
  geoProvider: false | 'proxy' | 'cloudflare' = false,
): Record<string, string> {
  const headers: Record<string, string> = {}
  const userAgent = incoming.get('user-agent')
  if (userAgent) headers['User-Agent'] = userAgent.slice(0, 300)
  if (!geoProvider) return headers

  const cloudflare = geoProvider === 'cloudflare'
  const country = incoming.get(cloudflare ? 'cf-ipcountry' : 'x-asteby-visitor-country')?.trim().toUpperCase()
  if (!country || !/^[A-Z]{2}$/.test(country) || country === 'XX' || country === 'ZZ') return headers
  headers['X-Storefront-Analytics-Country'] = country

  const code = incoming.get(cloudflare ? 'cf-region-code' : 'x-asteby-visitor-region')?.trim().toUpperCase()
  const region = cloudflare && code && !code.includes('-') ? `${country}-${code}` : code
  if (region?.startsWith(`${country}-`) && /^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(region)) {
    headers['X-Storefront-Analytics-Region'] = region
  }
  return headers
}

/** Hard limits of one batch (`POST` body): the sender splits to them, the receiver rejects above them. */
export const ANALYTICS_LIMITS = {
  maxBatchBytes: 32 * 1024,
  maxBatchEvents: 50,
  /** Longest identifier-like string (handles, sku, ids). */
  maxIdLength: 96,
  /** Longest free text (vehicle label, error message). */
  maxTextLength: 200,
  /** Longest normalized search query. */
  maxQueryLength: 80,
  maxPathLength: 120,
} as const

/** Consent levels of the browser side. `none` sends nothing; `essential` is anonymous and cookie-less; `full` adds a persistent visitor id. */
export const CONSENT_LEVELS = ['none', 'essential', 'full'] as const
export type ConsentLevel = (typeof CONSENT_LEVELS)[number]

// ---------------------------------------------------------------------------
// Event catalog: `domain.verb` names (the addon event-bus grammar) and the allowed props of each
// ---------------------------------------------------------------------------

/** The grammar every event name follows (same as the addon bus). */
export const EVENT_NAME_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/

/**
 * Prop kinds. `id`: stable identifier (no spaces). `text`: bounded free text that is dropped when it looks like PII.
 * `int` >= 0, `num` finite, `bool`. An array is a closed set of strings.
 */
type PropKind = 'id' | 'text' | 'int' | 'num' | 'bool' | readonly string[]

const TARGET_KINDS = ['link', 'button', 'banner', 'menu', 'brand'] as const
const CART_SOURCES = ['pdp', 'listing', 'upsell', 'drawer'] as const
const SEARCH_PROPS = { q_norm: 'text', q_redacted: 'bool', results: 'int', source: ['suggest', 'page'] } as const

/** Allowed props per event. Adding an event or a prop is a contract change (bump `ANALYTICS_VERSION` when it is not backwards compatible). */
export const EVENT_SPECS = {
  'session.start': { landing_route: 'id', ref_class: 'id', ref_host: 'id', ai_source: 'id' },
  'page.view': { route: 'id', status: 'int', nav: ['hard', 'spa'] },
  'page.leave': { dwell_ms: 'int', scroll_max_pct: 'int', sections_seen: 'int' },
  'section.view': { section_id: 'id', index: 'int', block_id: 'id' },
  'click.cta': { target_id: 'id', target_kind: TARGET_KINDS, section_id: 'id', dest_route: 'id' },
  'click.outbound': { dest_host: 'id' },
  'product.view': { handle: 'id', sku: 'id', price: 'num', currency: 'id', in_stock: 'bool', has_fitment: 'bool' },
  'listing.view': { kind: ['collection', 'search', 'vehicle'], handle: 'id', results: 'int', page: 'int', filters_n: 'int', sort: 'id' },
  'search.query': SEARCH_PROPS,
  'search.empty': SEARCH_PROPS,
  'vehicle.select': { make: 'text', year: 'int', model: 'text', engine: 'text', matched_products: 'int', source: ['selector', 'url'] },
  'vehicle.clear': {},
  'cart.add': { handle: 'id', sku: 'id', qty: 'int', value: 'num', currency: 'id', source: CART_SOURCES },
  'cart.remove': { handle: 'id', sku: 'id', qty: 'int', value: 'num', currency: 'id', source: CART_SOURCES },
  'cart.view': { items: 'int', value: 'num', currency: 'id' },
  'checkout.start': { value: 'num', currency: 'id', items: 'int', guest: 'bool' },
  'checkout.step': { step: 'id', delivery_kind: 'id' },
  'checkout.error': { code: 'id', step: 'id' },
  'order.placed': { order_ref: 'id', value: 'num', currency: 'id', items: 'int', payment_kind: 'id' },
  'contact.whatsapp': { context: ['product', 'cart', 'order', 'generic'], source: ['bubble', 'link'], handle: 'id' },
  'contact.phone': { kind: 'id', branch_id: 'id' },
  'contact.email': { kind: 'id', branch_id: 'id' },
  'contact.map': { kind: 'id', branch_id: 'id' },
  'form.submit': { form_id: 'id', ok: 'bool' },
  'error.client': { error_type: 'id', route: 'id', msg: 'text' },
  'bot.fetch': { bot: 'id', bot_class: ['ai_user_agent', 'ai_search_crawler', 'ai_training_crawler', 'search_crawler', 'other_bot'], route_kind: 'id', status: 'int', count: 'int' },
} as const satisfies Record<string, Record<string, PropKind>>

export type EventName = keyof typeof EVENT_SPECS
export const EVENT_NAMES = Object.keys(EVENT_SPECS) as EventName[]

type KindValue<K> = K extends 'int' | 'num' ? number : K extends 'bool' ? boolean : K extends readonly string[] ? K[number] : string
/** The props a caller may pass for event `N` (all optional: missing ones are simply not sent). */
export type EventProps<N extends EventName = EventName> = { -readonly [K in keyof (typeof EVENT_SPECS)[N]]?: KindValue<(typeof EVENT_SPECS)[N][K]> }

export function isEventName(name: unknown): name is EventName {
  return typeof name === 'string' && Object.hasOwn(EVENT_SPECS, name)
}

// ---------------------------------------------------------------------------
// PII guards and value cleaning
// ---------------------------------------------------------------------------

/**
 * True when a string looks like personal data: an `@` (email) or a phone-like digit run: 7+ consecutive digits, 7+ digits
 * joined by `. - ( )`, or 10+ digits when spaces join them too (so "ford 2015 2018" survives and "55 1234 5678" does not).
 */
export function looksLikePii(value: string): boolean {
  return value.includes('@') || /\d{7,}/.test(value) || /\d(?:[.\-()]*\d){6,}/.test(value) || /(?:\d[\s.\-()]*){10,}/.test(value)
}

/** Truncate to `max` code points. */
const clip = (s: string, max: number) => Array.from(s).slice(0, max).join('')

export type NormalizedQuery = { q: string; redacted: boolean }

/**
 * A search as it may be stored: lower case, no accents, single spaces, at most 80 characters. A query that looks like PII
 * (see `looksLikePii`) is DISCARDED, not masked: `{ q: '', redacted: true }`.
 */
export function normalizeQuery(raw: string | null | undefined): NormalizedQuery {
  const q = (raw ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!q) return { q: '', redacted: false }
  if (looksLikePii(q)) return { q: '', redacted: true }
  return { q: clip(q, ANALYTICS_LIMITS.maxQueryLength).trim(), redacted: false }
}

const ID = /^[\p{L}\p{N}_.:\-/]+$/u

function cleanValue(kind: PropKind, v: unknown): string | number | boolean | undefined {
  if (kind === 'bool') return typeof v === 'boolean' ? v : undefined
  if (kind === 'int' || kind === 'num') {
    if (typeof v !== 'number' || !Number.isFinite(v)) return undefined
    const n = Math.min(Math.max(v, kind === 'int' ? 0 : -1e9), 1e9)
    return kind === 'int' ? Math.round(n) : Math.round(n * 100) / 100
  }
  if (typeof v !== 'string') return undefined
  if (Array.isArray(kind)) return (kind as readonly string[]).includes(v) ? v : undefined
  if (kind === 'id') return v.length <= ANALYTICS_LIMITS.maxIdLength && ID.test(v) ? v : undefined
  const text = v.replace(/\s+/g, ' ').trim()
  return text && !looksLikePii(text) ? clip(text, ANALYTICS_LIMITS.maxTextLength) : undefined
}

export type CleanProps = Record<string, string | number | boolean>

/** The props of event `name` reduced to the allow-list. `null` for an unknown event. Search text goes through `normalizeQuery`. */
export function sanitizeProps(name: string, props: Record<string, unknown> | null | undefined): CleanProps | null {
  if (!isEventName(name)) return null
  const spec: Record<string, PropKind> = EVENT_SPECS[name]
  const out: CleanProps = {}
  const input = props ?? {}
  for (const key of Object.keys(spec)) {
    if (key === 'q_norm') {
      if (typeof input.q_norm === 'string') {
        const { q, redacted } = normalizeQuery(input.q_norm)
        if (q) out.q_norm = q
        if (redacted) out.q_redacted = true
      }
      continue
    }
    if (key === 'q_redacted' && out.q_redacted) continue
    const v = cleanValue(spec[key]!, input[key])
    if (v !== undefined) out[key] = v
  }
  return out
}

/** Keeps the path template: no query, no hash, bounded (`/productos/:handle`, never a concrete shopper-specific URL). */
export function normalizePath(path: string | null | undefined): string {
  const p = (path ?? '').split(/[?#]/)[0]!.trim()
  return clip(p.startsWith('/') ? p : `/${p}`, ANALYTICS_LIMITS.maxPathLength)
}

// ---------------------------------------------------------------------------
// Traffic classification
// ---------------------------------------------------------------------------

export const TRAFFIC_CHANNELS = ['direct', 'organic_search', 'paid', 'social', 'email', 'referral', 'ai_referral', 'ai_agent', 'bot'] as const
export type TrafficChannel = (typeof TRAFFIC_CHANNELS)[number]
/** The four kinds of AI traffic; they are never summed into one number. */
export const AI_CLASSES = ['ai_referral', 'ai_user_agent', 'ai_search_crawler', 'ai_training_crawler'] as const
export type AiClass = (typeof AI_CLASSES)[number]

export type TrafficInput = {
  /** `document.referrer` (browser) or the `Referer` header. */
  referrer?: string | null
  utm?: UtmSnapshot | null
  /** `navigator.userAgent` / `User-Agent` header. UA is self-declared: the result is "claimed", not verified. */
  userAgent?: string | null
  /** The store's own host: a referrer from it (or a subdomain) is internal navigation, not a source. */
  ownHost?: string | null
}
export type TrafficClass = {
  channel: TrafficChannel
  ai_class: AiClass | null
  /** Assistant name (`chatgpt`, `perplexity`, ...) or the crawler/agent token. */
  ai_source: string | null
  /** Name of the bot, human or AI, when the UA is one. */
  bot: string | null
  /** Host of the external referrer (never the URL). */
  ref_host: string | null
  version: number
}

// Host labels, not URLs: `google` matches google.com, www.google.com.mx...
const SEARCH_LABELS = ['google', 'bing', 'duckduckgo', 'yahoo', 'baidu', 'yandex', 'ecosia', 'brave', 'startpage']
const SOCIAL_LABELS = ['facebook', 'fb', 'instagram', 'twitter', 'tiktok', 'youtube', 'pinterest', 'linkedin', 'reddit', 'whatsapp', 'telegram', 'threads']
const SOCIAL_HOSTS = ['x.com', 't.co', 'lnkd.in', 'wa.me']
const PAID_MEDIUM = /^(cpc|ppc|cpm|cpv|paid|paidsearch|paid[-_ ]?social|display|retargeting|ads?)$/
const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, '')

const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

function hostOf(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:' ? bareHost(u.hostname) : null
  } catch {
    return null
  }
}

/** External referrer host, or `null` when there is none, it is unparsable or it is the store itself. */
export function referrerHost(referrer: string | null | undefined, ownHost?: string | null): string | null {
  const host = hostOf(referrer)
  if (!host) return null
  const own = ownHost ? bareHost(ownHost.replace(/:\d+$/, '')) : ''
  return own && (host === own || host.endsWith(`.${own}`)) ? null : host
}

/** Assistant name from `utm_source` (`chatgpt.com`, `chatgpt`, `perplexity`), or null. ChatGPT tags its outgoing links with `utm_source=chatgpt.com`. */
function aiFromUtm(source: string | undefined): string | null {
  const s = lc(source)
  if (!s) return null
  const host = aiReferrer(`https://${s}/`)
  if (host) return AI_SOURCE_NAMES[host as keyof typeof AI_SOURCE_NAMES]
  return Object.values(AI_SOURCE_NAMES).find((n) => n === s) ?? null
}

type UaGroup = { agents: readonly string[]; cls: AiClass | 'search_crawler' }
// Order matters: an AI user agent is checked before its vendor's crawlers.
const UA_GROUPS: readonly UaGroup[] = [
  { agents: AI_USER_AGENTS, cls: 'ai_user_agent' },
  { agents: AI_SEARCH_AGENTS, cls: 'ai_search_crawler' },
  { agents: AI_TRAINING_AGENTS, cls: 'ai_training_crawler' },
  { agents: WEB_SEARCH_AGENTS, cls: 'search_crawler' },
]
const GENERIC_BOT = /(?:bot|crawler|spider)\b|\b(?:slurp|headless|lighthouse|python-requests|curl|wget|httpclient|scrapy|facebookexternalhit)\b/i

/** The bot a User-Agent declares: its token, its class and whether it is one of the four AI classes. `null` for a browser. */
export function classifyUserAgent(userAgent: string | null | undefined): { bot: string; class: AiClass | 'search_crawler' | 'other_bot' } | null {
  const ua = lc(userAgent)
  if (!ua) return null
  for (const g of UA_GROUPS) {
    const hit = g.agents.find((a) => ua.includes(a.toLowerCase()))
    if (hit) return { bot: hit, class: g.cls }
  }
  const generic = GENERIC_BOT.exec(ua)
  return generic ? { bot: generic[0].toLowerCase(), class: 'other_bot' } : null
}

/**
 * Channel of a visit from what the request declares, in this priority: bot / AI agent (UA), AI referral (referrer or
 * `utm_source`), paid, email, social, organic search, other referral, direct. The AI lists are the SEO kit's. It is a
 * heuristic: apps that send no referrer land as `direct`, and a UA can be forged, so report it as claimed.
 */
export function classifyTraffic(input: TrafficInput): TrafficClass {
  const ref_host = referrerHost(input.referrer, input.ownHost)
  const base = { ref_host, version: CLASSIFIER_VERSION }
  const ua = classifyUserAgent(input.userAgent)
  if (ua) {
    const ai = ua.class === 'ai_user_agent' || ua.class === 'ai_search_crawler' || ua.class === 'ai_training_crawler'
    return { ...base, channel: ua.class === 'ai_user_agent' ? 'ai_agent' : 'bot', ai_class: ai ? (ua.class as AiClass) : null, ai_source: ai ? ua.bot : null, bot: ua.bot }
  }
  const utm = input.utm ?? {}
  const refAi = input.referrer ? aiReferrer(input.referrer) : null
  const aiSource = aiFromUtm(utm.utm_source) ?? (refAi ? AI_SOURCE_NAMES[refAi as keyof typeof AI_SOURCE_NAMES] : null)
  if (aiSource) return { ...base, channel: 'ai_referral', ai_class: 'ai_referral', ai_source: aiSource, bot: null }
  const human = { ...base, ai_class: null, ai_source: null, bot: null }
  const medium = lc(utm.utm_medium)
  const source = lc(utm.utm_source)
  if (PAID_MEDIUM.test(medium)) return { ...human, channel: 'paid' }
  if (/^e-?mail$|^newsletter$/.test(medium) || /^e-?mail$|^newsletter$/.test(source)) return { ...human, channel: 'email' }
  const labels = ref_host ? ref_host.split('.') : []
  if (/^social/.test(medium) || (ref_host && (SOCIAL_HOSTS.includes(ref_host) || SOCIAL_LABELS.some((l) => labels.includes(l))))) return { ...human, channel: 'social' }
  if (medium === 'organic' || (ref_host && SEARCH_LABELS.some((l) => labels.includes(l)))) return { ...human, channel: 'organic_search' }
  return { ...human, channel: ref_host ? 'referral' : 'direct' }
}

// ---------------------------------------------------------------------------
// Envelope (batch) and its validator (the receiver mirrors it; never trusts the client)
// ---------------------------------------------------------------------------

export const VIEWPORTS = ['sm', 'md', 'lg'] as const

/** Sent once per batch. `vid` only exists with `full` consent; the channel fields are re-derived by the receiver. */
export type AnalyticsContext = {
  store: string
  market: string
  locale?: string
  sid: string
  vid?: string
  consent: Exclude<ConsentLevel, 'none'>
  ref_host?: string
  ref_class?: TrafficChannel
  utm?: UtmSnapshot
  landing_route?: string
  viewport?: (typeof VIEWPORTS)[number]
  /** DNT / GPC was on when the batch was built. */
  dnt?: boolean
}

export type AnalyticsEvent<N extends EventName = EventName> = {
  /** Unique per event: the receiver uses it for idempotency (a retried batch counts once). */
  id: string
  name: N
  /** Milliseconds relative to the batch's `sent_at` (<= 0): the client clock only orders events, the receiver owns time. */
  t: number
  /** Per-session counter. */
  seq: number
  route?: string
  path?: string
  props: EventProps<N>
}

export type AnalyticsBatch = { v: typeof ANALYTICS_VERSION; batch_id: string; sent_at: number; ctx: AnalyticsContext; events: AnalyticsEvent[] }

const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const idOf = (v: unknown) => cleanValue('id', v) as string | undefined
const intOf = (v: unknown) => cleanValue('int', v) as number | undefined

/** The context reduced to the allow-list, or `null` when its required fields are missing. */
export function sanitizeContext(input: unknown): AnalyticsContext | null {
  if (!record(input)) return null
  const store = idOf(input.store)
  const market = idOf(input.market)
  const sid = idOf(input.sid)
  const consent = input.consent === 'essential' || input.consent === 'full' ? input.consent : undefined
  if (!store || !market || !sid || !consent) return null
  const ctx: AnalyticsContext = { store, market, sid, consent }
  const locale = idOf(input.locale)
  if (locale) ctx.locale = locale
  // A persistent id only exists with full consent: an essential batch that carries one is stripped, not trusted.
  const vid = idOf(input.vid)
  if (vid && consent === 'full') ctx.vid = vid
  const refHost = idOf(input.ref_host)
  if (refHost) ctx.ref_host = refHost
  if (typeof input.ref_class === 'string' && (TRAFFIC_CHANNELS as readonly string[]).includes(input.ref_class)) ctx.ref_class = input.ref_class as TrafficChannel
  if (record(input.utm)) {
    const utm: UtmSnapshot = {}
    for (const f of UTM_FIELDS) {
      const v = cleanValue('text', input.utm[f])
      if (typeof v === 'string') utm[f] = v
    }
    if (Object.keys(utm).length) ctx.utm = utm
  }
  const landing = idOf(input.landing_route)
  if (landing) ctx.landing_route = landing
  if ((VIEWPORTS as readonly unknown[]).includes(input.viewport)) ctx.viewport = input.viewport as AnalyticsContext['viewport']
  if (typeof input.dnt === 'boolean') ctx.dnt = input.dnt
  return ctx
}

/** One event reduced to the contract; `null` when its name is unknown or its envelope fields are invalid. */
export function sanitizeEvent(input: unknown): AnalyticsEvent | null {
  if (!record(input) || !isEventName(input.name)) return null
  const id = idOf(input.id)
  const props = sanitizeProps(input.name, record(input.props) ? input.props : null)
  if (!id || !props || typeof input.t !== 'number' || !Number.isFinite(input.t)) return null
  const event: AnalyticsEvent = { id, name: input.name, t: Math.max(-86_400_000, Math.min(0, Math.round(input.t))), seq: intOf(input.seq) ?? 0, props }
  const route = idOf(input.route)
  if (route) event.route = route
  if (typeof input.path === 'string' && input.path) event.path = normalizePath(input.path)
  return event
}

export type SanitizedBatch = { batch: AnalyticsBatch; dropped: number }

/**
 * Validates and reduces a whole batch (an object or its JSON text). `null` when it is not a v1 batch, its context is
 * invalid, it is over `maxBatchBytes` / `maxBatchEvents`, or no event survives. Dropped events are counted.
 */
export function sanitizeBatch(input: unknown): SanitizedBatch | null {
  let raw = input
  if (typeof input === 'string') {
    if (input.length > ANALYTICS_LIMITS.maxBatchBytes) return null
    try { raw = JSON.parse(input) } catch { return null }
  }
  if (!record(raw) || raw.v !== ANALYTICS_VERSION || !Array.isArray(raw.events) || raw.events.length > ANALYTICS_LIMITS.maxBatchEvents) return null
  const batch_id = idOf(raw.batch_id)
  const ctx = sanitizeContext(raw.ctx)
  if (!batch_id || !ctx || typeof raw.sent_at !== 'number' || !Number.isFinite(raw.sent_at)) return null
  const events = raw.events.map(sanitizeEvent).filter((e): e is AnalyticsEvent => e !== null)
  if (!events.length) return null
  return { batch: { v: ANALYTICS_VERSION, batch_id, sent_at: Math.round(raw.sent_at), ctx, events }, dropped: raw.events.length - events.length }
}
