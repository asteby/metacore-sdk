# @asteby/storefront

## 0.64.0

### Minor Changes

- e611c26: `emitProductEvent` (in `@asteby/storefront/merchant`): `view_item` / `add_to_cart` on the GTM dataLayer with `item_id`, `price`, `currency` and the GA4 `ecommerce` object.

## 0.63.2

### Patch Changes

- bc246e9: Add a bounded Node.js collector for crawler requests, with private aggregate payloads and stable identifiers across retries.

## 0.63.1

### Patch Changes

- 9437e41: Add a shared server relay helper for bounded user-agent and opt-in, ingress-sourced country and region analytics headers.

## 0.63.0

### Minor Changes

- 2bf48f1: Export a Meta Commerce Manager CSV keyed by immutable storefront variant IDs, provide a consent-gated GTM bridge for Meta catalog events, and add a paginated fitment listing for campaign pages that combines vehicle, search and collection filters.

## 0.62.0

### Minor Changes

- 23449c1: Abandoned-cart reminders (Storefront API 1.40) and one ETA rule.

  `@asteby/storefront`: `CartBuyerInput` gains `consent` (`CartReminderConsentInput`: `reminders_email`, `reminders_whatsapp`, `notice_version`, `source`) and `locale`; `Cart.buyer` gains `consent` (`CartReminderConsent`). New typed client `carts.redeemReminder(id)` (`POST /storefront/cart-reminders/:id/redeem`, `{ state, cart? }`) and `carts.optOutReminder(id)` (`POST .../opt-out`, `{ opted_out, channels }`); every dead link is the same `404` (`StorefrontError`). Types `CartReminderState`, `CartReminderRedeemResult`, `CartReminderOptOutResult`. `@asteby/storefront/mock` serves both routes, validates and stores `buyer.consent` like the server, and `mock.announceReminder(cartId)` stands in for the abandoned-cart sweep. A store can drop its `as CartBuyerInput` cast and its hand-written redeem request.

  `@asteby/storefront-react`: new `ConsentCheckbox` in `@asteby/storefront-react/ui` (native, never pre-checked, label, `aria-describedby` help, error state, optional privacy-notice link passed by props that opens in a new tab with a hidden warning; generic texts in es/en, overridable with `messages`; the consent wording is always the store's). `RestockForm` now uses it.

  Behaviour change (ETA window): `rateEtaWindowMinutes` / `rateEtaMinutes` / `rateEta` now follow the single rule of the Go side (`shipspec.ETAWindow.Validate`, shared vector `eta.golden.json`): bounds are whole minutes in 1..43200 (30 days), `min <= max`, a one-sided pair is completed with the other bound, and an invalid window is IGNORED (falls back to days, then to the `eta` text). Before, a swapped window (`min > max`) was reordered and a window over 30 days was accepted; now both are ignored.

## 0.61.0

### Minor Changes

- 3e5a515: Delivery options "pro" presentation. `ShippingRate.delivery_type` now accepts the kernel values (`door | branch | same_day | on_demand | pickup`) next to the legacy `home` / `pickup_point` (new `DeliveryType` type, backwards compatible) and `ShippingRate` gains `x_eta_minutes_min/max`. `<DeliveryOptions>` shows an "Exprés" (`on_demand`) / "Mismo día" (`same_day`) chip, the express arrival window in minutes or hours ("Llega en 60 a 90 min", "Llega en 2 a 4 h"), and "Más económico / Más rápido" now compare minutes as well as business days. New optional `groupBy="provider"` (and `recommendRates({ groupBy })`) groups "more options" by integration. New messages `express`, `sameDay`, `etaMinutes*`, `etaHours*` (es/en, overridable); helpers `rateSpeed`, `rateEtaMinutes`, `rateEtaWindowMinutes`; `noventa9minutos` resolves to the existing 99minutos brand (no new logos).
- b556da5: First-party storefront analytics, phase 1 (SDK only).

  `@asteby/storefront/analytics` (also re-exported from `/merchant`): the event contract (`domain.verb` names, per-event allow-list of props, limits), PII guards (`normalizeQuery` discards searches with `@` or 7+ digits), `sanitizeBatch` for receivers, and `classifyTraffic` with the four AI classes, reusing the SEO kit lists. `AI_REFERRER_HOSTS` gains grok, meta.ai, Mistral, DeepSeek, Kimi and Phind, plus `AI_SOURCE_NAMES`.

  `@asteby/storefront-react/analytics`: `AnalyticsProvider`, `useTrack`, `useAnalyticsConsent`, `createAnalytics`; idle init, `sendBeacon` text/plain batches, session id in `sessionStorage`, GPC/DNT respected, `essential` mode without cookies, `data-sf-track` autocapture and a `contact.whatsapp` helper that never carries the phone.

## 0.60.0

### Minor Changes

- 791714f: Implement the newsletter lead operation in the in-memory Storefront mock, including scope checks and idempotent retries.

## 0.59.0

### Minor Changes

- e7e44cc: Add configurable, store- and market-scoped UTM visit snapshots to the merchant API.

## 0.58.0

### Minor Changes

- cd646cd: Contrato Storefront API 1.39.0 (aditivo): las líneas de los pedidos del comprador traen `variant_id` y `product_id` (`string | null`), y el servidor resuelve `image` (foto de la variante, si no la del producto) y `variant_title` por lote; antes llegaban `null` en todas las líneas.

  `@asteby/storefront`: `OrderLine` gana `variant_id?` y `product_id?` (opcionales: las respuestas de servidores anteriores, sin ellos y con `image: null`, siguen siendo válidas). El mock devuelve los campos en las líneas del pedido de ejemplo (una con foto de variante, una con foto de producto, una sin foto).

  `@asteby/storefront-react`: `<OrderLines>` y `<OrderProductsStack>` aceptan `loader` (`ImageLoader`, para `?w=&fm=webp`), como `ProductThumb`/`ProductThumbStack`. La foto de `<ProductThumb>` ya no se mezcla ni se oscurece en ningún tema: se elimina `mix-blend-mode` y la superficie del marco es clara fija (`--sf-thumb-surface`, por omisión `#f4f4f5`) también en tema oscuro, para que las fotos de producto sobre fondo blanco se vean tal cual; el marcador de iniciales solo aparece sin foto o con foto rota.

- 3e91292: Add preorder and backorder availability and delivery support, improve date fields, and introduce the feeds SDK with typed clients, hooks, and UI components.

## 0.57.0

### Minor Changes

- 34536e7: Variantes con presentación genérica (contrato 1.38.0, todo aditivo y opcional). `@asteby/storefront`: `ProductOption` gana `key?`, `label?`, `presentation?` (`OptionPresentation`), `position?` y `value_details?: ProductOptionValueDetail[]` (`value`, `label`, `kind` text|color|image|emoji|icon, `colors?`, `emoji?`, `image?`, `icon?`, `position?`); `ProductVariant.images?` e `Image.variant_id?`. `@asteby/storefront-react/ui`: `<VariantSelectorUI>` (sobre `useProductOptions`, que no cambia de nombre ni de forma): chips o desplegable por grupo, muestra de color/emoji/imagen/icono con el texto siempre presente, radiogroup con teclado, agotado/preventa por valor, `renderLink` para SSR sin JS y salto a la variante válida en matrices dispersas (`pickVariantFor`); `<Swatch kind="image" | "icon">`; `useVariantGallery` / `variantGallery` (la imagen de la variante primero sin mover el LCP cuando no tiene propias); `variantSelectorMessages` (es/en). `useProductOptions` suma `setOptions` (selección completa de una vez) y pasa `key/label/presentation/position/detail`. Estilos en `ui.css`, solo con tokens. Si faltan los datos nuevos, cae a `Shop.swatches` y al diccionario de la tienda como hasta ahora.

## 0.56.0

### Minor Changes

- 47534a3: Módulo puro `cart-lifecycle` (superset de las copias de `stale-cart.server.ts` de Gods, Protek y 7Leguas): `cartFate`, `isConvertedCart`, `isConvertedCartError`, `wasPaymentDeclined`, `carryOverCart`, `handleConvertedCart`, `resolvePayingCart`, `recoverConvertedCart` y `reopenForEdit`, sobre un puerto `CartsPort`. Sin React, router ni cookies: devuelven el resultado como datos (carrito reabierto, soltado o pago abierto) y la tienda decide la redirección, la cookie y el aviso. Aditivo: no cambia ninguna exportación existente.
- c6b8b44: Add destinations (one domain per branch, optional path prefixes) as the replacement of the market contract: `resolveDestinationFromUrl`, `destinationUrlFor`, `alternateLinks` (hreflang only for alternates OPS confirms), `suggestDestination` (shares its core with `suggestMarket`), `paymentBlock`/`cartMatchesDestination` (charge-blocking by currency, no conversion) and typed `destinationErrorKind`/`matchDestinationError`. The client gains the `destination` option (`X-Storefront-Destination` next to `X-Storefront-Domain: <host>`) and `sf.destinations.profile()`; the mock serves a profile. `market` options and helpers keep working and are marked deprecated.
- 537be84: Add `storefront parity snapshot|diff`, a CI command that proves a store migration changed nothing observable. It crawls the sitemap plus an optional URL list and records status, redirects, configurable headers, Set-Cookie shape (never values), title, canonical, hreflang, robots and JSON-LD types in a deterministic, diff-friendly JSON snapshot; `diff` exits 1 when anything changed. Also fixes `writeFileAtomic` temp-file naming on Windows paths.

## 0.55.0

### Minor Changes

- fb26e74: Expose server-quoted public catalog discounts on variants and render the original price, applied price and savings with a shared component.

## 0.54.0

### Minor Changes

- 8feefca: Show the original and discounted line prices and the automatic discount in the cart drawer and checkout summary, using the quoted amounts from Storefront.

## 0.53.0

### Minor Changes

- ca6fbdd: Aviso de envío de la ficha de producto para preventa y venta bajo pedido. `@asteby/storefront`: `availabilityShipNotice(availability, locale, { messages, formatDate })` (pura) devuelve `{ status, date, headline, note }` con «Este producto se enviará el: {fecha}» (solo si el servidor mandó la fecha: `preorder_release_at` en preventa, `restock_eta` en bajo pedido) y la nota fija («En la compra de productos en preventa, el pedido se enviará completo hasta la fecha de disponibilidad»); cualquier otro estado da `null`. `formatDate` deja a la tienda usar su estilo de fecha. Textos nuevos es/en: `notice.ships_on`, `notice.preorder_note`, `notice.backorder_note`. `@asteby/storefront-react`: `<AvailabilityShipNotice />` (sin DOM si no hay nada que decir; se viste con `[data-sf-ship-notice]`, `[data-sf-ship-notice-title]` y `[data-sf-ship-notice-note]`).

## 0.52.0

### Minor Changes

- 9b1f096: Muestras de sabores y colores como datos de OPS (contrato 1.36.0). `@asteby/storefront`: `Shop.swatches?: ShopSwatch[]` (`name`, `aliases`, `colors`, `emoji`); ausente en servidores anteriores. `@asteby/storefront-react/ui`: `swatchCatalogDictionaries(shop.swatches)` convierte el catálogo en los diccionarios de `createSwatchResolver` (una entrada por nombre y alias, normalizados), así una tienda ya no escribe su vocabulario de sabores en el código: `createSwatchResolver({ colors: [...defaultColors, ...colors], emojis, prefer: 'both' })`. El atributo `colores` del producto sigue mandando sobre el catálogo. Las frases del motor ahora se escapan antes de armar la expresión regular (llegan de datos de la organización; un nombre con `(`, `[` o `.*` ya no rompe ni se interpreta).

## 0.51.0

### Minor Changes

- 00b4539: Idioma del CONTENIDO por llamada: `RequestOptions.locale` (`sf.products.get(handle, { locale: 'es' })`, `sf.collections.list(undefined, { locale })`, `sf.shop.get({ locale })`…). Manda `X-Storefront-Locale` y `Accept-Language` y, en lecturas (`GET`), un `?locale=` explícito para que una caché por URL (CDN, gateway) guarde una entrada por idioma. Una región se reduce a su idioma (`es-US` → `es`; nuevo `normalizeLocale`, y tipos/constantes `Locale` y `LOCALE_HEADER`) y un valor inválido se ignora. Gana sobre el `locale` del cliente solo en esa llamada; sin él no cambia nada (el `locale` del cliente sigue yendo solo como `Accept-Language`). Un `locale` propio de una ruta (`addressSuggest`) no se duplica ni se pisa, no se añade `?locale=` a las escrituras y no se muta el `URLSearchParams` del llamador. El mock acepta `translations` por `handle` e idioma (productos y colecciones): resuelve el idioma como el servidor (`?locale=` → `X-Storefront-Locale` → `Accept-Language` → el de la tienda), cae al original CAMPO POR CAMPO, responde `Content-Language` y `Vary`, y suma los idiomas traducidos a `shop.locales`; sin la opción el mock no cambia. Pruebas y README al día. Va junto con el soporte de traducciones del addon `storefront_api` (contrato 1.35.0, aditivo).

## 0.50.0

### Minor Changes

- 7695cb4: El pago muestra el MOTIVO del error, en cualquier tienda. Antes, cualquier fallo del cobro que el navegador no reconocía salía como el mensaje genérico de tarjeta («No pudimos procesar tu pago… revisa los datos de tu tarjeta») y vaciaba el formulario: un teléfono mal escrito parecía un problema de la tarjeta, y solo se descubría leyendo los logs del servidor. El servidor ya clasificaba el error y mandaba `kind`, `field` y `message`, pero el navegador los tiraba.

  - `paymentErrorView` respeta el `kind` y el `message` que manda la tienda: nuevos `validation` (con su `field`), `provider_declined` y `merchant_config`; antes todos caían en `generic`. `PaymentErrorView.field` dice qué campo del pedido se rechazó. Nuevos textos es/en `error.validation`, `error.provider_declined`, `error.merchant_config`.
  - `PaymentHttpError` conserva `field` (`createFetchTransport` y el transporte resiliente).
  - `payErrorResponse`: un `validation` con campo conocido (teléfono, correo, código postal, nombre, dirección, ciudad, estado) sale con el texto que dice cómo corregirlo, en el idioma de la tienda, en vez del texto técnico de OPS; un campo desconocido conserva el de OPS y `ownMessage` sigue ganando. Nuevo `validationFieldMessage()`.
  - `useEmbeddedPayment`: ante un `validation` NO se vuelve a montar el formulario de la tarjeta (no se cobró nada y la tarjeta no se usó: el comprador corrige el campo y paga con lo que ya escribió). `error.field` queda disponible para marcarlo.
  - Cambio de comportamiento: un 400/422 `validation` ya no es `generic` (había una prueba que lo fijaba así).

## 0.49.0

### Minor Changes

- 3f31ee1: Textos de la barra de descuento por monto y envío sin ambigüedad: «Te faltan $274.11 para obtener 10 % de descuento» (antes «Añade $274.11 para subir a 10 %», que no decía si era el descuento o el envío lo que subía). Con un escalón ya aplicado: «Te faltan $400 para pasar de 5 % a 10 % de descuento». Las plantillas `discount.next` y `discount.next_upgrade` reciben `{reward}` y `{current}`.

  `OrderSummary` muestra una sola línea «Descuento» con el total del servidor (ahí suman la promoción por monto, los cupones, etc.) en lugar de una línea por descuento con su nombre interno («Descuento por monto (tienda)»).

  Bloque único de descuentos: `DiscountPanel` (`@asteby/storefront-react/promotions`) compone las barras de descuento por monto y envío gratis (`CartProgressBars`) con el campo de cupón (`CheckoutDiscountCode`/`DiscountCodeForm`) y se monta igual, solo con props, en el resumen del pago (`layout="aside"`), la página del carrito (`"cart"`) y el mini-carrito (`"drawer"`: barras compactas y cupón plegado). Todo sale de `Cart.promotions` y `Cart.discount_codes`; sin lógica de descuento en la tienda.

  `OrderTotals` (`@asteby/storefront-react/checkout`): subtotal, una línea «Descuento» con el total, desglose por origen cuando suman 2 o más («Promoción por monto», «Cupón CÓDIGO»; nunca el nombre interno), envío, impuestos y total. `OrderSummary` lo usa y la página del carrito de la tienda puede montarlo igual. Mensajes nuevos `discountAutomatic` y `discountCode`.

  Estilos: `checkout.css` da jerarquía al resumen (total grande, descuento en el color de éxito, nota de impuestos); `promos.css` trae el estilo del cupón (campo y botón en una fila) y del panel, antes copiado en la `app.css` de cada tienda. `display` de las barras y del panel va en `@layer components` para que utilidades de la tienda (`hidden`, `lg:hidden`) puedan ocultarlos.

## 0.48.0

### Minor Changes

- a166f35: New default stylesheet `@asteby/storefront-react/promos.css` for the tiered-discount and free-shipping bars (`CartProgressBars` / `PromoProgressBar`): a card per bar with an icon (price tag / truck / seal), the remaining amount highlighted, a rounded animated track, tier milestones on the track with their `5 %` label and `$500` threshold (check when reached, edge-anchored so they never overflow) and calm `next|upgrade|max|suppressed` / `progress|reached|always` states. It only uses the store's tokens (`--card`, `--border`, `--foreground`, `--muted-foreground`, `--primary`, `--success`, `--radius`; override with `--sf-promo-accent` / `--sf-promo-success`), so dark mode follows the theme. `PromoProgressBar` gains inline decorative icons, an `aria-hidden` dot per milestone, `data-edge` on milestones and a `remainingText` prop (the amount is wrapped in `<strong data-sf-promo-amount>`); the existing data attributes and ARIA are unchanged. `promoProgressView` adds `remainingText` to both bars.

## 0.47.0

### Minor Changes

- bfa39fc: `CheckoutDiscountCode` (`@asteby/storefront-react/promotions`): el cupón de la pantalla de pago como pieza estándar. Mismo formulario y misma acción `discount` que el carrito, en dos presentaciones: `collapsible` (default, «¿Tienes un cupón?» plegado —abre solo si hay cupón o error—, para teléfono) y `open` (campo visible, para la columna del resumen en escritorio). La tienda solo decide dónde ponerlo y viste las clases. Texto nuevo `code.toggle` (es/en) en el catálogo de promociones.

## 0.46.0

### Minor Changes

- c1384b1: `applyDiscountCodeIntent(sf, cartId, raw, { locale })`: la mitad servidor del campo de cupón, compartida por el carrito y el pago (valida el formato, guarda el código —vacío lo quita— y devuelve el carrito de OPS o `{ ok:false, status, error }` con el texto en el idioma del mercado, nuevo mensaje `code.invalid`). Antes cada tienda repetía esa lógica en la acción del carrito y la del pago.

## 0.45.0

### Minor Changes

- ca10995: SEO and merchant primitives every storefront can use (extracted from the ProtekAuto store):

  - `@asteby/storefront` — `gtmIds`, `gtmScript`, `gtmNoscriptSrc`: Google Tag Manager containers from configuration (`GTM-XXXXXXX`, validated), with the official loader (a bare `gtm.js` script never starts the container).
  - `@asteby/storefront` — `ga4DataLayerPushes(event)`: the same GA4 ecommerce events as Tag Manager `dataLayer` pushes (clears `ecommerce` first), so a store that loads GTM sends events there instead of `gtag` and a visit is never counted twice.
  - `@asteby/storefront-react` — `listingSeo(url, canonicalBase, { cursorParam })`: paging alone is crawlable with its own canonical; any other query parameter is `filtered` (noindex). Do not block the cursor in robots.txt.
  - `@asteby/storefront-react/fitment` — per-vehicle pages (`/vehicles/:make/:model/:year`): `findMake`, `findModel`, `listedMakes`, `modelYears`, `enginesForYear`, `parseYear`, `yearTags`, `chunkTags`, `yearRange`, `yearRuns`, `vehicleSitemapPaths`, `fitGroupsFromTags`, `fitLinksFromTags` (product → vehicle pages, minimal serializable shape) and `loadYearProducts`. They honour `FitmentConfig` (tag prefix, make aliases) and never decide fitment themselves. `engineCovers` and `modelCovers` are now exported.

## 0.44.0

### Minor Changes

- a333e29: `CartPromotions.blocks_codes` (OPS promospec 1.1.0) y el helper `couponsBlocked(promotions)`: la tienda oculta el campo de cupón cuando la regla vigente rechaza todo cupón del comprador (razón `promo_blocks_codes`). Solo presentación: el servidor sigue siendo la fuente de verdad.

## 0.43.0

### Minor Changes

- 4c3c390: Pago robusto: el pago nunca queda en «Procesando…» sin fin. / Payment never ends in an endless "Processing…".

  es: máquina de estados del pago con tiempo límite del reto bancario (`challengeTimeoutMs`, 3 min por omisión) y sondeo con retroceso; ayuda visible tras 20 s («¿Algo salió mal?») con Reintentar verificación, Verificar estado ahora y Cancelar y elegir otro método; al cerrar el modal se explica qué pasó; cuenta regresiva de `checkout.pay_blocked_until` («para evitar cobros dobles») y «Intentar de nuevo» al terminar; el botón de la tienda deja de decir «Procesando…» fuera de una petición real; modal más alto para el banco. Nuevos mensajes es/en y eventos `status`, `pay_blocked`, `challenge_timeout`; nuevos `verifyNow()`, `startOver()`, `blockedUntil` en `useEmbeddedPayment` y `onChooseOtherMethod` en `PaymentBrick`. Sin cambios de contrato con el servidor.

  en: payment state machine with a bank-challenge time limit (`challengeTimeoutMs`, 3 min default) and backoff polling; visible help after 20 s ("Something went wrong?") with Retry verification, Check status now and Cancel and choose another method; closing the modal explains what happened; countdown from `checkout.pay_blocked_until` ("to avoid double charges") and "Try again" when it ends; the shop button no longer says "Processing…" outside a real request; taller bank modal. New es/en messages and events `status`, `pay_blocked`, `challenge_timeout`; new `verifyNow()`, `startOver()`, `blockedUntil` on `useEmbeddedPayment` and `onChooseOtherMethod` on `PaymentBrick`. No server contract changes.

## 0.42.0

### Minor Changes

- 5739ea0: `ShopBranch.branch_type` (`channel` | `virtual_warehouse`, Storefront API 1.33): una sucursal que no es mostrador no se ofrece para recoger (`isPickupBranch` / `pickupBranches` lo consultan, además de `kind`). Ausente = sucursal normal; sin cambios para quien no lo reciba.
- 8bef179: Tienda consciente de la entidad vendedora (RFC 0001 §3.7, aditivo y tolerante). `ShopBranch.entity` (`{ code, name }`, sin datos fiscales) y el tipo de lugar `channel`; ayudantes `branchEntity`, `entitiesOf`, `isMultiEntity`, `isPickupBranch` / `pickupBranches` (una sucursal de canal o un almacén no se ofrece como recolección), `entityOfBranchId`, `splitByEntity` y `splitNotice` (un carrito con artículos de varias entidades se separa en pedidos, con la explicación para el comprador). Sin entidades publicadas, nada cambia.

## 0.41.1

### Patch Changes

- 4141202: Mock sin red: `MOCK_IMAGE_URL` genera un SVG `data:` a partir de la semilla (mismo color para la misma semilla, tamaño intrínseco pedido) en vez de usar picsum.photos; una caída de ese servicio dejaba todas las páginas del mock sin evento `load` y rompía los e2e de las tiendas. `defaultImageLoader` deja intactas las URL `data:` y `blob:` (un `?width=` corrompía los bytes en línea).

## 0.41.0

### Minor Changes

- 71bd819: Cupones en la tienda, estándar para todas: `@asteby/storefront` añade `discountCodeFeedback`, `discountCodeMessage`, `normalizeDiscountCode`, `DISCOUNT_CODE_REASONS`/`DISCOUNT_CODE_PATTERN` y los textos `code.*` (es/en) en `promotionMessages`, con un mensaje claro por cada motivo de OPS (vencido, agotado, compra mínima, no combinable…). `@asteby/storefront-react/promotions` añade `<DiscountCodeForm>`: campo accesible para carrito o checkout que publica el código (funciona sin JavaScript; acepta el `Form` de React Router), anuncia el cupón aplicado con «Quitar» y muestra el motivo del rechazo que decide OPS. El cálculo sigue en el servidor.

## 0.40.0

### Minor Changes

- 0b61717: Devoluciones: `ReturnRequestInput` ahora tipa `reason?: ReturnReason` (`defective | not_wanted | wrong_item | warranty`, por defecto `not_wanted` en el servidor), `notes?: string` (máx. 500, `RETURN_NOTES_MAX`), `restock?` y `condition?` por línea. Helpers puros: `returnableLines(order)` (SKU, título, cantidad máxima), `returnEligibility(order, { returnsDays?, warrantyDays?, now? })` (`{ eligible, reason: 'not_delivered' | 'cancelled' | 'refunded' | 'window_expired' | 'no_lines', deadline?, warrantyOnly? }`), `orderDeliveredAt`, `isReturnReason` y los textos es/en `returnMessages` / `returnIneligibleMessage` / `returnReasonLabel`. La fecha de entrega solo se lee del pedido (paso `delivered` del progreso, `delivered_at` de los envíos o de la recogida); sin fecha, el pedido es elegible sin `deadline`. Aditivo: nada existente cambia.
- cf1eb59: `@asteby/storefront/merchant`: interruptores operativos de SEO que cada tienda copiaba — `indexingEnabled` / `CLOSED_ROBOTS_TXT` / `CLOSED_X_ROBOTS` (`SEO_INDEXING=off`), `crawlerPolicyFromEnv` (`AI_TRAINING_CRAWLERS`, `CRAWLER_OVERRIDES`), `isFilteredListingUrl` (listados filtrados con noindex), `variantGtin` (código de barras válido o SKU con formato GTIN válido) e `indexNowKeyResponse` (archivo de clave de IndexNow desde un middleware). Aditivo.

## 0.39.0

### Minor Changes

- fb5af45: Reseñas de producto en el cliente de la Storefront API: `sf.reviews.list/eligibility/create/mine/update/delete/grant/import`, opción `reviewGrant` (cabecera `X-Review-Grant`) y tipos `ProductReview`, `ReviewList`, `ReviewSummary`, `ReviewEligibility`, `MyReview`, `ReviewInput`, `ReviewGrant`. El mock acepta `reviews: { seed, purchased }` y sirve las rutas del addon `product_reviews` (solo compradores escriben, nada público hasta aprobar, texto sin enlaces/correo/teléfono, nombre `Nombre I.`). Aditivo: nada existente cambia.

## 0.38.0

### Minor Changes

- 1bb0c18: SEO kit compartido (de God's y Protek): sitemaps con hreflang e imágenes, dominio canónico único, política de rastreadores configurable (buscadores, buscadores de IA y entrenamiento; `robotsTxt({ policy })`), `llms.txt`/`llms-full.txt`, IndexNow, eventos de comercio de GA4 con mercado y detección de referidos de asistentes de IA. En `storefront-react`: `websiteJsonLd`, `articleJsonLd`, `webPageJsonLd`, `productReviewsJsonLd` (solo reseñas reales) y `validateJsonLd`. `robotsTxt` ahora nombra también PerplexityBot, Claude-SearchBot, DuckAssistBot, Applebot, Perplexity-User y Claude-User como permitidos; el resto del comportamiento no cambia.

## 0.37.1

### Patch Changes

- 0a742ba: Modal de la verificación del banco (3DS): el botón de salida ya no se recorta en pantallas bajas (el iframe cede alto y la salida siempre se ve), aparece a los 20 s por defecto en lugar de 120 s (cerrar nunca cancela ni repite el pago; el hook sigue verificando con el banco, así que una página 5xx del banco no atrapa al comprador) y su texto es accionable: "¿La página del banco muestra un error o tarda demasiado? Puedes cerrarla… nunca se cobra dos veces." (es/en). El alto mínimo del iframe pasó del estilo en línea (420 px) al CSS (`min(26rem, 45dvh)`).

## 0.37.0

### Minor Changes

- d5d7e75: Títulos legibles y feeds de compras (Google Merchant Center y ChatGPT Merchants), para todas las tiendas. Solo cambian cómo se presenta el catálogo: nunca escriben en OPS ni agregan datos.

  - `@asteby/storefront`: `productTitle`, `distinctProductTitles`, `normalizeTitleText`, `normalizeName`, `productPartNumber` y `PART_TITLE_KEYS`. Un nombre del ERP («ROTULA IZQ 4X2 TOYOTA TACOMA 2.4 L4 1995 2004») queda como «Rótula izquierda 4x2 para Toyota Tacoma 2.4 L4 1995–2004». Se arma con tipo, posición, marca y modelo, motor y rango de años, en tipo oración, con acentos y con los años repetidos colapsados. Con `identifiers: true` agrega la marca y el número de parte, así que es único por pieza. En un listado, `distinctProductTitles` solo diferencia los títulos que chocan. Se probó con 66 productos reales de ProtekAuto y con los 5,106 del catálogo: ningún código alfanumérico se pierde y hay 0 títulos repetidos con identificadores (antes, 1,246 productos compartían nombre).
  - Nuevo subpaquete `@asteby/storefront/merchant`:
    - `collectFeed` / `productFeedItems` generan una fila por variante.
    - Toman de OPS precio, oferta y disponibilidad, `brand` del `vendor`, `mpn` del `part_number` y `gtin` solo si tiene un dígito verificador válido.
    - `identifier_exists=no` solo cuando no hay GTIN ni la pareja marca + MPN (regla de Google). Precios tal como vienen de OPS, con los decimales de la moneda y sin pasar por flotante. Ids estables aunque dos variantes compartan SKU.
    - Excluyen los productos internos o de prueba, sin precio, sin imagen rasterizada, sin marca y, por omisión, los agotados.
    - Escritores: `googleFeedXml` (RSS 2.0 con `g:`), `googleFeedTsv` y `openAiFeedJsonl` (Product Feed Spec: `item_id`, `title`, `description`, `url`, `brand`, `seller_name`, `image_url`, `availability`, `price`).
    - `robotsTxt`: permite explícitamente Googlebot, Storebot-Google, OAI-SearchBot y ChatGPT-User, y bloquea GPTBot y los demás de entrenamiento.
    - `verificationTokens`: lee de la configuración el token de verificación del sitio.
  - `@asteby/storefront-react`: `productJsonLd` acepta `{ name, mpn, priceValidUntil, returnPolicy, shipping }`. Con ellas emite `mpn`, `hasMerchantReturnPolicy` y `shippingDetails` coherentes con el feed, pero solo cuando la tienda pasa datos reales. Sin opciones, la salida es la misma de antes y nunca emite `aggregateRating`.

## 0.36.0

### Minor Changes

- 9925a86: Checkout en el navegador: sin «¡Gracias!» con pago sin aprobar, aviso de rechazo que no se queda en el nuevo intento y «sin existencias» claro.

  - `@asteby/storefront-react/payments` · `PaymentMethodSection`: un resultado `in_review` (pago pendiente / 3DS sin resolver) **nunca** llama a `onDone`. Con `onPending` va ahí (igual que antes); **sin `onPending`** la sección se queda en la página con el estado del formulario «Tu pago está en revisión… No vuelvas a pagar» y sigue leyendo el pago por `statusUrl`: si se aprueba, entonces `onDone(approved)`. Antes, sin `onPending`, `in_review` iba a `onDone` y la tienda mostraba «¡Gracias por tu compra!» sin pago aprobado. Mientras tanto el botón dice «Pago en revisión» (deshabilitado, sin «Procesando…» eterno y sin segundo cobro); si el sondeo se acaba sin respuesta (`pollTimeoutMs`, evento `verify_timeout`) o no hay `statusUrl`, aparece «Todavía no tenemos la respuesta de tu banco… No vuelvas a pagar» con «Verificar mi pago» (relee el estado con el mismo intento; sin `statusUrl`, recarga la página). La salida se muestra fuera del bloque de tarjeta (visible con cualquier opción elegida), y si el comprador cambia de opción mientras se sondea (el formulario de tarjeta y su sondeo salen de la página) pasa directo a esa salida. Intencional: mientras el pago está en revisión el botón queda bloqueado en TODAS las opciones (tampoco se genera ficha de efectivo), para no abrir un segundo pago. Textos nuevos `inReview`, `reviewStalled`, `checkAgain`. `useEmbeddedPayment`: `recheck()` también reabre el sondeo de un `in_review`, y el cierre de ese sondeo sin respuesta pone `verifyTimedOut` y emite `verify_timeout`. Elegido por ser lo menos rompedor: no cambia la firma de `onDone` y una tienda que ignora el resultado ya no puede declarar éxito falso. Tiendas que dependían de `onDone` con `in_review` deben pasar `onPending` (ver README, «Pago por confirmar»).
  - `usePaymentRecovery`: `retry()` no abre llave nueva mientras el último resultado sea `in_review` o `challenge` (el pago sigue vivo en el proveedor; riesgo de doble cobro) hasta que otro resultado lo resuelva. El evento `submit` (el comprador volvió a escribir la tarjeta y pulsó Pagar sin «Reintentar pago») limpia los avisos definitivos del intento anterior (`rejected`, `provider_declined`, `other`, `form_failed`) y resetea `lastIssue`. Un resultado DESCONOCIDO (`transient`, `in_progress`, confirmando) no se olvida: `retry()` sigue sin abrir llave nueva hasta que se resuelva. Antes quedaba «El cargo no se completó / REINTENTAR PAGO» junto a «Tu banco necesita verificar el pago… PROCESANDO…».
  - `@asteby/storefront` · `paymentErrorView`: nuevo tipo `out_of_stock` para un `409 insufficient_stock` (lo manda storefront_cart al crear el checkout cuando un producto se agotó al pagar; también `out_of_stock`). Mensaje es/en claro («se agotaron mientras pagabas. No se hizo ningún cobro. Revisa tu carrito»), `canRetry: false` (antes salía «No pudimos procesar tu pago. Intenta de nuevo.» con reintento). Helper `isOutOfStockCode(code)`. `PaymentMethodSection` muestra el enlace al carrito (`rebuildHref`) con el texto nuevo `reviewCart` («Revisar mi carrito»), y `usePaymentRecovery` no pone el aviso «Reintentar pago» para ese caso. `PaymentErrorKind` gana el miembro `out_of_stock` (un `switch` exhaustivo de la tienda debe contemplarlo).

  **Al subir a esta versión** (tiendas con `PaymentMethodSection`): pasa `onPending`. God's Nutrition (hoy `onDone={(o) => o.kind === 'in_review' ? revalidate() : navigate(gracias)}`) debe mover esa rama a `onPending={() => revalidate()}`: con esta versión `onDone` ya no recibe `in_review` y su `revalidate()` no correría (se quedaría en la página con «Pago en revisión»). ProtekAuto lo hace en asteby-hq/store-protekauto#186.

## 0.35.1

### Patch Changes

- dc92f42: `productListQuery` corta `q` a 200 puntos de código (lo que acepta la API) y exporta `clampProductQuery` y `PRODUCT_QUERY_MAX_LENGTH`. Antes, una búsqueda de más de 200 caracteres (texto pegado o URL armada) hacía que OPS respondiera 400 y la página `/buscar` de la tienda cayera en 500.

## 0.35.0

### Minor Changes

- 191462c: Avisos del contrato 1.28.0 sin inventar datos (aditivo): `CheckoutInfo` y `CartCheckoutState` suman `honored_after_cancel?: boolean` (el banco aprobó el pago después de que el comprador canceló y el pedido se creó de todos modos), y el tipo `CheckoutRefundStatus` (`refund_pending | refunded | refund_failed`). Nuevo `checkoutNotice(checkout)`: lee esos campos y entrega `{ honoredAfterCancel, refund: 'pending' | 'done' | 'review' | null, paidCheckoutId }`, tolerante con servidores anteriores (sin campos no hay aviso). `refund_failed` se presenta como `review` («lo estamos revisando»).
- 9f78ce8: Interruptor de facturación por organización (contrato Storefront 1.29). `@asteby/storefront`: `invoicingDisabled(caps)` / `invoicingEnabled(caps)` son la única respuesta a «¿esta tienda habla de facturas?» (solo un `invoicing.unavailable_reason: 'disabled'` explícito la apaga; `no_provider`, `not_configured`, `no_issuer`, un `invoicing` ausente o `available: true` dejan todo como hoy); `InvoicingCapabilities.unavailable_reason` tipado; el mock gana `invoicingDisabled: true` (capabilities `disabled`, sin `fiscal_profiles`, 404 en las rutas de factura y de perfiles fiscales, pedidos en reposo). `@asteby/storefront-react`: `FiscalReason` gana `'disabled'` (`loadFiscalContext`), `InvoiceStatusCard` con `availability="disabled"` no pinta nada (ni el aviso «no habilitada»), y `loadAuthCapabilities` conserva `invoicing` solo cuando está apagada, para que la tienda lo lea de la misma llamada cacheada.

## 0.34.0

### Minor Changes

- 37bcb7e: Pago sin estado sin salida y sin éxito falso (aditivo, compatible).

  - `@asteby/storefront`: `checkouts.cancel(id, { reason })` (`POST /storefront/checkouts/:id/cancel` de storefront_cart) para cancelar un checkout cuyo pago NO está aprobado (cancelar, cambiar datos o pagar de otra forma). Tipos `CheckoutCancelReason` y `CheckoutCancelResult` (`cancel.provider_cancelled` / `cancel.orphaned`). El mock lo sirve (`409 already_paid` si ya se pagó; un reto 3DS abierto se cierra como `orphaned`). Un servidor sin la ruta (storefront_cart anterior al contrato 1.26.0) da `StorefrontError` con `code: 'cancel_unsupported'` (`isCancelUnsupported(err)`, `CANCEL_UNSUPPORTED`) para ocultar «cancelar»; un 404 de un checkout inexistente sigue siendo `not_found`. Tipos opcionales del contrato 1.26.0: `Cart.checkout` (`CartCheckoutState`: `status`, `close_reason`, `attempt` con `status` y `orphaned`).
  - `@asteby/storefront`: una compra = como máximo un cobro vigente. `carts.create({ lines, replaces_checkout_id })` (solo servidor) liga el carrito nuevo al checkout que reemplaza; mientras el intento viejo siga vivo en el proveedor, pagar responde `409 payment_in_progress` y `paymentBlockedUntil(err)` da hasta cuándo. Tipos opcionales `Cart.pay_blocked_until`, `Cart.checkout.pay_blocked_until`, `Cart.checkout.refund_status`, `attempt.live_until` y `cancel.pay_blocked_until` (storefront_cart 1.27.0), y de pagos tardíos resueltos solos (1.28.0): `refund_status` y `paid_checkout_id` en `Cart.checkout` y `CheckoutInfo`, `Cart.paid_checkout_id` (el pago del checkout reemplazado se honró: no cobres este carrito) y `CheckoutPayment.live_until`. Servidores anteriores ignoran el campo y no mandan los nuevos.
  - `@asteby/storefront-react/payments`:
    - `useEmbeddedPayment`: evento `verify_timeout`, estado `verifyTimedOut` y `recheck()` cuando la revisión en segundo plano de un resultado desconocido se acaba sin respuesta (antes quedaba «verificando» para siempre). La llave del intento no cambia y no se puede cobrar de nuevo desde el formulario.
    - `PaymentMethodSection`: prop opcional `onPending`. Con ella, `in_review` (pago SIN aprobar, p. ej. Mercado Pago en `pending_challenge`) va ahí y no a `onDone`; sin ella, todo igual que antes. Adopción recomendada en todas las tiendas (ejemplo en el README, «Pago por confirmar»): `onDone={() => navigate(gracias)}` + `onPending={() => revalidator.revalidate()}`, y en `settle` cerrar la compra solo con `approved` / `voucher`.
    - `usePendingPaymentWatch` (+ `watchesAttempt`, `pendingPhase`, `nextCheckDelay`, `firstSeenAt`, `formatCountdown`): vigilancia sin cabeza del panel «pago por confirmar»: revisión automática del estado real con espera creciente, fase `stuck` tras 2.5 min con salidas, y un botón que nunca se queda girando.
    - `purchaseResultView(receipt)`: regla común de la página de gracias: éxito SOLO con el pago aprobado y enlace al pedido SOLO cuando existe (`order.number`).

## 0.33.0

### Minor Changes

- 1681a04: Nuevo subpath `@asteby/storefront-react/product` (+ `product.css`): `ProductGallery`, la galería de ficha compartida por todas las tiendas. Detecta cuántas imágenes hay: 0 → `placeholder` (o una caja neutra con nombre accesible); 1 → la imagen sola, sin miniaturas ni controles; varias → carrusel con scroll-snap (se desliza con el dedo y funciona sin JavaScript), botones anterior/siguiente, contador «2 de 5» anunciado a lectores de pantalla, teclado (←/→, Inicio/Fin) y tira de miniaturas que se mantiene a la vista. La imagen de la variante elegida (`variant_id` o la URL de `variant.image`) pasa a ser la activa. Las fotos chicas (lado largo ≤ `lowResMax`, 300 px por omisión, o `low_res: true`) se muestran a tamaño real, centradas y sin estirar. Ancho y alto en todas las imágenes y caja con proporción fija (`--sf-gallery-ratio`): sin saltos de diseño. `loader` para el `srcset` y `sources` para `<picture>` (WebP/AVIF de la tienda). Helpers puros `galleryImages`, `variantImageIndex`, `isLowResImage`. Textos es/en, `classNames` y variables `--sf-gallery-*`.

  `@asteby/storefront`: el mock trae un producto con galería de 5 imágenes (`set-sartenes`, la 4.ª de 100×100) para probar el caso «varias» y el de foto chica.

## 0.32.0

### Minor Changes

- ef85c84: Rastreo público alineado con el contrato del servidor (`TrackingView` = `{ order_number, status, shipments[] }`).

  Antes `sf.tracking.lookup` solo daba `found` si la respuesta traía `events` en la raíz; el servidor (storefront_customers 0.25) responde con `shipments[]`, así que todo pedido real, incluso con correo correcto, se mostraba como «No encontramos un envío con esos datos».

  - `@asteby/storefront`: `TrackingView` cambia a `{ order_number?, status: ShipmentStatus | null, shipments: Shipment[] }`. La forma plana anterior queda como `LegacyTrackingView` (obsoleta). `tracking.lookup` da `found` cuando llega `shipments` como arreglo, aunque esté vacío (pedido confirmado sin guía); si un servidor responde con la forma plana, se pliega en un solo envío. Nuevos `normalizeTrackingView` y `visibleTrackingShipments` (nunca deja pasar un envío de prueba). El mock sirve `POST /storefront/customer/track` con la forma real (pendiente sin envíos, envío con escaneos, por guía, envío de prueba oculto, 404 uniforme).
  - `@asteby/storefront-react/tracking`: nuevo `TrackingResult` (resultado por defecto de `TrackOrderLookup`): «Pedido SO-…», un `ShipmentTracker` por envío con su línea de tiempo y mapa, y el aviso «Tu pedido está confirmado; aún no tiene guía. Te avisaremos por correo cuando salga.» cuando no hay envíos. `ShipmentTracker` acepta también el `TrackingView` completo. `resultClassNames`, textos `result.*` y `headingLevel` hasta 6.

  Migración: `TrackOrderLookup` + `resolveTrackingLookup` no requieren cambios. Si usas `renderTracker` o lees el resultado tú mismo, recorre `tracking.shipments` en vez de `tracking.events` / `tracking.carrier`. Los tipos que construían la forma plana a mano pasan a `LegacyTrackingView`. `TrackingView.order_number` es `string | null` (obligatorio, como en el contrato). Tipos que cambian: el argumento de `renderCarrierMark` / `renderMap` es ahora `Shipment | LegacyTrackingView` (un envío, no la vista entera), y `trackerProps` ya no acepta `state`, `headingLevel` ni `label` (los decide el resultado por envío). `renderTracker` recibe la vista sin envíos de prueba.

## 0.31.0

### Minor Changes

- dafd2d9: Pago integrado con Stripe (Payment Element, flujo ConfirmationToken). En `@asteby/storefront-react/payments`: `stripeElementsAdapter` (`kind: "stripe_elements"`, incluido por defecto en `useEmbeddedPayment`/`PaymentBrick`) monta el Payment Element con el total de OPS en unidades menores (`moneyToMinorUnits`, aritmética exacta sin flotantes) y `collect()` devuelve solo `provider_data: { confirmation_token }` (nunca importes ni datos de tarjeta; nunca `confirmPayment`). Carga solo de `https://js.stripe.com` con nonce y sin SRI; script bloqueado, `loaderror` o clave que no sea `pk_` del modo correcto caen a redirección. Exige `client.test_mode` explícito para validar la `pk_`. Nuevo gancho opcional `MountedPaymentForm.handleAction(action)`: con `action.next_action = { kind: "stripe_next_action", client_secret }` (contrato 1.25 de storefront_cart; se lee también la forma vieja `challenge.x_kind`/`x_client_secret`) el hook corre `stripe.handleNextAction` y luego lee el estado del servidor (`refresh`); sin confirmación del servidor queda en «verificando» con el mismo intento. Nueva opción `initialAction` para retomar un reto pendiente al recargar /pagar (sin formulario, sin `client` o con proveedor desconocido: «verificando», nunca redirección). Un reto sin `url` https nunca abre el diálogo vacío. Un remontaje o cambio de total durante el 3DS/verificación ya no reactiva «Pagar». `checkoutToAttempt` e `isResolvedAttempt` reconocen `next_action`. El reto 3DS de Mercado Pago (`challenge: { url, creq }`) no cambia. Nuevo evento `provider_action`. En `@asteby/storefront`: `PaymentAction.next_action` (`PaymentNextAction`, `PaymentNextActionKind`) y helper `paymentNextAction`; `paymentOutcome` clasifica una acción `next_action` o un reto sin `url` https como `challenge` con `url: null` (el pedido sigue abierto; nunca `in_review`, que lo cerraría); el mock responde a `confirmation_token: "ctoken_3DS"` con un `next_action` de Stripe; y el catálogo de mensajes agrega `challenge.verifying` (es/en).

## 0.30.0

### Minor Changes

- 91731ca: `catalog.tagFacets` (contrato 1.24, `GET /storefront/tag-facets`): el siguiente nivel de las etiquetas jerárquicas del catálogo visible (`{ path: ['ford'] }` o `{ key: 'fit:ford/f-150/2020' }`), con tipos `TagFacets`/`TagFacetOption`; el mock lo sirve con las mismas reglas que storefront_api 0.10.0 (prefijos `facetPrefixes`, slugs válidos, `fit:universal` no cuenta, tramos de años). En `@asteby/storefront-react/fitment`, `catalogFromFacets` arma el `VehicleCatalog` del selector desde esas etiquetas (marcas y modelos alfabéticos, alias como `{ gm: 'chevrolet' }`, motores con sus tramos de años), con concurrencia y tope de peticiones.

## 0.29.0

### Minor Changes

- 11525c4: El tipo de cliente lo define cada organización: `customer.capabilities()` puede traer `customer_types` (`{ options: [{ value, label, requires_review? }], default? }`; ausente = la tienda no muestra el campo). Nueva ayuda `customerTypeOptions(caps)` (limpia la lista, descarta códigos inválidos y repetidos, y preselecciona el `default` de la organización y no el primero) y `MOCK_CUSTOMER_TYPES` para ensayar. En el simulador, con lista, un código fuera de ella se ignora sin error, como el servidor real. Declarar un tipo es una solicitud: no cambia precios por sí solo.

## 0.28.0

### Minor Changes

- 8f47538: Tipo de cliente (`customer_type`), un campo opcional para clasificar al comprador (marketing y, más adelante, listas de precios; no cambia precios). Es un texto corto (minúsculas, números, `-`, `_`, hasta 32) cuyo vocabulario define cada tienda: la plataforma no fija una lista, y una tienda que no lo usa no ve ningún cambio. `@asteby/storefront`: tipo `CustomerType`, `isCustomerType`, campo en `Customer`, `customer.register`, `createSession` y `carts.setBuyer`; el mock lo acepta y rechaza un valor mal formado (400, `customer_type`). `@asteby/storefront-react`: `AccountAuth` y `ContactFields` aceptan `customerTypes` (valor y texto de la tienda) y pintan un select con la primera opción elegida; `createAuthAction` lo manda al registro. Sin `customerTypes` todo queda como antes.
- ee1701a: Precios por mercado (contrato Storefront API 1.22.0), solo aditivo: `Shop.market?: ShopMarket | null` (`code`, `currency_code`, `locale`, `prices_include_tax`, `pricing` `legacy`|`same`|`strict`), `Cart.market?: string | null` y los códigos de error `not_available_in_market` (422), `cart_market_mismatch` (409: el carrito es de otro mercado, crea otro) y `address_outside_market` (422) en `StorefrontErrorCode`. El mock acepta `createMockStorefront({ market })` para simular un mercado en otra moneda (tienda, precios, carrito, cabeceras `X-Storefront-Market`/`Vary` y `409 cart_market_mismatch`); sin la opción responde igual que antes. `toMoney` y el formato no cambian.

## 0.27.0

### Minor Changes

- 7371859: Rastreo público de envíos: tipos `TrackingView`, `TrackingEventView`, `TrackingLookupInput` y `TrackingLookupResult`, y `sf.tracking.lookup(input)` (`POST /storefront/customer/track`, por número de pedido + correo o por guía, sin sesión). Cualquier falla se pliega en `not_found`, `rate_limited` (con `retryAfter`) o `unavailable`; nunca lanza. Requiere que la tienda habilite la ruta.

## 0.26.0

### Minor Changes

- 5bc2f61: Fecha de envío por línea del carrito: `CartLine.ships_on` y `availability`, helpers `lineShipDate`/`lineShipLabel`, clave i18n `line.ships_on`, componente `CartLineShipDate` y `<p data-sf-cart-line-ships>` en `DrawerLine` (solo si hay fecha; clave `lineShips` en `classNames`).

## 0.25.0

### Minor Changes

- c58aaaf: feat(storefront, storefront-react): listas de la cuenta paginadas por cursor (Storefront API 1.19, aditivo). `@asteby/storefront`: `customer.orders.list({ first, after, before, status, delivery_method, has_invoice, from, to, q })` (`customer.orders(...)` sigue funcionando), `customer.invoices.list(...)` y `customer.shipments.list(...)` —nodos ligeros por pedido, sin pedir el detalle de cada uno; con un OPS anterior a 1.19 se sirven desde una página de pedidos y sus detalles—, `PageInfo` con `has_previous_page` / `start_cursor`, y utilidades de URL puras y seguras con entrada hostil (`readListQuery`, `listApiParams`, `listHref`, `nextPageQuery`, `previousPageQuery`, `pageRange`, `LIST_URL_ES` / `LIST_URL_EN`) para que la página, los filtros y la posición vivan en la URL (`?despues=…&estado=…`): compartible, con atrás/adelante y con enlaces reales sin JavaScript. El mock sirve las tres listas con cursor keyset, filtros y `total_count`, y `syntheticOrders` siembra un historial largo. `@asteby/storefront-react/account`: `<Pager />` (Anterior/Siguiente o «Cargar más», región `aria-live`, `aria-busy`, estado de error con reintento, es/en, `renderLink` para el router), `<ListFilters />` (formulario GET: estado, entrega, factura, rango de fechas y número de pedido) y `useListFocus` (foco al cambiar de página, sin robarlo en la primera carga), más `invoiceEntries` y `shipmentNodeOrder` para usar los nodos con `InvoiceHistory` y `ShipmentSummaryCard`.

## 0.24.0

### Minor Changes

- d5e771e: feat(fiscal): corregir y reintentar una factura que el SAT/PAC rechazó por un dato del comprador (contrato Storefront 1.18, aditivo). `InvoiceSummary` suma `reason_message` (frase en español lista para mostrar, sin jerga ni texto del proveedor), `reason_field`, `submitted` (los datos enviados) y `retries_left`. En `@asteby/storefront-react/fiscal`: `invoiceCorrection(invoice)` entrega `values` para prellenar `FiscalIdentityFields`, `errors` que marcan el campo rechazado, `canCorrect` y `retriesLeft`; `InvoiceRejectionNotice` pinta el aviso con los intentos que quedan; `InvoiceStatusCard` muestra el `reason_message` del servidor (en `needs_data` y `needs_review`) en lugar de la tabla genérica. Nuevos textos `status.correction.*` (es/en).

## 0.23.0

### Minor Changes

- 418f618: feat(storefront): `client.addressSuggest({ q, country, zip, limit, lat, lng, locale })` sobre `GET /storefront/address/suggest` (Storefront API 1.16, aditivo) y los tipos `AddressSuggestion` / `AddressSuggestions` / `AddressSuggestParams`. Rechaza `q` de menos de 3 caracteres sin hacer la petición. El mock sirve la ruta (`createMockStorefront({ addressSuggestions })`; sin ellas responde `available: false`, como un mercado sin proveedor).

## 0.22.1

### Patch Changes

- e6af0c4: `AddressFields` consulta por defecto el catálogo del paquete de región (`client.postalCode`, Storefront API) del `<StorefrontProvider>`; la prop `lookupPostalCode` sigue sobreescribiéndolo. `RegionPostalCode.cities` (opcional, solo si el CP cubre varios municipios). Nuevo `createStorefrontPostalProvider(client)` en `/postal`; `createOsmProvider` queda obsoleto para tiendas (OSM solo sugiere, nunca bloquea campos).

## 0.22.0

### Minor Changes

- 2a35c2d: feat: cambiar y verificar el correo desde la cuenta del comprador (contrato 1.15). `@asteby/storefront`: `customer.email.requestVerification / confirmVerification / requestChange / confirmChange`, `Customer.email_verified` y `CustomerCapabilities.email_change` (opcionales), y el mock los implementa. `@asteby/storefront-react`: `<EmailSettings>` (correo con su estado verificado / sin verificar, pedir un código nuevo, y cambiar el correo en dos pasos: correo nuevo + contraseña o código de acceso al correo actual, luego el código que llega al correo nuevo; el cambio no se aplica hasta confirmarlo), con textos ES/EN, formularios HTML reales, `data-sf-email*` y `classNames`. `createAccountSettingsAction` gana los intents `email-verify-request`, `email-verify-confirm`, `email-reauth-code`, `email-change-request` y `email-change-confirm`; las respuestas son códigos (`invalid_code` nuevo), nunca la contraseña ni el código, y la respuesta de pedir el cambio es la misma tenga o no cuenta el correo nuevo (los textos dicen «si esa dirección puede usarse, te enviamos un código»).

## 0.21.1

### Patch Changes

- c6dd471: feat(storefront-react): el paso «Confirma tu correo» del registro (en `<AccountAuth>` y en `<PostPurchaseAccountPrompt>`) ya permite reenviar el código con enfriamiento de 60 s (intent nuevo `resend`; la contraseña vive solo en memoria y viaja en un formulario aparte), corregir el correo, y explica el código incorrecto o vencido («pide uno nuevo») y la espera cuando el servidor limita (`error.retryAfter`). El reenvío del código de acceso también cuenta el enfriamiento. fix(storefront mock): con verificación de correo, `POST /customer/register` de un correo que ya tiene cuenta responde el mismo `202` que uno nuevo (como OPS; antes `409`, un oráculo de enumeración que ocultaba el comportamiento real); el `409` queda solo sin verificación.

## 0.21.0

### Minor Changes

- e78bdbe: feat: el comprador puede abrir y volver a descargar su factura y ver su envío desde la cuenta. `InvoiceDoc` gana `receiver`, `payment_method` y `payment_form` (contrato 1.14, opcionales). Nuevos `InvoiceDetail` (folio fiscal, serie y folio, fecha, estado, total y moneda, método y forma de pago, receptor, aviso de factura de prueba y botones Descargar PDF/XML, «en proceso» si falta uno) e `InvoiceHistory` («Mis facturas»: todas las facturas con sus descargas y enlaces al pedido). `InvoiceList` gana `detailHref` («Ver factura») y `testDownloads`. `ShippingServiceCard` gana `detail` (se abre: paquetería y servicio, días estimados, dirección de entrega, línea de tiempo del envío, número de guía con enlace de rastreo, o «Te mostraremos aquí el número de guía cuando salga tu paquete») y `ShipmentCard` gana `collapsible`. ES/EN, sin marcas hardcodeadas.

## 0.20.0

### Minor Changes

- c1fda71: fix: `InvoiceStatusCard` ya no muestra «Tu factura está lista» sin ninguna descarga. El servidor de cuenta nunca manda `url`/`xml_url` (la descarga es la ruta autenticada de la tienda), así que la tarjeta no pintaba botones. Nueva prop `fileHref(kind)` (tu ruta `/cuenta/pedidos/:id/facturas/:doc/:kind`, respaldada por `invoiceFileResponse`) y `InvoiceSummary.available_files` (`pdf`/`xml`, contrato 1.13): se ofrecen «Descargar PDF» y «Descargar XML» para los archivos que existen, si falta uno se avisa que sigue en proceso, y si no hay ninguno la tarjeta dice «Tu factura ya fue emitida», se refresca sola y no promete descarga. Con la ruta propia desaparece el texto de «enlaces vencen en 15 minutos». `InvoiceList` respeta `available_files` igual (ES/EN).

## 0.19.0

### Minor Changes

- add7104: El detalle del pedido muestra el envío que el comprador eligió aunque aún no exista guía (contrato 1.12 de la API de tienda, aditivo). `@asteby/storefront`: tipo `OrderShippingService` y `Order.shipping_service` (`title`, `carrier`, `carrier_logo_key`, `eta_days_min`, `eta_days_max`); el mock de cuenta lo incluye. `@asteby/storefront-react/account`: `ShippingServiceCard` (servicio, días hábiles «Llega en 1 a 3 días hábiles» y logo de la paquetería por el slot `renderCarrierMark`, es/en, para cualquier paquetería: sin logo conocido queda el nombre), más `orderShippingService(order)` y `shippingServiceEta(...)`. Con un servidor anterior (sin `shipping_service`) usa el texto de `shipping_method` (`shipping:<servicio>`). La tarjeta no recibe costos ni ids. Sube el presupuesto del bundle de pedidos a 19 KB.

## 0.18.1

### Patch Changes

- 8380cbc: Pago con tarjeta: si el banco rechaza el reto 3DS, ya no se muestra «gracias». `GET checkouts/:id` deja el checkout en `pending` (se permite otro intento) pero marca `payment.outcome: 'rejected'`; `checkoutToAttempt` lo leía como «pendiente sin acción» (en revisión) y `PaymentMethodSection` cerraba el pedido. Ahora lo traduce a un rechazo (`decline_code`, `next_step`, `retryable`, `message`) y el formulario muestra el motivo y permite reintentar. Los tipos de `CheckoutPayment` incluyen esos campos.

## 0.18.0

### Minor Changes

- 811828e: Checkout en un solo paso: las tarifas de envío cargan solas al completar la dirección.

  Antes las tarifas solo existían después de pulsar «Pagar» con la entrega `ship:` (se guardaba la dirección, se recargaba la página y recién ahí aparecían las paqueterías para elegir y volver a pulsar «Pagar»: dos pasos). Ahora:

  - `useAutoQuote` (`@asteby/storefront-react/checkout`): observa el formulario, y cuando hay CP válido, estado, ciudad, colonia y calle, espera 600 ms sin teclear y llama al `quote(address, signal)` de la tienda (guardar dirección + leer `delivery-options`). Solo re-cotiza cuando cambian campos que afectan el precio (país, CP, estado, ciudad); calle, número, teléfono o referencia no. Cancela respuestas viejas, expone `status` (`idle|waiting|loading|ready|error`), `retry`, y `defaultValue` (la tarifa guardada si sigue ofrecida; si no, la más barata sin recolección). Helpers: `defaultRate`, `quoteFingerprint`, `readQuoteAddress`.
  - `<DeliveryOptions free>`: con el envío gratis (`DeliveryOptions.free`, que calcula el servidor) no hay selector de paquetería: muestra «Envío gratis» y manda la tarifa en un campo oculto para ir directo al pago. `announceReady` agrega un estado accesible («Opciones de envío listas (n)») y el error/carga ya eran `role=alert`/`role=status`.
  - `@asteby/storefront`: `DeliveryOptions` gana `fixed` y `free` (aditivos; los llena `storefront_cart` con su ajuste `shipping_quote_mode`) y el mock acepta `shippingQuoteMode: 'fixed_when_free'`.

  El umbral de envío gratis y el precio fijo son configuración de la organización (Ventas → Envíos y ajuste `shipping_quote_mode` de storefront_cart); nada se calcula ni se escribe en el SDK.

- 2e223d7: feat(storefront): «Mis artículos» del comprador (Storefront API 1.9, aditivo; en ProtekAuto «Mi garage»). Tipos `Subject*`, `customer.subjects.{list,create,update,delete}` (privado, sin caché; 422 por campo sin eco del valor), `content.subjectKinds()` (`[]` si la organización no declara tipos o el servidor es anterior) y `CustomerCapabilities.subjects`. `products.list({ tags_any })` (OR, máx. 5 etiquetas de 120 caracteres, separadas por coma en la URL; el cliente rechaza una etiqueta con coma). Helpers puros sin UI ni tipo conocido: `subjectOptions` / `reconcileSubjectValues` (cascada guiada por el catálogo de datos, con años por rangos), `resolveSubject` (misma validación que el servidor: etiqueta y clave de compatibilidad solo con valores públicos), `fitTagsAny`, `fitTag`, `isMasked`, `splitSubjectTree` (reparte un catálogo grande en varias páginas por su primer nivel: una página publicada cabe en una escritura de 64 KB). Un campo `private` (placas) nunca entra a la etiqueta ni a la clave y el servidor lo devuelve enmascarado. Mock: `subjectKinds` / `MOCK_SUBJECT_KINDS`, el CRUD completo con las mismas reglas y el filtro `tags_any`.

## 0.17.0

### Minor Changes

- 72d9dbf: feat(storefront): cliente y mock de la Configuración de la cuenta del comprador (contrato Storefront API 1.9.0). `customer.sessions.list|revoke|revokeOthers` (dispositivos; sin IP ni token), `customer.reauth({ password } | { otp_code })` (confirmación reciente de 5 min solo para esa sesión), `customer.exportData()` (archivo JSON en memoria; exige reauth; 3 al día), `customer.deleteAccount({ confirm })` (exige reauth; idempotente) y `locale` / `preferences.notifications` en `customer.update` y en `Customer`. Capacidades nuevas en `customer.capabilities()`: `notifications.channels`, `data_export`, `account_delete` (ausentes en servidores viejos: la sección no existe). Helpers puros `isReauthRequired` (403 `reauth_required`), `isAccountDeleteBlocked` (409 por `orders` o `pending_payments`), `dataExportBytes` y `safeExportFilename`. El mock sigue las mismas reglas (reauth con ventana, 429 tras cinco intentos, límite de exportaciones, borrado que deja los pedidos y empieza de cero al volver a registrarse) y ahora lee el cuerpo de las peticiones `DELETE`. Aditivo: nada existente cambia.

## 0.16.1

### Patch Changes

- 518c55c: Pedidos de la cuenta: método de pago legible y motivos reales de la factura.

  - `PaymentSummary` y `RefundList` ya no muestran la clave cruda del proveedor (`Card`, `credit_card`, `oxxo`): `paymentLabel` arma «Tarjeta Visa •••• 1234», «Tarjeta de débito», «Efectivo en OXXO», «Transferencia SPEI», «Billetera digital»… en es/en (`payment.method.*`, ajustables con `messages`), usa `family`, `brand` y `last4` si el servidor los manda, respeta una frase que el servidor ya escribió con su detalle y cae a «Medio de pago», nunca a la clave. Extensible por tienda/organización con `methodLabel`. `PaymentInfo` gana `brand` y `last4` (opcionales).
  - `loadFiscalContext` devuelve `reason` (`available`, `off`, `no_region`, `unknown`, `unreachable`) en vez de un solo «no disponible». Un servidor que no publica `capabilities.invoicing` es `unknown`: ya no se afirma que la tienda no factura.
  - `InvoiceStatusCard`: nuevo `availability={ctx.reason}`. Solo `off`/`no_region` (el servidor dice que no hay facturación) muestra «Facturación aún no activa»; con `unknown`/`unreachable` decide el resumen del propio pedido (`can_request`, etapa, folio) y, sin nada que mostrar, un texto neutro (con «Actualizar» si no se pudo consultar). Nuevos `windowDays` («Puedes pedirla hasta N días después de la compra») y `testMode` (aviso de facturación en pruebas, `InvoicingCapabilities.test_mode`). El texto de `unavailable` ya no dice que la tienda no emite facturas.

## 0.16.0

### Minor Changes

- 234ed7d: Panel de cuenta (contrato Storefront API 1.9, aditivo). Tipos `FiscalProfile` y `FiscalProfileInput`; `RegionFiscalId.person_patterns`, `checksum` y `default_invoice_use`; `RegionFiscalEntry.suggested_for_regimes` (uso de CFDI sugerido, dato del paquete de región); `IdentityDocumentSpec.image_mode` (`none | qr_only | full`); `InvoiceRequest.profile_id`; `CustomerCapabilities.fiscal_profiles`. Cliente: `customer.fiscalProfiles.{list,create,update,delete}` (privado, sin caché). `@asteby/storefront/fiscal-document` suma `decodeImageQr(source)`: lee el QR de una foto, de un fotograma de cámara, de un `ImageBitmap`/canvas o de píxeles, en el dispositivo y en memoria (la imagen no sale, no se guarda y no se lee su EXIF), con límites (`maxBytes` de la región, lado mayor reescalado a 1600 px), `BarcodeDetector` primero y `jsqr` opcional de respaldo, ambos perezosos; error nuevo `not_image`. Con `extractIdentityDocument('', spec, { qr })` el QR llena RFC e id del documento. El mock sirve los perfiles (máx. 10, uno predeterminado, borrado físico, `Customer.fiscal` espejo) y los datos nuevos de región de México.

## 0.15.0

### Minor Changes

- f556c63: El estado de la dirección es el de su código postal. `AddressFields` ahora bloquea el estado por omisión cuando `lookupPostalCode` lo resuelve (`lockProvinceOnFill` pasa a `true`; `false` conserva lo anterior): candado visual, tooltip y nota «Definido por tu código postal» (`messages.provinceLocked`) y una acción discreta «Cambiar código postal» (`messages.changePostalCode`). El bloqueo ya no es una trampa: al editar el código postal se libera y se limpia lo que el lookup había llenado (estado, ciudad, colonia), también cuando el código nuevo no resuelve nada; un `<select>` recupera su `name` y pierde el campo oculto espejo. Nunca borra lo que el comprador escribió. Además `@asteby/storefront` agrega `client.postalCode(zip)` (`GET /storefront/region/postal-code`, `RegionPostalCode`), la fuente natural del `lookupPostalCode` (misma tabla y nombres con que el servidor re-valida estado y CP en `storefront_cart`; `null` si el CP no está en el catálogo).

## 0.14.0

### Minor Changes

- 358a1f4: Cuenta del comprador (contrato Storefront API 1.8): tipos de `Order` con `progress`, `next_action`, `shipments[]`, `shipments_summary`, `invoices[]` (facturas y notas de crédito), `payments[]`, `refunds[]` y `degraded[]`; `Shipment`, `GeoHint`, `InvoiceDoc`, `PendingPayment`, `InvoiceFile` (enums abiertos: un valor desconocido no rompe). Cliente: `customer.pendingPayments()` y `customer.invoiceFile()` (ruta autenticada `order_invoice_file`: devuelve el archivo en base64, nunca una URL del PAC). Helpers puros `orderProgress`, `nextAction`, `sortTrackingEvents`, `isTestShipment`, `isTestInvoice`, `safeTrackingUrl`, `groupInvoiceDocs`, `invoiceFileBytes`. El mock sirve pedidos de demostración en todos los estados y fichas de pago pendientes.

  Endurecido: `invoiceFile` nunca sigue redirecciones (`redirect: 'error'` y rechaza una respuesta redirigida) y ningún id de ruta acepta segmentos `.`/`..`; `pendingPayments` contra un OPS sin la ruta (404) devuelve una lista vacía. `orderProgress` entiende el estado `ready` del servidor real (recogida lista / preparando), avanza al ritmo del envío MENOS avanzado (una entrega parcial no es «entregado»), no presenta como enviado un `shipped` respaldado solo por envíos de prueba, toma la fecha de pago de `payments[]` y depura un `progress` mal formado. `nextAction` respeta `next_action: null` y la `action` de la factura del servidor, y nunca ofrece primero una factura de sandbox.

## 0.13.0

### Minor Changes

- 361af35: 3DS en modal real: `PaymentChallenge` ahora trae estilos por defecto en `payments.css` (`dialog[data-sf-challenge]`: casi pantalla completa, ancho completo en móvil, colores fijos porque la página del banco es blanca), no se cierra con Esc ni clic en el fondo mientras el pago está en curso, y muestra «Cancelar y volver al pago» solo tras `escapeAfterMs` (120 s, WCAG 2.2.1). `PaymentBrick` lo conecta a la nueva `cancelChallenge()` del hook: el resultado queda DESCONOCIDO (el banco pudo aprobar), así que conserva la llave de idempotencia, bloquea un pago nuevo (`blocked` / `payment_in_progress`) y verifica con `refresh` hasta la respuesta del banco; solo un rechazo, vencimiento o cancelación definitivos dan un intento nuevo. Si el navegador cierra el diálogo de todos modos (segundo Esc, gesto atrás de Android), la página ofrece volver a la verificación. El sondeo del reto sube de 60 s a 5 min. Mensajes nuevos `challenge.escape`, `challenge.escape_hint` y `challenge.left`.

## 0.12.0

### Minor Changes

- 67ccba1: Cobro con tarjeta resiliente, generalizado desde store-protekauto para que ninguna tienda lo copie.

  `@asteby/storefront`: `StorefrontError` conserva lo que OPS manda en `error.*` (`retryable`, `retryAfter`, `checkoutId`, `cost`, `messageEn`) y se agrega `classifyPaymentError(err)` -> `{ kind, retryable }` sin textos, igual en servidor y navegador (honra `retryable:false` y los códigos `payment_provider_rejected`, `payment_provider_misconfigured`, `unavailable`, `invalid_state`). `PaymentAttemptStatus` suma `none` (solo de la ruta de estado de la tienda).

  `@asteby/storefront-react`: `createResilientTransport` (misma clave, consulta de estado, una sola petición ante `retryable:false`), `PaymentHttpError.retryable/kind`, `usePaymentRecovery` y `<PaymentRecovery>` (textos en es-MX sobrescribibles, alternativas desde las `choices`); `jsonPayRoute` y handlers que responden siempre JSON con `retryable` y `kind` y 500 en vez de 502-504; `/estado` sin sesión responde 200 `none`. Formulario de tarjeta estable: se monta una vez, `MountedPaymentForm.update({ amount })` (Mercado Pago: `controller.update`), cola de montajes con `create` acotado en el tiempo, sin remontar al teclear el correo ni durante el cobro; el hook sigue verificando ~2 min tras un resultado desconocido; `checkoutShouldRevalidate`. `AddressFields`: un solo escritor, respeta foco y edición del comprador, colonia solo si es única y marca sus eventos (`isAddressFillEvent`).

  Cambios que se notan (no es solo aditivo): los handlers responden 500 en vez de 502-504; los mensajes salen del catálogo (los textos propios de la tienda, como `messages.tooManyRequests`, se conservan); `/estado` sin sesión responde 200 `none` en vez de 404; el correo ya no remonta el Brick y un cambio de total actualiza el formulario en su sitio dentro de un `div` interno; con resultado indeterminado (también un 5xx sin cuerpo) PAGAR reusa la misma clave y los mismos datos, y un cambio de total espera; `PayErrorBody` exige `retryable` y `kind`; `AddressFields` rellena la colonia única y un campo enfocado vacío. Detalle en la sección «Cambios que se notan» del README de storefront-react.

## 0.11.2

### Patch Changes

- 005c658: mock: `validateInvoiceRequest` (CSF/CFDI) acepta `zip` y `cfdi_use`, ya en uso por
  storefronts en producción, como alias de `postal_code` y `use`. Antes el mock los
  rechazaba con "Not a valid postal code" aunque el dato fuera válido, porque solo
  reconocía `postal_code`/`cp` y `use`/`uso_cfdi`/`invoice_use`.

## 0.11.1

### Patch Changes

- 9ae4581: storefront: `connect`, `connectStore` y `token.introspect()` se ajustan al contrato real de OPS. Respuestas en el sobre `{success,data}` (también acepta la forma plana); errores `{success:false,error,message}`. Petición con `client:{name,version,runtime,hostname}`; la respuesta de redeem trae `token`, `connection`, `scopes`, `rotation_days` y `api_base` (que se usa como base del cliente). El latido rota con `rotate_now` o `next_rotation_at`, respeta `Retry-After` en 429 y el estado `<archivo>.json` guarda conexión, `api_base`, `rotation_days` y `rotate_after`. Se elimina `--site` de la CLI.
- a12788c: storefront-react: subruta `@asteby/storefront-react/fiscal` (+ `/fiscal/server`, `fiscal.css`): `FiscalIdentityFields`, `IdentityDocumentReader`, `InvoiceToggle`, `InvoiceStatusCard`, `loadFiscalContext` y `createInvoiceAction` (incluida la lectura del documento sin JS). storefront: el mock acepta `invoice_use` en `fiscal`.

## 0.11.0

### Minor Changes

- 83e476b: storefront: conexión de la tienda con OPS. `StorefrontError.requiredScopes` y el código `insufficient_scope` (403), `client.token.introspect()` (GET /api/gw/_token), `diagnose(client)` (un aviso con la ruta de reparación si faltan alcances; nunca lanza ni imprime el token completo), `token` del cliente acepta `() => string`, y la subruta `@asteby/storefront/node` con `storefrontTokenFromEnv()` / `createFileTokenSource()` (`STOREFRONT_TOKEN_FILE`, `$CREDENTIALS_DIRECTORY/storefront_token`, relectura cada 30 s por mtime) y `connectStore().keepFresh()` (latido y rotación). Nuevo binario `npx @asteby/storefront connect --ops <url>` que canjea el código de conexión por TTY y escribe la clave de forma atómica con modo 0600. `CustomerCapabilities.unavailable_reason` / `missing_scopes`; el mock acepta `missingScopes`.

  storefront-react: `AccountAuth` y `createAuthAction` distinguen `store_misconfigured` (la credencial de la tienda no tiene permisos: mensaje es-MX al comprador y log en el servidor con la ruta de reparación) de `unsupported`; `loadAuthCapabilities` respeta `password:false` por falta de alcance.

- 4f10283: storefront: identidad fiscal del comprador, independiente del país. `sf.region()` (GET /storefront/region, con `fiscal_id.documents[]`), `carts.setInvoice()` (PUT /carts/{id}/invoice; 422 `invoice.<campo>`), `customer.update()` (PATCH /customer; `fiscal: null` borra) y los tipos `Region`, `FiscalIdentity`, `FiscalDocumentEvidence`, `IdentityDocumentSpec`, `InvoiceSummary` (stage, reason_code, action, can_request, blocked_reason, xml_url), `CartInvoice` y `CustomerCapabilities.invoicing`. Nueva subruta `@asteby/storefront/fiscal-document`: motor genérico `rules@1` (`extractIdentityDocument`, estrategias regex / labeled_lines / concat_labeled / catalog_phrases / date / qr_param; `discard_fields` jamás sale), `readPdfText` (navegador y Node, pdf.js legacy cargado bajo demanda con `isEvalSupported:false`, límites y errores tipados too_large / not_pdf / unreadable / no_text / password), `decodePdfQr` opcional, `buildDocumentEvidence` y `registerIdentityExtractor` para plugins por país. `pdfjs-dist >=4.2.67` y `jsqr` son peers opcionales; el worker lo aloja el consumidor (sin CDN). El mock sirve region, setInvoice, capabilities.invoicing, estados de factura por pedido y los 422/409 del contrato.

## 0.10.0

### Minor Changes

- 638eed6: `customer`: registro y login con contraseña. `capabilities()` (qué admite la tienda: contraseña, verificación por correo, canales OTP), `register()` (devuelve `{ status: 'verification_required' }` o `{ status: 'created', session }`), `verifyRegistration()`, `loginWithPassword()`, `setPassword()` (con `customerToken`) y `resetPassword()`. Tipos nuevos exportados (`CustomerCapabilities`, `CustomerRegisterInput`, `CustomerRegisterResult`, ...). El mock (`@asteby/storefront/mock`) los implementa: capabilities configurable con `customerCapabilities`, código de verificación `000000`, cuentas en memoria y errores 401/403/409/429 representativos (`maxLoginAttempts`).

## 0.9.0

### Minor Changes

- a890e3c: Add `parseDelivery`, `deliveryInput` and `deliveryNotices` (pure checkout helpers). `parseDelivery` splits the delivery radio value on the first colon only, so ids such as `rate:skydropx:<id>` are no longer truncated; `deliveryNotices` separates `missing_weight` from other unavailable providers. Storefronts should import these instead of keeping their own copy.

## 0.8.0

### Minor Changes

- 14274d0: Mock: opciones `shippingRates` (tarifas tipo paquetería con `carrier`, días hábiles y vigencia de 24 h por omisión) y `paymentMethods` para diseñar y probar el checkout como se ve con OPS real.

## 0.7.0

### Minor Changes

- 361ad9b: Detección de mercado por visita, pura y sin DOM: `visitorCountry` (cabeceras de país del CDN), `preferredLanguages` / `negotiateLocale` (Accept-Language), `suggestMarket` (sugiere, no redirige: respeta rastreadores y la elección guardada; el país manda sobre el idioma) y `hreflangLinks` para SEO por mercado. El mercado canónico sigue siendo el del dominio verificado en OPS.

  El cliente acepta `domain` y `market`: envía `X-Storefront-Domain: <host>#<market>` para que UN dominio público sirva varios mercados (la tienda enruta por prefijo `/mx`, `/us`); OPS lo honra si la organización tiene ese mercado activo. Nuevo `storefrontDomainHeader`.

## 0.6.0

### Minor Changes

- 7201b08: Disponibilidad de inventario (contrato Storefront API 1.1): tipos `Availability`, `AvailabilityStatus`, `CartLineProblem`, `InsufficientStockLine`, `RestockSubscriptionInput`; `availability` opcional en `ProductVariant`, `Product` y `StockLevel`; `CartLine.problem`; `StorefrontError.details` y `.stockLines` para el `409 insufficient_stock`; `client.restock.subscribe()` («Avísame cuando vuelva»). Nuevo `availabilityView(availability, locale)` (textos es/en por clave, sobrescribibles), `resolveAvailability` (polyfill desde `available_for_sale` / `quantity_available` para servidores que aún no mandan `availability`), `cartLineProblemView`, `schemaAvailability` y `productAvailability`. El mock publica `availability`, `CartLine.problem`, el detalle del 409 (con mensaje sin cantidades) y `POST /storefront/restock-subscriptions`; su mensaje del 409 cambió de «Only N available for SKU» a un texto sin cantidades.
- f69aa91: Pago integrado y promociones (contrato Storefront API 1.2, aditivo). Tipos: `PaymentOption`, `PaymentClient` (con `csp`), `PaymentAction`/`PaymentVoucher`, `PaymentAttemptResult`, `DeclineCode`, `CartPromotions`, `CartDiscountLine`, `CartRecommendation`, `PromotionAnnouncement`; campos opcionales en `PaymentMethod` (`options`, `client`), `CheckoutInput` (`payment_flow`, `payment_option`, `expected_total`), `CheckoutPayment` (`flow`, `client`, `action`), `Cart.promotions` y `CartCost.discounts`. Cliente: `checkouts.paymentConfig(id)` (`GET /storefront/checkouts/:id/payment-config`) y `checkouts.pay(id, input, { idempotencyKey })` (`POST .../payment`; la llave es obligatoria y lanza antes de llamar), `carts.setNote`, `carts.recommendations`, `promotions.list`. Helpers puros es/en y sin DOM: `paymentOutcome` (approved / in_review / voucher / challenge / redirect / rejected / expired / cancelled; solo https en fichas y redirecciones), `paymentErrorView` (red → reintento con el mismo intento; 409/422/429), `declineMessage` (motivo accionable por `decline_code`), `formatVoucherExpiry`, `paymentIdempotencyKey`, `promoProgressView`, `rewardLabel`, `normalizeNote`. Nada calcula montos: `remaining`, `percent` y `reached` son del servidor. El mock sirve `POST /checkouts/:id/payment` (resultados por token `tok_APRO`, `tok_FUND`, `tok_3DS`..., efectivo con ficha, idempotencia, 409/422/429), `PUT /carts/:id/note`, `GET /carts/:id/recommendations`, `GET /promotions` y `GET /checkouts/:id/payment-config`. Alineado con `docs/PAGO-INTEGRADO.md` del addon `mercadopago` y con `pay.go` de `storefront_cart` (`outcome`, `next_step`, voucher con `amount` + `currency`).

## 0.5.0

### Minor Changes

- 01d87e3: Reenvía la IP del comprador en las llamadas del servidor: opción `clientIp` del cliente, `client.withClientIp(ip)` y `{ clientIp }` por llamada. Se manda como `X-Storefront-Client-IP`, solo con tokens `sk_`/`pt_` (nunca con `pk_`) y descarta valores que no sean una sola IP. OPS la usa únicamente en tokens emitidos con `opts:trust_client_ip`: el cupo de tasa y el límite de códigos OTP pasan a contarse por comprador y no por el servidor SSR. Se exportan `normalizeClientIp` y `CLIENT_IP_HEADER`.
- f9eea88: Mockups de respaldo para productos sin imagen. `@asteby/storefront/mockup` (puro, sin DOM): `resolveMockupKind` (atributo `mockup_kind` → atributos de llanta/refacción → palabras en tipo, categoría y etiquetas → `generic`, con reglas configurables) y extractores tipados (`tireMockupData`, `partMockupData`, `supplementMockupData`, `genericMockupData`, `mockupDataFromProduct`) que solo leen lo que trae el producto, nunca precios, con textos limpios y recortados. `@asteby/storefront-react/mockups`: `<ProductImage>` usa la imagen de OPS (`Image` con `alt`, tamaño y `priority`) y si no hay dibuja un SVG SSR sin JS ni red (`role="img"` + `<title>` que dice "Ilustración de referencia"; `alt=""` lo vuelve decorativo): llanta con medida en cifras e índices, ficha de refacción con número de parte y compatibilidad, bote/frasco/bolsa de suplemento con sabor y presentación, y caja genérica con monograma. Registro extensible (`createMockupRegistry`, `registerMockup`, `MockupProvider` con `resolveKind` y textos), `MockupFrame`/`MockupText` para mockups propios y tema por variables CSS (`--mockup-bg`, `--mockup-ink`, `--mockup-accent`…) que heredan del tema de la tienda y soportan modo oscuro.

## 0.4.0

### Minor Changes

- 270b5d8: Nuevo subpath `@asteby/storefront/geo` (haversine, ranking por distancia, estado de apertura con zona horaria, formato de horarios y `openingHours` de schema.org) y campos opcionales `opening_hours`, `timezone` y `opening_hours_text` en `ShopBranch`.
- 21994a8: `client.locations.list({ postal_code })`, `.get(id)` y `.nearest({ lat, lng })` (Storefront API `locations.v1`), tipos `Location`, `NearestLocation`, `LocationKind`, `LocationContacts` y `LocationPickup` (y campos opcionales equivalentes en `ShopBranch`), y las tres rutas en `createMockStorefront` con tres sucursales de ejemplo ordenadas por haversine. En el mock, la recolección solo se ofrece donde `pickup.enabled` y se cobra `pickup.fee`.

## 0.3.0

### Minor Changes

- 0c43cc2: Agrega `checkouts.get(id)` (`GET /storefront/checkouts/:id`, token de servidor) para leer un checkout ya colocado: devuelve la misma forma que `carts.checkout` y `null` si no existe. `order.number` sigue pudiendo ser `null` unos cientos de milisegundos tras el pago; la tienda consulta una o dos veces más y, si sigue `null`, mantiene el aviso de que el folio llegará por correo. La ruta la agrega el addon `storefront_cart` (asteby-hq/addons, folio del pedido) y el mock la implementa.

## 0.2.0

### Minor Changes

- 63e03d2: Alinea los tipos y el cliente con la API implementada en los addons `storefront_api` y `storefront_cart`: `CheckoutResult.order.number` puede ser `null`, `payment.instructions`/`action_type`/`embed_url`/`instructions_data`, `checkout` (`id`, `status`, `total`, `stock_hold_expires_at`), `StockLevel.quantity_available` admite `null`, los artículos aceptan `first` hasta 50, opciones de entrega con `carrier`, `delivery_type`, `eta_days_*`, `expires_at`, `partial` y `unavailable`, y los campos reales de `invoice`, `Address` y `Cart`. Agrega `carts.paymentMethods(id)` (`GET /storefront/carts/:id/payment-methods`) y su ruta en el mock. La consulta de pedido para invitados no existe en la API y no se incluye.

## 0.1.0

### Minor Changes

- b0a30c2: Nuevo paquete `@asteby/storefront`: cliente tipado de la Storefront API v1 (catálogo con filtros `filter.<atributo>`, facetas y paginación por cursor; colecciones; stock; carrito y checkout con `Idempotency-Key`; comprador por OTP; contenido: tema, páginas, menús y artículos) que solo usa `fetch` global, para Node 20+, edge y navegador, en ESM y CJS. Incluye `StorefrontError`, `formatMoney`, `parseMoney`, `isTokenPublishable`, ganchos `onRequest`/`onResponse` para capas de caché SSR y `@asteby/storefront/mock`, un mock en memoria de todo el contrato con datos de ejemplo de «Mi tienda».
