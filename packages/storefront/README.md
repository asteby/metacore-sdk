# @asteby/storefront

Typed client for the **Storefront API v1**: the public API OPS serves for
headless stores (catalog, search, collections, cart, checkout, buyer accounts
and content). Zero runtime dependencies and only global `fetch`, so it runs
in Node 20+, edge runtimes (Workers, Vercel/Netlify edge) and browsers. ESM
and CommonJS builds with types.

Includes `@asteby/storefront/mock`: an in-memory implementation of the whole
contract (catalog with facets, carts, discounts, delivery, checkout, OTP
login, content, region and invoices) to build a store without OPS, and
`@asteby/storefront/fiscal-document`: reads a buyer's fiscal document (PDF)
in the browser or Node with rules published by the region.

React bindings (cart, prices, images, SEO, sections, theme) live in
[`@asteby/storefront-react`](../storefront-react).

## UTM visit snapshots

`@asteby/storefront/merchant` offers UTM capture. Calling it enables capture and
reading by default; pass `enabled: false` to disable them according to the
store's activation policy. Call capture on each client-side
navigation as well as the initial visit. No capture runs automatically.

```ts
import { captureUtm, readUtm, clearUtm } from '@asteby/storefront/merchant'

const options = { store: 'store-id', market: 'mx', enabled: consentGranted }
captureUtm(options) // reads window.location.search; optionally pass a search string
const attribution = readUtm(options) // snapshot or null
clearUtm(options) // works even when disabled; call on consent withdrawal
```

Only `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` and `utm_term`
are retained, each trimmed and limited to 256 UTF-8 bytes without splitting a
Unicode code point. Values containing NUL, CR or LF are omitted. A tagged visit
replaces the whole previous snapshot; if all tagged values are invalid, it clears
the previous snapshot. An untagged visit leaves it untouched.
It expires 30 days after capture; set `ttlMs` to another positive duration in
milliseconds and use the same policy when reading. Store and market are both
required and isolate snapshots on the same origin. No click IDs or full URL are
stored. `localStorage` is used by default; an optional `storage` adapter can
be provided. If storage is blocked or unavailable, capture still returns the
current tagged visit for immediate use, but cannot preserve it for later reads
or navigation. An untagged visit or unavailable stored snapshot returns null.
SSR without an explicit search string is safe and returns null. Values are
untrusted and can themselves contain personal data: the caller must decide
whether and where to transmit them and how to meet its privacy obligations.

## Install

```bash
pnpm add @asteby/storefront
```

## Quickstart

### Server (SSR loaders) with a private `sk_` token

```ts
// app/lib/storefront.server.ts
import { createStorefrontClient } from '@asteby/storefront'

export const storefront = createStorefrontClient({
  baseUrl: process.env.OPS_URL + '/api/gw', // routes are appended as /storefront/...
  token: process.env.STOREFRONT_PRIVATE_TOKEN!, // sk_... never reaches the browser
  locale: 'es-MX',
  timeoutMs: 8000,
})

// app/routes/products.$handle.tsx
export async function loader({ params, request }: LoaderFunctionArgs) {
  const product = await storefront.products.get(params.handle!) // null on 404
  if (!product) throw new Response('Not found', { status: 404 })
  return { product }
}

// app/routes/search.tsx — filters map to repeated `filter.<attr>` params
const results = await storefront.products.list({
  q: 'llanta',
  collection: 'llantas',
  sort: 'price_asc',
  available: true,
  filters: { rim: [15, 16], vendor: 'Marca Norte' },
  first: 24,
  after: cursor,
})
results.nodes // Product[]
results.facets // Facet[]
results.page_info // { has_next_page, end_cursor }
```

Buyer routes need the session from the OTP login:

```ts
await storefront.customer.requestOtp({ email })
const { token } = await storefront.customer.createSession({ email, code })
const me = storefront.withCustomerToken(token) // sends X-Customer-Token
await me.customer.orders()
```

Stores that also offer email + password accounts ask what the store supports and
then use the password routes (the `StorefrontError` codes are `unauthorized` for
wrong credentials or codes, `conflict` for an email already registered and
`rate_limited` for too many attempts):

```ts
const caps = await storefront.customer.capabilities()
// { password: boolean, email_verification: boolean, otp_channels: ('email' | 'whatsapp')[] }

const res = await storefront.customer.register({ email, password, first_name, last_name })
const session =
  res.status === 'created'
    ? res.session // no verification required: already signed in
    : await storefront.customer.verifyRegistration({ email, code }) // code from the email

const again = await storefront.customer.loginWithPassword({ email, password })

// Signed-in buyer sets or changes the password (current_password when it already has one):
await storefront.customer.setPassword({ password, current_password }, { customerToken: session.token })

// Forgot password: requestOtp({ email }) emails a code, then
await storefront.customer.resetPassword({ email, code, password })
```

Checkout always sends an `Idempotency-Key` (generated with
`crypto.randomUUID()` unless you pass `{ idempotencyKey }`):

```ts
const { order, payment } = await storefront.carts.checkout(cartId, {
  payment_method: 'card',
  return_url: 'https://mystore.com/checkout/thanks',
})
if (payment.redirect_url) return redirect(payment.redirect_url)
```

### Browser with a public `pk_` token

`pk_` tokens only carry `catalog:read`, `content:read` and `cart:write`, so
they are safe to embed in the page. Checkout and buyer routes go through your
server.

```ts
import { createStorefrontClient, isTokenPublishable } from '@asteby/storefront'

const token = window.ENV.STOREFRONT_PUBLIC_TOKEN
if (!isTokenPublishable(token)) throw new Error('Use a pk_ token in the browser')

const sf = createStorefrontClient({ baseUrl: window.ENV.OPS_URL + '/api/gw', token })
const cart = await sf.carts.addLines(cartId, [{ variant_id, quantity: 1 }])
```

### Mock (no OPS)

```ts
import { createStorefrontClient } from '@asteby/storefront'
import { createMockStorefront } from '@asteby/storefront/mock'

const mock = createMockStorefront() // "Mi tienda": 24 products, 4 collections
const storefront = createStorefrontClient({
  baseUrl: 'https://mock.local/api/gw',
  token: 'sk_mock', // pk_* and sk_* both work; scopes are enforced like OPS
  fetch: mock.fetch,
})
```

Mock behaviour:

- Catalog: text search, `collection`, `available`, `price_min`/`price_max`,
  `filter.vendor`, `filter.product_type`, `filter.<attribute>` (tires carry
  `width`, `aspect`, `rim`, `size_key`, ...), all sorts, cursor pagination,
  facets, `ETag` + `304`.
- Cart: stock checks (`409 insufficient_stock`), discount code `BIENVENIDA10`
  (10 %), flat shipping (free from $999), express shipping and pickup at the
  shop branches, IVA included.
