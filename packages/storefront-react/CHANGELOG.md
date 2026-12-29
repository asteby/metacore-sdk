# @asteby/storefront-react

## 0.86.3

### Patch Changes

- Updated dependencies [e611c26]
  - @asteby/storefront@0.64.0

## 0.86.2

### Patch Changes

- Updated dependencies [bc246e9]
  - @asteby/storefront@0.63.2

## 0.86.1

### Patch Changes

- Updated dependencies [9437e41]
  - @asteby/storefront@0.63.1

## 0.86.0

### Minor Changes

- 2bf48f1: Export a Meta Commerce Manager CSV keyed by immutable storefront variant IDs, provide a consent-gated GTM bridge for Meta catalog events, and add a paginated fitment listing for campaign pages that combines vehicle, search and collection filters.

### Patch Changes

- Updated dependencies [2bf48f1]
  - @asteby/storefront@0.63.0

## 0.85.0

### Minor Changes

- 23449c1: Abandoned-cart reminders (Storefront API 1.40) and one ETA rule.

  `@asteby/storefront`: `CartBuyerInput` gains `consent` (`CartReminderConsentInput`: `reminders_email`, `reminders_whatsapp`, `notice_version`, `source`) and `locale`; `Cart.buyer` gains `consent` (`CartReminderConsent`). New typed client `carts.redeemReminder(id)` (`POST /storefront/cart-reminders/:id/redeem`, `{ state, cart? }`) and `carts.optOutReminder(id)` (`POST .../opt-out`, `{ opted_out, channels }`); every dead link is the same `404` (`StorefrontError`). Types `CartReminderState`, `CartReminderRedeemResult`, `CartReminderOptOutResult`. `@asteby/storefront/mock` serves both routes, validates and stores `buyer.consent` like the server, and `mock.announceReminder(cartId)` stands in for the abandoned-cart sweep. A store can drop its `as CartBuyerInput` cast and its hand-written redeem request.

  `@asteby/storefront-react`: new `ConsentCheckbox` in `@asteby/storefront-react/ui` (native, never pre-checked, label, `aria-describedby` help, error state, optional privacy-notice link passed by props that opens in a new tab with a hidden warning; generic texts in es/en, overridable with `messages`; the consent wording is always the store's). `RestockForm` now uses it.

  Behaviour change (ETA window): `rateEtaWindowMinutes` / `rateEtaMinutes` / `rateEta` now follow the single rule of the Go side (`shipspec.ETAWindow.Validate`, shared vector `eta.golden.json`): bounds are whole minutes in 1..43200 (30 days), `min <= max`, a one-sided pair is completed with the other bound, and an invalid window is IGNORED (falls back to days, then to the `eta` text). Before, a swapped window (`min > max`) was reordered and a window over 30 days was accepted; now both are ignored.

### Patch Changes

- Updated dependencies [23449c1]
  - @asteby/storefront@0.62.0

## 0.84.0

### Minor Changes

- 3e5a515: Delivery options "pro" presentation. `ShippingRate.delivery_type` now accepts the kernel values (`door | branch | same_day | on_demand | pickup`) next to the legacy `home` / `pickup_point` (new `DeliveryType` type, backwards compatible) and `ShippingRate` gains `x_eta_minutes_min/max`. `<DeliveryOptions>` shows an "Exprés" (`on_demand`) / "Mismo día" (`same_day`) chip, the express arrival window in minutes or hours ("Llega en 60 a 90 min", "Llega en 2 a 4 h"), and "Más económico / Más rápido" now compare minutes as well as business days. New optional `groupBy="provider"` (and `recommendRates({ groupBy })`) groups "more options" by integration. New messages `express`, `sameDay`, `etaMinutes*`, `etaHours*` (es/en, overridable); helpers `rateSpeed`, `rateEtaMinutes`, `rateEtaWindowMinutes`; `noventa9minutos` resolves to the existing 99minutos brand (no new logos).
- b556da5: First-party storefront analytics, phase 1 (SDK only).

  `@asteby/storefront/analytics` (also re-exported from `/merchant`): the event contract (`domain.verb` names, per-event allow-list of props, limits), PII guards (`normalizeQuery` discards searches with `@` or 7+ digits), `sanitizeBatch` for receivers, and `classifyTraffic` with the four AI classes, reusing the SEO kit lists. `AI_REFERRER_HOSTS` gains grok, meta.ai, Mistral, DeepSeek, Kimi and Phind, plus `AI_SOURCE_NAMES`.

  `@asteby/storefront-react/analytics`: `AnalyticsProvider`, `useTrack`, `useAnalyticsConsent`, `createAnalytics`; idle init, `sendBeacon` text/plain batches, session id in `sessionStorage`, GPC/DNT respected, `essential` mode without cookies, `data-sf-track` autocapture and a `contact.whatsapp` helper that never carries the phone.

### Patch Changes

- Updated dependencies [3e5a515]
- Updated dependencies [b556da5]
  - @asteby/storefront@0.61.0

## 0.83.2

### Patch Changes

- Updated dependencies [791714f]
  - @asteby/storefront@0.60.0

## 0.83.1

### Patch Changes

- eefffdd: Fix invoice file guard cache and rate limiting when concurrent request hashes finish out of order.
- Updated dependencies [e7e44cc]
  - @asteby/storefront@0.59.0

## 0.83.0

### Minor Changes

- cd646cd: Contrato Storefront API 1.39.0 (aditivo): las líneas de los pedidos del comprador traen `variant_id` y `product_id` (`string | null`), y el servidor resuelve `image` (foto de la variante, si no la del producto) y `variant_title` por lote; antes llegaban `null` en todas las líneas.

  `@asteby/storefront`: `OrderLine` gana `variant_id?` y `product_id?` (opcionales: las respuestas de servidores anteriores, sin ellos y con `image: null`, siguen siendo válidas). El mock devuelve los campos en las líneas del pedido de ejemplo (una con foto de variante, una con foto de producto, una sin foto).

  `@asteby/storefront-react`: `<OrderLines>` y `<OrderProductsStack>` aceptan `loader` (`ImageLoader`, para `?w=&fm=webp`), como `ProductThumb`/`ProductThumbStack`. La foto de `<ProductThumb>` ya no se mezcla ni se oscurece en ningún tema: se elimina `mix-blend-mode` y la superficie del marco es clara fija (`--sf-thumb-surface`, por omisión `#f4f4f5`) también en tema oscuro, para que las fotos de producto sobre fondo blanco se vean tal cual; el marcador de iniciales solo aparece sin foto o con foto rota.

- 3e91292: Add preorder and backorder availability and delivery support, improve date fields, and introduce the feeds SDK with typed clients, hooks, and UI components.

### Patch Changes

- Updated dependencies [cd646cd]
- Updated dependencies [3e91292]
  - @asteby/storefront@0.58.0

## 0.82.0

### Minor Changes

- 32114eb: Patrones de listado en `@asteby/storefront-react/ui` (subidos de la tienda de Gods, genéricos y aditivos): `activeFilters(search, pathname, { facets, facetPrefix, flags, valueLabels, drop })` y `clearFiltersHref` (filtros activos derivados solo de la URL, cada uno con el enlace que lo quita), `<ActiveFilterChips>` (enlaces, sin JS; "limpiar todo" desde 2 filtros; `renderLink` para el router), `<ResultCount>` (plural por locale, región `status` educada, "Mostrando X de Y") y `<ListEmptyState>` (estado vacío con salida). Textos es/en en `shopMessages`, sobrescribibles; estilos solo con tokens en `listing.css` (dentro de `ui.css`).
- 32114eb: `<ProductCard>` y favoritos en `@asteby/storefront-react/ui` (aditivo). `ProductCard`: enlace estirado en el título (un solo enlace por tarjeta para lectores de pantalla), foto 1:1 con la segunda foto al pasar el cursor, eyebrow (por omisión la categoría), título, `presentation`, `rating` y `price` como ranuras, miniaturas de sabor/color desde `value_details` con el mismo `<Swatch>` del selector de variantes (texto siempre presente, "+N más"), insignias con tono, ranura `favorite` y acción contextual (`productCardAction`: "Agregar" si no hay nada que elegir, "Elegir opciones" con enlace a la página del producto si hay, "Agotado" si no hay qué comprar; `onAdd` / `renderAction` para el agregado rápido de la tienda). `<FavoriteButton>` (`<button aria-pressed>` con nombre fijo, 44 px) y `useFavorites(adapter)` optimista con reversión y sincronía entre pestañas; adaptadores `localStorageFavorites` (por omisión, nunca lanza) y `createFavoritesAdapter` para un backend propio. `swatchFor` del selector de variantes se exporta internamente para reutilizarlo. Estilos en `card.css` (dentro de `ui.css`), solo tokens.
- 32114eb: Piezas de cascarón de tienda en `@asteby/storefront-react/ui` (todo aditivo, solo tokens, es/en, SSR sin JS): `<BottomNav>` (barra inferior móvil: `items` con `href`, `label`, `icon`, `match`, `badge`; `aria-current` desde `pathname`, objetivos de 44 px, `safe-area`, espacio reservado sin CLS, oculta por `hideOn` y por `hideFrom`), `<Accordion>` sobre `<details>` (con `exclusive` nativo), `<PillTabs>` (enlaces `pill` o `segmented` con `aria-current`), `<TrustStrip>`, `<PromoChip>`; `<AnnouncementBar>` entiende `starts_at` / `ends_at` por mensaje (`activeAnnouncements`, `now`). Nuevo `tokens.css`: `--primary-text` (el primario como texto sobre la página). `shopMessages` / `fillMessage` (textos es/en sobrescribibles). Hoja `shell.css` incluida en `ui.css`.
- 32114eb: `<ToastProvider>` y `useToast()` en `@asteby/storefront-react/ui` (aditivo): avisos con acción «Deshacer» (`toast({ message, action: { onAction }, tone, duration, id })`). La región viva etiquetada existe desde el HTML del servidor, cada aviso es un `status` educado que no roba el foco, el temporizador se pausa con el cursor encima y con foco dentro (WCAG 2.2.1), el mismo `id` reemplaza en sitio, `max` limita los visibles, respeta `prefers-reduced-motion` y en móvil sube sobre `<BottomNav>`. Textos es/en en `shopMessages`; estilos solo con tokens en `toast.css`. Correcciones halladas con axe en Chromium real: el chip `tone="sale"` ahora cumple contraste AA, `<ProductCard headingLevel>` para no romper el orden de encabezados, y el corazón de favoritos pulsado se rellena por completo.
- 32114eb: Tokens de diseño semánticos y política de tema por tienda (todo aditivo). Nuevo `@asteby/storefront-react/tokens.css`: valores por omisión (en `:where(:root)`, la tienda los pisa sin pelear) de superficies `--surface-1/2/3`, estados `--success|--warning|--error` con `-text`/`-wash`/`-line` en claro y oscuro, `--radius-control`, `--radius-card`, la sombra única `--shadow-soft`, la escala `--text-xs..--text-3xl` (mínimo 12 px) y `--tap-size` (44 px). `themeToCss` / `themeToCssVariables` / `<ThemeStyle>` aceptan `policy` (`allow`: solo nombres semánticos de `THEME_TOKEN_NAMES`; `minContrast`: descarta un par texto/fondo hex que no llegue a AA para que apliquen los valores por omisión) y `dark: true` (tokens `dark.<nombre>` solo para el tema oscuro). Nuevas exportaciones: `applyThemePolicy` (devuelve el tema y lo rechazado), `contrastRatio`, `THEME_TOKEN_NAMES`. Sin `policy` el comportamiento no cambia.

## 0.81.0

### Minor Changes

- 34536e7: Variantes con presentación genérica (contrato 1.38.0, todo aditivo y opcional). `@asteby/storefront`: `ProductOption` gana `key?`, `label?`, `presentation?` (`OptionPresentation`), `position?` y `value_details?: ProductOptionValueDetail[]` (`value`, `label`, `kind` text|color|image|emoji|icon, `colors?`, `emoji?`, `image?`, `icon?`, `position?`); `ProductVariant.images?` e `Image.variant_id?`. `@asteby/storefront-react/ui`: `<VariantSelectorUI>` (sobre `useProductOptions`, que no cambia de nombre ni de forma): chips o desplegable por grupo, muestra de color/emoji/imagen/icono con el texto siempre presente, radiogroup con teclado, agotado/preventa por valor, `renderLink` para SSR sin JS y salto a la variante válida en matrices dispersas (`pickVariantFor`); `<Swatch kind="image" | "icon">`; `useVariantGallery` / `variantGallery` (la imagen de la variante primero sin mover el LCP cuando no tiene propias); `variantSelectorMessages` (es/en). `useProductOptions` suma `setOptions` (selección completa de una vez) y pasa `key/label/presentation/position/detail`. Estilos en `ui.css`, solo con tokens. Si faltan los datos nuevos, cae a `Shop.swatches` y al diccionario de la tienda como hasta ahora.

### Patch Changes

- Updated dependencies [34536e7]
  - @asteby/storefront@0.57.0

## 0.80.0

### Minor Changes

- 877fa75: New entry `@asteby/storefront-react/destination` with the React side of destinations (the pure logic stays in `@asteby/storefront/destination`): `DestinationProvider` / `useDestination()` (destination, locale, `lang` and currency fixed from server-resolved props), `DestinationSwitcher` (metacore-ui `DropdownMenu`, `Sheet` on small screens, real `destinationUrlFor` links with a no-JS fallback, grouped by country, cookie, cart notice), `DestinationSuggestionBanner` (`suggestDestination`), `LanguageToggle` (`SegmentedControl`, only when the destination has more than one locale, language in the URL and never `Accept-Language`), `useCurrency` / `usePaymentBlock` / `PaymentBlockAlert` (destination locale, the amount's own currency, the #1676 charge-block policy, no conversion), `DestinationCartProvider` / `useDestinationCart` (`sf_cart.<code>` cookie, the default destination keeps `sf_cart`; typed `cart_market_mismatch` handling with `rehome`), and `DestinationAnalytics` / `useDestinationAnalytics` (GTM or GA4, never both; `track()` pushes a plain object to GTM or `gtag("event", ...)` to GA4 and does nothing without valid analytics; events carry `{destination_id, branch_code, country, currency, locale}`). All texts are injectable `messages`. `Money` and `useResolvedLocale` use the destination locale when a `DestinationProvider` is present and are unchanged without one.

  `@asteby/metacore-ui` (`>=2.41.0`) becomes an OPTIONAL peer dependency (`peerDependenciesMeta.optional`), required only by `@asteby/storefront-react/destination`, which imports it per file (never the barrel) and leaves it external; every other entry, `./ui` included, still has no metacore-ui dependency (native-select-base stays bundled).

- f2a3972: `Select` now renders its no-JS / pre-hydration control with metacore-ui's unstyled `NativeSelectBase` (no `tailwind-merge`, no Tailwind utilities, look still from `ui.css`); its API, the `[data-select-native]` / `[data-select-chevron="floating"]` hooks, the `.select` class and the enhanced listbox are unchanged. Markup changes: the `<select>` and its arrow are now rendered by `NativeSelectBase` (the wrapper carries `data-select-native`, so nesting is unchanged), the arrow is a lucide `<svg>` (same hook, 18 px via `ui.css`) with extra `data-slot="native-select-*"` attributes, it is also present, clipped, after hydration, and the `<option>`s carry `data-slot="native-select-option"`.

  No new dependency and no new peer: `@asteby/metacore-ui/primitives/native-select-base` (only that file, ~1.4 KB, single source in metacore-ui) is bundled into `dist/ui.js` / `dist/ui.cjs` (tsup `noExternal`, together with the one lucide icon it uses), so `@asteby/storefront-react/ui` keeps working in a store without metacore-ui, Tailwind 4 or `react-i18next`, and no `@source` line is needed (the look comes from `ui.css`). `metacore-ui` is only a workspace devDependency. Size: `Select` grows ~1.8 KB gzip over its previous size; `metacore-ui-budget.test.ts` fails if any built entry imports `@asteby/metacore-ui`, `lucide-react`, `react-i18next`, `react-hook-form`, `tailwind-merge` or `clsx`, if the peer reappears, or if the growth exceeds 2 KB.

  Not done: the native `<dialog>` helper (`useModalDialog`, 6 components) is NOT migrated to metacore-ui Dialog/Sheet; it stays as a tracked pending item (see the PR).

- 251b14e: Add shared storefront pieces, all additive: `useHydrated`; `AnnouncementBar` (`/ui`: rotates, pauses on hover AND focus independently, follows reduced motion live, and with `listFrom` shows every message as a list from a breakpoint); `Money` gains `freeLabel`, `homeCurrency` and `currencyDisplay` `auto | international` (the international symbol such as `MX$`; without them it renders exactly as before) backed by the new `formatMoneyDisplay`; and `PendingPaymentView` with `pendingPaymentStatus`, `pendingPaymentViewMessages` and the `PendingCheckoutPayment` type (`/payments`), built on `usePendingPaymentWatch` and `PaymentChallenge`, with per-status titles, `renderAmount` / `moneyFormat`, the charge note and every text overridable through `messages`.

### Patch Changes

- Updated dependencies [47534a3]
- Updated dependencies [c6b8b44]
- Updated dependencies [537be84]
  - @asteby/storefront@0.56.0

## 0.79.1

### Patch Changes

- 076d551: Show estimated line totals and subtotal while cart additions are pending, using the unit quotes provided by the storefront. Keep pending rows at full contrast and reconcile the estimate with the confirmed cart.

## 0.79.0

### Minor Changes

- fb26e74: Expose server-quoted public catalog discounts on variants and render the original price, applied price and savings with a shared component.

### Patch Changes

- fb26e74: Display the effective savings percentage for an applied automatic line discount alongside the original price and monetary savings.
- Updated dependencies [fb26e74]
  - @asteby/storefront@0.55.0

## 0.78.0

### Minor Changes

- 8feefca: Show the original and discounted line prices and the automatic discount in the cart drawer and checkout summary, using the quoted amounts from Storefront.

### Patch Changes

- Updated dependencies [8feefca]
  - @asteby/storefront@0.54.0

## 0.77.0

### Minor Changes

- ca6fbdd: Aviso de envío de la ficha de producto para preventa y venta bajo pedido. `@asteby/storefront`: `availabilityShipNotice(availability, locale, { messages, formatDate })` (pura) devuelve `{ status, date, headline, note }` con «Este producto se enviará el: {fecha}» (solo si el servidor mandó la fecha: `preorder_release_at` en preventa, `restock_eta` en bajo pedido) y la nota fija («En la compra de productos en preventa, el pedido se enviará completo hasta la fecha de disponibilidad»); cualquier otro estado da `null`. `formatDate` deja a la tienda usar su estilo de fecha. Textos nuevos es/en: `notice.ships_on`, `notice.preorder_note`, `notice.backorder_note`. `@asteby/storefront-react`: `<AvailabilityShipNotice />` (sin DOM si no hay nada que decir; se viste con `[data-sf-ship-notice]`, `[data-sf-ship-notice-title]` y `[data-sf-ship-notice-note]`).

### Patch Changes

- Updated dependencies [ca6fbdd]
  - @asteby/storefront@0.53.0

## 0.76.0

### Minor Changes

- 9b1f096: Muestras de sabores y colores como datos de OPS (contrato 1.36.0). `@asteby/storefront`: `Shop.swatches?: ShopSwatch[]` (`name`, `aliases`, `colors`, `emoji`); ausente en servidores anteriores. `@asteby/storefront-react/ui`: `swatchCatalogDictionaries(shop.swatches)` convierte el catálogo en los diccionarios de `createSwatchResolver` (una entrada por nombre y alias, normalizados), así una tienda ya no escribe su vocabulario de sabores en el código: `createSwatchResolver({ colors: [...defaultColors, ...colors], emojis, prefer: 'both' })`. El atributo `colores` del producto sigue mandando sobre el catálogo. Las frases del motor ahora se escapan antes de armar la expresión regular (llegan de datos de la organización; un nombre con `(`, `[` o `.*` ya no rompe ni se interpreta).

### Patch Changes

- Updated dependencies [9b1f096]
  - @asteby/storefront@0.52.0

## 0.75.0

### Minor Changes

- 440070a: `@asteby/storefront-react/hero`: fórmula de banners editable desde OPS. Nuevo `Banner` (imagen de escritorio y móvil, punto focal como `object-position`, mensaje con velo) y fragmentos de esquema reutilizables por cualquier sección (`bannerFields`, `bannerFocusField`, `bannerLayoutFields`, `bannerImageStyle`): `focus`, `text_position` (izquierda/centro/derecha), `text_vertical` (arriba/medio/abajo), `text_size` (pequeño/mediano/grande) y `scrim` (sin/suave/medio/fuerte). El carrusel (`BannerCarousel`, `bannerCarouselSection`) usa el mismo `Banner` y suma esos campos. Aditivo y retrocompatible: sin los campos nuevos el aspecto es el de siempre. `hero.css` trae las reglas (variables `--sf-hero-scrim-color` y `--sf-hero-scrim`).

## 0.74.0

### Minor Changes

- 1b1a39b: Carrusel de portada para cualquier tienda: nuevo subpath `@asteby/storefront-react/hero` (+ `hero.css`). `HeroSlider` es una pista con scroll-snap que funciona sin JavaScript y suma flechas, puntos, pausa, teclado ←/→ y avance automático que respeta `prefers-reduced-motion`, hover/foco y pestaña oculta (WCAG 2.2.2). `BannerCarousel` pinta diapositivas `{ image, image_mobile, alt, url, eyebrow, title, text, cta_label }` con el mensaje como HTML real (traducible por idioma y mercado, no dentro de la imagen), la primera imagen como LCP, tamaños fijos y un solo `<h1>`; una diapositiva sin mensaje es toda un enlace. `bannerCarouselSection()` y `bannerCarouselSchema` registran la sección `banner_carousel` con el contrato del addon `storefront_content` (`slides` + `synced_slides`). Sin acoplarse a la tienda ni al router: enlaces por `renderLink`/`resolveHref`, textos es/en por `locale` y `messages`, estilo por `classNames` y variables `--sf-hero-*`. Aditivo.

## 0.73.1

### Patch Changes

- Updated dependencies [00b4539]
  - @asteby/storefront@0.51.0

## 0.73.0

### Minor Changes

- 0f8f818: El formulario de tarjeta de Stripe puede abrirse con el país del mercado: nueva opción `country` (ISO 3166-1 de 2 letras) en `useEmbeddedPayment`/`PaymentBrick` (y `brickProps` de `PaymentMethodSection`) que llega al adaptador como `defaultValues.billingDetails.address.country` del Payment Element. Sin ella Stripe deduce el país de la IP del comprador y una tienda de EE. UU. mostraba «Mexico» preseleccionado. Es solo el valor inicial (el comprador puede cambiarlo) y un país mal formado se ignora para no tirar el formulario. Pruebas y README actualizados.

## 0.72.0

### Minor Changes

- 7695cb4: El pago muestra el MOTIVO del error, en cualquier tienda. Antes, cualquier fallo del cobro que el navegador no reconocía salía como el mensaje genérico de tarjeta («No pudimos procesar tu pago… revisa los datos de tu tarjeta») y vaciaba el formulario: un teléfono mal escrito parecía un problema de la tarjeta, y solo se descubría leyendo los logs del servidor. El servidor ya clasificaba el error y mandaba `kind`, `field` y `message`, pero el navegador los tiraba.

  - `paymentErrorView` respeta el `kind` y el `message` que manda la tienda: nuevos `validation` (con su `field`), `provider_declined` y `merchant_config`; antes todos caían en `generic`. `PaymentErrorView.field` dice qué campo del pedido se rechazó. Nuevos textos es/en `error.validation`, `error.provider_declined`, `error.merchant_config`.
  - `PaymentHttpError` conserva `field` (`createFetchTransport` y el transporte resiliente).
  - `payErrorResponse`: un `validation` con campo conocido (teléfono, correo, código postal, nombre, dirección, ciudad, estado) sale con el texto que dice cómo corregirlo, en el idioma de la tienda, en vez del texto técnico de OPS; un campo desconocido conserva el de OPS y `ownMessage` sigue ganando. Nuevo `validationFieldMessage()`.
  - `useEmbeddedPayment`: ante un `validation` NO se vuelve a montar el formulario de la tarjeta (no se cobró nada y la tarjeta no se usó: el comprador corrige el campo y paga con lo que ya escribió). `error.field` queda disponible para marcarlo.
  - Cambio de comportamiento: un 400/422 `validation` ya no es `generic` (había una prueba que lo fijaba así).

### Patch Changes

- 4c3897c: El Payment Element de Stripe se crea con métodos dinámicos: ya no manda `paymentMethodTypes: ['card']`. Stripe dejó de aceptar `payment_method_types` en el PaymentIntent («The `payment_method_types` parameter is no longer supported. Payment methods are now managed from your Dashboard settings», HTTP 400) y todo pago con tarjeta fallaba en el servidor; el addon `stripe` ahora crea el cobro con `automatic_payment_methods` y el formulario debe crearse sin tipos explícitos para que ambos lados coincidan (Stripe no confirma un token de un tipo en un cobro del otro). Actualizar junto con `@asteby/addon-stripe`. README y prueba actualizados.
- Updated dependencies [7695cb4]
  - @asteby/storefront@0.50.0

## 0.71.2

### Patch Changes

- 4530393: El Device ID de Mercado Pago ya se envía: el que genera MercadoPago.js v2 mide ~231 caracteres y `deviceSessionId()` lo descartaba por pasar de 200 (`DEVICE_SESSION_ID_MAX` ahora 512), así que el pago salía sin `X-meli-session-id`. Además `collect()` espera hasta `deviceWaitMs` (2.5 s por defecto) a que `window.MP_DEVICE_SESSION_ID` exista —MP lo crea 0.5-2 s después de `new MercadoPago()`— y, si nunca aparece, lo omite sin fallar el pago.

## 0.71.1

### Patch Changes

- 9de0960: fix(promos): los hitos de la barra de descuento que quedan a menos de 22 puntos porcentuales ya no se encimen. `PromoProgressBar` calcula (`crowdedAnchors`) y marca `data-crowded="end"` en el hito anterior (su etiqueta termina en su marcador) y `data-crowded="start"` en el siguiente (empieza en el suyo); el que ya está anclado al borde derecho conserva su ancla. Etiquetas sin salto de línea, a11y intacta y sin desbordar a 320–420 px. Exporta `crowdedAnchors` y `CROWDED_GAP`.

## 0.71.0

### Minor Changes

- 3f31ee1: Textos de la barra de descuento por monto y envío sin ambigüedad: «Te faltan $274.11 para obtener 10 % de descuento» (antes «Añade $274.11 para subir a 10 %», que no decía si era el descuento o el envío lo que subía). Con un escalón ya aplicado: «Te faltan $400 para pasar de 5 % a 10 % de descuento». Las plantillas `discount.next` y `discount.next_upgrade` reciben `{reward}` y `{current}`.

  `OrderSummary` muestra una sola línea «Descuento» con el total del servidor (ahí suman la promoción por monto, los cupones, etc.) en lugar de una línea por descuento con su nombre interno («Descuento por monto (tienda)»).

  Bloque único de descuentos: `DiscountPanel` (`@asteby/storefront-react/promotions`) compone las barras de descuento por monto y envío gratis (`CartProgressBars`) con el campo de cupón (`CheckoutDiscountCode`/`DiscountCodeForm`) y se monta igual, solo con props, en el resumen del pago (`layout="aside"`), la página del carrito (`"cart"`) y el mini-carrito (`"drawer"`: barras compactas y cupón plegado). Todo sale de `Cart.promotions` y `Cart.discount_codes`; sin lógica de descuento en la tienda.

  `OrderTotals` (`@asteby/storefront-react/checkout`): subtotal, una línea «Descuento» con el total, desglose por origen cuando suman 2 o más («Promoción por monto», «Cupón CÓDIGO»; nunca el nombre interno), envío, impuestos y total. `OrderSummary` lo usa y la página del carrito de la tienda puede montarlo igual. Mensajes nuevos `discountAutomatic` y `discountCode`.

  Estilos: `checkout.css` da jerarquía al resumen (total grande, descuento en el color de éxito, nota de impuestos); `promos.css` trae el estilo del cupón (campo y botón en una fila) y del panel, antes copiado en la `app.css` de cada tienda. `display` de las barras y del panel va en `@layer components` para que utilidades de la tienda (`hidden`, `lg:hidden`) puedan ocultarlos.

### Patch Changes

- Updated dependencies [3f31ee1]
  - @asteby/storefront@0.49.0

## 0.70.0

### Minor Changes

- a166f35: New default stylesheet `@asteby/storefront-react/promos.css` for the tiered-discount and free-shipping bars (`CartProgressBars` / `PromoProgressBar`): a card per bar with an icon (price tag / truck / seal), the remaining amount highlighted, a rounded animated track, tier milestones on the track with their `5 %` label and `$500` threshold (check when reached, edge-anchored so they never overflow) and calm `next|upgrade|max|suppressed` / `progress|reached|always` states. It only uses the store's tokens (`--card`, `--border`, `--foreground`, `--muted-foreground`, `--primary`, `--success`, `--radius`; override with `--sf-promo-accent` / `--sf-promo-success`), so dark mode follows the theme. `PromoProgressBar` gains inline decorative icons, an `aria-hidden` dot per milestone, `data-edge` on milestones and a `remainingText` prop (the amount is wrapped in `<strong data-sf-promo-amount>`); the existing data attributes and ARIA are unchanged. `promoProgressView` adds `remainingText` to both bars.

### Patch Changes

- Updated dependencies [a166f35]
  - @asteby/storefront@0.48.0

## 0.69.0

### Minor Changes

- bfa39fc: `CheckoutDiscountCode` (`@asteby/storefront-react/promotions`): el cupón de la pantalla de pago como pieza estándar. Mismo formulario y misma acción `discount` que el carrito, en dos presentaciones: `collapsible` (default, «¿Tienes un cupón?» plegado —abre solo si hay cupón o error—, para teléfono) y `open` (campo visible, para la columna del resumen en escritorio). La tienda solo decide dónde ponerlo y viste las clases. Texto nuevo `code.toggle` (es/en) en el catálogo de promociones.

### Patch Changes

- Updated dependencies [bfa39fc]
  - @asteby/storefront@0.47.0

## 0.68.1

### Patch Changes

- Updated dependencies [c1384b1]
  - @asteby/storefront@0.46.0

## 0.68.0

### Minor Changes

- ee479e6: `@asteby/storefront-react/fitment`: two additions so a store configures its fitment in one place (no behavior change by default):

  - `FitmentConfig.tableMakeAliases` — make abbreviations that appear only in the free-text compatibility TABLE (`{ vw: 'volkswagen', chevy: 'chevrolet' }`). They are added to `makeAliases` only when a table row is matched (`rowIsVehicle`, `fitFromTable`, `rowsNamingVehicle`, `fitStatus`'s table path) and never become fit-tag variants, so they cost no slot of `tags_any` and never make a part fit by themselves.
  - `makeOptions(catalog, { sort: 'label', locale })` — alphabetical make list for a selector (`sort: 'catalog'`, the default, keeps the catalog's priority order). New exported type `MakeOptionsConfig`.

## 0.67.0

### Minor Changes

- ca10995: SEO and merchant primitives every storefront can use (extracted from the ProtekAuto store):

  - `@asteby/storefront` — `gtmIds`, `gtmScript`, `gtmNoscriptSrc`: Google Tag Manager containers from configuration (`GTM-XXXXXXX`, validated), with the official loader (a bare `gtm.js` script never starts the container).
  - `@asteby/storefront` — `ga4DataLayerPushes(event)`: the same GA4 ecommerce events as Tag Manager `dataLayer` pushes (clears `ecommerce` first), so a store that loads GTM sends events there instead of `gtag` and a visit is never counted twice.
  - `@asteby/storefront-react` — `listingSeo(url, canonicalBase, { cursorParam })`: paging alone is crawlable with its own canonical; any other query parameter is `filtered` (noindex). Do not block the cursor in robots.txt.
  - `@asteby/storefront-react/fitment` — per-vehicle pages (`/vehicles/:make/:model/:year`): `findMake`, `findModel`, `listedMakes`, `modelYears`, `enginesForYear`, `parseYear`, `yearTags`, `chunkTags`, `yearRange`, `yearRuns`, `vehicleSitemapPaths`, `fitGroupsFromTags`, `fitLinksFromTags` (product → vehicle pages, minimal serializable shape) and `loadYearProducts`. They honour `FitmentConfig` (tag prefix, make aliases) and never decide fitment themselves. `engineCovers` and `modelCovers` are now exported.

### Patch Changes

- Updated dependencies [ca10995]
  - @asteby/storefront@0.45.0

## 0.66.0

### Minor Changes

- 6cef3bc: Mini-carrito: el «+» ya no pide más de lo que OPS dice que hay (`quantity_available` de la línea). No manda nada, deja la cantidad como está y avisa («Solo hay N disponibles de X», `labels.limit`; «se agotó» con 0) en vez de mostrar una cantidad que OPS rechazaría; bajar siempre se permite. `onQuantityLimit({ line, max })` sustituye el aviso por el de la tienda. Antes cada tienda tenía que validarlo a mano en su fetcher (lo hacía solo `store-protekauto`): ahora es una sola implementación del SDK. Nuevos `stockCap(line)` y `cartOptimistic.warn(text, title)`. Solo aplica con `useLineForm().submit`.

## 0.65.0

### Minor Changes

- c3b9fda: Mini-carrito (`CartDrawer`): al sumar o restar, la cantidad, el precio de la línea y el subtotal se mueven al instante y los clics seguidos se agrupan en UNA petición con la cantidad final (por omisión 250 ms; `quantityDebounceMs`, 0 = una por clic). Antes solo la cantidad era optimista: el precio, el subtotal y las barras esperaban a OPS y cada clic mandaba su propia petición. Se activa con el nuevo `useLineForm().submit` (`fetcher.submit`); sin él queda el formulario nativo (funciona sin JavaScript) como hasta ahora. El cálculo solo escala por la cantidad lo que OPS ya mandó (precio de línea y subtotal, detectando si el subtotal viene antes o después del descuento de línea): los descuentos, el envío y el total siguen saliendo solo de OPS, que reemplaza el estimado al responder. Nuevos `data-sf-optimistic` (precio y subtotal estimados) y `data-sf-cart-syncing` (cajón con un cambio en vuelo) para que las tiendas atenúen lo que depende de OPS (barras de descuento).
- c3b9fda: Nuevo `@asteby/storefront-react/revalidate` (`createStoreRevalidation`): una sola política de `shouldRevalidate` para todas las tiendas. `skipOnCartAction` (rutas de catálogo y contenido) no vuelve a pedir a OPS lo que una acción del carrito o del boletín no pudo cambiar: antes cada «+/−» del mini-carrito repetía el loader de la ficha del producto (recomendaciones, reseñas, ~1 s). `skipOnSearchOnlyChange` (root) no revalida tienda, tema, menús ni carrito al filtrar, ordenar o paginar. Sustituye la copia que tenía `store-protekauto` y la que faltaba en las demás; cada tienda solo declara cuáles de sus acciones son del carrito.

## 0.64.0

### Minor Changes

- a333e29: `DiscountCodeForm` acepta `promotions` y no se pinta cuando la promoción vigente bloquea cupones (`blocks_codes`); el motivo `promo_blocks_codes` ya tiene mensaje ES/EN en `@asteby/storefront`. Las tiendas solo pasan `cart.promotions`.

### Patch Changes

- Updated dependencies [a333e29]
  - @asteby/storefront@0.44.0

## 0.63.0

### Minor Changes

- 4c3c390: Pago robusto: el pago nunca queda en «Procesando…» sin fin. / Payment never ends in an endless "Processing…".

  es: máquina de estados del pago con tiempo límite del reto bancario (`challengeTimeoutMs`, 3 min por omisión) y sondeo con retroceso; ayuda visible tras 20 s («¿Algo salió mal?») con Reintentar verificación, Verificar estado ahora y Cancelar y elegir otro método; al cerrar el modal se explica qué pasó; cuenta regresiva de `checkout.pay_blocked_until` («para evitar cobros dobles») y «Intentar de nuevo» al terminar; el botón de la tienda deja de decir «Procesando…» fuera de una petición real; modal más alto para el banco. Nuevos mensajes es/en y eventos `status`, `pay_blocked`, `challenge_timeout`; nuevos `verifyNow()`, `startOver()`, `blockedUntil` en `useEmbeddedPayment` y `onChooseOtherMethod` en `PaymentBrick`. Sin cambios de contrato con el servidor.

  en: payment state machine with a bank-challenge time limit (`challengeTimeoutMs`, 3 min default) and backoff polling; visible help after 20 s ("Something went wrong?") with Retry verification, Check status now and Cancel and choose another method; closing the modal explains what happened; countdown from `checkout.pay_blocked_until` ("to avoid double charges") and "Try again" when it ends; the shop button no longer says "Processing…" outside a real request; taller bank modal. New es/en messages and events `status`, `pay_blocked`, `challenge_timeout`; new `verifyNow()`, `startOver()`, `blockedUntil` on `useEmbeddedPayment` and `onChooseOtherMethod` on `PaymentBrick`. No server contract changes.

### Patch Changes

- Updated dependencies [4c3c390]
  - @asteby/storefront@0.43.0

## 0.62.3

### Patch Changes

- Updated dependencies [5739ea0]
- Updated dependencies [8bef179]
  - @asteby/storefront@0.42.0

## 0.62.2

### Patch Changes

- 4adca2c: `VehicleCombobox`: on desktop the list now uses fixed positioning next to the field, so an `overflow` container such as the header dropdown no longer clips it. It opens upward when there is no room below and corrects its offset when an ancestor has a `transform`.

## 0.62.1

### Patch Changes

- 4be30d4: `VehicleCombobox`: fast type-ahead now keeps every key. The search box takes focus in the same commit, and any key that still lands on the field is added to the search.

## 0.62.0

### Minor Changes

- 984f0c5: `fitment`: `VehicleCombobox`, an accessible combobox for the vehicle selector (make/model/year). Shows logos in options and in the field, puts a popular-makes grid on top, supports search with type-ahead and full keyboard control, and opens as a bottom sheet on mobile. Progressive enhancement: renders a native `<select>` on the server and without JavaScript.

## 0.61.1

### Patch Changes

- 4141202: Mock sin red: `MOCK_IMAGE_URL` genera un SVG `data:` a partir de la semilla (mismo color para la misma semilla, tamaño intrínseco pedido) en vez de usar picsum.photos; una caída de ese servicio dejaba todas las páginas del mock sin evento `load` y rompía los e2e de las tiendas. `defaultImageLoader` deja intactas las URL `data:` y `blob:` (un `?width=` corrompía los bytes en línea).
- Updated dependencies [4141202]
  - @asteby/storefront@0.41.1

## 0.61.0

### Minor Changes

- 67eff1d: `fitment`: `VehicleMakeLogo` and logo helpers for vehicle makes (`resolveVehicleMake`, `vehicleMakeLogoSrc`, `vehicleMakeInitials`, alias map). Ships 59 normalized logos in `vehicle-makes/` plus the `asteby-vehicle-makes` bin, which copies them to the store's public folder.

## 0.60.0

### Minor Changes

- 71bd819: Cupones en la tienda, estándar para todas: `@asteby/storefront` añade `discountCodeFeedback`, `discountCodeMessage`, `normalizeDiscountCode`, `DISCOUNT_CODE_REASONS`/`DISCOUNT_CODE_PATTERN` y los textos `code.*` (es/en) en `promotionMessages`, con un mensaje claro por cada motivo de OPS (vencido, agotado, compra mínima, no combinable…). `@asteby/storefront-react/promotions` añade `<DiscountCodeForm>`: campo accesible para carrito o checkout que publica el código (funciona sin JavaScript; acepta el `Form` de React Router), anuncia el cupón aplicado con «Quitar» y muestra el motivo del rechazo que decide OPS. El cálculo sigue en el servidor.

### Patch Changes

- Updated dependencies [71bd819]
  - @asteby/storefront@0.41.0

## 0.59.0

### Minor Changes

- 48a6730: WhatsApp compartido (`@asteby/storefront-react/contact`): `WhatsAppLink` (enlace en línea con las mismas reglas que la burbuja), textos precargados por contexto (`context`: producto con SKU y URL, carrito, pedido; `whatsappText`), menú para elegir sucursal cuando hay varios números (`contacts`, un `<details>` que funciona sin JavaScript), `whatsappContextFrom` (contexto desde los datos del router) y `onOpen` para analítica. Sin cambios para quien ya usa `WhatsAppBubble`.

## 0.58.0

### Minor Changes

- 0b61717: Devoluciones en la cuenta del comprador: `ReturnRequestForm` (`@asteby/storefront-react/account`), un `<form method="post">` sin estilos propios (`classNames`, `data-sf-return-*`) que funciona sin JavaScript, con casilla y cantidad por línea devolvible, motivo, «Notas» (500 caracteres, contador opcional) y errores por campo; y `createReturnRequestAction({ storefront, readCustomerToken })` (`@asteby/storefront-react/account/server`), que valida contra el pedido (al menos una línea, cantidad entera 1..máx, motivo permitido, notas ≤ 500), llama `customer.requestReturn` con `Idempotency-Key` estable y devuelve `ReturnRequestActionData` con códigos tipados. Aditivo: nada existente cambia.

### Patch Changes

- Updated dependencies [0b61717]
- Updated dependencies [cf1eb59]
  - @asteby/storefront@0.40.0

## 0.57.0

### Minor Changes

- fb5af45: Nuevo subpath `@asteby/storefront-react/reviews` (+ `reviews.css`): `ProductReviews` (resumen con distribución por estrellas, listado con «Más reseñas», filtro y orden, botón «Escribir una reseña» con formulario accesible solo para compradores verificados y mensajes para los demás, estados de éxito, error y límite), `ReviewsPolicy` («Cómo funcionan nuestras reseñas»), `reviewsApiFromClient`, `reviewsJsonLdInput` (JSON-LD solo con lo visible) y `ReviewStars`/`StarInput`. es/en, claro/oscuro, móvil. Aditivo: nada existente cambia.

### Patch Changes

- Updated dependencies [fb5af45]
  - @asteby/storefront@0.39.0

## 0.56.1

### Patch Changes

- 953fcbb: `validateJsonLd`: una Organization anidada (vendedor, editorial) solo exige `name`; el `url` ya no se marca como faltante.

## 0.56.0

### Minor Changes

- 1bb0c18: SEO kit compartido (de God's y Protek): sitemaps con hreflang e imágenes, dominio canónico único, política de rastreadores configurable (buscadores, buscadores de IA y entrenamiento; `robotsTxt({ policy })`), `llms.txt`/`llms-full.txt`, IndexNow, eventos de comercio de GA4 con mercado y detección de referidos de asistentes de IA. En `storefront-react`: `websiteJsonLd`, `articleJsonLd`, `webPageJsonLd`, `productReviewsJsonLd` (solo reseñas reales) y `validateJsonLd`. `robotsTxt` ahora nombra también PerplexityBot, Claude-SearchBot, DuckAssistBot, Applebot, Perplexity-User y Claude-User como permitidos; el resto del comportamiento no cambia.

### Patch Changes

- Updated dependencies [1bb0c18]
  - @asteby/storefront@0.38.0

## 0.55.2

### Patch Changes

- 506892d: Checkout con Stripe: el primer clic en PAGAR tras cambiar el total (p. ej. al elegir tarifa de envio) ya no se queda mudo. `elements.update` se espera antes de leer el formulario y, si `elements.submit()` o `createConfirmationToken` fallan por una condicion transitoria (Stripe aun sincronizando, no un error de campos), se relee UNA vez; los errores de campos o de tarjeta se muestran de inmediato sin releer. Ademas, un clic que no encuentra formulario utilizable (`idle`, o `ready` antes de que el formulario este entregado) espera brevemente al formulario o muestra un error visible en lugar de no hacer nada.

## 0.55.1

### Patch Changes

- 485fca0: Checkout: el primer clic en PAGAR ya no se pierde cuando el formulario del proveedor se reconstruye justo debajo del clic (un `elements.update` que Stripe no aplica en sitio, o un cambio de cliente de pago). Antes el clic pasaba a `processing`, veia su formulario retirado y terminaba en `idle` sin enviar nada ni mostrar mensaje; el boton quedaba muerto hasta el segundo clic. Ahora, si todavia no habia salido nada al servidor, el clic espera al formulario nuevo y se ejecuta sobre el (un solo cobro, un solo token).

## 0.55.0

### Minor Changes

- 42b6c2b: useEmbeddedPayment: un clic en PAGAR mientras el formulario se prepara (carga del SDK o remontaje tras cambiar entrega o total) ya no se pierde en silencio: se guarda y el cobro sale solo cuando el formulario está listo, una sola vez; si el formulario no llega a estar disponible se descarta sin tocar al servidor. El estado expone `preparing` para mostrar "preparando" en el botón. Además, si la respuesta del cobro tarda más de `slowSubmitMs` (12 s) y el transporte tiene `refresh`, el hook consulta al servidor cada `slowSubmitPollMs` (3 s) y termina con el resultado en cuanto el servidor reporta el pago resuelto, en lugar de dejar al comprador en "confirmando" mientras la petición lenta termina.
- 0a742ba: Modal de la verificación del banco (3DS): el botón de salida ya no se recorta en pantallas bajas (el iframe cede alto y la salida siempre se ve), aparece a los 20 s por defecto en lugar de 120 s (cerrar nunca cancela ni repite el pago; el hook sigue verificando con el banco, así que una página 5xx del banco no atrapa al comprador) y su texto es accionable: "¿La página del banco muestra un error o tarda demasiado? Puedes cerrarla… nunca se cobra dos veces." (es/en). El alto mínimo del iframe pasó del estilo en línea (420 px) al CSS (`min(26rem, 45dvh)`).
- 4421f27: Adaptador de Stripe: ninguna billetera se ofrece por defecto, Link incluido. El bloque "Save my information for faster checkout" de Link pide un teléfono y bloquea el pago cuando se deja marcado. Se enciende con la opción del adaptador `wallets: { link: 'auto' }` o, por mercado, con `link: true` en la opción `card` de `PaymentClient.options` (el servidor puede apagarlo con `link: false`). Un Stripe.js que no conozca la llave de Link no tumba el formulario: se reintenta con las llaves de siempre. Nuevos exports: `stripeWallets`, tipo `StripeWallets`.

### Patch Changes

- Updated dependencies [0a742ba]
  - @asteby/storefront@0.37.1

## 0.54.0

### Minor Changes

- 8117eb9: Fitment y accesibilidad (útil para cualquier tienda de piezas):

  - `loadCompatibleListing(client, params, vehicle, config?)` (`@asteby/storefront-react/fitment`): listado «solo lo que le queda» con `tags_any` (Storefront API 1.9), filtro duro en el backend, así que búsqueda, filtros, conteos de facetas, total y paginación salen con el vehículo aplicado. Cuando nada le queda en la primera página, `catalogTotal` dice cuántas hay sin el vehículo con la misma búsqueda (una consulta de 1 producto; si falla, `null`). `filteredOnClient` avisa si el backend ignoró `tags_any` (y entonces no se devuelve su `total_count`). El `tags_any` propio de `params` se sustituye por el del vehículo (el backend los suma con OR); la consulta de `catalogTotal` lo conserva.
  - `FitmentConfig.makeAliases?` (opcional, sin distinguir mayúsculas; p. ej. `{ gm: 'chevrolet', vw: 'volkswagen' }`): `fitStatus` acepta la etiqueta con cualquier nombre equivalente de la marca y `fitFilterTags` los incluye (máx. 5 etiquetas con la universal). Nuevos `makeVariants` (sin repetidos) y `fitKeyVariants`. Sin alias, igual que antes.
  - **Cambio de comportamiento** de `fitStatus` y `withFit`: si la pieza no tiene etiquetas `fit:*` y se pasa un `Vehicle` completo (con los tipos correctos), antes daban `unknown` y ahora leen la tabla de compatibilidad (`compatAttribute`) de forma conservadora (`fitFromTable`):
    - `fits` solo con una fila de su marca o alias, modelo exacto, años AAAA o AAAA-AAAA que lo cubren, motor confirmado y sin nota. El motor se compara entero por alternativa: «1.5 L4» y «1.5L» son un 1.5; «1.5 TURBO» o «1.9 TDI» no se confirman para un motor sin calificar.
    - `no` si la tabla no nombra su marca, o si todas las filas de su modelo son claramente de otros años u otro motor.
    - `unknown` en todo lo demás: años en otra forma, motor con calificadores, una nota que pone una condición o su marca con otro modelo escrito distinto.

    Nuevos `fitFromTable`, `rowIsVehicle`, `rowsNamingVehicle` y `parseRowYears`. Con solo la clave (`{ key }`) o sin tabla, el resultado sigue siendo `unknown`, y las etiquetas siempre mandan.

  - `BrandMark` con logo y `title`: el nombre comercial va en el `alt` de la imagen (antes iba en un `role="img"` envolvente con la imagen `alt=""`). El lector de pantalla lo anuncia una sola vez, como antes, y las auditorías automáticas dejan de contar esos logos como «imágenes sin texto alternativo». El modo decorativo (sin `title`) no cambia.

### Patch Changes

- 1554bc5: El formulario de tarjeta embebido ya no muestra «No pudimos cargar el formulario de tarjeta» en el primer montaje en frío: si el primer montaje del proveedor agota `sdkTimeoutMs` (o falla sin ser crítico), el hook lo remonta UNA vez en silencio (el segundo, con script y assets en caché, queda listo en un segundo) y el comprador sigue viendo «cargando». Nunca sobre un reto pendiente ni ante un `form_error` crítico; montar no cobra nada. Opción nueva `mountRetries` (por omisión 1; 0 = mostrar el aviso de inmediato). El presupuesto se renueva cada vez que el formulario queda listo.

## 0.53.0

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

### Patch Changes

- 38fb796: Checkout: tras una recotización de envío con la misma tarifa (mismo `rate.id`, p. ej. tarifa fija) el formulario ya no se queda en «Las tarifas de envío se actualizaron» / «Actualizando el total…» hasta que el comprador reescribe el código postal.

  - `PaymentMethodSection`: nueva prop `syncVersion`. Un `syncDelivery` que terminó en `'requote'` se vuelve a ejecutar cuando `syncVersion` cambia, aunque `delivery` siga igual (antes el efecto solo dependía de `[wantSync, delivery]`, así que con el mismo id nadie reintentaba).
  - `useAutoQuote` / `useLiveDelivery`: nuevo `quoteVersion` (cuenta las cotizaciones exitosas). Pásalo a `PaymentMethodSection syncVersion={live.quoteVersion}`.
  - Prueba de guardia: cargar con dirección guardada cotiza sola al montar (con o sin tarifas en la página, con o sin consulta de CP).

  Requiere revisión adversarial (decide cuándo se guarda la entrega y se relee el total).

  Con `syncVersion`, una entrega rechazada con `'requote'` no se reenvía al instante con la misma cotización (antes salía un segundo PUT en cuanto cambiaba la dependencia y una tienda que cuenta rechazos lo tomaba como fallo real); se reenvía una sola vez cuando llega una cotización más nueva. Una cotización nueva que conserva el id (cambió el CP) guarda la entrega una vez más para releer el total. Sin la prop se conserva el comportamiento anterior.

  Cada par (entrega, versión de cotización) se guarda una sola vez sea cual sea la respuesta (ok, fallo o `'requote'`): un fallo tras una cotización nueva ya no provoca un tercer guardado, y mientras se vuelve a guardar por una cotización más nueva el total se muestra como «Actualizando el total…» y no se puede pagar. Un fallo simple se reintenta además cuando `wantSync` vuelve a activarse. Sin tope si el servidor contesta `'requote'` a cada cotización nueva (un guardado por cotización, nunca un bucle); en recolección, el primer guardado puede salir antes de la primera cotización y uno más cuando llega.

- Updated dependencies [d5d7e75]
  - @asteby/storefront@0.37.0

## 0.52.0

### Minor Changes

- 9925a86: Checkout en el navegador: sin «¡Gracias!» con pago sin aprobar, aviso de rechazo que no se queda en el nuevo intento y «sin existencias» claro.

  - `@asteby/storefront-react/payments` · `PaymentMethodSection`: un resultado `in_review` (pago pendiente / 3DS sin resolver) **nunca** llama a `onDone`. Con `onPending` va ahí (igual que antes); **sin `onPending`** la sección se queda en la página con el estado del formulario «Tu pago está en revisión… No vuelvas a pagar» y sigue leyendo el pago por `statusUrl`: si se aprueba, entonces `onDone(approved)`. Antes, sin `onPending`, `in_review` iba a `onDone` y la tienda mostraba «¡Gracias por tu compra!» sin pago aprobado. Mientras tanto el botón dice «Pago en revisión» (deshabilitado, sin «Procesando…» eterno y sin segundo cobro); si el sondeo se acaba sin respuesta (`pollTimeoutMs`, evento `verify_timeout`) o no hay `statusUrl`, aparece «Todavía no tenemos la respuesta de tu banco… No vuelvas a pagar» con «Verificar mi pago» (relee el estado con el mismo intento; sin `statusUrl`, recarga la página). La salida se muestra fuera del bloque de tarjeta (visible con cualquier opción elegida), y si el comprador cambia de opción mientras se sondea (el formulario de tarjeta y su sondeo salen de la página) pasa directo a esa salida. Intencional: mientras el pago está en revisión el botón queda bloqueado en TODAS las opciones (tampoco se genera ficha de efectivo), para no abrir un segundo pago. Textos nuevos `inReview`, `reviewStalled`, `checkAgain`. `useEmbeddedPayment`: `recheck()` también reabre el sondeo de un `in_review`, y el cierre de ese sondeo sin respuesta pone `verifyTimedOut` y emite `verify_timeout`. Elegido por ser lo menos rompedor: no cambia la firma de `onDone` y una tienda que ignora el resultado ya no puede declarar éxito falso. Tiendas que dependían de `onDone` con `in_review` deben pasar `onPending` (ver README, «Pago por confirmar»).
  - `usePaymentRecovery`: `retry()` no abre llave nueva mientras el último resultado sea `in_review` o `challenge` (el pago sigue vivo en el proveedor; riesgo de doble cobro) hasta que otro resultado lo resuelva. El evento `submit` (el comprador volvió a escribir la tarjeta y pulsó Pagar sin «Reintentar pago») limpia los avisos definitivos del intento anterior (`rejected`, `provider_declined`, `other`, `form_failed`) y resetea `lastIssue`. Un resultado DESCONOCIDO (`transient`, `in_progress`, confirmando) no se olvida: `retry()` sigue sin abrir llave nueva hasta que se resuelva. Antes quedaba «El cargo no se completó / REINTENTAR PAGO» junto a «Tu banco necesita verificar el pago… PROCESANDO…».
  - `@asteby/storefront` · `paymentErrorView`: nuevo tipo `out_of_stock` para un `409 insufficient_stock` (lo manda storefront_cart al crear el checkout cuando un producto se agotó al pagar; también `out_of_stock`). Mensaje es/en claro («se agotaron mientras pagabas. No se hizo ningún cobro. Revisa tu carrito»), `canRetry: false` (antes salía «No pudimos procesar tu pago. Intenta de nuevo.» con reintento). Helper `isOutOfStockCode(code)`. `PaymentMethodSection` muestra el enlace al carrito (`rebuildHref`) con el texto nuevo `reviewCart` («Revisar mi carrito»), y `usePaymentRecovery` no pone el aviso «Reintentar pago» para ese caso. `PaymentErrorKind` gana el miembro `out_of_stock` (un `switch` exhaustivo de la tienda debe contemplarlo).

  **Al subir a esta versión** (tiendas con `PaymentMethodSection`): pasa `onPending`. God's Nutrition (hoy `onDone={(o) => o.kind === 'in_review' ? revalidate() : navigate(gracias)}`) debe mover esa rama a `onPending={() => revalidate()}`: con esta versión `onDone` ya no recibe `in_review` y su `revalidate()` no correría (se quedaría en la página con «Pago en revisión»). ProtekAuto lo hace en asteby-hq/store-protekauto#186.

### Patch Changes

- Updated dependencies [9925a86]
  - @asteby/storefront@0.36.0

## 0.51.1

### Patch Changes

- 14e3706: SEO: `productJsonLd`, `collectionJsonLd`, `organizationJsonLd`, `localBusinessJsonLd` y `og:image` de `seoMeta` resuelven las imágenes relativas de OPS (`/storage/…`, `/brand/…`) contra la URL de la página o el dominio de la tienda. Google y las redes piden URLs absolutas; antes salían relativas en el JSON-LD.
- Updated dependencies [dc92f42]
  - @asteby/storefront@0.35.1

## 0.51.0

### Minor Changes

- 9f78ce8: Interruptor de facturación por organización (contrato Storefront 1.29). `@asteby/storefront`: `invoicingDisabled(caps)` / `invoicingEnabled(caps)` son la única respuesta a «¿esta tienda habla de facturas?» (solo un `invoicing.unavailable_reason: 'disabled'` explícito la apaga; `no_provider`, `not_configured`, `no_issuer`, un `invoicing` ausente o `available: true` dejan todo como hoy); `InvoicingCapabilities.unavailable_reason` tipado; el mock gana `invoicingDisabled: true` (capabilities `disabled`, sin `fiscal_profiles`, 404 en las rutas de factura y de perfiles fiscales, pedidos en reposo). `@asteby/storefront-react`: `FiscalReason` gana `'disabled'` (`loadFiscalContext`), `InvoiceStatusCard` con `availability="disabled"` no pinta nada (ni el aviso «no habilitada»), y `loadAuthCapabilities` conserva `invoicing` solo cuando está apagada, para que la tienda lo lea de la misma llamada cacheada.

### Patch Changes

- Updated dependencies [191462c]
- Updated dependencies [9f78ce8]
  - @asteby/storefront@0.35.0

## 0.50.0

### Minor Changes

- 37bcb7e: Pago sin estado sin salida y sin éxito falso (aditivo, compatible).

  - `@asteby/storefront`: `checkouts.cancel(id, { reason })` (`POST /storefront/checkouts/:id/cancel` de storefront_cart) para cancelar un checkout cuyo pago NO está aprobado (cancelar, cambiar datos o pagar de otra forma). Tipos `CheckoutCancelReason` y `CheckoutCancelResult` (`cancel.provider_cancelled` / `cancel.orphaned`). El mock lo sirve (`409 already_paid` si ya se pagó; un reto 3DS abierto se cierra como `orphaned`). Un servidor sin la ruta (storefront_cart anterior al contrato 1.26.0) da `StorefrontError` con `code: 'cancel_unsupported'` (`isCancelUnsupported(err)`, `CANCEL_UNSUPPORTED`) para ocultar «cancelar»; un 404 de un checkout inexistente sigue siendo `not_found`. Tipos opcionales del contrato 1.26.0: `Cart.checkout` (`CartCheckoutState`: `status`, `close_reason`, `attempt` con `status` y `orphaned`).
  - `@asteby/storefront`: una compra = como máximo un cobro vigente. `carts.create({ lines, replaces_checkout_id })` (solo servidor) liga el carrito nuevo al checkout que reemplaza; mientras el intento viejo siga vivo en el proveedor, pagar responde `409 payment_in_progress` y `paymentBlockedUntil(err)` da hasta cuándo. Tipos opcionales `Cart.pay_blocked_until`, `Cart.checkout.pay_blocked_until`, `Cart.checkout.refund_status`, `attempt.live_until` y `cancel.pay_blocked_until` (storefront_cart 1.27.0), y de pagos tardíos resueltos solos (1.28.0): `refund_status` y `paid_checkout_id` en `Cart.checkout` y `CheckoutInfo`, `Cart.paid_checkout_id` (el pago del checkout reemplazado se honró: no cobres este carrito) y `CheckoutPayment.live_until`. Servidores anteriores ignoran el campo y no mandan los nuevos.
  - `@asteby/storefront-react/payments`:
    - `useEmbeddedPayment`: evento `verify_timeout`, estado `verifyTimedOut` y `recheck()` cuando la revisión en segundo plano de un resultado desconocido se acaba sin respuesta (antes quedaba «verificando» para siempre). La llave del intento no cambia y no se puede cobrar de nuevo desde el formulario.
    - `PaymentMethodSection`: prop opcional `onPending`. Con ella, `in_review` (pago SIN aprobar, p. ej. Mercado Pago en `pending_challenge`) va ahí y no a `onDone`; sin ella, todo igual que antes. Adopción recomendada en todas las tiendas (ejemplo en el README, «Pago por confirmar»): `onDone={() => navigate(gracias)}` + `onPending={() => revalidator.revalidate()}`, y en `settle` cerrar la compra solo con `approved` / `voucher`.
    - `usePendingPaymentWatch` (+ `watchesAttempt`, `pendingPhase`, `nextCheckDelay`, `firstSeenAt`, `formatCountdown`): vigilancia sin cabeza del panel «pago por confirmar»: revisión automática del estado real con espera creciente, fase `stuck` tras 2.5 min con salidas, y un botón que nunca se queda girando.
    - `purchaseResultView(receipt)`: regla común de la página de gracias: éxito SOLO con el pago aprobado y enlace al pedido SOLO cuando existe (`order.number`).

### Patch Changes

- Updated dependencies [37bcb7e]
  - @asteby/storefront@0.34.0

## 0.49.0

### Minor Changes

- 1681a04: Nuevo subpath `@asteby/storefront-react/product` (+ `product.css`): `ProductGallery`, la galería de ficha compartida por todas las tiendas. Detecta cuántas imágenes hay: 0 → `placeholder` (o una caja neutra con nombre accesible); 1 → la imagen sola, sin miniaturas ni controles; varias → carrusel con scroll-snap (se desliza con el dedo y funciona sin JavaScript), botones anterior/siguiente, contador «2 de 5» anunciado a lectores de pantalla, teclado (←/→, Inicio/Fin) y tira de miniaturas que se mantiene a la vista. La imagen de la variante elegida (`variant_id` o la URL de `variant.image`) pasa a ser la activa. Las fotos chicas (lado largo ≤ `lowResMax`, 300 px por omisión, o `low_res: true`) se muestran a tamaño real, centradas y sin estirar. Ancho y alto en todas las imágenes y caja con proporción fija (`--sf-gallery-ratio`): sin saltos de diseño. `loader` para el `srcset` y `sources` para `<picture>` (WebP/AVIF de la tienda). Helpers puros `galleryImages`, `variantImageIndex`, `isLowResImage`. Textos es/en, `classNames` y variables `--sf-gallery-*`.

  `@asteby/storefront`: el mock trae un producto con galería de 5 imágenes (`set-sartenes`, la 4.ª de 100×100) para probar el caso «varias» y el de foto chica.

### Patch Changes

- Updated dependencies [1681a04]
  - @asteby/storefront@0.33.0

## 0.48.0

### Minor Changes

- ef85c84: Rastreo público alineado con el contrato del servidor (`TrackingView` = `{ order_number, status, shipments[] }`).

  Antes `sf.tracking.lookup` solo daba `found` si la respuesta traía `events` en la raíz; el servidor (storefront_customers 0.25) responde con `shipments[]`, así que todo pedido real, incluso con correo correcto, se mostraba como «No encontramos un envío con esos datos».

  - `@asteby/storefront`: `TrackingView` cambia a `{ order_number?, status: ShipmentStatus | null, shipments: Shipment[] }`. La forma plana anterior queda como `LegacyTrackingView` (obsoleta). `tracking.lookup` da `found` cuando llega `shipments` como arreglo, aunque esté vacío (pedido confirmado sin guía); si un servidor responde con la forma plana, se pliega en un solo envío. Nuevos `normalizeTrackingView` y `visibleTrackingShipments` (nunca deja pasar un envío de prueba). El mock sirve `POST /storefront/customer/track` con la forma real (pendiente sin envíos, envío con escaneos, por guía, envío de prueba oculto, 404 uniforme).
  - `@asteby/storefront-react/tracking`: nuevo `TrackingResult` (resultado por defecto de `TrackOrderLookup`): «Pedido SO-…», un `ShipmentTracker` por envío con su línea de tiempo y mapa, y el aviso «Tu pedido está confirmado; aún no tiene guía. Te avisaremos por correo cuando salga.» cuando no hay envíos. `ShipmentTracker` acepta también el `TrackingView` completo. `resultClassNames`, textos `result.*` y `headingLevel` hasta 6.

  Migración: `TrackOrderLookup` + `resolveTrackingLookup` no requieren cambios. Si usas `renderTracker` o lees el resultado tú mismo, recorre `tracking.shipments` en vez de `tracking.events` / `tracking.carrier`. Los tipos que construían la forma plana a mano pasan a `LegacyTrackingView`. `TrackingView.order_number` es `string | null` (obligatorio, como en el contrato). Tipos que cambian: el argumento de `renderCarrierMark` / `renderMap` es ahora `Shipment | LegacyTrackingView` (un envío, no la vista entera), y `trackerProps` ya no acepta `state`, `headingLevel` ni `label` (los decide el resultado por envío). `renderTracker` recibe la vista sin envíos de prueba.

### Patch Changes

- Updated dependencies [ef85c84]
  - @asteby/storefront@0.32.0

## 0.47.0

### Minor Changes

- dafd2d9: Pago integrado con Stripe (Payment Element, flujo ConfirmationToken). En `@asteby/storefront-react/payments`: `stripeElementsAdapter` (`kind: "stripe_elements"`, incluido por defecto en `useEmbeddedPayment`/`PaymentBrick`) monta el Payment Element con el total de OPS en unidades menores (`moneyToMinorUnits`, aritmética exacta sin flotantes) y `collect()` devuelve solo `provider_data: { confirmation_token }` (nunca importes ni datos de tarjeta; nunca `confirmPayment`). Carga solo de `https://js.stripe.com` con nonce y sin SRI; script bloqueado, `loaderror` o clave que no sea `pk_` del modo correcto caen a redirección. Exige `client.test_mode` explícito para validar la `pk_`. Nuevo gancho opcional `MountedPaymentForm.handleAction(action)`: con `action.next_action = { kind: "stripe_next_action", client_secret }` (contrato 1.25 de storefront_cart; se lee también la forma vieja `challenge.x_kind`/`x_client_secret`) el hook corre `stripe.handleNextAction` y luego lee el estado del servidor (`refresh`); sin confirmación del servidor queda en «verificando» con el mismo intento. Nueva opción `initialAction` para retomar un reto pendiente al recargar /pagar (sin formulario, sin `client` o con proveedor desconocido: «verificando», nunca redirección). Un reto sin `url` https nunca abre el diálogo vacío. Un remontaje o cambio de total durante el 3DS/verificación ya no reactiva «Pagar». `checkoutToAttempt` e `isResolvedAttempt` reconocen `next_action`. El reto 3DS de Mercado Pago (`challenge: { url, creq }`) no cambia. Nuevo evento `provider_action`. En `@asteby/storefront`: `PaymentAction.next_action` (`PaymentNextAction`, `PaymentNextActionKind`) y helper `paymentNextAction`; `paymentOutcome` clasifica una acción `next_action` o un reto sin `url` https como `challenge` con `url: null` (el pedido sigue abierto; nunca `in_review`, que lo cerraría); el mock responde a `confirmation_token: "ctoken_3DS"` con un `next_action` de Stripe; y el catálogo de mensajes agrega `challenge.verifying` (es/en).

### Patch Changes

- Updated dependencies [dafd2d9]
  - @asteby/storefront@0.31.0

## 0.46.0

### Minor Changes

- 91731ca: `catalog.tagFacets` (contrato 1.24, `GET /storefront/tag-facets`): el siguiente nivel de las etiquetas jerárquicas del catálogo visible (`{ path: ['ford'] }` o `{ key: 'fit:ford/f-150/2020' }`), con tipos `TagFacets`/`TagFacetOption`; el mock lo sirve con las mismas reglas que storefront_api 0.10.0 (prefijos `facetPrefixes`, slugs válidos, `fit:universal` no cuenta, tramos de años). En `@asteby/storefront-react/fitment`, `catalogFromFacets` arma el `VehicleCatalog` del selector desde esas etiquetas (marcas y modelos alfabéticos, alias como `{ gm: 'chevrolet' }`, motores con sus tramos de años), con concurrencia y tope de peticiones.

### Patch Changes

- Updated dependencies [91731ca]
  - @asteby/storefront@0.30.0

## 0.45.0

### Minor Changes

- 0fc8868: Nuevo subpath `@asteby/storefront-react/contact` (+ `contact.css`): `WhatsAppBubble` (burbuja flotante, un `<a>` que funciona sin JavaScript, con `message`, `label`, `position`, `offset`, `pathname` + `hideOn`), `PhoneLink` (`tel:`) y los helpers puros `whatsappUrl`, `telHref`, `phoneDigits`, `isUsablePhone` e `isHiddenPath`. Sin número usable no pinta nada. Textos es/en, tema por variables `--sf-whatsapp-*`, áreas seguras, `prefers-reduced-motion` y sin cálculos con el ancho del viewport.

## 0.44.1

### Patch Changes

- ed6285b: `loadAuthCapabilities` conserva `customer_types` (limpia: códigos válidos, textos, sin repetidos y con el `default` que existe), que antes descartaba por copiar solo los campos que conocía; sin él el registro nunca pintaba el selector de tipo de cliente de la organización. Sin lista, el campo no aparece.

## 0.44.0

### Minor Changes

- 11525c4: `AccountAuth` toma la lista de tipos de cliente de `capabilities.customer_types` (la prop `customerTypes` sigue funcionando y manda sobre ella), preselecciona el `default` de la organización y avisa «Validaremos tu tipo antes de aplicar precios especiales» cuando algún tipo se valida (es/en). `ContactFields` suma `customerTypeDefault` y `customerTypeReview` para el pago de invitado. Sin lista no se pinta ningún campo.

### Patch Changes

- Updated dependencies [11525c4]
  - @asteby/storefront@0.29.0

## 0.43.0

### Minor Changes

- 8f47538: Tipo de cliente (`customer_type`), un campo opcional para clasificar al comprador (marketing y, más adelante, listas de precios; no cambia precios). Es un texto corto (minúsculas, números, `-`, `_`, hasta 32) cuyo vocabulario define cada tienda: la plataforma no fija una lista, y una tienda que no lo usa no ve ningún cambio. `@asteby/storefront`: tipo `CustomerType`, `isCustomerType`, campo en `Customer`, `customer.register`, `createSession` y `carts.setBuyer`; el mock lo acepta y rechaza un valor mal formado (400, `customer_type`). `@asteby/storefront-react`: `AccountAuth` y `ContactFields` aceptan `customerTypes` (valor y texto de la tienda) y pintan un select con la primera opción elegida; `createAuthAction` lo manda al registro. Sin `customerTypes` todo queda como antes.

### Patch Changes

- Updated dependencies [8f47538]
- Updated dependencies [ee1701a]
  - @asteby/storefront@0.28.0

## 0.42.1

### Patch Changes

- aaca261: `./tracking`: `TrackingMapsModule` ya no rechaza el módulo real de mapas. `loadMaps={() => import('@asteby/metacore-maps')}` (el ejemplo del README) compila tal cual, sin conversión de tipo; antes fallaba porque `Route` exige `path`. Solo cambian los tipos, no el comportamiento. Una comprobación de tipos (`maps-loader.typecheck.ts`) compila ese fragmento contra el módulo real.

## 0.42.0

### Minor Changes

- 7371859: Nueva subruta `@asteby/storefront-react/tracking` (+ `tracking.css`): `TrackingTimeline`, `ShipmentTracker` (loading/empty/error/ready, guía copiable, enlace `https`, llegada estimada, incidencias como aviso), `TrackOrderLookup` (formulario público que funciona sin JavaScript, errores uniformes, foco al resultado), `resolveTrackingLookup` / `parseTrackingForm` para la acción de la ruta y mapa opcional (`loadMaps={() => import('@asteby/metacore-maps')}`, `geocode`) que no se importa estáticamente. `ShipmentCard` y `ShipmentDetail` comparten `TrackingEventList` sin cambiar su DOM ni sus props.

### Patch Changes

- Updated dependencies [7371859]
  - @asteby/storefront@0.27.0

## 0.41.0

### Minor Changes

- 38012a5: `voucherRows` acepta una zona horaria IANA opcional (`timeZone`, p. ej. `America/Mexico_City`) y escribe el vencimiento de la ficha en esa zona con su desfase; sin ella o con una inválida sigue en UTC, como antes.

## 0.40.0

### Minor Changes

- 5bc2f61: Fecha de envío por línea del carrito: `CartLine.ships_on` y `availability`, helpers `lineShipDate`/`lineShipLabel`, clave i18n `line.ships_on`, componente `CartLineShipDate` y `<p data-sf-cart-line-ships>` en `DrawerLine` (solo si hay fecha; clave `lineShips` en `classNames`).

### Patch Changes

- Updated dependencies [5bc2f61]
  - @asteby/storefront@0.26.0

## 0.39.2

### Patch Changes

- fb4872e: Modales y sheets compartidos: header y footer fijos, solo el cuerpo hace scroll. `ScanTaxDocument` ahora es una columna flex con `max-height` en `dvh` y safe-area (`[data-sf-scan-body]` scrollea con `overscroll-behavior: contain`; los enlaces «Descárgala aquí / Captura tus datos a mano» y las acciones de confirmar quedan fijos al pie). `useModalDialog` bloquea el scroll del fondo (con contador, el cajón del carrito deja de tener su propio bloqueo). Los colores del sheet salen de variables (`--sf-fiscal-sheet-bg|fg|border`, `--sf-fiscal-scrim`) y de `--sf-dialog-*` en la vista previa de factura, sin negro fijo. Nueva ranura `sheetBody`.

  `IdentityDocumentReader`: tras leer la constancia muestra un aviso único («Datos leídos de tu constancia. Revisa y corrige si hace falta») y una tarjeta compacta (RFC, nombre, CP, régimen) con «Usar estos datos» y «Corregir»; el formulario completo solo se abre si falta o falla algo, o al pulsar «Corregir». El selector de régimen aparece solo si la constancia trae varios. `FiscalIdentityFields` acepta `quiet` para omitir las marcas «De tu constancia» por campo y las ayudas largas.

## 0.39.1

### Patch Changes

- 79ea7fe: Checkout en vivo: el marcador «Por confirmar» nunca es una calle. `useLiveDelivery` mantiene el pago bloqueado («Escribe tu calle y número») hasta que `address1` tenga una calle real (`streetOk`, `streetName`) y `DeliveryStatus` lo explica en línea (`street`); nuevos `PENDING_STREET`, `isPendingStreet` y `withoutPendingStreet` (en `checkout` y `checkout/server`) para vaciar el valor guardado en el formulario y rechazarlo en el servidor aunque llegue manipulado.
- 471d6a5: `useLiveDelivery`: `deliveryReady` ya no espera la calle (la tienda guarda la entrega y el resumen muestra el envío en cuanto se cotiza); pagar espera la calle con `payReady` y `holdLabel` («Escribe tu calle y número»).
- e5b7b73: fix(ui): `PendingButton` fija el ancho que tenía en reposo ANTES de pintar el spinner y el texto de estado (se medía después: «Descargando…» lo ensanchaba 149 -> 173 px en la prueba en vivo). El texto se recorta con puntos suspensivos si no cabe.

## 0.39.0

### Minor Changes

- c58aaaf: feat(storefront, storefront-react): listas de la cuenta paginadas por cursor (Storefront API 1.19, aditivo). `@asteby/storefront`: `customer.orders.list({ first, after, before, status, delivery_method, has_invoice, from, to, q })` (`customer.orders(...)` sigue funcionando), `customer.invoices.list(...)` y `customer.shipments.list(...)` —nodos ligeros por pedido, sin pedir el detalle de cada uno; con un OPS anterior a 1.19 se sirven desde una página de pedidos y sus detalles—, `PageInfo` con `has_previous_page` / `start_cursor`, y utilidades de URL puras y seguras con entrada hostil (`readListQuery`, `listApiParams`, `listHref`, `nextPageQuery`, `previousPageQuery`, `pageRange`, `LIST_URL_ES` / `LIST_URL_EN`) para que la página, los filtros y la posición vivan en la URL (`?despues=…&estado=…`): compartible, con atrás/adelante y con enlaces reales sin JavaScript. El mock sirve las tres listas con cursor keyset, filtros y `total_count`, y `syntheticOrders` siembra un historial largo. `@asteby/storefront-react/account`: `<Pager />` (Anterior/Siguiente o «Cargar más», región `aria-live`, `aria-busy`, estado de error con reintento, es/en, `renderLink` para el router), `<ListFilters />` (formulario GET: estado, entrega, factura, rango de fechas y número de pedido) y `useListFocus` (foco al cambiar de página, sin robarlo en la primera carga), más `invoiceEntries` y `shipmentNodeOrder` para usar los nodos con `InvoiceHistory` y `ShipmentSummaryCard`.

### Patch Changes

- Updated dependencies [c58aaaf]
  - @asteby/storefront@0.25.0

## 0.38.0

### Minor Changes

- acb74cb: Checkout de un solo paso, envío que se cotiza solo: `useAutoQuote` con antirrebote de 400 ms, `initial` (tarifas ya leídas para la dirección guardada), `change` (aviso si la re-cotización cambió el precio), `noCoverage` y `quoting`; nuevo `<DeliveryStatus>` (idle / calculando con spinner discreto / error con reintento / sin cobertura / cambio de precio, con altura reservada y región `aria-live`); `PaymentMethodSection` acepta `earlyCard` (el formulario de tarjeta y su SDK cargan al entrar y el total se actualiza en sitio) y `holdLabel` (botón bloqueado con «Calculando envío…»); `OrderSummary` acepta `quoting`.
- ed3783c: `@asteby/storefront-react/checkout/server`: `createQuoteHandler` (ruta de recurso JSON que guarda el destino en el carrito y devuelve las opciones de entrega para `useLiveDelivery({ quoteUrl })`), con `readQuoteBody`, `quotable` y `quoteDelivery`. Así ninguna tienda copia la cotización progresiva.
- d330370: feat(ui,account,payments,fiscal): acciones con loader y sin doble envío. Nuevos en `/ui`: `PendingButton` (botón o enlace; `disabled` + `aria-disabled` + `aria-busy`, spinner, texto de estado, mismo ancho, anuncio `role="status"`, foco devuelto, 600 ms de antirrebote, sin estilos de marca), `useActionLock` (`run(fn)` una sola vez, `AbortSignal` que cancela al desmontar), `useSubmitOnce` (para `useNavigation`/`useFetcher`) y `pendingMessages` (ES/EN con override). Aplicados en: «Ver factura» (diálogo con spinner, aviso «puede tardar unos segundos» y cierre = cancelar), Descargar PDF/XML (un solo candado por documento: nunca PDF+XML+vista previa a la vez), `InvoiceStatusCard` (`pending`), formularios de `AccountAuth`/`EmailSettings`/`PostPurchasePrompt`/preferencias/sesiones/garage, botón de pago de `PaymentMethodSection` (y `busy` del hook de pago incluye el desafío 3DS y la revisión: ningún segundo intento mientras el banco decide), «Ver más pedidos» y la ficha de pago. Servidor: `invoiceFileResponse({ guard: { buyer } })` limita 6/min por comprador y documento (429 «Estamos preparando tu factura…» con `Retry-After`), comparte una llamada entre peticiones iguales y recuerda la respuesta 60 s (la respuesta HTTP sigue `private, no-store`). Un 429 del servidor se lee como «estamos preparando tu factura» con reintento.

### Patch Changes

- 0e226cf: docs(fiscal): README «Cómo funciona y qué sale del navegador (nada)» para «Escanear mi constancia»: lectura en el navegador, el servidor como autoridad y lo que no hace.

## 0.37.1

### Patch Changes

- f9528a9: fix(fiscal): `IdentityDocumentReader` da 20 s (antes 3 s) a la lectura del PDF en el navegador. Ese plazo contaba también la descarga y el arranque del worker de pdf.js, así que en un teléfono con red lenta o un equipo ocupado una constancia buena terminaba en «No pudimos leer este archivo». La subida sin JavaScript conserva sus 3 s.

## 0.37.0

### Minor Changes

- d5e771e: feat(fiscal): corregir y reintentar una factura que el SAT/PAC rechazó por un dato del comprador (contrato Storefront 1.18, aditivo). `InvoiceSummary` suma `reason_message` (frase en español lista para mostrar, sin jerga ni texto del proveedor), `reason_field`, `submitted` (los datos enviados) y `retries_left`. En `@asteby/storefront-react/fiscal`: `invoiceCorrection(invoice)` entrega `values` para prellenar `FiscalIdentityFields`, `errors` que marcan el campo rechazado, `canCorrect` y `retriesLeft`; `InvoiceRejectionNotice` pinta el aviso con los intentos que quedan; `InvoiceStatusCard` muestra el `reason_message` del servidor (en `needs_data` y `needs_review`) en lugar de la tabla genérica. Nuevos textos `status.correction.*` (es/en).
- 4dc2076: Páginas de cuenta sin redundancia: tarjetas compactas `ShipmentSummaryCard`, `InvoiceSummaryCard` y `PaymentSummaryCard` (un par de líneas clave y UN enlace a su página), páginas completas `ShipmentDetail` (entrega, línea de tiempo con fechas, guía, rastreo, mapa, movimientos, ayuda) y `PaymentDetail` (método, monto, estado, fecha, referencia enmascarada, reembolsos, totales), y `OrderPageHeader` (migas y estado único), `OrderSandboxNotice` (aviso de modo de prueba una sola vez), `OrderTotals` e `isSandboxOrder`. `OrderCard`/`OrderList` ganan `variant="row"` (fila de lista: estado, fecha, total y «Ver detalle») e `InvoiceHistory` gana `compact`. Textos es/en nuevos (`summary.*`, `shipmentPage.*`, `paymentPage.*`, `totals.*`, `order.viewDetail`...).

### Patch Changes

- Updated dependencies [d5e771e]
  - @asteby/storefront@0.24.0

## 0.36.1

### Patch Changes

- 455f94e: AddressFields: the postal code now always wins over state and city. A value the browser autofilled (no keys on the field), equal or different, is replaced by the catalog's and locked (read-only, `autocomplete="off"`); only text the buyer typed with real keys and that differs from the code's stays editable, with a note. Editing the postal code over a filled address re-resolves (state, city and colonia not in the new list are cleared; a code that resolves nothing frees and clears them), dependents are `aria-busy` while the lookup runs, and stale answers are discarded.

## 0.36.0

### Minor Changes

- ba52304: feat(account): vista previa y descargas de la factura. `InvoiceFileLinks` (usado por `InvoiceList`, `InvoiceDetail`, `InvoiceHistory`) añade «Ver factura» (`InvoicePreviewDialog`: PDF incrustado, o el CFDI leído del XML + «El PDF se está generando» con reintento; en móvil abre pestaña nueva) y descarga con fetch: el archivo se guarda con el nombre del servidor y un error (409 en proceso, 404, sesión) se muestra como aviso en la página en vez de guardar `pdf.txt`. `invoiceFileResponse`: `Content-Disposition` con `filename*`, `?inline=1` (opción `request`/`disposition`) sirve el PDF `inline` con `frame-ancestors 'self'`, el XML sale `application/xml; charset=utf-8`, y todo error es JSON `{ error: { code, message } }` (nuevo `409 not_ready`). El enlace «Ver factura» al detalle pasa a «Ver detalle». Presupuesto de tamaño 22 → 25 KB.

## 0.35.0

### Minor Changes

- 418f618: feat(storefront-react): `AddressFields` sugiere calle y número (`suggestAddress`, combobox ARIA accesible). Por omisión consulta al proveedor del mercado por la Storefront API del `<StorefrontProvider>` (`client.addressSuggest`); `suggestAddress={fn}` usa otra fuente y `false` la apaga. Desde 3 caracteres, debounce de 250 ms, corte de 800 ms, descarta respuestas viejas y descansa 30 s tras dos fallos; sin proveedor, lento o caído el campo es el input de siempre y el pago no se toca. Elegir una opción rellena calle y número, el CP si estaba vacío y la colonia solo si es del catálogo (o este no tiene colonias); nunca estado ni ciudad ni pisa lo escrito. Teclado (flechas, Enter solo con opción resaltada, Escape, Tab), región `aria-live`, ES/EN, atribución «© OpenStreetMap contributors» (`suggestAttribution`), `onSuggestionChosen` y `classNames` (`suggestions`, `suggestion`, `suggestionActive`, `attribution`). Mensajes nuevos en `AddressFieldsMessages`: `suggestionsLabel`, `suggestionsCount`, `suggestionChosen`, `attribution`.
- 16f2b72: feat(storefront-react/ui): `NavigationProgress` (barra fina de progreso arriba, agnóstica del router: `active` + retraso de 120 ms, `role="status"`, `aria-busy` en `main`, `prefers-reduced-motion`, color por token `--navigation-progress`), `useDelayedFlag`, `Skeleton` y `Spinner`. Estilos en `ui.css`.

### Patch Changes

- 1142c3a: fix(storefront-react): `<AccountAuth>` ya no vuelve al paso del código al cambiar de pestaña. Con un formulario que se remonta (p. ej. las pestañas «Inicia sesión» / «Crea tu cuenta» del pago) el último resultado de la acción (`useActionData()`, mismo objeto hasta el siguiente envío) volvía a imponer `step: 'verify'`. Ahora «Usar otro correo», «Volver a entrar con contraseña» o cualquier cambio de vista descarta ese resultado y limpia todo el estado pendiente: paso, error, aviso, cuenta regresiva y la contraseña guardada en memoria para reenviar.
- 1b377c1: fix(storefront-react/ui): los estilos de `NavigationProgress`, `Skeleton` y `Spinner` salen en su propia hoja, `@asteby/storefront-react/progress.css` (antes iban dentro de `ui.css`, que trae también `Select` y `Swatch`). Quien no use esas piezas no carga CSS de más.
- Updated dependencies [418f618]
  - @asteby/storefront@0.23.0

## 0.34.0

### Minor Changes

- e6af0c4: `AddressFields` consulta por defecto el catálogo del paquete de región (`client.postalCode`, Storefront API) del `<StorefrontProvider>`; la prop `lookupPostalCode` sigue sobreescribiéndolo. `RegionPostalCode.cities` (opcional, solo si el CP cubre varios municipios). Nuevo `createStorefrontPostalProvider(client)` en `/postal`; `createOsmProvider` queda obsoleto para tiendas (OSM solo sugiere, nunca bloquea campos).

### Patch Changes

- Updated dependencies [e6af0c4]
  - @asteby/storefront@0.22.1

## 0.33.0

### Minor Changes

- 2a35c2d: feat: cambiar y verificar el correo desde la cuenta del comprador (contrato 1.15). `@asteby/storefront`: `customer.email.requestVerification / confirmVerification / requestChange / confirmChange`, `Customer.email_verified` y `CustomerCapabilities.email_change` (opcionales), y el mock los implementa. `@asteby/storefront-react`: `<EmailSettings>` (correo con su estado verificado / sin verificar, pedir un código nuevo, y cambiar el correo en dos pasos: correo nuevo + contraseña o código de acceso al correo actual, luego el código que llega al correo nuevo; el cambio no se aplica hasta confirmarlo), con textos ES/EN, formularios HTML reales, `data-sf-email*` y `classNames`. `createAccountSettingsAction` gana los intents `email-verify-request`, `email-verify-confirm`, `email-reauth-code`, `email-change-request` y `email-change-confirm`; las respuestas son códigos (`invalid_code` nuevo), nunca la contraseña ni el código, y la respuesta de pedir el cambio es la misma tenga o no cuenta el correo nuevo (los textos dicen «si esa dirección puede usarse, te enviamos un código»).

### Patch Changes

- Updated dependencies [2a35c2d]
  - @asteby/storefront@0.22.0

## 0.32.0

### Minor Changes

- c6dd471: feat(storefront-react): el paso «Confirma tu correo» del registro (en `<AccountAuth>` y en `<PostPurchaseAccountPrompt>`) ya permite reenviar el código con enfriamiento de 60 s (intent nuevo `resend`; la contraseña vive solo en memoria y viaja en un formulario aparte), corregir el correo, y explica el código incorrecto o vencido («pide uno nuevo») y la espera cuando el servidor limita (`error.retryAfter`). El reenvío del código de acceso también cuenta el enfriamiento. fix(storefront mock): con verificación de correo, `POST /customer/register` de un correo que ya tiene cuenta responde el mismo `202` que uno nuevo (como OPS; antes `409`, un oráculo de enumeración que ocultaba el comportamiento real); el `409` queda solo sin verificación.

### Patch Changes

- Updated dependencies [c6dd471]
  - @asteby/storefront@0.21.1

## 0.31.0

### Minor Changes

- 024a3a2: feat: `OrderCard` y `OrderList` aceptan `renderFooter(order)`, un espacio bajo las acciones de cada pedido para los accesos de la tienda a su envío y su factura.
- e78bdbe: feat: el comprador puede abrir y volver a descargar su factura y ver su envío desde la cuenta. `InvoiceDoc` gana `receiver`, `payment_method` y `payment_form` (contrato 1.14, opcionales). Nuevos `InvoiceDetail` (folio fiscal, serie y folio, fecha, estado, total y moneda, método y forma de pago, receptor, aviso de factura de prueba y botones Descargar PDF/XML, «en proceso» si falta uno) e `InvoiceHistory` («Mis facturas»: todas las facturas con sus descargas y enlaces al pedido). `InvoiceList` gana `detailHref` («Ver factura») y `testDownloads`. `ShippingServiceCard` gana `detail` (se abre: paquetería y servicio, días estimados, dirección de entrega, línea de tiempo del envío, número de guía con enlace de rastreo, o «Te mostraremos aquí el número de guía cuando salga tu paquete») y `ShipmentCard` gana `collapsible`. ES/EN, sin marcas hardcodeadas.
- 0bc5f5c: Búsqueda de código postal con proveedores enchufables: `@asteby/storefront-react/postal` (`createPostalLookup({ providers })`, `createCatalogProvider`, `createOsmProvider`) con orden, fallback, caché por CP y `source` en la respuesta; el proveedor OSM (Nominatim) valida país, CP y estado oficial, limita a 1 req/s y tiene timeout corto. `AddressFields` muestra una nota clara («No encontramos ese código postal…») cuando el CP no se resuelve y deja Estado y Ciudad editables (`messages.postalCodeNotFound`).

### Patch Changes

- Updated dependencies [e78bdbe]
  - @asteby/storefront@0.21.0

## 0.30.0

### Minor Changes

- c1fda71: fix: `InvoiceStatusCard` ya no muestra «Tu factura está lista» sin ninguna descarga. El servidor de cuenta nunca manda `url`/`xml_url` (la descarga es la ruta autenticada de la tienda), así que la tarjeta no pintaba botones. Nueva prop `fileHref(kind)` (tu ruta `/cuenta/pedidos/:id/facturas/:doc/:kind`, respaldada por `invoiceFileResponse`) y `InvoiceSummary.available_files` (`pdf`/`xml`, contrato 1.13): se ofrecen «Descargar PDF» y «Descargar XML» para los archivos que existen, si falta uno se avisa que sigue en proceso, y si no hay ninguno la tarjeta dice «Tu factura ya fue emitida», se refresca sola y no promete descarga. Con la ruta propia desaparece el texto de «enlaces vencen en 15 minutos». `InvoiceList` respeta `available_files` igual (ES/EN).

### Patch Changes

- Updated dependencies [c1fda71]
  - @asteby/storefront@0.20.0

## 0.29.1

### Patch Changes

- 8321cc1: `AddressFields`: la ciudad o municipio que resuelve el código postal también queda bloqueada, igual que el estado. Cuando la consulta (`lookupPostalCode`) devuelve ciudad y no es ambigua (`PostalCodeInfo.cities` con varias), el campo queda de solo lectura (`readOnly` + `aria-readonly`, nunca `disabled`, así que su valor sí viaja en el envío) con la misma nota, tooltip (`cityLocked`, es/en) y enlace «Cambiar código postal» que el estado. Si el código no se resuelve o la consulta falla, el campo sigue editable para no bloquear la compra; al cambiar el código se vuelve a resolver y se actualizan los valores. Nueva prop `lockCityOnFill` (por omisión sigue a `lockProvinceOnFill`). La colonia sigue editable.

## 0.29.0

### Minor Changes

- add7104: El detalle del pedido muestra el envío que el comprador eligió aunque aún no exista guía (contrato 1.12 de la API de tienda, aditivo). `@asteby/storefront`: tipo `OrderShippingService` y `Order.shipping_service` (`title`, `carrier`, `carrier_logo_key`, `eta_days_min`, `eta_days_max`); el mock de cuenta lo incluye. `@asteby/storefront-react/account`: `ShippingServiceCard` (servicio, días hábiles «Llega en 1 a 3 días hábiles» y logo de la paquetería por el slot `renderCarrierMark`, es/en, para cualquier paquetería: sin logo conocido queda el nombre), más `orderShippingService(order)` y `shippingServiceEta(...)`. Con un servidor anterior (sin `shipping_service`) usa el texto de `shipping_method` (`shipping:<servicio>`). La tarjeta no recibe costos ni ids. Sube el presupuesto del bundle de pedidos a 19 KB.

### Patch Changes

- 417f25e: fix(fiscal): cuando el servidor rechaza en `request-invoice`/`set-invoice` un campo que el formulario no tiene (p. ej. `invoice.country_code`), la acción ahora devuelve `error.serverField` (nombre sin prefijo) en lugar de nada; antes el comprador veía el aviso genérico sin ningún campo marcado. `fieldErrors` sigue incluyendo solo controles reales. Aditivo.
- Updated dependencies [add7104]
  - @asteby/storefront@0.19.0

## 0.28.1

### Patch Changes

- 8380cbc: Pago con tarjeta: si el banco rechaza el reto 3DS, ya no se muestra «gracias». `GET checkouts/:id` deja el checkout en `pending` (se permite otro intento) pero marca `payment.outcome: 'rejected'`; `checkoutToAttempt` lo leía como «pendiente sin acción» (en revisión) y `PaymentMethodSection` cerraba el pedido. Ahora lo traduce a un rechazo (`decline_code`, `next_step`, `retryable`, `message`) y el formulario muestra el motivo y permite reintentar. Los tipos de `CheckoutPayment` incluyen esos campos.
- Updated dependencies [8380cbc]
  - @asteby/storefront@0.18.1

## 0.28.0

### Minor Changes

- 4b2a6b8: La ficha de pago pendiente se alinea con el contrato 1.10 de la API de tienda. Código de barras: si el pago trae `barcode_data` (objeto o `null`) solo se usa eso; un formato que no se sabe dibujar, o `null`, no dibuja barras y muestra el valor como texto («Código»). Ahora se dibujan también ITF y EAN-13 (con dígito de control). `instructions_key` pierde el prefijo `payment.voucher.instructions.` y `other` pasa a `generic`; `kind`: oxxo es efectivo, spei transferencia, other genérico; `paycash` y `bancomer` cuentan como efectivo. El enlace al comprobante del proveedor es `ticket_url ?? voucher_url` (solo https) y la tarjeta lo muestra. Con servidores anteriores (sin `barcode_data`) todo sigue igual: un `barcode` en texto es Code 128.

### Patch Changes

- 94c0262: `AddressFields` (`hideResolvedFields`): la línea resumen del lugar hereda el estilo de pista (`classNames.hint`) y el enlace «Cambiar código postal» queda en línea con el texto. Nuevo `PostalCodeInfo.municipality`: municipio que se muestra en la línea («Miguel Hidalgo, Ciudad de México») cuando difiere de `city`, que es lo que se envía (y puede alimentar la cotización de envío).

## 0.27.0

### Minor Changes

- 62941d5: `AddressFields`: `hideResolvedFields` (por omisión activa). Cuando la consulta por código postal resuelve estado Y ciudad o municipio, ya no se muestran como campos: una sola línea de texto de solo lectura bajo el código postal («Miguel Hidalgo, Ciudad de México», anunciada con `aria-live`, con el enlace discreto «Cambiar código postal») y los valores viajan en campos ocultos con los `name` de siempre (`province`, `province_code` cuando la lista `provinces` trae el código, `city`) para que el servidor siga validando la coherencia estado ↔ código postal. Si el código no resuelve, la consulta falla, el municipio es ambiguo (`PostalCodeInfo.cities` con varios), el estado no está en `provinces`, el comprador ya escribió otro valor o el servidor reporta error en estado/ciudad, los campos vuelven editables. Sin JavaScript el formulario sigue siendo el de campos normales. `useAutoQuote` cotiza con los campos ocultos igual que con los visibles (el cambio avisa con el evento de autollenado, `isAddressFillEvent`). `hideResolvedFields={false}` conserva el comportamiento anterior (campos llenos y estado bloqueado). Nuevo mensaje `resolvedPlace`.
- 929604a: feat(account): la ficha de pago es POR MÉTODO y se descarga en PDF real. OXXO/efectivo: referencia + código de barras (Code 128 o Code 39, SVG sin dependencias) solo cuando el servidor manda `payment.barcode { format, value }` (una cadena suelta sigue siendo Code 128); sin `barcode` ya NO se inventan barras a partir de la referencia, se muestra solo la referencia. SPEI/transferencia: beneficiario, banco, CLABE y referencia (si la referencia es igual a la CLABE se imprime una sola vez) con instrucciones de transferencia; ningún texto de OXXO aparece fuera de una ficha OXXO. Las instrucciones salen de `payment.instructions_key` (o el método, o el tipo `payment.kind`: efectivo / transferencia / genérico) en es/en, con fallback genérico. Nuevos campos opcionales leídos de `payment`: `barcode {format,value}`, `beneficiary`, `bank`, `instructions_key`, `kind`.

  PDF: `pendingVoucherResponse({ format: 'pdf' })` (y `pendingVoucherPdfResponse`) sirve `application/pdf` `ficha-de-pago.pdf`, `attachment`, `private, no-store`, solo para el dueño del pago (misma comprobación de siempre, 404 idéntico si no es suyo). El PDF 1.4 lo genera un escritor mínimo en TS (Helvetica/Courier estándar, A4 o carta, barras como rectángulos, cadenas escapadas en octal, máx. 256 KB), sin navegador ni dependencias, así que corre en Node/SSR y en el navegador. La ficha HTML imprimible trae «Descargar PDF» (enlace simple, funciona sin JS; `pdfHref`, por omisión `?formato=pdf`) e «Imprimir» (aparece con JS; sin JS hay una nota) y CSS `@media print`.

  `PendingPaymentCard`: el botón de descarga ahora entrega el PDF; `voucherHref` recibe `{ download, format: 'html' | 'pdf' }` (una ruta de tienda que ignore `format` sigue sirviendo el HTML como antes). Nuevos exports: `code39Modules`, `barcodeModules`, tipos `BarcodeFormat` y `VoucherKind`; `VoucherView` suma `barcode_format`, `beneficiary`, `bank`, `kind`, `instructions_key`; `barcodeValue` ya no cae a la referencia. Presupuesto del bundle de pantallas de pedidos sube a 17 KB gzip (los generadores HTML/PDF siguen siendo chunks perezosos).

## 0.26.1

### Patch Changes

- 491da60: fix(fiscal): `request-invoice` (factura de un pedido ya hecho) ya no manda `requested` ni `document` y nombra el uso `invoice_use`, así que funciona también contra un OPS que aún no acepta esos campos (400 `requested: unknown field`). Un error de validación del servidor solo marca un control del formulario si el campo corresponde a uno (`fiscal.invoice_use` marca `invoice.use`; alias como `razon_social`, `regimen`, `cp` también); un campo sin control ya no produce `fieldErrors` ni `error.field`, para que la página no diga «revisa los datos marcados» sin nada marcado.

## 0.26.0

### Minor Changes

- 811828e: Checkout en un solo paso: las tarifas de envío cargan solas al completar la dirección.

  Antes las tarifas solo existían después de pulsar «Pagar» con la entrega `ship:` (se guardaba la dirección, se recargaba la página y recién ahí aparecían las paqueterías para elegir y volver a pulsar «Pagar»: dos pasos). Ahora:

  - `useAutoQuote` (`@asteby/storefront-react/checkout`): observa el formulario, y cuando hay CP válido, estado, ciudad, colonia y calle, espera 600 ms sin teclear y llama al `quote(address, signal)` de la tienda (guardar dirección + leer `delivery-options`). Solo re-cotiza cuando cambian campos que afectan el precio (país, CP, estado, ciudad); calle, número, teléfono o referencia no. Cancela respuestas viejas, expone `status` (`idle|waiting|loading|ready|error`), `retry`, y `defaultValue` (la tarifa guardada si sigue ofrecida; si no, la más barata sin recolección). Helpers: `defaultRate`, `quoteFingerprint`, `readQuoteAddress`.
  - `<DeliveryOptions free>`: con el envío gratis (`DeliveryOptions.free`, que calcula el servidor) no hay selector de paquetería: muestra «Envío gratis» y manda la tarifa en un campo oculto para ir directo al pago. `announceReady` agrega un estado accesible («Opciones de envío listas (n)») y el error/carga ya eran `role=alert`/`role=status`.
  - `@asteby/storefront`: `DeliveryOptions` gana `fixed` y `free` (aditivos; los llena `storefront_cart` con su ajuste `shipping_quote_mode`) y el mock acepta `shippingQuoteMode: 'fixed_when_free'`.

  El umbral de envío gratis y el precio fijo son configuración de la organización (Ventas → Envíos y ajuste `shipping_quote_mode` de storefront_cart); nada se calcula ni se escribe en el SDK.

- 22140e3: feat(storefront-react): idioma y avisos de la cuenta del comprador (contrato 1.9). `<LanguagePreference locales value>` (selector con los idiomas de la tienda, nombres legibles con `Intl.DisplayNames`, «el de la tienda» como opción) y `<NotificationPreferences channels preferences>` (matriz evento por canal con casillas reales; lo no configurado cuenta como activo, lo que hoy envía la tienda; avisa que la confirmación del pedido, los pagos y las facturas siempre se envían y no ofrece apagarlos). Headless, `data-sf-lang*` / `data-sf-notif*`, `classNames`, es/en, sin JavaScript. Degradan a nada: con menos de dos idiomas, o sin canales de entrega (`capabilities.notifications.channels` ausente en un servidor anterior al contrato 1.9), no se pinta nada y la tienda no necesita un `if`. La acción de Configuración suma los `intent` `locale` (vacío = el de la tienda) y `notifications` (casillas marcadas = activo, las mostradas y sin marcar = apagado; formato y tope validados antes de llamar al servidor, que rechaza los eventos obligatorios), y el loader `loadAccountSettings(client)` lee cliente, capacidades y dispositivos por separado (nunca lanza; la parte que falla es `null`). Estilos opcionales en `account.css`.
- a2ff0a8: feat(storefront-react): «Dispositivos» de la cuenta del comprador (contrato 1.9). `<SessionsList>` (`@asteby/storefront-react/account`): lista las sesiones abiertas con su dispositivo resumido, marca la actual (sin botón) y da a cada otra un formulario real para cerrarla, más «Cerrar las demás»; headless (`data-sf-session*`, `classNames`, es/en, `messages`) y sin JavaScript. Degrada: con `sessions={null}` (servidor anterior al contrato 1.9 o caído) muestra un aviso y el resto de la Configuración sigue. El servidor (`@asteby/storefront-react/account/server`) trae `loadAccountSessions(client)` (nunca lanza) y `createAccountSettingsAction({ storefront, customerCookie })`, una acción con `intent` (`session-revoke`, `session-revoke-others`) que lee el token de la cookie propia de la tienda, nunca lo expone y responde solo códigos (`SettingsErrorCode`), sin mensajes del servidor ni valores del comprador; cerrar una sesión ya cerrada o ajena responde igual. Base de los demás formularios de Configuración (idioma, avisos, exportar y borrar). Estilos opcionales en `account.css`. Requiere `@asteby/storefront` con el cliente de cuenta (`customer.sessions`).
- 42abb8b: feat(storefront-react): «Mis artículos» / «Mi garage» (Storefront API 1.9), subpaths `/subjects`, `/subjects/server` y `/subjects.css`. `SubjectGarage` (tarjetas por artículo, activo, enmascarado de privados, ver piezas compatibles, hacer activo, editar, eliminar con confirmación en línea, límite y estado degradado con reintento), `SubjectPicker` (cascada guiada por los campos y el catálogo del tipo; sin JavaScript avanza el nivel al enviar), `SubjectFilter` y `SubjectFitBadge`, `useSubjects`; en el servidor `loadSubjectsContext` (nunca lanza; sin tipos no hay sección), `createSubjectAction` (sin logs, sin eco de valores privados, 422 por campo), cookie genérica del invitado `sf_subject_<tipo>` que solo acepta una `fit_key` que resuelva contra el catálogo (nunca placas), y `subjectCacheHeaders`. Ningún tipo conocido: los nombres salen de los datos de la organización. `fitment`: motores con tramos de años (`["2.4", 2007, 2017, 2020, 2022]` / `ranges`), un modelo cubre un año solo si algún motor lo cubre (cambio de comportamiento: ya no hay años fantasma entre `from` y `to`) y `vehicleCatalogToTree` para publicar el catálogo que ya tiene una tienda de piezas; así ProtekAuto puede borrar su copia `vehicle.ts`. Requiere `@asteby/storefront` con `customer.subjects`. `subjectCacheHeaders` responde `Vary: Cookie` también en la copia pública, para que un CDN no sirva la página sin filtrar a quien recuerda un artículo.

### Patch Changes

- Updated dependencies [811828e]
- Updated dependencies [2e223d7]
  - @asteby/storefront@0.18.0

## 0.25.0

### Minor Changes

- 5de7348: `PaymentSummary`: cada pago lleva `data-sf-payment-method-key` (`card`, `oxxo`, `spei`, `wallet`…, o `unknown`) para que la tienda ponga su ícono por método, y `paymentMethodKey(payment)` se exporta. `ShipmentCard`: el título dice la paquetería con una etiqueta «Paquetería» (`data-sf-shipment-eyebrow`) cuando se conoce; sin paquetería sigue «Envío».

### Patch Changes

- Updated dependencies [72d9dbf]
  - @asteby/storefront@0.17.0

## 0.24.0

### Minor Changes

- 518c55c: Pedidos de la cuenta: método de pago legible y motivos reales de la factura.

  - `PaymentSummary` y `RefundList` ya no muestran la clave cruda del proveedor (`Card`, `credit_card`, `oxxo`): `paymentLabel` arma «Tarjeta Visa •••• 1234», «Tarjeta de débito», «Efectivo en OXXO», «Transferencia SPEI», «Billetera digital»… en es/en (`payment.method.*`, ajustables con `messages`), usa `family`, `brand` y `last4` si el servidor los manda, respeta una frase que el servidor ya escribió con su detalle y cae a «Medio de pago», nunca a la clave. Extensible por tienda/organización con `methodLabel`. `PaymentInfo` gana `brand` y `last4` (opcionales).
  - `loadFiscalContext` devuelve `reason` (`available`, `off`, `no_region`, `unknown`, `unreachable`) en vez de un solo «no disponible». Un servidor que no publica `capabilities.invoicing` es `unknown`: ya no se afirma que la tienda no factura.
  - `InvoiceStatusCard`: nuevo `availability={ctx.reason}`. Solo `off`/`no_region` (el servidor dice que no hay facturación) muestra «Facturación aún no activa»; con `unknown`/`unreachable` decide el resumen del propio pedido (`can_request`, etapa, folio) y, sin nada que mostrar, un texto neutro (con «Actualizar» si no se pudo consultar). Nuevos `windowDays` («Puedes pedirla hasta N días después de la compra») y `testMode` (aviso de facturación en pruebas, `InvoicingCapabilities.test_mode`). El texto de `unavailable` ya no dice que la tienda no emite facturas.

### Patch Changes

- Updated dependencies [518c55c]
  - @asteby/storefront@0.16.1

## 0.23.0

### Minor Changes

- 234ed7d: Escanear la constancia (o el documento fiscal de la región) con foto y cámara, y uso de factura sugerido como dato de la región (contrato 1.9). `IdentityDocumentReader` lee también una FOTO del QR cuando la región publica `image_mode` (`qr_only` | `full`): botón «Tomar foto del QR» (`capture="environment"`) y «Escanear con la cámara» (visor en vivo, solo si hay `getUserMedia`); el QR trae el RFC y el id del documento, el resto se pide (evidencia `source: 'qr'`, sin huella de archivo). Ni la imagen ni los fotogramas salen del dispositivo ni se guardan; la cámara se apaga al cerrar, al desmontar y al ocultarse la pestaña, y el motor (`decodeImageQr`) se importa recién al abrir el visor o elegir una foto. Componente nuevo `ScanTaxDocument` (botón con el nombre del documento de la región + «Capturar a mano», hoja inferior con el lector; no renderiza nada si la región no publica documentos) y hook `useCameraQr`. El tipo de persona se deduce de `fiscal_id.person_patterns` (ya no hace falta que la tienda inyecte `personTypeOf`, que queda como override): `personTypeFromPatterns`, `personTypeResolver`. `suggestInvoiceUse(fid, regime)` y `FiscalIdentityFields` preseleccionan el uso sugerido por el régimen (`default_invoice_use` de la org gana; nunca contradice `allowed_regimes`) con la marca «Sugerido» y editable; sin dato en la región no se sugiere nada. Textos es/en nuevos (`reader.scan`, `warnings.qrPartial`, errores `no_qr` y `not_image`, `fields.suggested`) y estilos de la hoja y del visor en `fiscal.css`. Con el mismo cambio, a las regiones que ya publican sugerencias (México nuevo) el uso aparece preseleccionado tras elegir el régimen.

### Patch Changes

- Updated dependencies [234ed7d]
  - @asteby/storefront@0.16.0

## 0.22.0

### Minor Changes

- f556c63: El estado de la dirección es el de su código postal. `AddressFields` ahora bloquea el estado por omisión cuando `lookupPostalCode` lo resuelve (`lockProvinceOnFill` pasa a `true`; `false` conserva lo anterior): candado visual, tooltip y nota «Definido por tu código postal» (`messages.provinceLocked`) y una acción discreta «Cambiar código postal» (`messages.changePostalCode`). El bloqueo ya no es una trampa: al editar el código postal se libera y se limpia lo que el lookup había llenado (estado, ciudad, colonia), también cuando el código nuevo no resuelve nada; un `<select>` recupera su `name` y pierde el campo oculto espejo. Nunca borra lo que el comprador escribió. Además `@asteby/storefront` agrega `client.postalCode(zip)` (`GET /storefront/region/postal-code`, `RegionPostalCode`), la fuente natural del `lookupPostalCode` (misma tabla y nombres con que el servidor re-valida estado y CP en `storefront_cart`; `null` si el CP no está en el catálogo).

### Patch Changes

- Updated dependencies [f556c63]
  - @asteby/storefront@0.15.0

## 0.21.0

### Minor Changes

- 83720b0: `ProductThumb`, `ProductPreview` y `ProductThumbStack` (subpath `/ui`, también re-exportados desde `/account`): la foto del producto con relación de aspecto fija, `object-fit: contain`, `srcset` y carga diferida, shimmer mientras carga y un fallback diseñado (inicial del nombre o ícono de paquete) si no hay imagen, falla la carga o el producto ya no existe; la línea de producto jerarquiza nombre, variante, SKU, cantidad y precios. Estilos en `product-preview.css`, incluidos en `ui.css`, `cart.css`, `checkout.css` y `account.css` (tokens de la tienda, tema oscuro). Adoptado en el cajón del carrito, en `OrderSummary` (foto por línea por omisión; `media={false}` conserva la lista de texto), en `OrderCard` (fotos apiladas con "+N") y en el nuevo `OrderLines` (líneas del pedido para el detalle, tolerante a líneas sin imagen o malformadas). Presupuesto de las pantallas de pedidos: 14 a 16 KB gzip.

## 0.20.0

### Minor Changes

- e802ec5: Pantallas de pedidos de la cuenta del comprador (`@asteby/storefront-react/account`, contrato Storefront API 1.8), headless y estilables (`data-sf-*`, `classNames`, variables CSS, textos es/en, sin estilos de marca): `OrderList`/`OrderCard`, `OrderStatusBadge`, `OrderProgress` (línea de tiempo unificada), `NextActionBar`, `ShipmentCard` (rastreo `https`, eventos, `test_mode` oculto o «de prueba», hueco `renderMap` para el mapa), `InvoiceList` (facturas y notas de crédito, descarga solo por la ruta autenticada de la tienda), `PendingPaymentCard`/`PendingPaymentList` (ficha de efectivo con código de barras Code 128, copiar, imprimir; portado de ProtekAuto), `RefundList`, `PaymentSummary` y los hooks `useCustomerOrders`, `useCustomerOrder` y `usePendingPayments`. En `/account/server`: `invoiceFileResponse` y `pendingVoucherResponse` (rutas recurso en una línea; archivo con `no-store`, `nosniff` y CSP cerrada). Enums abiertos con salida segura, estados de carga/error/vacío, axe sin violaciones y presupuesto de tamaño en pruebas.

  Endurecido en revisión: los hooks nunca devuelven pedidos de otra sesión ni de otro id (cambio de comprador, cierre de sesión, cambio de pedido) y una página pedida antes de un `reload` ya no se agrega a la lista nueva; las rutas de servidor llevan `no-store`, `nosniff`, CSP y `no-referrer` también en los errores, rechazan archivos de más de 10 MB (`maxBytes`) sin decodificarlos, acotan `Retry-After` y la descarga de la ficha no permite scripts; los componentes toleran cualquier forma de dato del servidor (texto, dinero e ids malformados no rompen el render ni muestran `$0.00` inventado) y la ficha imprimible no falla con un método llamado `constructor`/`__proto__`.

### Patch Changes

- dc79172: El modal del reto 3DS (`<PaymentChallenge>`) ahora es cuadrado y centrado: ancho `min(36rem, 100% - 2rem)`, alto máximo `min(90dvh, 40rem)`, centrado vertical y horizontal, overlay oscuro y scroll interno solo en el cuerpo (iframe); en móvil (<480px) ocupa casi toda la pantalla con 1rem de margen. Sin cambios en la lógica de cierre.
- Updated dependencies [358a1f4]
  - @asteby/storefront@0.14.0

## 0.19.0

### Minor Changes

- 3366ba7: Nuevo `<PostPurchaseAccountPrompt>` (`@asteby/storefront-react/account`): invitación a crear cuenta en la página de gracias, sin estilos propios (`data-sf-ppa-*`, `classNames`, `locale` es/en, `messages`). Recibe el correo del comprobante de la sesión (campo oculto, no editable), pide solo la contraseña (o el código por correo si la tienda no tiene contraseñas) y reutiliza `createAuthAction` (`register` / `otp-request` → `verify` / `otp-login`), así que la verificación, la cookie de sesión y la no-enumeración de cuentas son las de `<AccountAuth>`. Con verificación de correo, el pedido de invitado con ese correo aparece en «Mis pedidos» al confirmar el buzón.

### Patch Changes

- cac503c: fix(payments): el primer clic en PAGAR ya no muestra «Revisa los datos de tu tarjeta.» cuando el Brick de Mercado Pago falla la primera lectura (`getFormData`) aunque `card_tokens` respondió 201. El adaptador relee el formulario UNA vez antes de rendirse; todavía no se ha enviado nada al servidor de la tienda, así que no cambia la llave de idempotencia ni repite cobros (reglas de #1252 intactas).

  Si el formulario se retira mientras tokeniza o durante la espera de la relectura (error crítico → `fallback`, pago deshabilitado, remontaje, salida de la página), el token resultante ya no se envía al servidor y el estado puesto por quien lo retiró se conserva (antes un error de lectura pisaba el `fallback` con `ready`).

## 0.18.0

### Minor Changes

- 361af35: `AddressFields`: nueva prop opcional `neighborhoodList="select"`. Cuando el código postal tiene varias colonias, el campo pasa a ser una lista real (`<select>`) en vez de sugerencias en un `datalist`; con una sola colonia se rellena igual. Por defecto sigue el `datalist` (sin cambios para quien no lo active).
- 361af35: 3DS en modal real: `PaymentChallenge` ahora trae estilos por defecto en `payments.css` (`dialog[data-sf-challenge]`: casi pantalla completa, ancho completo en móvil, colores fijos porque la página del banco es blanca), no se cierra con Esc ni clic en el fondo mientras el pago está en curso, y muestra «Cancelar y volver al pago» solo tras `escapeAfterMs` (120 s, WCAG 2.2.1). `PaymentBrick` lo conecta a la nueva `cancelChallenge()` del hook: el resultado queda DESCONOCIDO (el banco pudo aprobar), así que conserva la llave de idempotencia, bloquea un pago nuevo (`blocked` / `payment_in_progress`) y verifica con `refresh` hasta la respuesta del banco; solo un rechazo, vencimiento o cancelación definitivos dan un intento nuevo. Si el navegador cierra el diálogo de todos modos (segundo Esc, gesto atrás de Android), la página ofrece volver a la verificación. El sondeo del reto sube de 60 s a 5 min. Mensajes nuevos `challenge.escape`, `challenge.escape_hint` y `challenge.left`.

### Patch Changes

- Updated dependencies [361af35]
  - @asteby/storefront@0.13.0

## 0.17.0

### Minor Changes

- 67ccba1: Cobro con tarjeta resiliente, generalizado desde store-protekauto para que ninguna tienda lo copie.

  `@asteby/storefront`: `StorefrontError` conserva lo que OPS manda en `error.*` (`retryable`, `retryAfter`, `checkoutId`, `cost`, `messageEn`) y se agrega `classifyPaymentError(err)` -> `{ kind, retryable }` sin textos, igual en servidor y navegador (honra `retryable:false` y los códigos `payment_provider_rejected`, `payment_provider_misconfigured`, `unavailable`, `invalid_state`). `PaymentAttemptStatus` suma `none` (solo de la ruta de estado de la tienda).

  `@asteby/storefront-react`: `createResilientTransport` (misma clave, consulta de estado, una sola petición ante `retryable:false`), `PaymentHttpError.retryable/kind`, `usePaymentRecovery` y `<PaymentRecovery>` (textos en es-MX sobrescribibles, alternativas desde las `choices`); `jsonPayRoute` y handlers que responden siempre JSON con `retryable` y `kind` y 500 en vez de 502-504; `/estado` sin sesión responde 200 `none`. Formulario de tarjeta estable: se monta una vez, `MountedPaymentForm.update({ amount })` (Mercado Pago: `controller.update`), cola de montajes con `create` acotado en el tiempo, sin remontar al teclear el correo ni durante el cobro; el hook sigue verificando ~2 min tras un resultado desconocido; `checkoutShouldRevalidate`. `AddressFields`: un solo escritor, respeta foco y edición del comprador, colonia solo si es única y marca sus eventos (`isAddressFillEvent`).

  Cambios que se notan (no es solo aditivo): los handlers responden 500 en vez de 502-504; los mensajes salen del catálogo (los textos propios de la tienda, como `messages.tooManyRequests`, se conservan); `/estado` sin sesión responde 200 `none` en vez de 404; el correo ya no remonta el Brick y un cambio de total actualiza el formulario en su sitio dentro de un `div` interno; con resultado indeterminado (también un 5xx sin cuerpo) PAGAR reusa la misma clave y los mismos datos, y un cambio de total espera; `PayErrorBody` exige `retryable` y `kind`; `AddressFields` rellena la colonia única y un campo enfocado vacío. Detalle en la sección «Cambios que se notan» del README de storefront-react.

### Patch Changes

- Updated dependencies [67ccba1]
  - @asteby/storefront@0.12.0

## 0.16.1

### Patch Changes

- Updated dependencies [005c658]
  - @asteby/storefront@0.11.2

## 0.16.0

### Minor Changes

- e73d62f: storefront-react/cart: agregado optimista en el cajón del carrito. `cartOptimistic` (`add`/`confirm`/`rollback`/`discard`), `useOptimisticAdd(fetcher)` para React Router, `useOptimisticCart`, `useOptimisticCartCount`, `describeAddFailure` y `optimisticLabels` en `CartDrawer`: la fila aparece al instante («Agregando…»), el cajón se abre sin robar el foco y, si falla, se revierte con el aviso «No pudimos agregar X: motivo». Precios y totales siguen siendo solo de OPS.
- a12788c: storefront-react: subruta `@asteby/storefront-react/fiscal` (+ `/fiscal/server`, `fiscal.css`): `FiscalIdentityFields`, `IdentityDocumentReader`, `InvoiceToggle`, `InvoiceStatusCard`, `loadFiscalContext` y `createInvoiceAction` (incluida la lectura del documento sin JS). storefront: el mock acepta `invoice_use` en `fiscal`.
- d56f4f5: storefront-react/checkout: `AddressFields` acepta `lockProvinceOnFill` — una vez que `lookupPostalCode` llena el campo de estado (sin pisar nunca lo que ya escribió el comprador), lo bloquea: un `<input>` queda de solo lectura y un `<select>` (con `provinces`) queda deshabilitado con un campo oculto que sigue enviando su valor. El comprador corrige el estado corrigiendo el código postal. Por omisión `false`: el campo llenado sigue editable como antes. Marca el elemento con `data-sf-locked="1"` para que la tienda lo estilice si quiere.

### Patch Changes

- Updated dependencies [9ae4581]
- Updated dependencies [a12788c]
  - @asteby/storefront@0.11.1

## 0.15.0

### Minor Changes

- 83e476b: storefront: conexión de la tienda con OPS. `StorefrontError.requiredScopes` y el código `insufficient_scope` (403), `client.token.introspect()` (GET /api/gw/_token), `diagnose(client)` (un aviso con la ruta de reparación si faltan alcances; nunca lanza ni imprime el token completo), `token` del cliente acepta `() => string`, y la subruta `@asteby/storefront/node` con `storefrontTokenFromEnv()` / `createFileTokenSource()` (`STOREFRONT_TOKEN_FILE`, `$CREDENTIALS_DIRECTORY/storefront_token`, relectura cada 30 s por mtime) y `connectStore().keepFresh()` (latido y rotación). Nuevo binario `npx @asteby/storefront connect --ops <url>` que canjea el código de conexión por TTY y escribe la clave de forma atómica con modo 0600. `CustomerCapabilities.unavailable_reason` / `missing_scopes`; el mock acepta `missingScopes`.

  storefront-react: `AccountAuth` y `createAuthAction` distinguen `store_misconfigured` (la credencial de la tienda no tiene permisos: mensaje es-MX al comprador y log en el servidor con la ruta de reparación) de `unsupported`; `loadAuthCapabilities` respeta `password:false` por falta de alcance.

### Patch Changes

- Updated dependencies [83e476b]
- Updated dependencies [4f10283]
  - @asteby/storefront@0.11.0

## 0.14.0

### Minor Changes

- 997243c: checkout: `DeliveryOptions layout="flat"` renderiza UNA sola lista de envíos, ordenada de menor a mayor precio, con los servicios repetidos deduplicados (se queda el más barato), las etiquetas más económico / más rápido / recomendado sobre las filas que las ganan, marca de paquetería, servicio, tiempo y precio por fila, sin `<details>` ni grupos, y con la tarifa elegida siempre visible. Nuevo helper `flatRates()`. `list` y `recommended` no cambian.

## 0.13.1

### Patch Changes

- 3a79b32: account: `<AccountAuth form={Form} />` acepta el `Form` real de react-router sin casts (`form` es `'form' | ComponentType<AccountFormProps>`; `AccountFormProps` se exporta desde `@asteby/storefront-react/account`).
- 64483ce: checkout: la fila «STP (transferencia SPEI)» muestra el logo real de STP (el que la propia empresa publica en stp.mx). SPEI no tiene logo publicado por Banxico ni por STP, así que `spei`, `clabe` y `banktransfer` conservan la insignia genérica de transferencia. Procedencia en `brands/LOGOS.md`.

## 0.13.0

### Minor Changes

- 638eed6: Pantalla de cuenta compartida: `<AccountAuth>` (`/account`, con `account.css` opcional) y, del lado servidor, `loadAuthCapabilities(sf)` (caché corta, degrada a `{ password: true, email_verification: false, otp_channels: [] }`) y `createAuthAction({ storefront, customerCookie, safeNext })` (`/account/server`) para entrar con contraseña, crear cuenta, verificar el código, entrar con código y recuperar la contraseña. Las tiendas solo conectan loader, action y componente. Requiere `@asteby/storefront` con los métodos de contraseña de `customer`.

### Patch Changes

- 4495334: checkout: Paquetexpress muestra su logo real (el wordmark que la empresa publica en su sitio, sobre su azul de marca) en lugar de la insignia tipográfica. Procedencia en `brands/LOGOS.md`.
- 39e1f61: checkout: la fila de transferencia SPEI/STP (y los alias clabe y banktransfer) usa una insignia genérica de transferencia bancaria (flechas + texto «SPEI») en lugar de un wordmark plano. No existe una fuente legítima y verificable del logo oficial de SPEI (Banxico no lo publica en URL estable y no está en Commons), así que no se incluye ni se imita; se documenta en `brands/LOGOS.md`.
- Updated dependencies [638eed6]
  - @asteby/storefront@0.10.0

## 0.12.0

### Minor Changes

- 4c5b2e6: `/checkout`: piezas nuevas para el formulario de pago, sin cambiar nada de lo existente. `ContactFields` y `AddressFields` (orden y `autocomplete` correctos, colonia y referencias como campos propios `neighborhood`/`reference` de la API, código postal primero con formato, estados y consulta por código postal puestos por la tienda; nada de país escrito en el SDK). `useFieldErrors` + `CheckoutField` + `ErrorSummary`: validación en línea con las reglas del HTML, texto del error bajo el campo, resumen enfocable al enviar y errores del servidor; sin JavaScript valida el navegador. `OrderSummary` (totales de `cart.cost` tal cual, envío pendiente/actualizando/gratis, impuestos incluidos como nota) y `OrderSummaryDisclosure` (resumen plegable para teléfono con el total, `<details>` nativo sin salto al hidratar). Estilos base en `checkout.css`.
- 44e15d8: Checkout más claro (auditoría UX de /pagar):

  - `/checkout`: `DeliveryOptions` acepta `layout="recommended"`: hasta tres tarifas con etiqueta (más económica, más rápida y «Recomendado», la de mejor equilibrio precio-tiempo) y el resto en «Ver más opciones (N)» agrupado por paquetería sin repetir el nombre; descarta servicios repetidos; se abre solo si la tarifa elegida está dentro (también sin JavaScript). Nuevos `recommendRates()` y `dedupeRates()`. `error` + `onRetry` para una cotización fallida. Por omisión (`layout="list"`) todo sigue igual. Texto de `partial` más amable.
  - `/payments`: el formulario de tarjeta se abre debajo de su propia fila (antes, después de todas las filas); la elección de pago y el punto de efectivo se recuerdan por carrito en `sessionStorage` (`rememberChoice`, por omisión sí con `scope`); `cashPointsVisible` limita los puntos a la vista; el correo del formulario de la página se pasa al Brick (`payerEmailField`, por omisión `email`) y Mercado Pago ya no muestra «Completa tu información / E-mail»; en página oscura el Brick monta su tema `dark` (`readPaymentScheme`, `colorScheme` en el adaptador) y lee más tokens `--sf-pay-*`. Botón: «Generar ficha de pago» con efectivo (`placeOrderCash`) y «Elige la entrega para continuar» sin entrega (`chooseDelivery`).

## 0.11.1

### Patch Changes

- 0178422: Checkout: el logo de Mercado Pago (y de cualquier proveedor) en las filas «Cuenta» y «Sin tarjeta» ya no se encima sobre el radio ni el texto: va en su propio espacio en línea (`data-sf-pay-icon="mark"`) en vez de la caja fija `icon` de la tienda. Se incluye el logo real de iMile (sitio oficial, ver `LOGOS.md`) y la insignia de SPEI, que sigue sin logo con condiciones claras, se dibuja más grande y legible.
- Updated dependencies [a890e3c]
  - @asteby/storefront@0.9.0

## 0.11.0

### Minor Changes

- a4eaa87: `/checkout`: `BrandMark` dibuja LOGOS REALES de marcas (FedEx, DHL, Estafeta, UPS, 99 Minutos, J&T, USPS, OXXO, 7-Eleven, Circle K, Soriana, Walmart, Chedraui, BBVA, Santander, Banorte, Citibanamex, HSBC, Scotiabank, Visa, Mastercard, American Express, Mercado Pago, PayPal, Apple Pay, Clip, Farmacias Yza) en lugar de insignias tipográficas. Van incrustados (sin peticiones de red), sin recolorear, sobre una placa blanca con filo sutil válida en tema claro y oscuro. Precedencia: `logo_url` del proveedor > logo incluido > insignia de respaldo (Paquetexpress, Redpack, SPEI y otras sin fuente con condiciones claras; ver `LOGOS.md`). Nuevas claves: `hsbc`, `scotiabank`, `bodegaaurrera`, `farmaciasguadalajara`, `farmaciadelahorro`; nuevo `brandLogo()` y atributo `data-sf-brand-source`. El ancho del logo sigue su forma (alto fijo): la insignia ya no es siempre 3:2. Aumenta el bundle de `/checkout` y `/payments` en ~112 KB (~38 KB gzip) por los logos.

### Patch Changes

- 16c636e: fix(pago): el formulario incrustado de Mercado Pago oculta su propio encabezado (`visual.hideFormTitle`). Mostraba "Tarjeta de crédito o débito" y las banderas de tarjetas aceptadas, que repiten lo que la tienda ya enseña en su fila de método de pago, y las banderas se veían cortadas (AMEX partido en dos líneas) al estrecharse el contenedor.

## 0.10.0

### Minor Changes

- 14274d0: Nuevo subpath `/checkout`: `DeliveryOptions` (tarifas de envío con marca y nombre comercial de la paquetería, llegada en días hábiles, insignias «Más económico» / «Más rápido», una sola nota de vigencia en la hora del comprador y esqueleto al recotizar) y un catálogo compartido de marcas (`BrandMark`, `brandName`, `brandKey`) para paqueterías, tarjetas, billeteras y puntos de efectivo. `PaymentMethodSection` dibuja las marcas (redes de tarjeta con `cardBrands`, puntos de efectivo, Mercado Pago en sus filas; `brandMarks={false}` para apagarlas) y ahora guarda la entrega antes de mostrar el total con cualquier forma de pago, no solo con tarjeta: el botón ya no muestra un total sin envío. Tarifa vencida o cambiada: `isQuoteChange` y `matchRate` para recotizar sin perder la dirección ni el servicio elegido, `DeliveryOptions requoted` y `syncDelivery` puede resolver `'requote'` (aviso, no error).

### Patch Changes

- Updated dependencies [14274d0]
  - @asteby/storefront@0.8.0

## 0.9.0

### Minor Changes

- f6c4953: `@asteby/storefront-react/payments` ahora cubre el «Método de pago» híbrido completo: `PaymentMethodSection` (filas por opción de OPS, tarjeta con formulario seguro dentro de la página, efectivo con puntos de pago, redirección para cuenta del proveedor y pagos sin tarjeta; degrada al envío normal sin JavaScript o si el formulario no carga; textos, iconos, clases y rutas por props; hoja opcional `payments.css`), las funciones puras `buildPayChoices`/`parseChoice`/`cashProviderData`/`checkoutToAttempt`/`payErrorResponse`/`voucherRows`, `paymentMethodMessages` (es/en) y ayudas de CSP (`paymentCspMode`, `paymentNonce`, `paymentCspHeaders`, `scriptHashes`/`imgHttps`). Nuevo subpath `@asteby/storefront-react/payments/server` con `createEmbeddedPayHandlers`: cobro de tarjeta, estado del pago y ficha de efectivo, parametrizados por callbacks de cookie/comprobante, con límite por IP, validación de origen y filas ocultables. Los montos salen siempre del total de OPS.

## 0.8.0

### Minor Changes

- b2ee62c: Nuevo subpath opcional `@asteby/storefront-react/cart` (y hoja `cart.css`): `CartDrawer`, el cajón lateral "Tu carrito (N)" para tiendas con OPS. Sin textos, rutas, moneda ni marca fijos (labels, paths, renderers, iconos y `classNames` por props); muestra `cart.cost` de OPS y muta por la acción de ruta de la tienda con formularios nativos (sin JavaScript) o un `Form` de fetcher inyectable. Incluye `openCartDrawer`/`closeCartDrawer`/`useCartDrawer`, `useOpenCartDrawerWhenDone` (abre al terminar un agregado) y `handleCartLinkClick` (el enlace de la cabecera abre el cajón, con `href` de respaldo). `<dialog>` modal con foco atrapado, Esc, clic fuera, scroll del fondo bloqueado y `prefers-reduced-motion`.
- 71e099c: Nuevo subpath opcional `@asteby/storefront-react/fitment`: compatibilidad de vehículos para tiendas de refacciones (catálogo marca → modelo → año → motor, clave de vehículo, opciones en cascada del selector, estado de compatibilidad `withFit`/`fitStatus`, tabla de compatibilidad y `safeRedirect`). Funciones puras sin textos ni marcas: los prefijos de etiqueta, el atributo de la tabla y las grafías de prioridad se inyectan con `fitmentConfig` y `parseCatalog`.

## 0.7.0

### Minor Changes

- 361ad9b: Scroll moderno compartido: `@asteby/metacore-theme/scrollbars.css` (barras delgadas y redondeadas en `currentColor`, claro y oscuro sin tokens nuevos, `overscroll-behavior` en diálogos y listas). `index.css` del tema ya lo importa, así que el admin de ops lo hereda al actualizar; `@asteby/storefront-react/ui.css` lo incluye inlineado desde la misma fuente.
- 361ad9b: Nuevo subpath `@asteby/storefront-react/ui` (y `ui.css`) con piezas de tienda reutilizables y sin dependencia de router: `Select` (listbox propio con mejora progresiva sobre `<select>` nativo), `Swatch` (muestra 2D plana para variantes: color, combinaciones o emoji; el catálogo manda sobre el nombre vía `parseSwatchAttribute`), `ThemeToggle` + `THEME_INIT_SCRIPT` (claro/oscuro sin parpadeo), `InstallApp` + `useServiceWorker` (PWA), y los estilos `.select`, `.check` y `.radio` basados en los tokens de la tienda.

  Motor de muestras genérico `createSwatchResolver` con diccionarios inyectados (el SDK solo trae colores básicos; los sabores/emojis los aporta la tienda), `optionHasSwatches`, mezclas de emoji apiladas y badge pastel de color con emoji.

### Patch Changes

- Updated dependencies [361ad9b]
  - @asteby/storefront@0.7.0

## 0.6.0

### Minor Changes

- 6653e4c: Exportador de tipos de sección al formato de OPS: `registry.toOpsSectionTypes()` / `sectionTypesToOps()`, validación local (`validateOpsSectionTypes`, `SectionTypesValidationError`) y `syncSectionTypes()` (PUT `/storefront/content/section-types` con token `sk_`). `defineSection` acepta `category` y `maxPerPage`.

### Patch Changes

- 52435d3: Las secciones aceptan la prop `image` como `{ url, alt }` (la forma que OPS publica) además de la URL suelta; antes la sección se descartaba con «must be a string».

## 0.5.0

### Minor Changes

- 7201b08: Componentes de disponibilidad (headless, accesibles, es/en por clave, SSR y sin JavaScript): `AvailabilityBadge` (tarjeta y ficha: «Agotado», «Quedan N», «Bajo pedido», «Preventa»), `VariantOptionState` (opción tachada con «agotado» para lector de pantalla), `RestockNotifyForm` («Avísame», `<form method="post">` que funciona sin JS), `CartLineProblem` y `StockConflictAlert` (409 `insufficient_stock` recuperable: conserva carrito y datos, foco al alert, «Ajustar a N» / «Quitar»), hook `useAvailability`. `AddToCartButton` acepta `availability` / `availabilitySource` (etiqueta del servidor, deshabilitado si no se puede comprar, tope `max_per_order`); `useProductOptions` expone `availability` por valor. `productJsonLd` / `productMeta` publican `schema.org availability` desde el estado del servidor (`LimitedAvailability`, `BackOrder`, `PreOrder` + `availabilityStarts`) con polyfill y sin publicar cantidades.
- 33f2583: Pago integrado y promociones, en dos subrutas nuevas sin estilos propios. `@asteby/storefront-react/payments`: `PaymentBrick` y hook `useEmbeddedPayment` (carga el SDK con la llave pública del servidor, envía solo el token al servidor de la tienda, estados approved / en revisión / ficha de efectivo con referencia y vencimiento / 3DS en `<dialog>` / redirección / rechazo con motivo accionable / error de red con reintento del mismo intento, idempotencia por intento, doble clic seguro, respaldo si el SDK no carga, tokens CSS `--sf-pay-*`), puertos reemplazables `PaymentFormAdapter` y `PaymentTransport` (`createFetchTransport`), `mercadoPagoBricksAdapter` (solo deja salir token, método, emisor, cuotas e identificación; nunca el monto), `loadPaymentSdk` (nonce, timeout, https y origen permitido), `paymentCsp` y `VoucherCard`. `@asteby/storefront-react/promotions`: `PromoPopup` (frecuencia por sesión / N días / versión, exclusiones de ruta, solo cliente tras hidratar, rastreadores, vigencia, disparadores por tiempo, página o scroll, `<dialog>` con foco, Esc y cierre de 44 px; el contenido llega como datos), `CartProgressBars`, `CrossSellModal` y `OrderNote` (con respaldo `<form method="post">` sin JS). Textos es/en sobrescribibles por clave.

### Patch Changes

- Updated dependencies [7201b08]
- Updated dependencies [f69aa91]
  - @asteby/storefront@0.6.0

## 0.4.0

### Minor Changes

- 3a3f97f: `defineMockup({ kind, match?, data?, describe?, render })` y `createStoreMockups(definiciones, { base?, labels? })`: el contrato de un mockup de tienda en un archivo y el registro + `resolveKind` listos para `<MockupProvider {...storeMockups}>`. Las piezas base (`TireMockup`, `PartMockup`, `SupplementMockup`, `GenericMockup`) se reutilizan tal cual o se reemplazan; la API publicada no cambia. El suplemento ya no corta palabras largas (CREATINA MONOHIDRATADA → "MONOHIDRATA…"): ajusta la letra a la palabra más larga (`wrapMockupText(..., wordMax)` y `mockupWordMax`).

## 0.3.0

### Minor Changes

- f9eea88: Mockups de respaldo para productos sin imagen. `@asteby/storefront/mockup` (puro, sin DOM): `resolveMockupKind` (atributo `mockup_kind` → atributos de llanta/refacción → palabras en tipo, categoría y etiquetas → `generic`, con reglas configurables) y extractores tipados (`tireMockupData`, `partMockupData`, `supplementMockupData`, `genericMockupData`, `mockupDataFromProduct`) que solo leen lo que trae el producto, nunca precios, con textos limpios y recortados. `@asteby/storefront-react/mockups`: `<ProductImage>` usa la imagen de OPS (`Image` con `alt`, tamaño y `priority`) y si no hay dibuja un SVG SSR sin JS ni red (`role="img"` + `<title>` que dice "Ilustración de referencia"; `alt=""` lo vuelve decorativo): llanta con medida en cifras e índices, ficha de refacción con número de parte y compatibilidad, bote/frasco/bolsa de suplemento con sabor y presentación, y caja genérica con monograma. Registro extensible (`createMockupRegistry`, `registerMockup`, `MockupProvider` con `resolveKind` y textos), `MockupFrame`/`MockupText` para mockups propios y tema por variables CSS (`--mockup-bg`, `--mockup-ink`, `--mockup-accent`…) que heredan del tema de la tienda y soportan modo oscuro.

### Patch Changes

- Updated dependencies [01d87e3]
- Updated dependencies [f9eea88]
  - @asteby/storefront@0.5.0

## 0.2.0

### Minor Changes

- 21994a8: Primitivos headless de sucursales: `useGeolocation` (solo bajo acción del usuario, errores tipados), `useNearestLocations`, `useSelectedLocation` ("Mi sucursal" en `?sucursal=` y localStorage, nunca cookie), `LocationList`, `LocationPicker`, `OpenStatus`, `DirectionsLink`, `PickupOption` y `NearestLocationForm` (GET a `?cp=` sin JavaScript). Sin estilos, SSR-safe y sin dependencias nuevas; con cero sucursales renderizan `null`.

### Patch Changes

- 270b5d8: `localBusinessJsonLd` ya no emite `openingHours` inválido con horarios de texto libre: solo se emite si cada token es sintaxis schema.org estricta (o si hay `opening_hours` estructurado), y `geo` solo con coordenadas válidas. Nuevo helper `openingHoursJsonLd`.
- Updated dependencies [270b5d8]
- Updated dependencies [21994a8]
  - @asteby/storefront@0.4.0

## 0.1.2

### Patch Changes

- Updated dependencies [0c43cc2]
  - @asteby/storefront@0.3.0

## 0.1.1

### Patch Changes

- Updated dependencies [63e03d2]
  - @asteby/storefront@0.2.0

## 0.1.0

### Minor Changes

- b0a30c2: Nuevo paquete `@asteby/storefront-react` (React 19, apto para SSR): `StorefrontProvider`/`useStorefront`; `CartProvider`/`useCart` con altas, cambios y bajas optimistas con reversión, id del carrito en la cookie `sf_cart` (`getCartIdFromCookie` para los loaders) e `initialCart` para hidratar; componentes `Money`, `Image` (srcset responsivo, diferida salvo `priority`), `ProductPrice` con precio de comparación, `useProductOptions`/`VariantSelector` y `AddToCartButton`; SEO con meta y JSON-LD (Product, Organization, LocalBusiness por sucursal, BreadcrumbList, FAQPage, CollectionPage) y `<JsonLd>` escapado; registro de secciones con esquema (`defineSection`, `Sections`, exportación a JSON Schema) y tema en servidor (`themeToCss`, `<ThemeStyle>`).

### Patch Changes

- Updated dependencies [b0a30c2]
  - @asteby/storefront@0.1.0
