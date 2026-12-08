import type { AccountDeleteInput, CustomerSessionInfo, DataExportFile, ReauthInput, ReauthResult } from './account-settings.js'
import { CANCEL_UNSUPPORTED, StorefrontError, defaultCodeForStatus } from './errors.js'
import { isValidPoint, type GeoPoint } from './geo.js'
import { isTokenPublishable } from './money.js'
import { normalizeTrackingView } from './tracking.js'
import type { StorefrontDestinationProfile } from './destination.js'
import {
  accountListQuery,
  appendParams,
  productListQuery,
  type ArticleListParams,
  type CollectionListParams,
  type InvoiceListParams,
  type OrderListParams,
  type PaginationParams,
  type ShipmentListParams,
  type ProductListParams,
  type QueryParams,
} from './query.js'
import type {
  InvoiceConnection,
  InvoiceListNode,
  OrderRef,
  ShipmentConnection,
  TrackingLookupInput,
  TrackingLookupResult,
  ShipmentListNode,
  Address,
  AddressInput,
  Article,
  Cart,
  CartBuyerInput,
  CartReminderOptOutResult,
  CartReminderRedeemResult,
  CartLineInput,
  CartLineUpdateInput,
  CartRecommendations,
  PaymentAttemptResult,
  PaymentConfig,
  PaymentSubmitInput,
  PromotionsList,
  RecommendationPlacement,
  CheckoutInput,
  CheckoutCancelReason,
  CheckoutCancelResult,
  CheckoutResult,
  Collection,
  Connection,
  Customer,
  CustomerIdentifier,
  CustomerCapabilities,
  CustomerUpdateInput,
  CustomerPasswordLoginInput,
  CustomerRegisterInput,
  CustomerRegisterResult,
  CustomerResetPasswordInput,
  CustomerSession,
  CustomerSessionInput,
  CustomerSetPasswordInput,
  CustomerEmailChangeConfirmInput,
  CustomerEmailChangeInput,
  CustomerEmailChangeRequested,
  CustomerEmailCodeInput,
  CustomerVerifyRegistrationInput,
  DeliveryInput,
  DeliveryOptions,
  PaymentMethods,
  FiscalProfile,
  FiscalProfileInput,
  InvoiceFile,
  InvoiceFileKind,
  InvoiceRequest,
  Location,
  LocationListParams,
  NearestLocation,
  InvoiceResult,
  Menu,
  Order,
  Page,
  PendingPayment,
  Product,
  ProductConnection,
  Region,
  RegionPostalCode,
  AddressSuggestions,
  ReturnRequest,
  ReturnRequestInput,
  Shop,
  RestockSubscriptionInput,
  RestockSubscriptionResult,
  StockLevel,
  TagFacets,
  TagFacetsParams,
  StorefrontErrorBody,
  MyReview,
  OrderReviewProduct,
  ReviewEligibility,
  ReviewGrant,
  ReviewImportItem,
  ReviewImportResult,
  ReviewInput,
  ReviewList,
  ReviewListParams,
  ReviewPatch,
  Subject,
  SubjectInput,
  SubjectKind,
  SubjectPatch,
  Theme,
  TokenIntrospection,
} from './types.js'

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

/** Context passed to `onRequest` / `onResponse` hooks. */
export type StorefrontRequestContext = {
  method: string
  /** Absolute URL, including the query string. */
  url: string
  /** Route path relative to `baseUrl`, e.g. `/storefront/products/abc`. */
  path: string
  /** Final `RequestInit` (headers already merged). Hooks may mutate it. */
  init: RequestInit & { headers: Headers }
  /** Per-call options as given by the caller. */
  options: RequestOptions
}

export type StorefrontResponseContext = StorefrontRequestContext & {
  response: Response
  /** Milliseconds spent waiting for the response. */
  durationMs: number
}

export type StorefrontClientOptions = {
  /** Base URL of the gateway, e.g. `https://ops.example.com/api/gw`. Routes are appended as `/storefront/...`. */
  baseUrl: string
  /**
   * `pk_...` (browser) or `sk_...` (server only). Sent as `Authorization: Bearer <token>`. A function is called on
   * EVERY request, so a token read from a file (`createFileTokenSource` in `@asteby/storefront/node`) can rotate
   * without restarting the server.
   */
  token: string | (() => string)
  /** Buyer session (`X-Customer-Token`) for `/storefront/customer/*` routes. */
  customerToken?: string | null
  /** Custom fetch (defaults to `globalThis.fetch`). */
  fetch?: FetchLike
  /** Sent as `Accept-Language`. */
  locale?: string
  /**
   * Public host of the storefront (`godsnutrition.com`), sent as `X-Storefront-Domain`. Platform (`pt_`)
   * tokens need it to pick the organization; with an org-scoped token it only scopes the market.
   */
  domain?: string
  /**
   * Market the request is for (`mx`, `us`), sent as `<domain>#<market>` in `X-Storefront-Domain`. It lets ONE
   * public domain serve several markets (the storefront routes by path prefix, e.g. `/us`): OPS honors it
   * when the organization has that market active and otherwise falls back to the domain's own market.
   * Ignored without `domain`.
   */
  market?: string
  /**
   * Destination the request is for (`StorefrontDestination.code`, from `sf.destinations.profile()`), sent as
   * `X-Storefront-Destination` next to `X-Storefront-Domain: <host>`. OPS resolves (organization, branch) with it and answers
   * an error for one it does not know: there is no fallback. With `destination`, `market` is ignored (it stays only as the
   * read alias `<host>#<market>` for stores that still use it).
   */
  destination?: string
  /** Extra headers on every request. */
  headers?: Record<string, string>
  /**
   * IP address of the shopper, for SERVER-side calls (SSR, route actions) made with an
   * `sk_`/`pt_` token. Sent as `X-Storefront-Client-IP`, which the gateway honors only for
   * tokens issued with the `trust_client_ip` option: the rate limit is then charged per
   * shopper instead of to the store's single token bucket, and the OTP flow limits the
   * shopper's IP instead of the server's. Pass the IP from your own connection or trusted
   * proxy, never from a header the browser can forge. Never sent with a `pk_` token (the
   * gateway already separates those by caller IP). Invalid values are dropped.
   */
  clientIp?: string | null
  /** Abort requests that take longer than this (default: no timeout). */
  timeoutMs?: number
  /**
   * Runs before every request. Return a `Response` to short-circuit the
   * network (e.g. an SSR cache hit); return nothing to continue.
   */
  onRequest?: (ctx: StorefrontRequestContext) => void | Response | Promise<void | Response>
  /** Runs after every response (including short-circuited ones), before parsing. */
  onResponse?: (ctx: StorefrontResponseContext) => void | Promise<void>
}

/** Per-call options. Unknown keys (e.g. Next.js `next`) are forwarded to `fetch` as-is. */
/** Query of `client.addressSuggest`. */
export type AddressSuggestParams = {
  /** What the shopper typed so far (at least 3 characters). */
  q: string
  /** ISO 3166-1 alpha-2 of the address: candidates of another country are dropped. */
  country?: string
  /** Postal code already chosen: candidates of another code or state are dropped. */
  zip?: string
  /** 1 to 8 (server default 5). */
  limit?: number
  /** Bias point (with `lng`): ranks nearby first, never filters. */
  lat?: number
  lng?: number
  /** Language of the labels (`es`, `en`). Default: `Accept-Language`. */
  locale?: string
}