- Checkout: returns a fake order and a `redirect_url`, decrements stock and
  honours `Idempotency-Key`.
- Buyer: OTP code `000000`; seed customer `cliente@example.com` with one order.
- Password accounts: `customer.capabilities()` is configurable
  (`createMockStorefront({ customerCapabilities })`, default
  `{ password: true, email_verification: true, otp_channels: ['email'] }`).
  `register` answers `verification_required` and the code is `000000`; accounts
  live in memory (passwords of 10-128 characters); `409` for a registered email,
  `401` for wrong credentials/codes, `429` after `maxLoginAttempts` (5) failed
  logins, `403` when `password` is disabled. The seed customer has no password
  until `setPassword` (or `resetPassword` with the OTP code).
- Translated content: `createMockStorefront({ translations: { products: { 'playera-basica': { en: { title, description, description_html, seo_title, seo_description } } }, collections: { ropa: { en: { title } } } } })` lets a store rehearse a second language without OPS. The language is resolved like the server (`?locale=` → `X-Storefront-Locale` → `Accept-Language` → the shop's default), each field falls back to the original when it is not translated, the shop's own language is never translated, `Content-Language` carries the language served, `Vary` adds `Accept-Language, X-Storefront-Locale`, and the translated languages join `shop.locales`. Without the option the mock is unchanged.
- Market (contract 1.22.0): `createMockStorefront({ market: { code: 'us',
  currency_code: 'USD', locale: 'en-US', prices_include_tax: false, pricing:
  'strict' } })` serves `shop.market`, prices and carts in that currency,
  `cart.market`, and `X-Storefront-Market` / `Vary: X-Storefront-Domain` on
  catalog responses; paying a cart after `mock.state.shop.market` changed
  answers `409 cart_market_mismatch`. Without it there is no market (as today).
- Content: theme tokens, `home` page (hero, product_grid, collection_list,
  rich_text, faq), `main` and `footer` menus, legal pages (`terminos`,
  `privacidad`, `devoluciones`) and two articles. `?preview=` returns a draft.

Images are `https://picsum.photos/seed/<handle>/800/800` placeholders built by
`MOCK_IMAGE_URL`; pass `createMockStorefront({ imageUrl })` to swap them.
`mock.reset()` restores the seed and `mock.state` exposes the live data.

## Geo helpers (`@asteby/storefront/geo`)

Pure TypeScript (no network, no DOM; Node 20, edge and browsers). Behaviour is
pinned by `src/geo-vectors.json`, shared with the Go implementation.

```ts
import {
  distanceKm, rankByDistance, formatDistance, directionsUrl, parseLatLng,
  openStatus, formatOpeningHours, toSchemaOpeningHours,
} from '@asteby/storefront/geo'

const origin = parseLatLng('19.4326,-99.1332') // null when malformed or (0,0)
const near = rankByDistance(shop.branches, origin!, { radiusKm: 25, limit: 3 })
// [{ item, distanceKm }] sorted by distance, ties keep input order.
// Items without a valid point (null, out of range or the "unset" (0,0)) are excluded.
formatDistance(near[0]!.distanceKm, 'es-MX') // "300 m" (50 m steps) or "4.2 km"
directionsUrl(near[0]!.item, { provider: 'google' }) // coordinates, else address text

const hours = { weekly: [{ day: 1, open: '09:00', close: '19:00' }, /* 1 = Mon ... 7 = Sun */] }
openStatus(hours, 'America/Mexico_City') // { open, closesAt, nextOpenAt } as ISO instants
formatOpeningHours(hours, 'es-MX')       // "Lun–Vie 9:00–19:00 · Sáb 9:00–14:00"
toSchemaOpeningHours(hours)              // ["Mo-Fr 09:00-19:00", "Sa 09:00-14:00"]
```

`openStatus` honors intervals that cross midnight, several intervals per day,
dated `exceptions` and daylight saving time (uses `Intl.DateTimeFormat`; throws
`RangeError` for an unknown time zone). `ShopBranch` has optional
`opening_hours`, `timezone` and `opening_hours_text`; they arrive with Storefront
API `locations.v1` and are not populated yet.

## Locations (`client.locations`, Storefront API `locations.v1`)

```ts
const { nodes } = await sf.locations.list()                        // visible branches
const byCp = await sf.locations.list({ postal_code: '06000' })     // ordered by distance_km
const one = await sf.locations.get('br_centro')                    // null when unknown
const near = await sf.locations.nearest({ lat: 19.4326, lng: -99.1332 }) // closest first, nodes[i].distance_km
```

`Location` is a `ShopBranch` whose structured fields are always present: `kind`,
`postal_code`, `timezone`, `opening_hours`, `services`, `contacts` and
`pickup { enabled, fee, prep_days }` (`fee: null` = free). `nearest` is
`private, no-store`: the server rounds the point to 0.01° and never stores it,
and the client neither logs nor keeps it (hooks such as `onRequest` do see the
URL, so do not log it). To rank branches you already have without sending the
point anywhere, use `rankByDistance` from `/geo` on `shop.branches`.
The mock serves the three routes with three example branches (CDMX, Monterrey,
Guadalajara) ordered by haversine; it knows the centroid of a few postal codes
(`MOCK_POSTAL_CENTROIDS`), pickup is offered only where `pickup.enabled`, and
the pickup `fee` is charged on the cart.

## Availability (Storefront API 1.1)

The server resolves the state (`availability.status`: `in_stock | low_stock | out_of_stock | backorder | preorder`)
and filters the quantity by the shop's `show_stock`; the storefront never calculates it nor invents a number.

```ts
import { availabilityView, resolveAvailability, cartLineProblemView } from '@asteby/storefront'

const a = resolveAvailability(variant)            // server `availability`, or polyfill from available_for_sale / quantity_available
const view = availabilityView(a, 'es-MX')         // { tone, label, sublabel, ctaLabel, ctaEnabled, showNotify, srText, maxPerOrder, showOnCard }
```

- Texts are es/en by key (`availabilityMessages(locale, overrides)`); a shop overrides texts, never the logic.
- The "Quedan N" threshold comes from the server (`availability.quantity` only arrives when it applies). The polyfill
  only reports `low_stock` if you pass the shop's own `lowStockThreshold`.
- `409 insufficient_stock`: `error.stockLines` lists `{ line_id, variant_id, sku, status, max_quantity }`; the cart is untouched.
  `CartLine.problem` is computed when the cart is read.
- `client.restock.subscribe({ sku, email | phone, locale, consent: true })` -> `202 { status: 'pending' }` ("Avísame cuando vuelva").
- `schemaAvailability(status)` returns the schema.org `ItemAvailability` URL.
- **Pre-order / made to order (product page).** `availabilityShipNotice(availability, locale, { messages, formatDate })` words what the
  server sent for a product that sells without stock: `{ status, date, headline, note }` — "This product will ship on: {date}" (only with a
  date; `preorder_release_at` for `preorder`, `restock_eta` for `backorder`) and the standing note ("a pre-order ships complete until the date of
  availability"). Any other status returns `null`: nothing is promised, nothing is computed. `formatDate` lets the store use its own date style
  (e.g. `dd-mm-yyyy`); the default is a long date in the locale. React: `<AvailabilityShipNotice availability={…} />` from `@asteby/storefront-react`
  (no DOM when there is nothing to say; style it with `[data-sf-ship-notice]`, `-title` and `-note`). Texts: `notice.ships_on`,
  `notice.preorder_note`, `notice.backorder_note`.

## Reminders and consent (Storefront API 1.40)

Explicit, per-channel consent to abandoned-cart reminders travels with the buyer; the recovery link and the opt-out are two
token calls (`cart:write`). The reminder id is the credential, and every dead link is the same `404`.

```ts
await sf.carts.setBuyer(cart.id, {
  email, locale: 'es-MX',
  consent: { reminders_email: true, notice_version: '2026-12-aviso-1', source: 'cart' }, // false revokes, omitted keeps
})
cart.buyer.consent // { reminders_email, reminders_whatsapp, notice_version, source, at }

const r = await sf.carts.redeemReminder(id) // { state: 'active' | 'closed' | 'resumable' | 'paying' | 'ordered' | 'expired', cart? }
const out = await sf.carts.optOutReminder(id) // POST on the buyer's confirmation, never on page load; { opted_out, channels }
```

In the mock, `mock.announceReminder(cartId)` returns a reminder id to rehearse both calls.

## Mockup data (`@asteby/storefront/mockup`)

Pure helpers behind the fallback mockups of `@asteby/storefront-react/mockups`
(products without an image): which illustration to draw and what it may show.

```ts
import { resolveMockupKind, mockupDataFromProduct, cleanMockupText } from '@asteby/storefront/mockup'

resolveMockupKind(product)                 // 'tire' | 'part' | 'supplement' | 'generic' | a custom kind
resolveMockupKind(product, { rules, kinds, fallback })
mockupDataFromProduct('tire', product)     // { size, width, aspect, rim, service, model, brand, lightTruck, runFlat, title }
mockupDataFromProduct('supplement', product, variant) // flavor/presentation from the selected variant
```

Resolution: `mockup_kind` attribute (set in OPS) → attribute rules (tire specs,
part numbers) → words in `product_type`, category and tags (never the title) →
`generic`. Extractors only read the product (attributes, `vendor`, title,
options, variant), never prices, and never fill a missing value; every string
is cleaned and capped (`MOCKUP_TEXT_LIMITS`).

## Embedded payment and promotions (Storefront API 1.2)

Types and pure presentation helpers; the React components live in `@asteby/storefront-react`.

```ts
const cfg = await sf.checkouts.paymentConfig(checkoutId)          // payable, reason, amount, client, action (voucher/3DS pendiente tras recargar)
const methods = await sf.carts.paymentMethods(cart.id)           // methods[].options / .client (public data to mount the form)
const checkout = await sf.carts.checkout(cart.id, { payment_method: 'mercadopago', return_url, payment_flow: 'embedded', payment_option: 'card', expected_total: cart.cost.total })
const result = await sf.checkouts.pay(checkout.checkout.id, { method: 'card', provider_data: { token }, expected_total: cart.cost.total },
  { idempotencyKey: paymentIdempotencyKey(checkout.checkout.id, attemptId) })   // idempotencyKey is REQUIRED (throws before calling)
const outcome = paymentOutcome(result, 'es-MX')                   // approved | in_review | voucher | challenge | redirect | rejected | expired | cancelled
paymentErrorView(error)                                           // network (retry same attempt) | price_mismatch | payment_in_progress | expired | too_many_attempts
classifyPaymentError(error)                                       // { kind, retryable } WITHOUT texts; same rules in the server and the browser
// kinds: transient | in_progress | rate_limited | merchant_config | provider_declined | stale_checkout | expired | price_mismatch | store_closed | validation | other
// honours OPS `retryable:false` and the stable codes payment_provider_rejected / payment_provider_misconfigured / unavailable / invalid_state
```

- `declineMessage(code, locale)` / `paymentMessages(locale, overrides)`: actionable es/en texts; unknown codes become `declined`.
- `safeHttpsUrl`: voucher and redirect URLs are only trusted when https.
- `sf.carts.recommendations(id, { first, placement })`, `sf.carts.setNote(id, note)`, `sf.promotions.list()`; `Cart.promotions`, `CartCost.discounts[]`.
- `promoProgressView(cart.promotions, locale)` and `rewardLabel(reward, locale)` only format what OPS sends (`remaining`, `percent`, `reached`); never subtract or divide in the shop.
- The mock serves `POST /checkouts/:id/payment` with outcomes by token (`tok_APRO` paid, `tok_FUND`/`tok_SECU`/`tok_EXPI`/`tok_FORM`/`tok_CALL`/`tok_OTHE` rejected, `tok_CONT` in review, `tok_3DS` challenge, `method: 'cash'` voucher), idempotency, `price_mismatch` 422, attempts cap 429 and `409` while another attempt is paid/pending; plus `PUT /carts/:id/note`, `GET /carts/:id/recommendations` and `GET /promotions`.

## Destinations (one domain per branch, optional path prefixes)

A **destination** is (organization, branch) with a country, currency, locales, domain, optional
path prefix, theme and analytics. OPS resolves it; the store reads it from the profile and never
hardcodes hosts, prefixes or currencies. It replaces the market contract (see the next section,
kept for compatibility).

```ts
import { createStorefrontClient, resolveDestinationFromUrl } from '@asteby/storefront'

const ops = createStorefrontClient({ baseUrl, token, domain: 'godsnutrition.com' })
const profile = await ops.destinations.profile() // GET /storefront/destinations (cache it by `revision`)

// Per request: which destination is this URL? Unknown host or prefix THROWS `unknown_destination`.
const { destination, path } = resolveDestinationFromUrl(request.url, profile)

const sf = createStorefrontClient({ baseUrl, token, domain: 'godsnutrition.com', destination: destination.code })
// -> X-Storefront-Domain: godsnutrition.com   +   X-Storefront-Destination: us
```

Rules the helpers enforce (all pure, no DOM, no network):

- **Resolution.** The host narrows the candidates; inside a host the path prefix (`/us`, a whole
  segment) decides; with no prefix, the destination without prefix of that host or the profile's
  `default_destination`. A destination the profile does not know is an error, never a silent
  fallback to another one. Strip framework suffixes (`.data`) before calling.
- **Same page elsewhere.** `destinationUrlFor(dest, url, routeMap?, profile?)` returns the absolute URL
  of the page in `dest` (prefix or branch domain), or `null` when `routeMap` says it does not exist there.
- **hreflang.** `alternateLinks(profile, url, confirmed?)` returns `{ canonical, links }`. Only the
  alternates OPS confirms (`[{ destination: 'us', path?: '/products/x' }]`) are announced; without
  confirmation you get only the page itself and the canonical, because with isolated catalogs the
  handle may not exist in another destination. Works for prefixes and for per-branch domains.
- **Suggestion.** `suggestDestination({ headers, destinations, current, chosen })` suggests (never
  redirects) by CDN country then by language, skips crawlers and a saved choice. It shares its core
  (`suggestByVisit`) with the deprecated `suggestMarket`.
- **Payment.** `paymentBlock(paymentMethods, cart, destination)` returns `'destination' | 'none' |
  'currency' | null`: refuse to charge with data OPS served for another destination, with no usable
  method, or with a cart in a different currency than the destination. Nothing is converted: the
  currency of the AMOUNT always wins (`formatMoney(money, locale)`), never the destination's.
- **Typed rejections.** `matchDestinationError(err, { cart_mismatch, not_available, address_outside,
  unknown_destination })` runs the handler of `cart_market_mismatch`, `not_available_in_market`,
  `address_outside_market` or `unknown_destination` and rethrows anything else.

Cookies (cart and `sf_customer`) per destination stay in the store: key them by `destination.code`
and keep the current names for the default destination.

Compatibility: without `destination` the client behaves as before, and `market` keeps sending
`<host>#<market>`. If both are set the destination wins and `#market` is not sent. The mock serves
the profile with `createMockStorefront({ destinations })`.

## Domain and market (single-customer storefront, deprecated by destinations)

A storefront that belongs to ONE organization sends its verified domain plus the
market it is serving. OPS resolves the organization from the domain and honors
the market when that organization has it active (otherwise it falls back to the
domain's own market).

```ts
import { createStorefrontClient, storefrontDomainHeader } from '@asteby/storefront'

const client = createStorefrontClient({
  baseUrl: 'https://ops.example.com/api/gw',
  token: process.env.STOREFRONT_SK!,
  domain: 'godsnutrition.com', // verified domain of the organization
  market: 'mx',                // -> X-Storefront-Domain: godsnutrition.com#mx
})

storefrontDomainHeader('godsnutrition.com', 'MX') // 'godsnutrition.com#mx'
storefrontDomainHeader('godsnutrition.com')       // 'godsnutrition.com'
```

Per-request market (one domain, path prefixes `/mx`, `/us`): create the client
per request with that request's `market`, or build the header yourself with
`storefrontDomainHeader` and pass it in `headers`.

### Market detection and hreflang

Pure helpers, no DOM (`suggestMarket` and `hreflangLinks` are deprecated: use `suggestDestination` and `alternateLinks`): `visitorCountry(headers)` (CDN country headers),
`preferredLanguages` / `negotiateLocale` (Accept-Language), `suggestMarket`
(suggests, never redirects; respects crawlers and a saved choice; country wins
over language) and `hreflangLinks` for per-market SEO.

## Fiscal identity and invoices (Storefront API 1.6)

The buyer's tax data travels in four pieces, all country-agnostic. What changes per country is DATA the region
publishes; the SDK knows no tax authority.

```ts
const region = await sf.region()              // GET /storefront/region (null on 404)
const fid = region?.fiscal_id                 // { kind, label, pattern, generic_ids, regimes[], invoice_uses[], documents[] }

// Ask for an invoice in the checkout. 422 names the exact field: `invoice.tax_id`, `invoice.tax_regime`, `invoice.use`...
await sf.carts.setInvoice(cart.id, { tax_id, legal_name, tax_regime, use, postal_code, document })
await sf.carts.setInvoice(cart.id, null)      // withdraw (sends { requested: false })
// checkout uses `carts.invoice` when `CheckoutInput.invoice` is omitted; both are validated BEFORE any charge.

await customer.customer.update({ fiscal: { ...data } })   // save to the account (PATCH /customer)
await customer.customer.update({ fiscal: null })          // delete it (ARCO)
await customer.customer.requestInvoice(order.id, data)    // later; order.invoice.stage / can_request / action drive the UI
```

`customer.capabilities().invoicing` says whether the store invoices (`available`, `countries`, `checkout`,
`post_purchase`, `identity_documents`). Types: `Region`, `RegionFiscalId`, `IdentityDocumentSpec`, `FiscalIdentity`,
`FiscalDocumentEvidence`, `InvoiceSummary` (`stage`, `reason_code`, `action`, `can_request`, `blocked_reason`, `url`,
`xml_url`), `CartInvoice`, `InvoicingCapabilities`.

### Reading the buyer's document (`@asteby/storefront/fiscal-document`)

The buyer can upload the authority's PDF (in Mexico, the constancia de situación fiscal) to prefill the form. It is
read **on the buyer's device** (or in memory on your server for the no-JS path); the PDF is never uploaded, stored or
logged. Only the fields the buyer reviews, plus minimal evidence (document id, SHA-256, extractor, QR match), travel.

```ts
import { readPdfText, extractIdentityDocument, decodePdfQr, buildDocumentEvidence, catalogsFromRegion, isIdentityDocumentError } from '@asteby/storefront/fiscal-document'

const spec = region.fiscal_id.documents.find((d) => d.kind === 'MX:csf')!

try {
  const { text, sha256 } = await readPdfText(file, { workerSrc: '/assets/pdf.worker.mjs', maxBytes: spec.max_bytes, maxPages: spec.max_pages }) // browser: YOUR worker URL
  const qr = await decodePdfQr(file, { workerSrc: '/assets/pdf.worker.mjs' })             // optional; null if it cannot (the URL the QR encodes)
  const x = extractIdentityDocument(text, spec, { catalogs: catalogsFromRegion(region.fiscal_id), qr })
  x.fields      // { tax_id, legal_name, postal_code, tax_regime: ['612', '605'], document_id, issued_on } (what was read)
  x.missing     // fields to leave empty for the buyer to type
  x.qr.match    // true | false | null (no QR / nothing to compare)
  x.stale       // older than spec.freshness_days
  const document = buildDocumentEvidence(x, { sha256, source: 'pdf_client' }) // goes in InvoiceRequest.document
} catch (err) {
  if (isIdentityDocumentError(err)) err.code // 'too_large' | 'not_pdf' | 'unreadable' | 'no_text' | 'password'
}
```

- **Sensitive data never comes out.** The spec's `discard_fields` (a national person id, street, activities...) are
  removed from the output whatever produced them (rules may not even declare them). The extraction carries no
  text and no error message contains document text.
- **pdf.js is loaded on demand** (`import('pdfjs-dist/legacy/build/pdf.mjs')`) with `isEvalSupported: false`; the
  main entry point does not include it. Install `pdfjs-dist@>=4.2.67` (older versions are affected by CVE-2024-4367).
  In browsers there is deliberately **no default worker and no CDN**: copy `pdf.worker.mjs` to your own assets and pass
  `workerSrc` (or `setPdfjsLoader` to configure it once). Allow it in your CSP with `worker-src 'self'`. Node needs no worker file.
- **Limits** (`readPdfText` options): `maxBytes` 5 MiB, `maxPages` 6, `timeoutMs` 3000, `%PDF-` signature checked first.
  Scans have no text layer: `no_text` means "ask for manual entry" (no OCR).
- **`decodePdfQr`** is best effort: `BarcodeDetector` or the optional `jsqr` package (both on demand) on a rendered page.
  Without a canvas (Node) it returns `null` unless you pass your own `decode(imageData)`. It never blocks the flow.
- **Countries with code**: `registerIdentityExtractor('<id or kind>', (text, spec, options) => ({ fields, qr }))`
  for a spec with `engine: 'plugin:<id>'`. `discard_fields` still applies to it. The server-side validator is the region's.

#### `rules@1`

The generic engine runs the rules of the spec (`spec.rules`; the API publishes an object, JSON text is accepted).
It is the TypeScript twin of the reference interpreter of the region packs (`regionspec.ExtractIdentity`): same
semantics, held to the same synthetic documents. The text is normalized (`nbsp`, `collapse_ws`), then each field
tries its strategies in order and the first non-empty value wins.

```jsonc
{
  "version": 1,
  "normalize": ["nbsp", "collapse_ws"],
  "labels": ["RFC", "CURP", "C[óo]digo Postal", "Reg[íi]menes", "Obligaciones"],  // a labelled value ends at the next caption
  "fields": [
    { "key": "tax_id", "required": true, "strategies": [
        { "strategy": "labeled_lines", "label": "RFC", "upper": true, "capture": { "pattern": "\\b([A-Z]{4}[0-9]{6}[A-Z0-9]{3})\\b", "group": 1 } },
        { "strategy": "qr_param", "param": "D3", "split": "_", "parts": 2, "match": "^[A-Z]{4}[0-9]{6}[A-Z0-9]{3}$" } ] },
    { "key": "tax_regime", "multiple": true, "strategies": [
        { "strategy": "catalog_phrases", "catalog": "fiscal_regime", "start": "Reg[íi]menes\\s*:?", "end": "Obligaciones\\s*:" } ] }
  ]
}
```

| Strategy | Reads |
|---|---|
| `regex` | `group` (0 = whole match) of the first match of `pattern` (`flags`: `i`, `s`, `m`) |
| `labeled_lines` | the value after the caption `label` up to the next caption of `labels`, line breaks or not |
| `concat_labeled` | the values of several captions joined with `separator` (first names + surnames) |
| `catalog_phrases` | the codes of the catalog entries whose phrases appear between `start` and `end`, in order of first mention. Phrases come from `match_phrases`, or the label when absent. No `start` found: no section |
| `date` | `pattern` with three groups in the order of `order` (`dmy`, `ymd`...); `months` (12 names) reads a month in text; calendar-invalid dates are dropped. Result `YYYY-MM-DD` |
| `qr_param` | from the QR URL: parameter `param`, split on `split` into exactly `parts` parts; the part matching `match` (uppercased). `scan` (+ `flags`, `group`) is the fallback for QRs read by a keyboard-wedge scanner that garbled the punctuation: a pattern over the raw text |

Any strategy takes `upper` and `capture` (`{pattern, flags, group}`: the value must match it and the group replaces
the value). **The text wins over the QR**; a `qr_param` strategy only fills what the text lacks, and `extraction.qr.match`
is `false` when both carry a field and differ (a warning, never a block). Patterns are limited to the subset common to Go and
JavaScript (no lookaround, backreferences, named groups, inline flags or `\p`); `validateRules` rejects the rest, and
a rule that produces a `discard_fields` field. `qr_canonical` (top level) is a template, e.g. `https://host/path?D3={document_id}_{tax_id}`, filled with what the QR carried; `extraction.qr.canonical` returns it rebuilt (always the canonical form, however the scanner garbled it). Catalogs for `catalog_phrases` come from `catalogsFromRegion(region.fiscal_id)`
(`fiscal_regime`, `invoice_use`). A text that does not match yields `missing` (required fields); only a spec that cannot
run throws `IdentityRulesError`.

## Buyer items: «My items» / «My garage» (Storefront API 1.9)

A **subject** is something the buyer shops for: a vehicle, a printer, a phone, a pet, a size. WHICH kinds a store has is data the organization publishes (`content.subjectKinds()`); the SDK names none. A store that declares none (`customer.capabilities().subjects` absent, `subjectKinds()` empty) has no such section: show nothing.

```ts
const kinds = await sf.content.subjectKinds()                         // [] when the store declares none (or the server is older)
const me = sf.withCustomerToken(token)
const item = await me.customer.subjects.create({ kind: 'vehicle', attributes: { make: 'nissan', model: 'np300', year: 2012, engine: '2.5', plate: 'ABC-123' } })
item.label    // 'Nissan NP300 Frontier 2012 2.5 L'  (built by the server from the catalog and the PUBLIC values)
item.fit_key  // 'nissan/np300/2012/2.5'             (the `fit:<key>` tag of the products; '' if it does not resolve completely)
item.attributes.plate // '••23'                       (a `private` field is returned masked, always)

// Only the parts that fit: its own tag plus the universal one.
await sf.products.list({ tags_any: fitTagsAny(item.fit_key) })        // ?tags_any=fit:nissan/np300/2012/2.5,fit:universal
```

- `customer.subjects.list({ kind? })`, `create`, `update(id, patch)` (attributes merge; `null` clears a field; a private value sent back as its mask is kept), `delete(id)`. Errors: `422` with `field: 'attributes.<field>'` (never the value), `409` repeated or past the limit, `429` too many saves, `404` for an item that is not the buyer's.
- **Privacy**: a `private` field (a licence plate) is stored for the buyer and never enters the label, the key, a filter, a cache key, a cookie or an order. Never prefill it from the server (it only comes masked, `isMasked`), never log it, never put it in a URL.
- Pure helpers (`@asteby/storefront`), no UI: `subjectOptions(kind, field, values)` (the cascade), `reconcileSubjectValues`, `resolveSubject(kind, values)` (the same validation as the server, so the form answers without a round trip; the server stays the authority), `fitTagsAny`, `fitTag`, `isMasked`.
- `splitSubjectTree(tree, maxBytes?)`: a catalog larger than one page (a page is one 64 KiB write with the draft and the published copy, ~28 KB of tree) is published as several `subject_catalog` pages, split by its first level; the kind names them all (`catalog_ref: ["page:x-1", "page:x-2"]`) and the server joins them.
- Catalog: the levels of the tree follow the kind's `catalog` fields that are not years; an option may declare `from`/`to`/`ranges` (model years) and a `year` field must satisfy every option on the chosen path. A year chosen before an engine narrows the engines; an engine never narrows the year.
- `products.list({ tags_any })`: at most 5 tags of 120 characters, comma-separated on the wire (a tag with a comma is refused by the client); a hard filter, so facets count inside it.
- Mock: `createMockStorefront({ subjectKinds: MOCK_SUBJECT_KINDS })` serves the kinds and the whole CRUD with the same rules (default: none, like a store that declares nothing).

## Long histories: cursor-paged account lists (Storefront API 1.19)

`customer.orders.list`, `customer.invoices.list` and `customer.shipments.list` page by **cursor** (a keyset on the
order's date and id, stable while new orders arrive), `first` (10 by default; a page has at most 50), `after` for older, `before` for
newer. Orders also take `status`, `delivery_method`, `has_invoice`, `from`, `to` and `q` (an exact order number); a
derived filter may answer a short page with `has_next_page: true` (keep following `end_cursor`). `total_count` is there
when it is cheap. Invoices and shipments come as one node per order (`{ order, invoices }`, `{ order, stage, service,
shipments }`): no lines, payments, events or map, and no per-order detail call.

```ts
import { listApiParams, nextPageQuery, readListQuery, listHref } from '@asteby/storefront'

const query = readListQuery(new URL(request.url).searchParams) // ?despues=…&estado=…: validated, never throws
const page = await me.customer.orders.list(listApiParams(query, 10))
const next = nextPageQuery({ query, pageInfo: page.page_info, count: page.nodes.length, first: 10 })
next && listHref('/cuenta/pedidos', next) // a real link: shareable, back/forward, no JavaScript
```

## Buyer account: orders, shipments, invoices (Storefront API 1.8)

`customer.order(id)` carries `progress` (unified timeline), `next_action`, `shipments[]` (events, carrier, `https`
tracking link), `invoices[]` (invoices and credit notes), `payments[]`, `refunds[]` and `degraded[]` (sections the
server could not read: show a retry there, the rest is valid). `customer.orders()` returns the summary
(`shipments_summary`, no detail sections). Every enum is open: an unknown stage, status or kind type-checks and must
fall back safely in the UI.

```ts
import { orderProgress, nextAction, sortTrackingEvents, isTestShipment, groupInvoiceDocs, invoiceFileBytes } from '@asteby/storefront'

const order = await sf.customer.order(id)        // null when it is not the buyer's
const progress = orderProgress(order!)           // the server's, or derived for an older OPS
const action = nextAction(order!)                // { kind: 'track' | 'pay' | ..., href: https-only | null }
const pending = await sf.customer.pendingPayments() // cash vouchers (OXXO, SPEI) not paid yet: no order exists yet

// Invoice download: authenticated route, the answer is the FILE (base64), never a URL of the PAC.
const file = await sf.customer.invoiceFile(order.id, doc.id, 'pdf')   // null when not found / not the buyer's
if (file) return new Response(invoiceFileBytes(file), { headers: { 'Content-Type': file.content_type, 'Cache-Control': 'no-store' } })
```

Sandbox rules: a shipment or invoice with `test_mode: true` (`isTestShipment` / `isTestInvoice`) is never shown as real:
hide it or label it "test". `label_url` exists only on return shipments. The mock (`@asteby/storefront/mock`) serves
demo orders for every state (shipped with events, invoice + credit note + refund, sandbox shipment, pickup with a
degraded section) and two pending vouchers for the demo buyer.

## Returns (`sf.customer.requestReturn` + helpers)

```ts
import { returnableLines, returnEligibility, RETURN_NOTES_MAX } from '@asteby/storefront'

returnableLines(order)   // [{ sku, title, variantTitle, maxQuantity }] — lines with a SKU and a whole quantity; same SKU merged
returnEligibility(order, { returnsDays: 30, warrantyDays: 365, now })
// { eligible: true, deadline?, warrantyOnly? } | { eligible: false, reason: 'not_delivered' | 'cancelled' | 'refunded' | 'window_expired' | 'no_lines', deadline? }

await sf.customer.requestReturn(order.id, { lines: [{ sku: 'BC-1', quantity: 1 }], reason: 'defective', notes: 'Llegó rota' }, { idempotencyKey })
```

`reason` is `defective | not_wanted | wrong_item | warranty` (server default `not_wanted`); `notes` is at most 500 (`RETURN_NOTES_MAX`) characters. The delivery date is only READ from the order (the `delivered` step of `progress`, shipments' `delivered_at`, `pickup.delivered_at`): without it the order is eligible with no `deadline`, and a window is only enforced when you pass `returnsDays` / `warrantyDays`. Texts: `returnMessages(locale)` (es-MX / en-US). The headless form and the server action are in `@asteby/storefront-react` (`ReturnRequestForm`, `createReturnRequestAction`).

## Product titles and shopping feeds (`@asteby/storefront/merchant`)

ERP catalogs arrive shouted (`ROTULA IZQ 4X2 TOYOTA TACOMA 2.4 L4 1995 2004`). The title helpers change only how a
title is **shown**; they never write to OPS and never add facts (every word comes from the title, `vendor` or the
attributes; only grammar such as `de`/`para` and abbreviation expansions are added).

```ts
import { productTitle, distinctProductTitles, normalizeTitleText } from '@asteby/storefront'

productTitle(product)                         // 'Rótula izquierda 4x2 para Toyota Tacoma 2.4 L4 1995–2004'
productTitle(product, { identifiers: true })  // 'Rótula izquierda 4x2 Unicar UD2510003 para Toyota Tacoma 2.4 L4 1995–2004'
distinctProductTitles(cards)                  // Map id → title; two parts that would read the same get ' · Unicar UD2510003'
normalizeTitleText('FILTRO AIRE NISSAN TSURU 1.6 L4 1992 1992') // 'Filtro aire Nissan Tsuru 1.6 L4 1992' (any vertical)
```

With part attributes (`pieza`, `detalle`, `position`, `traccion`, `vehiculo_marca`, `vehiculo_modelo`, `motor`,
`anio_desde`, `anio_hasta`, `part_number`; other names via `keys`) the title is type + detail + position + drive +
[brand + part number] + `para` + make + model + engine + years. Without them it is `normalizeTitleText(product.title)`:
mixed-case titles are left as written.

Feeds (server only; walk the catalog with the anonymous client and serve them on the store's own domain):

```ts
import { collectFeed, googleFeedXml, googleFeedTsv, metaFeedCsv, openAiFeedJsonl, robotsTxt, verificationTokens } from '@asteby/storefront/merchant'

const feed = await collectFeed((after) => sf.products.list({ first: 100, after, sort: 'newest' }), {
  siteUrl: 'https://protekauto.com.mx',
  productPath: (h) => `/productos/${h}`,
  includeOutOfStock: false, // default: out-of-stock items are left out
})
googleFeedXml(feed.items, { title: shop.name, link: 'https://protekauto.com.mx' }) // Merchant Center (RSS 2.0 + g:)
metaFeedCsv(feed.items) // Meta Commerce Manager (CSV)
openAiFeedJsonl(feed.items, { name: shop.name, url: 'https://protekauto.com.mx', return_days: shop.policies.returns_days })
```

- One item per variant. Google uses the SKU when available. Meta uses the Storefront variant ID, which must also be sent in catalog events. Price, sale price and availability use the catalog's market currency.
- `brand` = `vendor`; `mpn` = the `part_number` attribute (never a guessed SKU); `gtin` only from a barcode with a valid
  check digit; `identifier_exists=no` only when there is neither a GTIN nor a brand + MPN pair (Google's rule).
- Left out (counted in `feed.skipped`): internal products (`qa`/`interno` tags or every SKU `TEST-`), no price, no raster
  image (SVG mockups do not count), no brand, and out of stock unless `includeOutOfStock`.
- `robotsTxt({ disallow, sitemaps })`: the search agents (`Googlebot`, `Storebot-Google`, `OAI-SearchBot`,
  `ChatGPT-User`…) named with the same rules as `*`; training crawlers (`GPTBot`, `Google-Extended`, `CCBot`…) blocked.
- `verificationTokens(env)`: well-formed site-verification tokens from configuration (for `google-site-verification`).

For browser measurement, pass the active advertising consent from your consent manager to
`emitMetaCatalog(event, contents, currency, value, { advertisingConsent })`. It honors DNT and GPC and pushes
`storefront_meta_catalog` into the existing GTM data layer. Map `meta_catalog_event` to the Meta standard event,
`meta_catalog` to the payload and `meta_catalog_event_id` to the optional deduplication ID. The SDK does not load
GTM, install the pixel or persist consent through this helper. `metaCatalogPayload` builds the same parameter
object for a server integration.

## Connecting the store to OPS (`connect`, `diagnose`, token files)

A server-side store (`sk_`) is connected to OPS with a one-time code, never by copying a secret around.

```sh
# on the store's server; the code (K7QM-2XPA, 10 min, single use) is typed at the prompt, never an argument
npx @asteby/storefront connect --ops https://ops.example.com --env-file .env --token-file /etc/mystore/storefront_token
# Conectada ✓ · 7 alcances · sk_…a91f
```

`connect` redeems the code (`POST {ops}/api/connect/v1/redeem` with `{code, client:{name,version,runtime,hostname}}`; OPS
answers `{success:true,data:{token, connection, scopes, rotation_days, api_base}}`, an invalid, expired or used code is one
answer: `400 invalid_code`), writes the key ATOMICALLY (temp file + rename, mode `0600`; default `./storefront_token`)
with its non-secret state beside it (`<file>.json`: connection, `api_base`, `rotation_days`, `rotate_after`), leaves ONLY `OPS_URL` and
`STOREFRONT_TOKEN_FILE` in the env file (never the key), prints just the prefix and last four characters, and checks
the key with `token.introspect()`. Exit code is `1` with an es-MX message for an expired or used code, an unreachable
OPS or a non-TTY stdin.

Read the key without restarting when it rotates (`@asteby/storefront/node`, Node only):

```ts
import { createStorefrontClient, diagnose } from '@asteby/storefront'
import { connectStore, storefrontTokenFromEnv } from '@asteby/storefront/node'

const storefront = createStorefrontClient({
  baseUrl: `${process.env.OPS_URL}/api/gw`,
  // STOREFRONT_TOKEN_FILE, then $CREDENTIALS_DIRECTORY/storefront_token (systemd LoadCredential=), then STOREFRONT_TOKEN.
  // Files are re-read every 30 s (only when the mtime changed); a failed re-read keeps the last good key.
  token: storefrontTokenFromEnv()!,
})
void diagnose(storefront)                 // one warning if scopes are missing; never throws, never delays boot
connectStore().keepFresh()                // heartbeat; rotates (POST /api/connect/v1/rotate) on rotate_now / next_rotation_at; honors Retry-After on 429
```

`token` also accepts any `() => string`, called on every request. `diagnose` logs, at most once, which scopes are
missing and where to repair them (`OPS → Conexiones y API → <conexión> → Reparar permisos`), showing `sk_…a91f` and never
the key. Repairing permissions does not change the key.

`StorefrontError` also keeps what OPS sends in `error.*`: `retryable`, `retryAfter`, `checkoutId`, `cost` (of a `price_mismatch`) and `messageEn`.

Errors: a `403 insufficient_scope` is a `StorefrontError` with `code: 'insufficient_scope'`, `status: 403` and
`requiredScopes: ['customer:write']`. `customer.capabilities()` reports `password: false`, `unavailable_reason:
'missing_scope'` and `missing_scopes` when the key cannot create accounts. The mock rehearses all of it with
`createMockStorefront({ missingScopes: ['customer:write'] })`.

## API

`createStorefrontClient(options)`:

| Option | |
|---|---|
| `baseUrl` | Gateway base, e.g. `https://ops.example.com/api/gw` |
| `token` | `pk_...` or `sk_...` → `Authorization: Bearer` |
| `customerToken?` | Buyer session → `X-Customer-Token` |
| `clientIp?` | Shopper IP for server-side calls → `X-Storefront-Client-IP` (see below) |
| `fetch?` | Custom fetch (default `globalThis.fetch`) |
| `locale?` | `Accept-Language` (default for every call; see **Content language** for the per-call `locale`) |
| `domain?` | Public host of the storefront → `X-Storefront-Domain` (see below) |
| `market?` | Market code (`mx`, `us`) → `X-Storefront-Domain: <domain>#<market>`; ignored without `domain` |
| `headers?` | Extra headers on every request |
| `timeoutMs?` | Abort after N ms (`StorefrontError` code `timeout`) |
| `onRequest?(ctx)` | Runs before each request; return a `Response` to short-circuit (SSR cache hit) |
| `onResponse?(ctx)` | Runs after each response (cache store, logging, metrics) |

Resources: `shop.get`, `region`, `products.list/get/recommendations`, `catalog.tagFacets` (hierarchical tags of the visible catalog, one level per call: `{ path: ['ford'] }`, or `{ key: 'fit:ford/f-150/2020' }` to validate a key; contract 1.24, storefront_api ≥ 0.10.0),
`collections.list/get`, `stock.get`,
`carts.create/get/addLines/updateLines/removeLines/setDiscountCodes/setBuyer/setShippingAddress/deliveryOptions/setDelivery/setInvoice/checkout`,
`customer.requestOtp/createSession/capabilities/register/verifyRegistration/loginWithPassword/setPassword/resetPassword/get/update/orders/order/requestReturn/requestInvoice/pendingPayments/invoiceFile/addresses.{list,create,update,delete}`,
`content.theme/page/menu/articles/article`. Every method takes a last
`options` argument: `{ cache, signal, next, headers, timeoutMs, customerToken, clientIp, locale }`
(plus `idempotencyKey` on writes and `preview` on pages/articles); unknown keys
are forwarded to `fetch`.

**Content language (per call).** `{ locale: 'es' }` asks for the CONTENT of that call (product and collection texts, SEO) in that language: the client sends `X-Storefront-Locale` and `Accept-Language` and, on reads, an explicit `?locale=es` so a URL-keyed cache (CDN, gateway) keeps one entry per language. A region is reduced to its language (`es-US` → `es`; `normalizeLocale(tag)` is exported) and an invalid value is ignored. It overrides the client-level `locale` for that call only; without it nothing changes (the client-level `locale` still goes out only as `Accept-Language`). A store with a language in its route passes it on every read: `sf.products.get(handle, { locale: lang })`. The server resolves `?locale=` → `X-Storefront-Locale` → `Accept-Language` → the market's default language, falls back FIELD BY FIELD to the original text, and answers `Content-Language` with the language served; `shop.locales` lists the languages the shop offers.

**Shopper IP (SSR).** A server that renders for many shoppers with one `sk_`/`pt_`
token shares a single rate-limit bucket, and the OTP limiter would see only the
server's address. Issue the token with the `trust_client_ip` option (OPS
`opts:trust_client_ip` scope) and pass the shopper's IP taken from your own
connection or trusted proxy (never from a browser-forgeable header):
`createStorefrontClient({ ..., clientIp })`, `client.withClientIp(ip)` or
`{ clientIp }` per call. It is sent as `X-Storefront-Client-IP`, never with a
`pk_` token, and invalid values (lists, ports, text) are dropped.

`get`-by-handle methods (`products.get`, `collections.get`, `carts.get`,
`customer.order`, `content.page/menu/article`) resolve `null` on 404. Every
other failure throws `StorefrontError` with `status`, `code`
(`validation`, `not_found`, `insufficient_stock`, `network`, `timeout`, ...),
`message` and `field`.

Helpers: `formatMoney(money, locale, options?)`, `parseMoney(money)`,
`toMoney(number, currency)`, `isTokenPublishable(token)`,
`productListQuery(params)`, `parseProductFilters(searchParams)`.

All contract types (`Product`, `Cart`, `Shop`, `Page`, ...) are exported from
the package root.

## SEO kit (`@asteby/storefront/merchant`)

Pure helpers shared by every store (no I/O except `submitIndexNow`, which takes the `fetch`):

| Need | Helper |
| --- | --- |
| One canonical domain (https, no `www`) | `canonicalOrigin(env.SITE_URL, 'https://example.com')` |
| Sitemap per market (hreflang, lastmod, images) and index | `renderSitemap`, `renderSitemapIndex` |
| Crawler policy for search, AI-answer and training bots | `robotsTxt({ policy })`, `crawlerGroups` |
| `/llms.txt`, `/llms-full.txt` | `llmsTxt`, `llmsFullTxt` (only real brand, policy, FAQ and contact text) |
| IndexNow | `isIndexNowKey`, `submitIndexNow` (serve `/<key>.txt` yourself) |
| GA4 e-commerce with a market dimension | `ga4Item`, `ga4ViewItem`, `ga4AddToCart`, `ga4BeginCheckout`, `ga4Purchase`, `ga4Bootstrap` |
| AI assistant referrals | `aiReferrer`, `AI_REFERRER_HOSTS` |

Crawler policy: search crawlers (`Googlebot`, `Bingbot`…), AI-search crawlers (`OAI-SearchBot`, `PerplexityBot`,
`Claude-SearchBot`, `DuckAssistBot`) and user-triggered agents (`ChatGPT-User`, `Perplexity-User`, `Claude-User`) are named
and allowed. Training crawlers (`GPTBot`, `CCBot`, `ClaudeBot`, `Google-Extended`…) are blocked by default and the owner
chooses: `robotsTxt({ policy: { training: 'allow' } })` or per agent `{ agents: { GPTBot: 'allow' } }`. `Google-Extended`
does not affect Google Search or AI Overviews (they follow `Googlebot`).

JSON-LD builders live in `@asteby/storefront-react`: `websiteJsonLd`, `articleJsonLd`, `webPageJsonLd` (`AboutPage`,
`lastReviewed`), `productReviewsJsonLd` (returns `null` without real reviews: never pass sample data) and
`validateJsonLd` (required properties, currency, absolute URLs) for tests.

## Reseñas de producto (`sf.reviews`)

Addon `product_reviews` de OPS. `sf.reviews.list(handle, {first, after, rating, sort, market})` → `{summary: {count, average, distribution}, nodes, page_info, total_count}` (solo aprobadas; público y cacheable; `null` si el producto o el addon no existen). Escribir exige compra verificada: sesión del comprador (`customerToken`) con un pedido pagado del producto, o `reviewGrant` (`sf.reviews.grant({order_number, email})`, solo servidor). `eligibility(handle)` dice `ok | login_required | not_purchased | already_reviewed`; `create(handle, input)` → `201 {id, status: 'pending'}` (`401 login_required`, `403 not_purchased`, `409 already_reviewed`, `422` con `field`, `429` con `retryAfter`); `mine()`, `update(id, patch)` (vuelve a moderación) y `delete(id)` son del autor. `import(...)` carga reseñas de otra tienda (alcance `reviews:admin`, idempotente por `external_ref`). El mock (`createMockStorefront({ reviews: { seed, purchased } })`) ensaya todo.

## Migration parity (CI)

`storefront parity` proves a store migration changed nothing observable:

```sh
npx @asteby/storefront parity snapshot https://prod.example.com --out parity.base.json
npx @asteby/storefront parity diff parity.base.json https://staging.example.com \
  --alias-origin https://prod.example.com   # exit 0 = intact, 1 = something changed, 2 = error
```

The snapshot has the sitemap's URL set and, per URL, status, redirect target, headers (default: cache-control,
content-language, content-security-policy, content-type, link, vary, x-robots-tag; change with `--header`),
`Set-Cookie` names and attributes (never values), `<title>`, canonical, hreflang, meta robots and JSON-LD `@type`s.
It is deterministic and host-free (same-origin URLs become paths, CSP nonces are masked), so snapshots of two
environments compare directly. `diff` against a URL reuses the baseline's configuration and re-probes every URL it
contained, so a removed page shows up as a 404, not as silence. Use `--request-header 'Accept-Language: en-US'` to
probe a variant (only the header name is stored), `--url`/`--urls-file` for URLs not in the sitemap, `--no-sitemap`,
`--limit`, `--concurrency`, `--timeout`. The core (`paritySnapshot`, `parityDiff`) lives in `src/parity.ts`.