export type RequestOptions = {
  cache?: RequestCache
  signal?: AbortSignal
  /** Framework fetch extensions, forwarded verbatim (e.g. `{ revalidate: 60, tags: ['products'] }`). */
  next?: Record<string, unknown>
  headers?: Record<string, string>
  /** Overrides the client-level timeout for this call. */
  timeoutMs?: number
  /** Overrides the client-level customer token for this call. */
  customerToken?: string | null
  /** Overrides the client-level shopper IP for this call (see `StorefrontClientOptions.clientIp`). */
  clientIp?: string | null
  /** Review grant of a guest buyer (`reviews.grant`), sent as `X-Review-Grant`. */
  reviewGrant?: string | null
  /**
   * Language of the CONTENT for this call (`es`, `en`; a region like `es-US` is reduced to `es`). Overrides the client-level
   * `locale`. Sent as `X-Storefront-Locale` and `Accept-Language`, and on reads (`GET`) also as an explicit `?locale=` so
   * a cache keyed by URL (CDN, gateway) keeps one entry per language. Without it nothing changes: the client-level
   * `locale` still goes out only as `Accept-Language`. An invalid value is ignored.
   */
  locale?: Locale
  [key: string]: unknown
}

export type WriteOptions = RequestOptions & {
  /** `Idempotency-Key` header. Auto-generated for checkout when omitted. */
  idempotencyKey?: string
}

export type PreviewOptions = RequestOptions & {
  /** Signed preview token: returns the draft (`private, no-store`). */
  preview?: string
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

type RequestSpec = {
  method: HttpMethod
  path: string
  query?: URLSearchParams | QueryParams
  body?: unknown
  options?: WriteOptions
  /** Resolve `null` instead of throwing on 404. */
  nullOn404?: boolean
  /**
   * Never follow a redirect (`redirect: 'error'`, and a redirected answer is refused): for answers that carry the
   * buyer's documents, so neither the customer token nor the request ever travels to another host.
   */
  noRedirect?: boolean
}

const OWN_OPTION_KEYS = new Set(['headers', 'timeoutMs', 'customerToken', 'clientIp', 'reviewGrant', 'idempotencyKey', 'preview', 'signal', 'locale'])

/** Header carrying the per-call content language (see `RequestOptions.locale`). */
export const LOCALE_HEADER = 'X-Storefront-Locale'

/** A content language: ISO 639-1/2 code in lower case (`es`, `en`). */
export type Locale = string

/**
 * Reduces a BCP 47 tag (or an `Accept-Language` entry) to its language: `es-US` / `ES_mx` → `es`. `undefined` for anything that
 * is not a 2-3 letter language (empty, `*`, numbers, non-strings), so a bad value never reaches the wire.
 */
export function normalizeLocale(raw: unknown): Locale | undefined {
  if (typeof raw !== 'string') return undefined
  const lang = raw.trim().toLowerCase().split(/[-_]/)[0] ?? ''
  return /^[a-z]{2,3}$/.test(lang) ? lang : undefined
}

/** Header the gateway reads (only for tokens with `trust_client_ip`). */
export const CLIENT_IP_HEADER = 'X-Storefront-Client-IP'

/**
 * Returns the single IP literal in `raw`, or undefined. Takes the form a server hands over
 * (`::ffff:1.2.3.4`, `[2001:db8::1]`) and rejects lists, ports, zones and text so the
 * header is never a forgery vector.
 */
export function normalizeClientIp(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined
  let v = raw.trim()
  if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1)
  if (!v || v.length > 45 || /[\s,%/]/.test(v)) return undefined
  if (/^[0-9]{1,3}(\.[0-9]{1,3}){3}$/.test(v)) {
    return v.split('.').every((o) => Number(o) <= 255) ? v : undefined
  }
  // IPv6 (incl. IPv4-mapped): hex groups and colons, at most one "::".
  if (!v.includes(':') || !/^[0-9a-fA-F:.]+$/.test(v) || v.split('::').length > 2) return undefined
  try {
    new URL(`http://[${v}]/`)
  } catch {
    return undefined
  }
  return v
}

/** Generates an idempotency key (crypto.randomUUID when available). */
export function generateIdempotencyKey(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (c?.randomUUID) return c.randomUUID()
  // Non-cryptographic fallback for very old runtimes; the key only needs to be unique.
  return 'idem-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
}

function joinUrl(baseUrl: string, path: string): string {
  return baseUrl.replace(/\/+$/, '') + path
}

function enc(segment: string): string {
  // `.` and `..` (also as `%2e`) are dot segments: the URL parser would resolve them and the request would land on
  // another route with the same credentials.
  if (typeof segment !== 'string' || /^(?:\.|%2e){1,2}$/i.test(segment)) throw new TypeError(`Invalid path segment: ${String(segment)}`)
  return encodeURIComponent(segment)
}

function linkSignals(signals: (AbortSignal | undefined)[]): { signal: AbortSignal | undefined; cleanup: () => void } {
  const active = signals.filter((s): s is AbortSignal => !!s)
  if (active.length === 0) return { signal: undefined, cleanup: () => {} }
  if (active.length === 1) return { signal: active[0], cleanup: () => {} }
  const controller = new AbortController()
  const listeners: [AbortSignal, () => void][] = []
  for (const s of active) {
    if (s.aborted) {
      controller.abort(s.reason)
      break
    }
    const on = () => controller.abort(s.reason)
    s.addEventListener('abort', on, { once: true })
    listeners.push([s, on])
  }
  return {
    signal: controller.signal,
    cleanup: () => listeners.forEach(([s, on]) => s.removeEventListener('abort', on)),
  }
}

function scopeList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((s): s is string => typeof s === 'string' && s.length > 0) : []
}

async function readError(res: Response, url: string): Promise<StorefrontError> {
  let body: Partial<StorefrontErrorBody> | undefined
  try {
    const text = await res.text()
    body = text ? (JSON.parse(text) as Partial<StorefrontErrorBody>) : undefined
  } catch {
    body = undefined
  }
  const e = body?.error
  // The gateway may put `code` / `required_scopes` at the top level or inside `error` (or its `details`).
  const top = body as { code?: unknown; required_scopes?: unknown } | undefined
  const code = e?.code ?? (typeof top?.code === 'string' ? top.code : undefined)
  const requiredScopes = code === 'insufficient_scope' ? scopeList(e?.required_scopes ?? top?.required_scopes ?? (e?.details as { required_scopes?: unknown } | undefined)?.required_scopes) : []
  return new StorefrontError({
    status: res.status,
    code: code ?? defaultCodeForStatus(res.status),
    ...(requiredScopes.length ? { requiredScopes } : {}),
    message: e?.message ?? `Storefront API responded ${res.status}${res.statusText ? ' ' + res.statusText : ''}`,
    ...(e?.field ? { field: e.field } : {}),
    ...(e?.details !== undefined ? { details: e.details } : {}),
    ...(typeof e?.retryable === 'boolean' ? { retryable: e.retryable } : {}),
    ...(typeof e?.retry_after === 'number' && e.retry_after > 0 ? { retryAfter: e.retry_after } : {}),
    ...(typeof e?.checkout_id === 'string' && e.checkout_id ? { checkoutId: e.checkout_id } : {}),
    ...(e?.cost !== undefined ? { cost: e.cost } : {}),
    ...(typeof e?.message_en === 'string' && e.message_en ? { messageEn: e.message_en } : {}),
    url,
  })
}

export function createStorefrontClient(config: StorefrontClientOptions) {
  if (!config.baseUrl) throw new TypeError('createStorefrontClient: baseUrl is required')
  if (!config.token) throw new TypeError('createStorefrontClient: token is required')
  const currentToken = (): string => {
    const t = typeof config.token === 'function' ? config.token() : config.token
    if (!t) throw new StorefrontError({ status: 0, code: 'unauthorized', message: 'Storefront token is empty (token source returned nothing)' })
    return t
  }
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined'
  const initialToken = typeof config.token === 'string' ? config.token : ''
  if (isBrowser && initialToken.startsWith('sk_')) {
    console.warn('[@asteby/storefront] A private sk_ token is being used in a browser. Use a public pk_ token instead.')
  }

  async function request<T>(spec: RequestSpec & { nullOn404: true }): Promise<T | null>
  async function request<T>(spec: RequestSpec): Promise<T>
  async function request<T>(spec: RequestSpec): Promise<T | null> {
    const fetchImpl: FetchLike | undefined = config.fetch ?? (globalThis.fetch ? globalThis.fetch.bind(globalThis) : undefined)
    if (!fetchImpl) throw new TypeError('createStorefrontClient: no fetch available; pass `fetch` in options')

    const options: WriteOptions = spec.options ?? {}
    const callLocale = normalizeLocale(options.locale)
    let search = spec.query instanceof URLSearchParams ? spec.query : appendParams(new URLSearchParams(), spec.query)
    // Reads carry the language in the URL too (cache key); never mutate the caller's params, and never override a `locale` the route already uses.
    if (callLocale && spec.method === 'GET' && !search.has('locale')) {
      search = new URLSearchParams(search)
      search.set('locale', callLocale)
    }
    const qs = search.toString()
    const url = joinUrl(config.baseUrl, spec.path) + (qs ? `?${qs}` : '')

    const headers = new Headers(config.headers)
    headers.set('Accept', 'application/json')
    const token = currentToken()
    headers.set('Authorization', `Bearer ${token}`)
    if (config.locale) headers.set('Accept-Language', config.locale)
    if (callLocale) {
      headers.set('Accept-Language', callLocale)
      headers.set(LOCALE_HEADER, callLocale)
    }
    const destination = config.destination?.trim()
    if (config.domain) headers.set('X-Storefront-Domain', storefrontDomainHeader(config.domain, destination ? undefined : config.market))
    if (destination) headers.set(DESTINATION_HEADER, destination)
    const customerToken = options.customerToken !== undefined ? options.customerToken : config.customerToken
    if (customerToken) headers.set('X-Customer-Token', customerToken)
    if (options.reviewGrant) headers.set('X-Review-Grant', options.reviewGrant)
    const clientIp = options.clientIp !== undefined ? options.clientIp : config.clientIp
    // Server-side tokens only: a pk_ token already gets a per-caller bucket from the gateway.
    const ip = isTokenPublishable(token) ? undefined : normalizeClientIp(clientIp)
    if (ip) headers.set(CLIENT_IP_HEADER, ip)
    if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey)
    if (spec.body !== undefined) headers.set('Content-Type', 'application/json')
    for (const [k, v] of Object.entries(options.headers ?? {})) headers.set(k, v)

    // Forward passthrough options (cache, next, ...) to fetch.
    const passthrough: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(options)) if (!OWN_OPTION_KEYS.has(k) && v !== undefined) passthrough[k] = v

    const timeoutMs = options.timeoutMs ?? config.timeoutMs
    const timeoutController = timeoutMs && timeoutMs > 0 ? new AbortController() : undefined
    const timer = timeoutController
      ? setTimeout(() => timeoutController.abort(new StorefrontError({ status: 0, code: 'timeout', message: `Request timed out after ${timeoutMs}ms`, url })), timeoutMs)
      : undefined
    const linked = linkSignals([options.signal, timeoutController?.signal])

    const init: RequestInit & { headers: Headers } = {
      ...passthrough,
      ...(spec.noRedirect ? { redirect: 'error' as const } : {}),
      method: spec.method,
      headers,
      ...(spec.body !== undefined ? { body: JSON.stringify(spec.body) } : {}),
      ...(linked.signal ? { signal: linked.signal } : {}),
    }
    const ctx: StorefrontRequestContext = { method: spec.method, url, path: spec.path, init, options }

    const started = Date.now()
    let res: Response
    try {
      const hooked = config.onRequest ? await config.onRequest(ctx) : undefined
      res = hooked instanceof Response ? hooked : await fetchImpl(url, init)
    } catch (err) {
      if (timeoutController?.signal.aborted) {
        throw new StorefrontError({ status: 0, code: 'timeout', message: `Request timed out after ${timeoutMs}ms`, url, cause: err })
      }
      if (options.signal?.aborted) {
        throw new StorefrontError({ status: 0, code: 'aborted', message: 'Request aborted', url, cause: err })
      }
      if (err instanceof StorefrontError) throw err
      throw new StorefrontError({ status: 0, code: 'network', message: err instanceof Error ? err.message : 'Network error', url, cause: err })
    } finally {
      if (timer) clearTimeout(timer)
      linked.cleanup()
    }

    if (config.onResponse) await config.onResponse({ ...ctx, response: res, durationMs: Date.now() - started })

    if (spec.noRedirect && res.redirected) {
      await res.text().catch(() => undefined)
      throw new StorefrontError({ status: 502, code: 'invalid_response', message: 'The answer was redirected; it is refused', url })
    }

    if (res.status === 404 && spec.nullOn404) {
      // Drain the body so the connection can be reused.
      await res.text().catch(() => undefined)
      return null
    }
    if (res.status === 304) {
      throw new StorefrontError({ status: 304, code: 'not_modified', message: 'Not modified', url })
    }
    if (!res.ok) throw await readError(res, url)
    if (res.status === 204) return undefined as T

    const text = await res.text()
    if (!text) return undefined as T
    try {
      return JSON.parse(text) as T
    } catch (err) {
      throw new StorefrontError({ status: res.status, code: 'invalid_response', message: 'Response is not valid JSON', url, cause: err })
    }
  }

  const get = <T>(path: string, query?: URLSearchParams | QueryParams, options?: RequestOptions) =>
    request<T>({ method: 'GET', path, ...(query ? { query } : {}), ...(options ? { options } : {}) })
  const getOrNull = <T>(path: string, query?: URLSearchParams | QueryParams, options?: RequestOptions) =>
    request<T>({ method: 'GET', path, nullOn404: true, ...(query ? { query } : {}), ...(options ? { options } : {}) })
  const write = <T>(method: HttpMethod, path: string, body?: unknown, options?: WriteOptions) =>
    request<T>({ method, path, ...(body !== undefined ? { body } : {}), ...(options ? { options } : {}) })

  const cartPath = (id: string, rest = '') => `/storefront/carts/${enc(id)}${rest}`
  const previewQuery = (options?: PreviewOptions) => (options?.preview ? { preview: options.preview } : undefined)

  const client = {
    /** Resolved configuration (read-only). */
    config: Object.freeze({ ...config }) as Readonly<StorefrontClientOptions>,

    /** Low-level escape hatch: any route under `baseUrl`. */
    request,

    token: {
      /**
       * What the token in use is and can do (`GET {baseUrl}/_token`, a gateway route, not a `/storefront` one).
       * Needs no scope, so it answers even when the token is under-provisioned: `missing_scopes` says what to repair.
       */
      introspect: async (options?: RequestOptions): Promise<TokenIntrospection> => {
        // OPS answers with the kernel envelope `{success, data}`; a flat object is accepted too.
        const body = await get<TokenIntrospection | { success?: boolean; data?: TokenIntrospection }>('/_token', undefined, options)
        const env = body as { success?: unknown; data?: TokenIntrospection }
        return typeof env?.success === 'boolean' && env.data ? env.data : (body as TokenIntrospection)
      },
    },

    /** Returns a new client that sends the given buyer session token. */
    withCustomerToken(customerToken: string | null) {
      return createStorefrontClient({ ...config, customerToken })
    },

    /** Returns a new client that reports the shopper's IP (`X-Storefront-Client-IP`) on every call. */
    withClientIp(clientIp: string | null | undefined) {
      return createStorefrontClient({ ...config, clientIp: clientIp ?? null })
    },

    shop: {
      get: (options?: RequestOptions) => get<Shop>('/storefront/shop', undefined, options),
    },

    destinations: {
      /** Destinations of the host (`GET /storefront/destinations`): domain, path prefix, country, currency, locales, analytics. Cacheable; key it by `revision`. */
      profile: (options?: RequestOptions) => get<StorefrontDestinationProfile>('/storefront/destinations', undefined, options),
    },

    /**
     * How the market formats, taxes, addresses and invoices (`fiscal_id` carries the tax-id pattern, the regimes,
     * the invoice uses and the identity documents the buyer can upload). Cacheable; `null` when the organization
     * has no region configured.
     */
    region: (options?: RequestOptions) => getOrNull<Region>('/storefront/region', undefined, options),

    /**
     * State and municipality of a postal code from the region pack (`null` when the code is not in its catalog, or the
     * organization has no region pack). The source of `AddressFields.lookupPostalCode`: the state it fills is the one
     * the server checks the address against.
     */
    postalCode: (zip: string, options?: RequestOptions) => getOrNull<RegionPostalCode>('/storefront/region/postal-code', { zip: zip.trim() }, options),

    /**
     * Street and number suggestions for the address form (`GET /storefront/address/suggest`), from the geocoding
     * provider the market is assigned (a self-hosted Photon, ...). The server drops candidates of another country, postal
     * code or state than the catalog's, and answers `{ suggestions: [], available: false }` when there is no provider:
     * it never fails because of one. `q` needs at least 3 characters (the call rejects shorter ones without a request).
     * Browser forms call it through `AddressFields.suggestAddress`; do not call it per keystroke without a debounce.
     */
    addressSuggest: (params: AddressSuggestParams, options?: RequestOptions) => {
      const q = params.q.trim().replace(/\s+/g, ' ')
      if ([...q].length < 3) return Promise.reject(new RangeError('addressSuggest: q needs at least 3 characters'))
      return get<AddressSuggestions>(
        '/storefront/address/suggest',
        { q, country: params.country?.toUpperCase(), zip: params.zip?.trim(), limit: params.limit, lat: params.lat, lng: params.lng, locale: params.locale },
        options,
      )
    },

    products: {
      list: (params?: ProductListParams, options?: RequestOptions) =>
        get<ProductConnection>('/storefront/products', productListQuery(params), options),
      /** `null` when the product does not exist or is unpublished. */
      get: (handle: string, options?: RequestOptions) =>
        getOrNull<Product>(`/storefront/products/${enc(handle)}`, undefined, options),
      recommendations: (handle: string, options?: RequestOptions) =>
        get<{ nodes: Product[] }>(`/storefront/products/${enc(handle)}/recommendations`, undefined, options),
    },

    catalog: {
      /**
       * The next level of the hierarchical tags of the visible catalog (`GET /storefront/tag-facets`, contract 1.24):
       * `tagFacets()` the first level of the shop's default prefix (`fit:` makes), `tagFacets({ path: ['ford'] })` the
       * level below, `tagFacets({ key: 'fit:ford/f-150/2020' })` validates a whole key (`count: 0` = no part). The
       * options come from the products themselves, so a filter (the vehicle selector) cannot drift from the catalog.
       * Servers before storefront_api 0.10.0 answer 404. Throws `TypeError` when `key` is combined with `prefix`/`path`.
       */
      tagFacets: (params: TagFacetsParams = {}, options?: RequestOptions) => {
        const path = typeof params.path === 'string' ? params.path : (params.path ?? []).join('/')
        if (params.key && (params.prefix || path)) {
          return Promise.reject(new TypeError('catalog.tagFacets: key cannot be combined with prefix or path'))
        }
        return get<TagFacets>('/storefront/tag-facets', params.key ? { key: params.key } : { prefix: params.prefix || undefined, path: path || undefined }, options)
      },
    },

    collections: {
      list: (params?: CollectionListParams, options?: RequestOptions) =>
        get<Connection<Collection>>('/storefront/collections', params as QueryParams, options),
      /** `null` when the collection does not exist. */
      get: (handle: string, options?: RequestOptions) =>
        getOrNull<Collection>(`/storefront/collections/${enc(handle)}`, undefined, options),
    },

    locations: {
      /** Branches of the shop. With `postal_code` they come ordered by distance (`distance_km`). */
      list: (params?: LocationListParams, options?: RequestOptions) =>
        get<{ nodes: Location[] }>('/storefront/locations', params as QueryParams, options),
      /** `null` when the branch does not exist or is not visible. */
      get: (id: string, options?: RequestOptions) =>
        getOrNull<Location>(`/storefront/locations/${enc(id)}`, undefined, options),
      /**
       * Branches ordered by distance to a point, closest first. The server rounds the coordinates (0.01°, ~1 km)
       * and never stores them; this client does not log or keep them either. The answer is `private, no-store`
       * (it depends on the buyer's position), so do not put it in a shared cache. Note `onRequest` hooks and
       * `fetch` wrappers do see the URL: do not log it. Throws `TypeError` for an invalid point.
       */
      nearest: (point: GeoPoint, options?: RequestOptions) => {
        if (!isValidPoint(point)) throw new TypeError('locations.nearest: lat/lng must be a valid point')
        return get<{ nodes: NearestLocation[] }>('/storefront/locations/nearest', { lat: point.lat, lng: point.lng }, { cache: 'no-store', ...options })
      },
    },

    stock: {
      /** Stock for up to 250 SKUs. */
      get: (skus: string[], options?: RequestOptions) =>
        get<{ nodes: StockLevel[] }>('/storefront/stock', { sku: skus }, options),
    },

    restock: {
      /**
       * "Notify me when it is back". Idempotent per contact + SKU; always answers `202 pending`.
       * Only offered when `availability.notify_available` is true. Needs `customer:write`.
       */
      subscribe: (input: RestockSubscriptionInput, options?: WriteOptions) =>
        write<RestockSubscriptionResult>('POST', '/storefront/restock-subscriptions', input, options),
    },

    carts: {
      /**
       * `replaces_checkout_id` (server token only, storefront_cart contract > 1.26.0): the new cart replaces a checkout whose
       * payment is not approved (the buyer cancelled it, changes details or wants another way to pay). While that old
       * attempt is still alive at the provider, paying the new cart answers `409 payment_in_progress` with
       * `paymentBlockedUntil(err)` (at most one charge per purchase). Older servers ignore the field.
       */
      create: (input: { lines?: CartLineInput[]; replaces_checkout_id?: string } = {}, options?: WriteOptions) =>
        write<Cart>('POST', '/storefront/carts', input, options),
      /** `null` when the cart does not exist (e.g. expired cookie). */
      get: (id: string, options?: RequestOptions) => getOrNull<Cart>(cartPath(id), undefined, options),
      addLines: (id: string, lines: CartLineInput[], options?: WriteOptions) =>
        write<Cart>('POST', cartPath(id, '/lines'), { lines }, options),
      /** Quantity `0` removes the line. */
      updateLines: (id: string, lines: CartLineUpdateInput[], options?: WriteOptions) =>
        write<Cart>('PATCH', cartPath(id, '/lines'), { lines }, options),
      removeLines: (id: string, lineIds: string[], options?: WriteOptions) =>
        write<Cart>('PATCH', cartPath(id, '/lines'), { lines: lineIds.map((lid) => ({ id: lid, quantity: 0 })) }, options),
      setDiscountCodes: (id: string, codes: string[], options?: WriteOptions) =>
        write<Cart>('PUT', cartPath(id, '/discount-codes'), { codes }, options),
      setBuyer: (id: string, buyer: CartBuyerInput, options?: WriteOptions) =>
        write<Cart>('PUT', cartPath(id, '/buyer'), buyer, options),
      setShippingAddress: (id: string, address: AddressInput, options?: WriteOptions) =>
        write<Cart>('PUT', cartPath(id, '/shipping-address'), address, options),
      deliveryOptions: (id: string, options?: RequestOptions) =>
        get<DeliveryOptions>(cartPath(id, '/delivery-options'), undefined, options),
      /** Payment providers active for the cart's market; send the chosen `key` as `payment_method`. */
      paymentMethods: (id: string, options?: RequestOptions) =>
        get<PaymentMethods>(cartPath(id, '/payment-methods'), undefined, options),
      setDelivery: (id: string, delivery: DeliveryInput, options?: WriteOptions) =>
        write<Cart>('PUT', cartPath(id, '/delivery'), delivery, options),
      /** Order note (up to 1000 characters). `null` or empty clears it. */
      setNote: (id: string, note: string | null, options?: WriteOptions) =>
        write<Cart>('PUT', cartPath(id, '/note'), { note }, options),
      /**
       * Asks for an invoice for this cart (`null` or `{ requested: false }` withdraws it). The server validates the
       * data against the region BEFORE any charge: `422` with `field: 'invoice.<field>'` (e.g. `invoice.tax_regime`)
       * names what to fix. `409 already_checked_out` when the cart is already an order. Checkout uses it when
       * `CheckoutInput.invoice` is omitted.
       */
      setInvoice: (id: string, invoice: InvoiceRequest | null, options?: WriteOptions) =>
        write<Cart>('PUT', cartPath(id, '/invoice'), invoice ?? { requested: false }, options),
      /**
       * Cross-sell suggestions: only sellable variants, with `unlocks` when adding one reaches the next
       * discount tier. `first` 1-8 (default 4). `private, no-store`; ask on demand, not on every render.
       */
      recommendations: (id: string, params: { first?: number; placement?: RecommendationPlacement } = {}, options?: RequestOptions) =>
        get<CartRecommendations>(cartPath(id, '/recommendations'), params as QueryParams, options),
      /**
       * 1.40.0. Opens the recovery link of an abandoned-cart reminder (`POST /storefront/cart-reminders/:id/redeem`, token
       * scope `cart:write`). The reminder id is the credential. `state` is the `cartFate` vocabulary; `cart` comes only when
       * there is one to show. EVERY dead link (unknown, malformed, expired, never announced) is the same `404` and
       * becomes a `StorefrontError`: do not try to tell them apart. The store should rate-limit by IP.
       */
      redeemReminder: (id: string, options?: WriteOptions) =>
        write<CartReminderRedeemResult>('POST', `/storefront/cart-reminders/${enc(id)}/redeem`, undefined, options),
      /**
       * 1.40.0. One-click opt-out from reminders (`POST /storefront/cart-reminders/:id/opt-out`). Call it with POST on the
       * buyer's confirmation, never on page load (mail previews open links). Idempotent; same uniform `404` as `redeemReminder`.
       */
      optOutReminder: (id: string, options?: WriteOptions) =>
        write<CartReminderOptOutResult>('POST', `/storefront/cart-reminders/${enc(id)}/opt-out`, undefined, options),
      /** Reserves stock and creates the order. Sends `Idempotency-Key` (auto-generated if omitted). */
      checkout: (id: string, input: CheckoutInput, options: WriteOptions = {}) =>
        write<CheckoutResult>('POST', cartPath(id, '/checkout'), input, {
          ...options,
          idempotencyKey: options.idempotencyKey ?? generateIdempotencyKey(),
        }),
    },

    promotions: {
      /** Public promotions and the entry pop-up announcement for the request's market (cacheable). */
      list: (options?: RequestOptions) => get<PromotionsList>('/storefront/promotions', undefined, options),
    },

    checkouts: {
      /** What to mount for an embedded checkout (public key, options, amount) and whether it can still be paid. Never cache. */
      paymentConfig: (id: string, options?: RequestOptions) =>
        getOrNull<PaymentConfig>(`/storefront/checkouts/${enc(id)}/payment-config`, undefined, options),
      /**
       * Pays a checkout in the page. The browser brings only what the provider SDK returned (`provider_data`);
       * the amount is the server's. `idempotencyKey` is REQUIRED (use `paymentIdempotencyKey(checkoutId, attempt)`):
       * repeating a call with the same key never charges twice. Needs a server token (`checkout:write`).
       */
      pay: (id: string, input: PaymentSubmitInput, options: WriteOptions & { idempotencyKey: string }) => {
        if (!options || typeof options.idempotencyKey !== 'string' || !options.idempotencyKey.trim()) {
          throw new TypeError('checkouts.pay: idempotencyKey is required')
        }
        return write<PaymentAttemptResult>('POST', `/storefront/checkouts/${enc(id)}/payment`, input, options)
      },
      /**
       * Reads a placed checkout (same shape as the `carts.checkout` result). `order.number` is `null` until OPS
       * has created the order (a few hundred ms after checkout); poll once or twice and, if it is still `null`,
       * keep telling the buyer the number will arrive by email. Needs a server token (`checkout:write`).
       * `null` when the checkout does not exist. Never cache.
       */
      get: (id: string, options?: RequestOptions) =>
        getOrNull<CheckoutResult>(`/storefront/checkouts/${enc(id)}`, undefined, options),
      /**
       * Cancels a checkout whose payment is NOT approved (the buyer cancels, changes their details or wants another way to
       * pay). OPS first reads the real payment state from the provider: if it was approved meanwhile the answer is
       * `409 already_paid` (the order exists). Open attempts are voided with the provider when it allows it; one it will
       * not void is watched and, if approved late, flagged for staff instead of creating a second order. Idempotent.
       * Needs a server token (`checkout:write`) and storefront_cart with the route (older servers answer 404).
       */
      cancel: async (id: string, input: { reason?: CheckoutCancelReason } = {}, options?: WriteOptions): Promise<CheckoutCancelResult> => {
        try {
          return await write<CheckoutCancelResult>('POST', `/storefront/checkouts/${enc(id)}/cancel`, input, options)
        } catch (err) {
          // A server without the route (storefront_cart < contract 1.26.0) answers 404/405 there. A 404 is also "no such
          // checkout": the checkout is read to tell them apart. Without the route: `cancel_unsupported`
          // (`isCancelUnsupported`), so the shop hides "cancel" instead of showing a broken button.
          if (!(err instanceof StorefrontError) || (err.status !== 404 && err.status !== 405)) throw err
          if (err.status === 404) {
            const found = await getOrNull<CheckoutResult>(`/storefront/checkouts/${enc(id)}`, undefined, options).catch(() => undefined)
            if (found === null) throw err
          }
          throw new StorefrontError({ status: err.status, code: CANCEL_UNSUPPORTED, message: 'checkouts.cancel: this server does not support cancelling a checkout', url: err.url })
        }
      },
    },

    /**
     * Public "where is my order" lookup (`POST /storefront/customer/track`): by order number + email, or by the guide
     * printed on the parcel. No buyer session. Every failure is one of three plain answers, so a miss never tells a
     * real order from an unknown one: `not_found`, `rate_limited` (with `retryAfter` seconds when known) or
     * `unavailable` (the server or the network failed). Needs the store to enable the route.
     */
    tracking: {
      lookup: async (input: TrackingLookupInput, options?: WriteOptions): Promise<TrackingLookupResult> => {
        try {
          // The contract answers `{ order_number, status, shipments[] }`; `shipments: []` (order confirmed, no guide yet) is
          // a hit. The flat `{ events[] }` shape of SDKs before 0.32 is still accepted and folded into one shipment.
          const tracking = normalizeTrackingView(await write<unknown>('POST', '/storefront/customer/track', input, options))
          return tracking ? { status: 'found', tracking } : { status: 'not_found' }
        } catch (err) {
          if (err instanceof StorefrontError) {
            if (err.status === 429) return err.retryAfter ? { status: 'rate_limited', retryAfter: err.retryAfter } : { status: 'rate_limited' }
            if (err.status === 400 || err.status === 404 || err.status === 422) return { status: 'not_found' }
          }
          return { status: 'unavailable' }
        }
      },
    },
    customer: {
      /** Sends a one-time code by email or SMS/WhatsApp. */
      requestOtp: (identifier: CustomerIdentifier, options?: WriteOptions) =>
        write<void>('POST', '/storefront/customer/otp', identifier, options),
      /** Exchanges the code for a buyer session (`token` goes in `customerToken`). */
      createSession: (input: CustomerSessionInput, options?: WriteOptions) =>
        write<CustomerSession>('POST', '/storefront/customer/session', input, options),
      /** What the store supports (password login, email verification, OTP channels). Drives which forms to show. */
      capabilities: (options?: RequestOptions) =>
        get<CustomerCapabilities>('/storefront/customer/capabilities', undefined, options),
      /**
       * Creates an account with email + password. `verification_required` (202): a code was emailed, finish with
       * `verifyRegistration`. `created` (201): the account exists and `session` is ready. `409` when the email is taken.
       */
      register: async (input: CustomerRegisterInput, options?: WriteOptions): Promise<CustomerRegisterResult> => {
        const res = await write<{ status: 'verification_required' } | CustomerSession>('POST', '/storefront/customer/register', input, options)
        return res && 'token' in res ? { status: 'created', session: res } : { status: 'verification_required' }
      },
      /** Confirms the emailed registration code and returns the new buyer session. */
      verifyRegistration: (input: CustomerVerifyRegistrationInput, options?: WriteOptions) =>
        write<CustomerSession>('POST', '/storefront/customer/register/verify', input, options),
      /** Email + password login. `401` for wrong credentials. */
      loginWithPassword: (input: CustomerPasswordLoginInput, options?: WriteOptions) =>
        write<CustomerSession>('POST', '/storefront/customer/login', input, options),
      /** Sets or changes the password of the signed-in buyer (`options.customerToken`, or a `withCustomerToken` client). */
      setPassword: (input: CustomerSetPasswordInput, options?: WriteOptions) =>
        write<void>('PUT', '/storefront/customer/password', input, options),
      /** Resets a forgotten password with the code from `requestOtp({ email })`. */
      resetPassword: (input: CustomerResetPasswordInput, options?: WriteOptions) =>
        write<void>('POST', '/storefront/customer/password/reset', input, options),
      get: (options?: RequestOptions) => get<Customer>('/storefront/customer', undefined, options),
      /** Updates the profile and the saved fiscal data; `fiscal: null` deletes the latter. `422` with `field: 'fiscal.<field>'`. */
      update: (input: CustomerUpdateInput, options?: WriteOptions) =>
        write<Customer>('PATCH', '/storefront/customer', input, options),
      /**
       * Active sessions of the buyer («Devices»; contract 1.9). Private, never cached. The list carries no address
       * and no token: only what the buyer needs to recognize their own devices.
       */
      sessions: {
        list: async (options?: RequestOptions): Promise<CustomerSessionInfo[]> =>
          (await get<{ nodes: CustomerSessionInfo[] }>('/storefront/customer/sessions', undefined, { ...options, cache: 'no-store' })).nodes,
        /** Closes one session. Repeating it is fine. `404` for a session that is not the buyer's. Closing the current one is a sign-out. */
        revoke: (id: string, options?: WriteOptions) =>
          write<void>('DELETE', `/storefront/customer/sessions/${enc(id)}`, undefined, options),
        /** Closes every session except the one making the call. */
        revokeOthers: (options?: WriteOptions) => write<void>('DELETE', '/storefront/customer/sessions/others', undefined, options),
      },
      /**
       * Confirms the buyer's identity again with their password or a sign-in code (`requestOtp` first). The
       * confirmation lasts `valid_for_seconds` (a few minutes) and counts only for the session that made the call;
       * exporting data and deleting the account need it (`403 reauth_required` otherwise, see `isReauthRequired`).
       * A wrong credential is always the same `400`; too many tries is `429` (`StorefrontError.retryAfter`).
       */
      reauth: (input: ReauthInput, options?: WriteOptions) =>
        write<ReauthResult>('POST', '/storefront/customer/reauth', input, options),
      /**
       * The buyer's e-mail from their account (contract 1.15, `capabilities().email_change`). All four calls need the
       * buyer's session; a wrong or expired code is always the same `400` on `code`, too many tries is `429`.
       */
      email: {
        /**
         * Mails a code to the account's CURRENT e-mail so it can be verified. `422` when it is already verified, the
         * account has no e-mail or the store cannot send mail; `429` while a code was just sent.
         */
        requestVerification: (options?: WriteOptions) => write<void>('POST', '/storefront/customer/email/verification', undefined, options),
        /** Verifies the current e-mail with the code; answers the buyer with `email_verified: true`. */
        confirmVerification: (input: CustomerEmailCodeInput, options?: WriteOptions) =>
          write<Customer>('POST', '/storefront/customer/email/verification/confirm', input, options),
        /**
         * Asks to change the e-mail. Needs a recent `reauth` (`403 reauth_required`, see `isReauthRequired`). A code is
         * sent to the NEW address and nothing changes until `confirmChange`. The answer is the same whether or not the
         * new address already has an account (then nothing is sent and the code can never work): word your screen as
         * «if the address can be used, we sent a code». `400` on `email` for an invalid or unchanged address.
         */
        requestChange: (input: CustomerEmailChangeInput, options?: WriteOptions) =>
          write<CustomerEmailChangeRequested>('POST', '/storefront/customer/email/change', input, options),
        /**
         * Confirms the change with the code that arrived at the new address. The other sessions of the account are
         * closed (the one making the call stays) and the answer is the buyer with the new, verified e-mail.
         */
        confirmChange: (input: CustomerEmailChangeConfirmInput, options?: WriteOptions) =>
          write<Customer>('POST', '/storefront/customer/email/change/confirm', input, options),
      },
      /**
       * The buyer's data as a JSON file (contract 1.9, `capabilities().data_export`). Needs a recent `reauth`. It is
       * built on request and is neither stored nor emailed: call it from YOUR server, stream the bytes
       * (`dataExportBytes`, `safeExportFilename`) with `Cache-Control: no-store`, and keep nothing. Three a day per account.
       */
      exportData: async (options?: WriteOptions): Promise<DataExportFile> => {
        const file = await write<DataExportFile>('POST', '/storefront/customer/data-export', undefined, { ...options, cache: 'no-store' })
        if (!file || typeof file.content_base64 !== 'string' || typeof file.filename !== 'string' || typeof file.content_type !== 'string') {
          throw new StorefrontError({ status: 502, code: 'invalid_response', message: 'The data export answer is not a file' })
        }
        return { filename: file.filename, content_type: file.content_type, content_base64: file.content_base64 }
      },
      /**
       * Deletes the buyer's account (contract 1.9, `capabilities().account_delete`). Needs a recent `reauth` and the
       * text the buyer typed in `confirm`. Personal data is erased; orders and invoices are kept by the store.
       * `409` (see `isAccountDeleteBlocked`) while an order is on its way or a payment is pending. Idempotent: a
       * repeat after success is also fine. Afterwards the token is dead: drop it.
       */
      deleteAccount: (input: AccountDeleteInput, options?: WriteOptions) =>
        write<void>('DELETE', '/storefront/customer', input, options),
      /**
       * The buyer's orders, newest first. Callable as before (`orders({ first })`) and, since contract 1.19, with
       * `orders.list({ first, after, before, status, delivery_method, has_invoice, from, to, q })`: cursor paging
       * (keyset, stable while new orders arrive), `page_info.start_cursor` / `has_previous_page` to go back, and
       * `total_count` when it is cheap to know. An OPS older than 1.19 ignores the new parameters.
       */
      orders: Object.assign(
        (params?: PaginationParams, options?: RequestOptions) => get<Connection<Order>>('/storefront/customer/orders', params as QueryParams, options),
        {
          list: (params?: OrderListParams, options?: RequestOptions) =>
            get<Connection<Order>>('/storefront/customer/orders', accountListQuery(params), { ...options, cache: 'no-store' }),
        },
      ),
      /**
       * The buyer's invoices, one node per order that has them (`{ order, invoices }`), cursor-paged like `orders.list`.
       * It replaces opening the detail of every order. An OPS older than 1.19 (no such route) is served from one page of
       * orders and their details, so the account keeps working until the addon is updated.
       */
      invoices: {
        list: async (params?: InvoiceListParams, options?: RequestOptions): Promise<InvoiceConnection> => {
          const page = await getOrNull<InvoiceConnection>('/storefront/customer/invoices', accountListQuery(params), { ...options, cache: 'no-store' })
          return page ?? legacyAccountList<InvoiceListNode>(client, params, options, (o) => (o.invoice ? !['not_requested', 'awaiting_payment', 'window_closed'].includes(o.invoice.stage ?? 'not_requested') : true), (o) => ((o.invoices ?? []).length ? { order: orderRef(o), invoices: o.invoices ?? [] } : null))
        },
      },
      /**
       * The buyer's shipments, one node per delivered order with its service and parcels (`{ order, stage, service,
       * shipments }`), cursor-paged like `orders.list`, without tracking events or map (those come with `order(id)`).
       * An OPS older than 1.19 is served from one page of orders and their details.
       */
      shipments: {
        list: async (params?: ShipmentListParams, options?: RequestOptions): Promise<ShipmentConnection> => {
          const page = await getOrNull<ShipmentConnection>('/storefront/customer/shipments', accountListQuery(params), { ...options, cache: 'no-store' })
          return (
            page ??
            legacyAccountList<ShipmentListNode>(
              client,
              params,
              options,
              (o) => o.delivery_method !== 'pickup' && !['cancelled', 'refunded', 'pending_payment'].includes(o.status),
              (o) => {
                const service = o.shipping_service ?? null
                const shipments = o.shipments ?? []
                return service || shipments.length ? { order: orderRef(o), stage: o.progress?.stage ?? o.status, service, shipments } : null
              },
            )
          )
        },
      },
      /** `null` when the order does not exist or belongs to someone else. */
      order: (id: string, options?: RequestOptions) =>
        getOrNull<Order>(`/storefront/customer/orders/${enc(id)}`, undefined, options),
      requestReturn: (orderId: string, input: ReturnRequestInput, options?: WriteOptions) =>
        write<ReturnRequest>('POST', `/storefront/customer/orders/${enc(orderId)}/returns`, input, options),
      requestInvoice: (orderId: string, input: InvoiceRequest, options?: WriteOptions) =>
        write<InvoiceResult>('POST', `/storefront/customer/orders/${enc(orderId)}/invoice`, input, options),
      /**
       * Checkouts waiting for their payment (cash voucher: OXXO, SPEI). They are not orders yet; once the payment
       * confirms they leave this list and show up in `orders`.
       */
      pendingPayments: async (params?: PaginationParams, options?: RequestOptions): Promise<Connection<PendingPayment>> =>
        // An OPS older than the route answers 404: it has no pending payments to list (a 401 still throws).
        (await getOrNull<Connection<PendingPayment>>('/storefront/customer/pending-payments', params as QueryParams, options)) ?? {
          nodes: [],
          page_info: { has_next_page: false, end_cursor: null },
          total_count: 0,
        },
      /**
       * Reads one file (`pdf` | `xml`) of an invoice or credit note of the buyer's order, through the authenticated
       * route (`order_invoice_file`): the answer is the file itself (base64), never a URL, so neither the buyer token
       * nor a link of the PAC reaches the browser. Call it from YOUR server and stream the bytes
       * (`invoiceFileBytes`). `null` when the order, the document or the file does not exist or is not the buyer's.
       */
      invoiceFile: async (orderId: string, invoiceId: string, kind: InvoiceFileKind, options?: RequestOptions): Promise<InvoiceFile | null> => {
        if (kind !== 'pdf' && kind !== 'xml') throw new TypeError("invoiceFile: kind must be 'pdf' or 'xml'")
        const file = await request<InvoiceFile>({
          method: 'GET',
          path: `/storefront/customer/orders/${enc(orderId)}/invoices/${enc(invoiceId)}/${kind}`,
          options: { ...options, cache: 'no-store' },
          nullOn404: true,
          noRedirect: true,
        })
        if (file === null) return null
        if (!file || typeof file.content_base64 !== 'string' || typeof file.filename !== 'string' || typeof file.content_type !== 'string') {
          throw new StorefrontError({ status: 502, code: 'invalid_response', message: 'The invoice file answer is not a file' })
        }
        return { filename: file.filename, content_type: file.content_type, content_base64: file.content_base64 }
      },
      /**
       * Saved fiscal profiles of the buyer (contract 1.9, `capabilities().fiscal_profiles`). Personal data: private,
       * never cached, never logged. `422` with `field: 'fiscal.<field>'` when the region rejects a value; `409` for a
       * repeated tax id or past the limit; `404` for a profile that is not the buyer's.
       */
      fiscalProfiles: {
        list: async (options?: RequestOptions): Promise<FiscalProfile[]> =>
          (await get<{ nodes: FiscalProfile[] }>('/storefront/customer/fiscal-profiles', undefined, { ...options, cache: 'no-store' })).nodes,
        create: (profile: FiscalProfileInput, options?: WriteOptions) =>
          write<FiscalProfile>('POST', '/storefront/customer/fiscal-profiles', profile, options),
        update: (id: string, profile: FiscalProfileInput, options?: WriteOptions) =>
          write<FiscalProfile>('PATCH', `/storefront/customer/fiscal-profiles/${enc(id)}`, profile, options),
        /** Physical delete (a profile leaves nothing behind). A saved default passes to another profile. */
        delete: (id: string, options?: WriteOptions) =>
          write<void>('DELETE', `/storefront/customer/fiscal-profiles/${enc(id)}`, undefined, options),
      },
      /**
       * Saved items of the buyer («My items», «My garage»; contract 1.9, `capabilities().subjects`). Personal data:
       * private, never cached, never logged. `422` with `field: 'attributes.<field>'` when the kind refuses a value
       * (it never echoes it); `409` for an item already saved or past the limit; `429` for too many saves; `404` for
       * an item that is not the buyer's. The server builds `label` and `fit_key`; private fields come back masked.
       */
      subjects: {
        list: async (params?: { kind?: string }, options?: RequestOptions): Promise<Subject[]> =>
          (await get<{ nodes: Subject[] }>('/storefront/customer/subjects', params as QueryParams | undefined, { ...options, cache: 'no-store' })).nodes,
        create: (input: SubjectInput, options?: WriteOptions) => write<Subject>('POST', '/storefront/customer/subjects', input, options),
        update: (id: string, patch: SubjectPatch, options?: WriteOptions) =>
          write<Subject>('PATCH', `/storefront/customer/subjects/${enc(id)}`, patch, options),
        /** Physical delete (the item leaves nothing behind). The default of its kind passes to another item. */
        delete: (id: string, options?: WriteOptions) => write<void>('DELETE', `/storefront/customer/subjects/${enc(id)}`, undefined, options),
      },
      addresses: {
        list: (options?: RequestOptions) => get<{ nodes: Address[] }>('/storefront/customer/addresses', undefined, options),
        create: (address: AddressInput, options?: WriteOptions) =>
          write<Address>('POST', '/storefront/customer/addresses', address, options),
        update: (id: string, address: Partial<AddressInput>, options?: WriteOptions) =>
          write<Address>('PATCH', `/storefront/customer/addresses/${enc(id)}`, address, options),
        delete: (id: string, options?: WriteOptions) =>
          write<void>('DELETE', `/storefront/customer/addresses/${enc(id)}`, undefined, options),
      },
    },

    /**
     * Product reviews (addon `product_reviews`). The list is public and cacheable (approved reviews only, with the
     * summary computed from the same rows). Writing needs a verified purchase: a buyer session (`customerToken`) with a
     * paid order of the product, or a `reviewGrant` of a paid order. Nothing is published without moderation: a created
     * review is `pending`. A server that predates the addon answers `404` on the list (`null`).
     */
    reviews: {
      /** Approved reviews of a product with the rating summary; `null` when the product or the addon does not exist. */
      list: (handle: string, params?: ReviewListParams, options?: RequestOptions): Promise<ReviewList | null> =>
        getOrNull<ReviewList>(`/storefront/products/${enc(handle)}/reviews`, params as QueryParams | undefined, options),
      /** Whether this buyer can review the product now (`reason` says why not). Private, never cached. */
      eligibility: (handle: string, options?: RequestOptions): Promise<ReviewEligibility> =>
        get<ReviewEligibility>(`/storefront/products/${enc(handle)}/reviews/eligibility`, undefined, { ...options, cache: 'no-store' }),
      /**
       * `201 {id, status: 'pending'}`. Errors: `401 login_required`, `403 not_purchased`, `409 already_reviewed`,
       * `422` with `field` (`rating`, `title`, `body`: length, links, e-mail or phone in the text), `429` with `retryAfter`.
       */
      create: (handle: string, input: ReviewInput, options?: WriteOptions) =>
        write<{ id: string; status: 'pending' }>('POST', `/storefront/products/${enc(handle)}/reviews`, input, options),
      /** Every review of the buyer, in any state (rejected ones carry the reason). */
      mine: async (options?: RequestOptions): Promise<MyReview[]> =>
        (await get<{ nodes: MyReview[] }>('/storefront/reviews/mine', undefined, { ...options, cache: 'no-store' })).nodes,
      /**
       * What can be reviewed from a PAID order of this buyer (`:id` = the order id or its external id), or from the order of
       * a `reviewGrant` (the id is ignored): its products and whether each was already reviewed. One uniform `404` for an
       * order that is not theirs, unknown or unpaid.
       */
      forOrder: async (orderId: string, options?: RequestOptions): Promise<OrderReviewProduct[]> =>
        (await get<{ nodes: OrderReviewProduct[] }>(`/storefront/reviews/orders/${enc(orderId)}`, undefined, { ...options, cache: 'no-store' })).nodes,
      /** Edit your own review: it goes back to moderation and leaves the page until approved. `404` if it is not yours. */
      update: (id: string, patch: ReviewPatch, options?: WriteOptions) => write<MyReview>('PATCH', `/storefront/reviews/${enc(id)}`, patch, options),
      /** Withdraw your own review: it leaves the page, the summary and the structured data, and its text is erased. */
      delete: (id: string, options?: WriteOptions) => write<void>('DELETE', `/storefront/reviews/${enc(id)}`, undefined, options),
      /**
       * The permission of a guest buyer, from the order number and the e-mail of the order (the proof order tracking
       * accepts). One uniform `404` when anything does not match. Server-side only; pass the returned `grant` as
       * `reviewGrant` to the other calls.
       */
      grant: (input: { order_number: string; email: string }, options?: WriteOptions) => write<ReviewGrant>('POST', '/storefront/reviews/grants', input, options),
      /** Load reviews written elsewhere (needs a token with the `reviews:admin` scope). Idempotent by `external_ref`. */
      import: (input: { market: string; locale?: string; items: ReviewImportItem[] }, options?: WriteOptions) =>
        write<ReviewImportResult>('POST', '/storefront/reviews/import', input, options),
    },

    content: {
      /**
       * The kinds of buyer item the organization declares («My garage») and their catalogs (contract 1.9; public,
       * cacheable). `[]` when it declares none or the server predates the route: the store has no such section.
       */
      subjectKinds: async (options?: RequestOptions): Promise<SubjectKind[]> =>
        (await getOrNull<{ nodes: SubjectKind[] }>('/storefront/subject-kinds', undefined, options))?.nodes ?? [],
      theme: (options?: RequestOptions) => get<Theme>('/storefront/content/theme', undefined, options),
      /** `null` when the page does not exist. */
      page: (handle: string, options?: PreviewOptions) =>
        getOrNull<Page>(`/storefront/content/pages/${enc(handle)}`, previewQuery(options), options),
      /** `null` when the menu does not exist. */
      menu: (handle: string, options?: RequestOptions) =>
        getOrNull<Menu>(`/storefront/content/menus/${enc(handle)}`, undefined, options),
      articles: (params?: ArticleListParams, options?: RequestOptions) =>
        get<Connection<Article>>('/storefront/content/articles', params as QueryParams, options),
      /** `null` when the article does not exist. */
      article: (handle: string, options?: PreviewOptions) =>
        getOrNull<Article>(`/storefront/content/articles/${enc(handle)}`, previewQuery(options), options),
    },
  }
  return client
}

const orderRef = (o: Order): OrderRef => ({ id: o.id, number: o.number, created_at: o.created_at })

/**
 * The invoices / shipments lists on an OPS that has no such route (older than contract 1.19): ONE page of orders,
 * the detail of those that can have the data, folded into the same nodes. A 401 still throws; an order that fails
 * to open is skipped.
 */
async function legacyAccountList<N>(
  client: ReturnType<typeof createStorefrontClient>,
  params: (InvoiceListParams | ShipmentListParams) | undefined,
  options: RequestOptions | undefined,
  keep: (summary: Order) => boolean,
  toNode: (detail: Order) => N | null,
): Promise<Connection<N>> {
  const page = await client.customer.orders.list({ ...(params?.first ? { first: params.first } : {}), ...(params?.after ? { after: params.after } : {}), ...(params?.from ? { from: params.from } : {}), ...(params?.to ? { to: params.to } : {}), ...(params?.q ? { q: params.q } : {}) }, options)
  const details = await Promise.all(
    page.nodes.filter(keep).map((o) =>
      client.customer.order(o.id, options).catch((err: unknown) => {
        if (err instanceof StorefrontError && err.status === 401) throw err
        return null
      }),
    ),
  )
  const nodes = details.map((d) => (d ? toNode(d) : null)).filter((n): n is N => n !== null)
  return { nodes, page_info: { has_next_page: page.page_info.has_next_page, end_cursor: page.page_info.end_cursor } }
}

export type StorefrontClient = ReturnType<typeof createStorefrontClient>

/** Header that carries the destination code (see `StorefrontClientConfig.destination`). */
export const DESTINATION_HEADER = 'X-Storefront-Destination'

/** `X-Storefront-Domain` value: the host, plus `#<market>` when a valid market code is given. */
export function storefrontDomainHeader(domain: string, market?: string | null): string {
  const host = domain.trim()
  const code = (market ?? '').trim().toLowerCase()
  return code && /^[a-z0-9_-]{1,32}$/.test(code) ? `${host}#${code}` : host
}
