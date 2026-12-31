# @asteby/metacore-ui

## 2.45.0

### Minor Changes

- 09ae86d: View profiles: the host says, per surface (`table`, `card`, `form`, `detail`), what is main, what waits one tap away and what an organization does not use (`view_profile` and `view_levels` in the metadata). Without `view_profile` nothing changes.

  - Tables: secondary columns start hidden and stay in the column picker; `off` columns are not created, so no picker, header menu or filter offers them.
  - Phone cards have their own level: secondary values open with "Ver más", `off` ones never show. The kanban card follows the same level.
  - Record dialog, detail and `DynamicForm` (new `viewMeta` prop): the main fields first, in one plain list up to 12, then "Más campos (N)" (`viewProfile.moreFields`). Secondary relations fold into one line with their count. Fields that are not on screen are neither sent nor emptied; a server error on one of them opens and focuses it.
  - Data held in an `off` field is announced with one quiet line, "Hay N datos más" (`viewProfile.moreData`), that opens it for that record.
  - What each person shows or hides in a table is now remembered in their browser, per organization, user and model, and "Restablecer columnas" undoes it from the picker and the header menus.
  - The column picker stays open while choosing several columns and no longer cuts long names.
  - `DynamicForm` marks the fields a rejected `onSubmit` names (`errors`) instead of letting the error go unseen; child rows say why a save failed.
  - New exports: `viewLevel`, `hasViewProfile`, `sortByViewOrder`, `columnCardLevel`.

## 2.44.0

### Patch Changes

- 09d39ae: Glass is translucent again everywhere: header, toasts, cards, menus, dialogs and sticky cells recover their blur on every screen size. The bulk actions bar and the pill tabs are frosted again too. Only layers with `data-surface="cover"` are opaque. The sticky header and sticky cells now really blur what scrolls under them: the main panel no longer has a blur of its own, which left the sharp text visible.
- Updated dependencies [09d39ae]
  - @asteby/metacore-theme@2.44.0

## 2.43.0

### Minor Changes

- 454da38: Phones: less covered content.

  - theme: with `glass`, the card of an unstyled custom toast (`toast.custom` with `.bg-card`) is opaque too.
  - ui: on touch (`pointer: coarse`), `PopoverContent` no longer focuses the search box of a list when it opens, so the on-screen keyboard does not cover the options. A mouse keeps the focus on the box, popovers without a search box are unchanged, and a caller's `preventDefault()` in `onOpenAutoFocus` still wins.
  - runtime-react: `RecordPicker` and the icon picker follow the same rule, and `ProductPicker` ignores `autoFocus` on touch. Opening a `RecordPicker` with a hardware keyboard still focuses its box.
  - runtime-react: `DashboardFilters` takes one row on phones while folded: the period dates are inside the toggle and Refresh is icon only. The full period line shows when the filters are open. Desktop is unchanged.
  - runtime-react: infinite scroll works when the list mounts after its loading skeleton (`DynamicTable`, `DynamicRelation`, Kanban lanes). The observer was created only on the first render.
  - runtime-react: the empty-totals hint of `DocumentEditor` no longer mentions a table when lines are cards (new text key `documentEditor.totals_empty_phone`).
  - agent-workspace, ai-chat: the floating chat button stays above `--app-bottombar-h`, and hides below 768px while a `data-surface="cover"` layer or a `data-mobile-fullscreen` dialog is open. `fabStyle.bottom` of `useDraggableFab` is now a CSS string.

- 454da38: `ProductTile`: optional `layout` (`card` default and unchanged, `compact`, `row`) and `trailing` (controls at the right edge of a `row`, outside the clickable area). `ProductTileSkeletonGrid` accepts the same `layout`. New `PRODUCT_TILE_LAYOUTS` / `ProductTileLayout`, so addons can detect support.

  Phones: `ResponsiveDialog` with `mobile='fullscreen'` stays above the on-screen keyboard; the `Dialog` close button has a 44px touch area; `DataTableBulkActions` is opaque and fits the viewport and the safe area; the `MasterDetailShell` detail is an opaque layer and the list under it is `inert`; `PillTabsList` is opaque in glass.

### Patch Changes

- Updated dependencies [454da38]
- Updated dependencies [454da38]
  - @asteby/metacore-theme@2.43.0

## 2.42.0

### Minor Changes

- bb4fe69: ResponsiveDialog / Modal / FormModal: extensiones aditivas para absorber los casos de addons y host. Nuevos `size` (`2xl`, `3xl`, `5xl`, `6xl`, `7xl`), passthrough a Radix Content (`onCloseAutoFocus`, `onEscapeKeyDown`, `onPointerDownOutside`, `onInteractOutside`, `contentProps` con `data-*`/`style`/`className`), `footerClassName`, `footerLayout` (`end` | `between`) y `bodyFlush`. Defaults = comportamiento actual.

## 2.41.0

### Minor Changes

- 7c483d3: Add per-file primitive entry points (`@asteby/metacore-ui/primitives/*`, with types) so consumers can import `button`, `sheet`, `dialog`, `segmented-control`, etc. without pulling `react-i18next` or `react-hook-form`; the `./primitives` barrel is unchanged. Add the `NativeSelect` primitive (native `<select>` with shadcn styling, works without JS/SSR), exported per file at `primitives/native-select`.

  Also add `NativeSelectBase` (per file at `primitives/native-select-base`): the same markup and `data-slot` hooks as `NativeSelect` with no default utilities and no `tailwind-merge`/`clsx`, for consumers that style the control with their own CSS. `NativeSelect` is now `NativeSelectBase` plus the shadcn utilities merged with `cn`; its output is unchanged.

## 2.40.0

### Minor Changes

- a779779: ui: `Tone`/`toneClasses`/`toTone`/`toneVar`, `ToneBadge`, `ToneDot`, `ToneAlert`, `Delta` (i18n `ui.delta.*` es/en) y `KpiCard` en `@asteby/metacore-ui/shared`, y `FloatingNumpad` (teclado numérico flotante sobre `VirtualKeyboard`) en `/touch`. charts: `Sparkline` admite `responsive` y `endDot` (punto final fuera del SVG, sin deformarse).

### Patch Changes

- Updated dependencies [a779779]
  - @asteby/metacore-theme@2.40.0

## 2.39.0

### Minor Changes

- d90bf4e: ui: `ProductTile` acepta `imageAspect` (relacion del recuadro, default `4 / 3`), `code` (SKU en mono) y `footer`; `ProductTileSkeletonGrid` acepta `imageAspect` y `fill` (sobredibuja y recorta para llenar el area); nuevo `Pagination` independiente de TanStack (`page`, `pageCount`, `onPageChange`, tamano de pagina opcional) y `DataTablePagination` pasa a ser su adaptador. runtime-react: se exporta `useInfiniteScrollSentinel` (y `dedupeById`) con sus tipos. Sin cambios de comportamiento por defecto.

## 2.38.0

### Minor Changes

- 98d6b64: Searchable select: a static `select` field with more than 8 options (or `searchable: true`) renders a combobox with a search box instead of a flat dropdown, in `DynamicForm`, `DynamicRecordDialog`, the action modal and line-item cells.

  - `runtime-react`: new `SearchableSelectField` (thin configuration of `RecordPicker`), `isSearchableSelect`, `filterSearchableOptions`, `SEARCHABLE_SELECT_THRESHOLD`. Matching is case- and accent-insensitive over label, code (value) and option `description`; matches are highlighted; the list is windowed over 100 rows; optional fields get a clear button; full keyboard and ARIA combobox/listbox support. `ActionFieldDef` / `FieldDef` gain `searchable` (kernel `FieldDef.searchable`, `false` keeps the flat select) and `searchThreshold`; options gain `description`. `RecordPicker` gains `highlightQuery` and 44px touch rows. The multi-select picker now uses the same accent-insensitive filter.
  - `ui`: new `normalizeSearchText`, `matchesSearch`, `splitHighlight` (lib). The column-filter value combobox now also matches the visible label (it only matched the raw value), ignoring case and accents.

  Backward compatible: short lists keep the flat `Select`; hosts that do not send `searchable` get the combobox only above the threshold.

## 2.37.1

### Patch Changes

- 5dae350: `createHostApiClient(api, { defaultHeaders })`, `useHostApiClient({ defaultHeaders })` y `headers` por llamada (`X-Correlation-ID`...), aditivo. El host descarta las cabeceras que posee (Authorization, X-Organization-ID, X-Branch-ID, Accept-Language, Cookie...; `PROTECTED_HOST_HEADERS`). `HostApiRequestOptions.headers` en sdk. Ademas sdk, genui, ui y runtime-react reescriben en postbuild sus imports relativos de `dist/` con extension (`.js`) para que Node ESM los resuelva.
- Updated dependencies [5dae350]
  - @asteby/metacore-theme@2.37.1

## 2.37.0

### Minor Changes

- f1a8458: Estados de carga que siempre resuelven: nuevo primitivo `<LoadState>` y hook `useLoadingGuard` (timeout configurable, error con boton de reintentar, `aria-busy`/`aria-live`, textos i18n `loadState.*` es/en). Usado en el esqueleto de `AppSidebar` (props `isError`/`onRetry`/`loadTimeoutMs`), `DashboardGrid` (`loadTimeoutMs`; un lote que falla ahora muestra error con reintento en vez de tarjetas vacias) y `DynamicTable` (`loadTimeoutMs`; metadata y lista).
- c1d0bf9: Las rutas fijas `/api/...` ya no ignoran el baseURL del host: el beacon de salida de llamadas y el atlas de mapas del workspace usan el cliente inyectado (`apiBaseUrl` opcional en el host, o `http.defaults.baseURL`), y `resolveTillImageUrl` acepta una base de media configurable. Sin cambios para quien no configure nada.
- 3a77028: Skeletons por tokens y densidad: `Skeleton` toma el radio de `--skeleton-radius`; nuevos `SkeletonRow`/`SkeletonList` dimensionados por `--skeleton-row-h`, `--skeleton-avatar` y `--skeleton-line-h`, que se compactan con `data-ui-density='compact'` (tokens en `@asteby/metacore-theme`). El dropdown de notificaciones muestra filas esqueleto del tamano de la fila real en vez de texto; el esqueleto de `inbox` usa los mismos tokens.

### Patch Changes

- Updated dependencies [3a77028]
  - @asteby/metacore-theme@2.37.0

## 2.34.0

### Minor Changes

- deadc55: Contraste dinámico WCAG: primitivo único `onColor` / `pickBacking` / `ensureContrast` / `imageTone` (+ hooks) en `@asteby/metacore-theme`, tokens `--tone-*` / `--on-tone-*` con prueba de pares, vectores de conformidad compartidos con el kernel Go. `Badge` acepta `color` de runtime. Maps: texto de burbujas y chips con `onColor` (antes blanco sobre rosa/ámbar), avatar de logo elige fondo según el tono del logo (logo blanco sobre color de marca) y usa píldora para logos apaisados, etiquetas del mapa oscuro elevadas a ≥ 4.5:1, y la lista del panel de área llena todo el alto del panel (sin max-height fijo) con sombras de scroll.

### Patch Changes

- Updated dependencies [deadc55]
  - @asteby/metacore-theme@2.34.0

## 2.33.0

### Minor Changes

- 54a5658: Add the shared `AddonLogo` primitive (ui/primitives): addon/provider logos fill a padded white tile with `object-contain` (inset ring instead of a layout-eating border), so wide, tall, SVG and transparent-PNG logos are never cropped. `AddonConfigSurface` gains an optional `logo` slot for the "Configurar <addon>" header.
- 48f66ab: Notificaciones pro "saber a dónde ir": `NavBadge` (tono por severidad info/attention/urgent/critical, tope 99+, aria-label con el número exacto, pulso solo con motion-safe), `NavLinkItem.badge` acepta `NavBadgeValue` y `badgeId`, `AlertCard` (KPI con CTA), `useNavBadges` (un batch a `/nav/counts`, refresco por realtime, sin polling), `applyNavBadges` (carpetas suman deduplicando por id), `useDocumentAttention` (título "(99+) App" + punto en favicon) y el sistema de vistas: `ModelView`, `ViewSwitcher` (Tarjetas | Datos | Mapa opcional, etiqueta de tarjetas sobreescribible por manifest), `ViewToolbar` (búsqueda, chips rápidos, contador+orden, vistas guardables por usuario), estado de filtros compartido por URL entre modos y `ConfigurableCard` definida por `CardSpec`.

## 2.32.2

### Patch Changes

- 83236c3: Table identity polish: initials skip separator tokens ("local · c967abad" → "LC", not "L·"); rounded (logo) avatar cells use object-contain so wide logos are not cropped; the sticky Acciones column paints an opaque background so chips no longer bleed underneath on translucent themes.

## 2.32.1

### Patch Changes

- c30b3ce: Booleanos opcionales con NULL: el panel ya no convierte NULL en `false` ni lo pinta como «No».

  El kernel v0.248.4 (metacore-kernel #573, ops #2252) conserva NULL en los booleanos opcionales del CRUD dinámico y Get/List devuelven `null`. Ejemplo real: `mp_payments.sandbox` usa NULL para «modo desconocido»; si un operador editaba esa fila y el formulario mandaba `false`, un pago de prueba pasaba a parecer real.

  - **Formularios y modales de acción** (`DynamicRecordDialog`, `DynamicForm`, `GenericActionModal`/wizard, renglones de `DynamicLineItems`): un booleano opcional que llega en NULL se siembra `null` (no cae al default ni a `false`). Si el usuario no lo toca, la llave **no viaja** en el payload. Sí / No viajan como `true` / `false`; elegir «Sin definir» manda `null` JSON (nunca `""` ni el texto `"null"`). Con `editPayload: 'declared'` el null del booleano opcional se conserva (antes pasaba a `''`).
  - **Control de tres estados** `TriStateBooleanField` (Sí / No / Sin definir) sobre `SegmentedControl` de metacore-ui: `radiogroup` accesible con flechas, i18n es/en (`common.yes`, `common.no`, `common.unset`). Se carga diferido (`React.lazy`) para no sumar al shell. Se usa cuando el booleano no es `required` y el servidor lo declara `nullable: true` (el kernel lo sirve en los campos que deriva) o el registro lo trae en NULL; así un flag opcional de una acción sin `nullable` sigue con su switch. **En ops hoy el modal que arma desde las columnas (`backend/services/metadata.go`) no sirve `nullable` ni `defaultValue`, así que ahí el control de tres estados sólo aparece cuando el registro ya trae NULL**; los demás booleanos opcionales siguen con su switch. El radiogroup toma la etiqueta visible y traducida por `aria-labelledby` (`FieldLabel` acepta `id`). Los booleanos `required` siguen con switch/checkbox de dos estados y su comportamiento no cambia. Los defaults al crear no cambian; si al crear se elige «Sin definir», la fila toma el DEFAULT de la columna (ops `applyColumnDefaults`), no necesariamente NULL.
  - **Modales de acción**: un booleano NULL del registro que no se tocó ya no viaja al endpoint de la acción (antes iba `false` o el default).
  - **Celdas y vistas**: NULL se pinta «—» (nombre accesible «Sin definir»), igual que `formatDisplayValue`, en la celda de `DynamicTable`, la vista y el campo de solo lectura del registro, y la celda legacy de starter-core. `false` sigue siendo «No».
  - **Filtro booleano**: se agrega la opción «Sin definir», que viaja como `f_<col>=NULL` (`OpNull` del dialecto de filtros de ops del kernel, `IS NULL`). «No» sigue siendo `= false` y excluye NULL a propósito: el kernel no tiene OR entre operadores, así que en el filtro booleano (`ColumnFilterControl` de metacore-ui) Sí / No / Sin definir son excluyentes. El filtro por carril del kanban (`cardMatchesLaneFunnel`) también hace casar `NULL` con tarjetas cuyo valor es `null` explícito (no con columna ausente ni `''`). Los ids de etiqueta del control son únicos por instancia (`useId`).

## 2.32.0

### Minor Changes

- 83720b0: `ProductThumb` y `ProductPreview` (subpath `/shared`): la foto del producto de las apps de administración. Relación de aspecto fija, `object-contain` sobre superficie suave, carga diferida, shimmer, fallback con inicial/ícono cuando no hay imagen o falla (respeta que un host reintente otra derivada antes de caer al fallback), `zoomable` con visor en diálogo y badge de cantidad. `ProductPreview` jerarquiza nombre, variante, SKU, cantidad y precios y degrada a «Producto no disponible» si el producto ya no existe. Tema claro/oscuro por tokens.

## 2.31.0

### Minor Changes

- fc5268f: `ActionBar`, `PageShell` y `BackLink` en `@asteby/metacore-ui/shared`, y `PageHeader` móvil (PR S-2 del plan UI/UX móvil). `ActionBar` deja una sola primaria, colapsa las secundarias en «⋯» por ancho medido (`ResizeObserver`) con `maxVisible` como tope, abre el «⋯» como bottom sheet bajo `md` y manda las destructivas al final del menú, en rojo y con confirmación. `PageHeader` se acomoda por container query (`@md`), suma `leading`, `subtitle` y `titleKind='identifier'` (una línea con `truncate`); los títulos de texto ahora envuelven en vez de truncarse. El botón de cerrar de `Sheet` gana área táctil de 44px con `pointer: coarse`. Se exporta el planificador puro `planActionBar` para los adaptadores (S-4).
- 9b86c0f: Guardas móviles (PR S-1 del plan UI/UX móvil): `SidebarInset` y el `<main>` de `AuthenticatedLayout` recortan el desborde horizontal (`overflow-x-clip`, `min-w-0`) para que una fila ancha ya no arrastre el header; `Button` amplía su área táctil a 44px con `pointer: coarse` sin cambiar su aspecto; `HeaderActions` acepta `overflowBadge="dot"`; se exporta `MOBILE_BREAKPOINT` desde `hooks`.
- 1f87680: `ResponsiveDialog` en `@asteby/metacore-ui/modal` (PR S-3 del plan UI/UX móvil): diálogo centrado desde 768px y bottom sheet por debajo (asa, deslizar para cerrar, `max-h-[92dvh]`, cuerpo con scroll, pie sticky con safe-area y teclado). El pie es declarativo con jerarquía fija (`primary`, `secondary`, `destructive` con confirmación integrada y `extra` del host). `Modal` y `FormModal` pasan a montarse encima, con las mismas props más `footerActions`/`mobile` y `footerExtra`; en móvil ahora se abren como bottom sheet (`mobile='dialog'` conserva el centrado). En `@asteby/metacore-sdk`: `ModalProps.footerExtra` y `ActionModalProps.footerExtra` opcionales (`ModalFooterAction[]`), para que el host añada acciones al pie sin portales.

## 2.29.0

### Minor Changes

- 08a7add: Primitivos táctiles sin marca en `@asteby/metacore-ui/touch`: `VirtualKeyboard` (layouts `text`, `numeric`, `email`, con shift, teclas ≥60 px y accesible), `TouchButton`, `TouchGrid` con target mínimo configurable, y los hooks `useIdleReset(seconds, warnSeconds, onReset)` y `useWakeLock`. Leen `--touch-min-target` y `--touch-font-scale` de `@asteby/metacore-theme/touch`.

## 2.28.0

### Minor Changes

- 944dd83: Contraste WCAG AA garantizado en los tokens.

  - `@asteby/metacore-theme`: nuevo módulo `contrast` (`contrastRatio`, `composite`, `flatten`, `ensureContrast`, `mostReadable`, `parseColor`) exportado también en `@asteby/metacore-theme/contrast`. Tokens claros/oscuros/glass ajustados para AA: `--primary`, `--accent-foreground`, `--destructive`, `--success`/`--warning`/`--info` (texto y badge), `--input` como borde de control a 3:1, `--ring` legible al 50 % en oscuro, `--primary-foreground`/`--destructive-foreground` oscuros sobre los tonos claros del modo oscuro. Nuevos `--success-foreground`, `--warning-foreground`, `--info-foreground`, `--chart-6..8` y `--color-widget-*` (series de gráficas ≥ 3:1 en ambos modos). `preset.ts` vuelve a reflejar `tokens.css`. La prueba `tokens-contrast.test.ts` mide cada par (en glass, sobre la superficie compuesta y los extremos del degradado) y falla CI por debajo de AA.
  - `@asteby/metacore-app-providers`: `applyBranding` deriva la marca con contraste garantizado: en oscuro el primario sube de luminosidad hasta 4.5:1 como texto (marcas profundas como navy o índigo ya no se pierden en el lienzo), el texto sobre el primario siempre cumple 4.5:1, el anillo de foco se calcula para 3:1 al 50 % y `--input` para 3:1. Nueva función pura `deriveBrandTokens(primary, accent, mode)`.
  - `@asteby/metacore-ui`: `generateBadgeStyles` (badges de opciones por color) aclara/oscurece el texto hasta 4.5:1 sobre su fondo teñido; colores navy, pizarra o vino ya no desaparecen sobre tarjetas oscuras.

## 2.27.0

### Minor Changes

- 019192d: Vista previa de enlaces en `shared`: `LinkPreviewCard` (variantes `compact`/`row`/`rich`/`hero`, imagen lazy con aspect-ratio fijo, skeleton/blur, fallback favicon+dominio+inicial, fecha relativa con `<time>`, badges, tarjeta clicable accesible con enlace externo secundario), `FaviconAvatar`, `SourceBadge`, `MediaGrid` (feed responsivo en grid o lista) y los helpers `formatRelativeTime` y `domainFromUrl`. Solo tokens de tema; nunca hacen fetch a sitios externos: los metadatos vienen del backend y `resolveImageUrl` permite pasar las imágenes por un proxy propio.
- bdc8a60: Nuevos primitivos sin colores fijos y accesibles: `DataState` (loading/empty/error/forbidden/offline/stale/partial/demo con reintento), `PageHeader` (título, badges, acciones y menú «⋯»), `QrCodeFrame` (QR fácil de escanear: fondo blanco forzado, zona de silencio, escalado nítido, estados de carga/vencido) en `shared`, y `SegmentedControl` (radiogroup con teclado) en `primitives`. `PillTabsTrigger` acepta `count` para pestañas-filtro con contador.

## 2.25.0

### Minor Changes

- b616c74: Nuevo subpath `@asteby/metacore-ui/profile` (también desde la raíz): kit de primitivos para pantallas de detalle de personas/entidades, pensado primero para móvil. `ProfileHeader` (cabecera que flota sin tarjeta propia), `SectionCard`, `StatStrip`, `DefinitionList`, `RecordList`/`RecordRow` (fila de registro con chip de estado; botón de ancho completo con `onOpen`), `ContactLink`, `EmptyState` y `PillTabsList`/`PillTabsTrigger` (pestañas con scroll horizontal, fijas arriba).
- a8b3bce: Button: tamaños opt-in `comfortable`, `comfortable-lg` e `icon-comfortable` (los actuales no cambian) y estado `:active` (`scale .98`, desactivado con `motion-reduce`). Sidebar: el contenedor fijo y la hoja móvil respetan `--app-topbar-h`, `--app-notice-h` y `--app-bottombar-h` (default 0, idéntico a antes si no se definen).

## 2.24.1

### Patch Changes

- 66d82f5: `loadGlyph` ya no revienta con «Cannot read properties of undefined (reading '__iconData')» cuando el chunk de un glifo da 404 y el import resuelve `undefined`: devuelve `null` y se reintenta en la siguiente visita.

## 2.24.0

### Minor Changes

- 4371f2c: PIT-044: el menú lateral se filtra por los permisos efectivos del rol. `@asteby/metacore-ui` agrega `filterNavGroups`, `NavLinkItem.requires` y la prop `isItemVisible` de `AppSidebar`; `@asteby/metacore-runtime-react` agrega `useNavItemVisible`, `isNavItemAllowed`, `capabilityForNavItem` (una entrada `/m/<modelo>` exige `<modelo>.index`; las demás rutas no se bloquean) y `useNavigation` respeta `NavItem.requires`; el `AppSidebar` de starter-core lo aplica. Sin `PermissionsProvider` (o con `isAdmin`) no se oculta nada.

## 2.23.0

### Minor Changes

- 80ff0ba: Recargar ya no parpadea ni mueve nada por el tema o los íconos.

  - theme: `@asteby/metacore-theme/boot` con `themeBootScript()`, un script inline para el inicio de `<head>` que vuelve a pintar, antes del primer frame, el tema que el usuario vio la última vez (claro/oscuro, `data-ui-*`, clases `font-*`, variables de marca y la hoja de superficies). En la primera visita sigue `prefers-color-scheme`. `ThemeProvider` guarda ese estado (`persistBoot`, activo por defecto) y reactiva las transiciones cuando monta; no toca `<html>` si la clase ya es la correcta.
  - ui: registro de glifos compartido en `@asteby/metacore-ui/icons` (`Glyph`, `getGlyph`, `loadGlyph`, `preloadGlyphs`, `registerGlyphs`). Un glifo visto antes se dibuja en el primer render desde localStorage, cada nombre conserva un solo componente y, mientras uno nuevo carga, `<Glyph>` ocupa su tamaño con un `<svg>` vacío. `resolveIconName` usa el mismo registro.
  - runtime-react: `DynamicIcon` dibuja con `Glyph`, así que las acciones de tabla y los menús ya no aparecen sin ícono para después empujar el texto, tampoco al volver a abrir un menú. Los nombres con dígito (`Trash2`, `Building2`) resuelven su glifo. `DynamicTable` precarga los íconos de las acciones al recibir la metadata.
  - app-providers: mientras `/org/branding` responde, `PlatformConfigProvider` usa la marca cacheada, no los defaults, y solo vuelve a pintar los tokens cuando cambia claro/oscuro; aplicar la marca o la fuente no escribe en `<html>` si el valor no cambió.

### Patch Changes

- afce99b: Kanban de pipelines a nivel pro.

  - **La tarjeta arrastrada queda bajo el cursor.** El `DragOverlay` de dnd-kit se pinta en `<body>` (`PortalDragOverlay`, exportado). Con el tema glass, el panel de la página tiene `backdrop-filter` y se volvía el bloque contenedor del overlay `fixed`, que aparecía desplazado a la derecha y abajo. Lo mismo para la barra de acciones masivas de las tablas, el modal de instalación del marketplace y el veil de licencia.
  - **Las columnas no permitidas se marcan al levantar la tarjeta y no aceptan el drop.** `isTransitionAllowed` sigue la misma regla que `StageMachine.Allows` del kernel: sin `transitions` en la metadata no hay restricción; una lista vacía no permite movimientos entre etapas; una tarjeta sin etapa (o con una ajena a la máquina) puede ir a cualquier etapa. Soltar en una columna no permitida devuelve la tarjeta a su lugar, sin petición ni toast.
  - **Movimiento optimista con rollback animado.** El movimiento corre sobre `useOptimisticMutation`; si el servidor lo rechaza, la tarjeta vuelve a su columna con `useFlipAnimation` (nueva opción `shouldAnimate`) y un toast con el motivo. El drop anima la tarjeta hasta su nuevo lugar.
  - **Totales por columna.** El encabezado muestra el conteo real del servidor y la suma de cada columna que declara `display_config.aggregate`, en la moneda de la org, y se recalculan en vivo mientras un movimiento está en curso.
  - **Tarjetas sin filas vacías.** Un campo sin valor (o con un uuid sin resolver) no se pinta como "Canal: —"; la tarjeta muestra los siguientes campos que sí tienen valor. La búsqueda por columna encuentra una relación por su nombre.
  - **Auto-scroll horizontal y teclado.** Cerca del borde el tablero se desplaza solo; con teclado, Espacio/Enter levanta la tarjeta, ←/→ cambian de columna y Escape cancela, con anuncios para lector de pantalla.
  - `DynamicKanban` y `DynamicTable` toman la moneda y la zona horaria del `OrgRuntimeProvider` cuando no llegan por prop (antes el dinero caía a USD).
  - `useApi()` reenvía al cliente del host exactamente los argumentos recibidos, sin un `config` `undefined` al final.

## 2.22.0

### Minor Changes

- 7128a39: Primer pintado estable del shell al recargar.

  - runtime-react: `usePersistedQuery` y `createPersistedSnapshot`. Una query sembrada desde localStorage (versionada y con scope por org/usuario): el primer render ya tiene el último valor, se revalida una vez por carga en segundo plano y cada valor nuevo (refetch o `setQueryData`) se vuelve a guardar.
  - ui: `resolveIconName` guarda los datos de cada glifo Lucide cargado y en la siguiente carga lo dibuja sin Suspense, sin pasar por el ícono de reserva. Los nombres con dígito (`Undo2`) resuelven a su glifo (`undo-2`). Las carpetas del sidebar que el usuario dejó abiertas siguen abiertas al recargar.
  - sdk: `MetacoreProvider` acepta `cacheScope` y exporta `catalogCacheKey(scope)`, para que el catálogo persistido no se comparta entre orgs o usuarios del mismo origen.

- 9292ef9: Los toasts se cierran con una "x" al estilo de macOS. El `Toaster` de `@asteby/metacore-ui/primitives` agrega a cada toast (success, error, info, warning, loading, con acción y `toast.custom`) un botón circular de 18 px en la esquina superior izquierda, de vidrio con los tokens del tema, que aparece con fade y escala al pasar el mouse o enfocar con teclado y queda siempre visible en pantallas táctiles. El auto-cierre sigue pausado mientras el mouse está encima. Se desactiva con `closeButton={false}` (o por toast con `closeButton: false` / `dismissible: false`); `closeButtonLabel` fija el `aria-label`, que por defecto sale de la clave `toast.dismiss` ("Cerrar notificación" / "Dismiss notification"), nueva en `@asteby/metacore-i18n`. El `Toaster` de `@asteby/metacore-starter-core` ahora envuelve el de `@asteby/metacore-ui`.

## 2.21.0

### Minor Changes

- bd81d54: `Badge` gana variantes tonales `success`, `warning`, `danger`, `info` y `muted`: tinte del token de estado del tema (`--success`, `--warning`, `--info`, `--destructive`) con fallback oklch, así un theme pack los recolorea, pensadas para chips de estado (también sobre superficies de vidrio).

## 2.20.0

### Patch Changes

- d78aacf: perf(ui): el mapa de íconos de `resolveIconName` (addon-nav) se carga con el primer ícono y ya no con la raíz del paquete. Cada remote federado que comparte `@asteby/metacore-ui` dejaba ~28 KB gzip de mapa en su chunk estático. Con este cambio, el grafo estático de collections baja de 257,8 a 227,2 KB gzip. La API no cambia. Un nombre desconocido pinta el ícono de reserva cuando termina de cargar el mapa.

## 2.18.3

### Patch Changes

- 9b03ded: La navegación del addon ya no importa el namespace `icons` de lucide. Cada glifo del sidebar baja solo, y el shell deja de cargar los miles de SVG en el primer pintado.

## 2.18.2

### Patch Changes

- 8629139: Los iconos de Lucide se cargan por glifo, las celdas de una columna de referencia comparten una sola petición de options, y la tile del POS pinta solo lo que entra en pantalla.

## 2.18.1

### Patch Changes

- ba96488: Resolve sidebar active state across all nav groups so a filtered credit queue wins over a bare model entry in another group.

## 2.18.0

### Minor Changes

- 5f872f0: `ProcessStepper` llega a `@asteby/metacore-ui/wizard`: el indicador de pasos de los modales de proceso (círculos con icono o número, check al completar, etiqueta debajo y conectores flexibles), una sola implementación para toda la plataforma.

  `runtime-react`: los wizards declarativos (`form_layout.mode = "steps"`) en `DynamicForm` y `DynamicRecordDialog` ahora usan ese stepper en lugar de la barra de progreso plana, con navegación hacia atrás al pulsar un paso completado.

## 2.17.3

### Patch Changes

- 9ca9d71: Cover the create dialog's own floating layers in the nested-create
  focus guard: Select dropdowns, date-picker popovers and comboboxes
  portal to body inside Radix's popper wrapper, OUTSIDE
  [data-nested-inline-create] — opening one moved focus "outside" the
  marked container, the parent modal's trap yanked it back and the
  popover closed on the spot (dates unpickable). While the depth lock is
  held, popper-portaled layers count as inside the create flow.

## 2.17.2

### Patch Changes

- e406e8b: Replace 2.17.1's modal={false} switch (which dropped Radix's overlay,
  pointer/scroll locks and REMOUNTED the dialog content — selects lost
  their option labels and showed raw UUIDs) with a surgical focus-trap
  release: while an inline-create dialog is open, capture-phase
  focusin/focusout listeners on document stop Radix FocusScope from ever
  seeing focus moves into the create dialog (marked
  data-nested-inline-create via the nestedInlineCreateSelf prop). Parent
  dialogs keep full modality, backdrop and state; the child keeps focus.

## 2.17.1

### Patch Changes

- a90e18c: Release the parent dialog's focus trap while a nested inline-create
  sibling is open: 2.17.0's dismiss guards kept the parent OPEN but its
  Radix FocusScope (trapped while modal) kept stealing focus back from the
  sibling create dialog — which lives in a different React tree, so the
  trap treats it as outside — making the form impossible to type into.
  Dialogs now reactively drop modality (window-event-backed depth) while
  the inline create is open and restore it on close.

## 2.17.0

### Minor Changes

- 6fb08b7: Nested inline-create lock shared across Module Federation remotes: the
  depth counter moves to `globalThis.__metacore_nested_inline_create_depth__`
  and DialogContent guards its three dismiss handlers with
  `guardNestedInlineCreateDismiss`. Before, a federated addon's own Dialog
  copy (e.g. workshop's "Procesar" modal) had its own module-level depth
  (always 0), so opening the host's sibling "Crear" dialog fired
  pointerDownOutside/focusOutside on the parent modal and closed it.
  Exposes `useNestedInlineCreateLock` for hosts to arm the lock.

## 2.16.0

### Minor Changes

- 5c51b7f: `ProductTile`: add `imageFit?: 'cover' | 'contain'` (default `'cover'`, unchanged). Use `'contain'` for catalog photos not pre-cropped to the tile's 4:3 box (a round tire shot, a logo, packaging on white) — `'cover'` was slicing off the edges of those images in till grids (POS, purchases).

## 2.15.0

### Minor Changes

- d122ae0: Till primitives: panel 380 + resize, master–detail shell, ProductTile, queue cards y chip de escaneo — para POS/compras/cajero sin duplicar.

## 2.14.3

### Patch Changes

- a0c3e39: Sidebar anidado (preset → módulo → vista): menos indentación y labels que hacen wrap en vez de truncarse a "Todos l…".

## 2.14.2

### Patch Changes

- c215979: fix(ui): desbloquear body si un Dialog/Sheet se desmonta abierto (clicks congelados)

## 2.14.1

### Patch Changes

- 6fe87ac: fix(layout): HeaderActions móvil — fila clickeable + popover no-modal

## 2.14.0

### Minor Changes

- 30fe202: Allow nested NavCollapsibleItem children (preset → module → leaf) in the sidebar

## 2.13.0

### Minor Changes

- e801041: DatePicker: permitir fechas futuras y aceptar `disabled` / `className`

  El componente tenía cableado `date > new Date()`, así que bloqueaba TODO el futuro y rompía cualquier campo de fecha prospectiva ("Fecha esperada" de una orden de compra, un vencimiento, una cita). El default pasa a ser solo la cota inferior de 1900; quien quiera un campo solo-pasado (cumpleaños) pasa su propio matcher vía `disabled`. `className` se aplica al botón del trigger para poder soltar el ancho fijo de 240px (p. ej. `w-full`).

## 2.12.1

### Patch Changes

- 33e0e3b: Avatares de referencia con esquina visible: `rounded-sm` (2px) a 24px se percibe
  como círculo; pasa a `rounded-md` en la inicial (`InitialsAvatar`) y en el thumb
  de imagen (`RelationThumbnail`), para que imagen e inicial lean como cuadrado
  redondeado. `rounded='full'` queda para avatares de persona/marca.

## 2.12.0

### Minor Changes

- 9bd4d4e: Relation avatars render monochrome instead of one color per row.

  `InitialsAvatar` gains a `tone` prop. `auto` (the default, unchanged) keeps the
  per-name palette hash, which is meaningful for a small stable value set such as
  a category or a status. The three relation surfaces — the dynamic-table relation
  cell, the select options and the read-only detail dialog — now pass `neutral`,
  which paints every imageless avatar the same muted surface. For open-ended
  references like products or warehouses the derived color carried no meaning and
  a listing rendered as a rainbow. Records that have an image are unaffected.

## 2.11.0

### Minor Changes

- ee5f7e8: feat(ui): InitialsAvatar — deterministic initials fallback for imageless references

  New shared `InitialsAvatar` primitive: when a reference/option has no image it now
  shows 1–2 uppercase initials on a background color derived deterministically from
  the name (stable per name via the existing `optionColor` hash → curated palette),
  instead of an empty placeholder box.

  Wired into the three surfaces through ONE component so they never diverge: the
  relation picker (`OptionThumb`/`OptionLead`), the dynamic-table relation cell
  (`RelationCell`), and the read-only detail dialog. Existing image, icon, and color
  rendering is unchanged; the avatar is purely the imageless fallback. Respects the
  existing sizes (24px table, 22px detail, the picker's).

## 2.10.1

### Patch Changes

- fd1f51c: fix(sidebar): only the most-specific sibling highlights on a filtered view

  Two nav items over the same model — a bare one (`/m/transfers`) and a per-status
  one (`?f_status=eq:completed`) — both lit up on a filtered URL, because a
  filter-less item matches on path alone (so a manual filter keeps the base lit).
  New `resolveActiveItemUrls` breaks the tie among siblings: when a sibling
  declares exactly the active filter it wins and the bare item is not highlighted,
  while manual filtering (no sibling declares it) still lights the base.

## 2.10.0

### Minor Changes

- 0704d54: Add `Modal` and `Wizard` primitives (AST-18 Phase 0c). New subpath entries `@asteby/metacore-ui/modal` (`Modal`, `FormModal`) and `@asteby/metacore-ui/wizard` (`Wizard`, wizard context) for building multi-step flows and form dialogs on top of the shared dialog primitives.

## 2.9.3

### Patch Changes

- 1b0ac90: fix(nav): el matcher activo del sidebar trata `f_col=eq:valor` y `f_col=valor` como el mismo filtro — las entradas por estado vuelven a pintarse activas después de que la tabla normaliza la URL.

## 2.9.2

### Patch Changes

- 3db80ab: fix(data-table/kanban): indicadores de filtro sin duplicados y tarjetas kanban con relaciones resueltas
  - El botón "Limpiar filtros" del toolbar ya no muestra badge de conteo y solo aparece para el estado propio de la tabla (column filters / búsqueda); los filtros dinámicos ya tienen su fila de chips con "Limpiar todo".
  - El icono de filtro del header de columna ya no superpone un badge de conteo: el icono en color primary es el único indicador activo.
  - `f_<col>=eq:<valor>` en la URL se desenvuelve al valor plano, por lo que el chip muestra la etiqueta de la opción ("Estado: Recepción") en vez de `eq:reception`.
  - Las tarjetas del kanban resuelven columnas FK (`<rel>_id`) al objeto hermano resuelto por el backend (nombre/label) en vez del UUID crudo, y un FK UUID-cero se muestra como vacío (—).

## 2.9.1

### Patch Changes

- 68a6844: El popover de facetas ya no muestra dos inputs de texto: el buscador de
  valores dobla como filtro "contiene" (fila `Contiene: "…"` que aplica un
  match ILIKE), eliminando el input "Contiene texto…" duplicado.

## 2.9.0

### Minor Changes

- 25a78e7: Fixes del embudo por columna del kanban (LaneFilterButton).
  - **Precarga de opciones dinámicas:** el value-picker del embudo ahora usa el
    MISMO combobox pro que el Sheet — si el campo elegido tiene options estáticas
    o `loadOptions` (facet), renderiza el combobox multi-select con carga lazy
    (counts, buscador "Buscar valores...", estados de carga). Antes un campo facet
    (p.ej. "Repo") caía al input crudo "Valor..." porque sus options aún no
    estaban cargadas. Solo cae a input de texto cuando el campo es texto libre sin
    facets. Nuevo componente compartible `FilterValueCombobox` en
    `@asteby/metacore-ui`. El filtrado del lane sigue client-side: igualdad/IN
    para valores de select/facet, substring para texto libre.
  - **Traducción de opciones:** las opciones de Stage (y cualquier option con key
    i18n del manifest) se traducen con `t(label, {defaultValue})` en runtime-react
    ANTES de pasarlas al control (ColumnFilterControl vive en ui, sin i18n). Aplica
    al embudo, al Sheet, a los chips y a los resúmenes de valor; el valor activo de
    stage se muestra traducido y con su color.
  - **Diseño del popover del embudo:** select de campo y control de valor a ancho
    completo, popover más ancho (`w-72`), combobox con borde redondeado, botones
    Limpiar/Aplicar full-width en fila — al nivel del resto del rediseño.
  - **Prefetch de facetas:** al resolver la metadata se precargan en paralelo las
    facetas de TODOS los campos facet (un `api.get` por campo, dedupeado por firma,
    `allSettled` para que un campo con error no rompa el resto), sembrando el cache
    del loader y poblando las `options` del `ColumnFilterConfig`. Así el popover
    del Sheet y el value-picker del lane abren instantáneos con valores + counts,
    sin "Cargando…"; el spinner queda solo para el refetch con búsqueda (`q`).
    `useFacetLoaders` ahora expone `prefetchFacets` y `facetOptions`.

## 2.8.0

### Minor Changes

- bd30e57: Filtros pro para tabla y kanban dinámicos.
  - **Etapa como select (kanban/tabla):** una columna `group_by` sin opciones
    propias hereda las etapas del pipeline (`metadata.stages`, con su color) como
    un select real en lugar de caer a un cuadro de texto "Contiene...".
  - **Filtros por facetas:** las columnas de texto filtrables se convierten en un
    selector de valores (`filterType: 'facet'`) que carga de forma perezosa los
    valores distintos + su conteo desde `GET /data/:model/facets` al abrir el
    popover, con búsqueda server-side. Degrada con gracia al input "Contiene..."
    (ILIKE) si el endpoint falla, devuelve vacío o no está disponible, y mantiene
    ese affordance de texto libre incluso cuando hay opciones. Las columnas de
    texto largo (`body`/`description`, `cellStyle: truncate-text`, tipos
    json/long_text) se quedan como texto plano. Nuevo `ColumnFilterControl`
    `loadOptions` y `FilterOption.count` en `@asteby/metacore-ui`; hook compartido
    `useFacetLoaders` y `filterType: 'facet'` en `@asteby/metacore-runtime-react`.
  - **Búsqueda por columna del kanban:** cada lane tiene un icono de búsqueda que
    expande un input inline (autofocus, colapsa con Escape) filtrando client-side
    las tarjetas de esa columna por título y valores de campo visibles. Convive y
    se combina (AND) con el embudo por campo, que ahora ofrece un select de
    valores cuando el campo tiene opciones conocidas.
  - **Panel de filtros rediseñado (nivel Linear/Notion):** el Sheet deja de ser
    una lista de botones grises idénticos: cada campo es una fila tipo settings
    con icono por tipo de dato (Hash número, Calendar fecha, CircleDot etapa, Tag
    select/facet, ToggleLeft boolean, Type texto), label y resumen del valor
    activo a la derecha ("Cualquiera" en muted si no hay). Nueva variante
    `ColumnFilterControl` `variant='row'` con props `icon` y `valueSummary`.
    Popovers con `rounded-xl`, sombra, header del campo (el input "Contiene..."
    nunca es contenido crudo sin jerarquía), opciones con checkbox + dot de color
    - count a la derecha. Filtros con selección agrupados arriba, resto
      alfabético, footer sticky con conteo. Fila de chips activos removibles bajo la
      toolbar (con dot de color del valor, p.ej. color de la etapa) y "Limpiar
      todo". Header de lane del kanban con acciones (buscar/embudo) en hover-reveal
      para un board limpio. Pensado dark-mode-first (muted/accent del theme).

  La URL del endpoint de facetas se deriva como el endpoint de agregados de
  DynamicTable: `<endpoint>/facets` (o `/data/<model>/facets` como fallback), así
  funciona tanto con `endpoint="/data/:model/me"` como sin él.

## 2.7.0

### Minor Changes

- 84aeaf2: feat(kanban): dynamic column filters on DynamicKanban

  The board now filters like its DynamicTable sibling. A filter bar above the
  lanes exposes a global search box plus one chip per filterable field (from
  `metadata.filters[]` and every `filterable` column), driving the SAME
  server-side `f_<key>=<op>:<value>` / `search` params — so a model's table and
  kanban views filter identically.
  - **ui**: extracted the per-column filter popover into a new, TanStack-agnostic
    `ColumnFilterControl` (select/boolean/dynamic_select/text/number_range/
    date_range). `FilterableColumnHeader` now delegates its filter UI to it
    (behavior unchanged); it also powers the kanban's labeled filter chips.
  - **runtime-react**: new `useDynamicFilters(metadata)` hook owning the filter
    state, option prefetch, config derivation and param serialization (factored
    out of DynamicTable's inline logic). `DynamicKanban` consumes it and gains a
    `defaultFilters` prop for parity with DynamicTable.

## 2.6.2

### Patch Changes

- cefba67: Nav active-state resolves a view-less URL to the model's real default view_type; new responsive `HeaderActions` overflow for the mobile header

  **Sidebar nav: view-less landing now lights exactly the right sibling.** The
  previous fix (2.6.1) hardcoded "no `?view`" as the list/table surface
  (`DEFAULT_VIEW_BUCKETS`), which is wrong for a model whose default `view_type`
  is `kanban`: landing on `/m/github_issues?per_page=15` (no `?view`, but it
  RENDERS the board because the model default is kanban) could light BOTH the
  "Tablero" (`?view=kanban`) and the "Issues" (`?view=list`) nav items. The
  matcher now resolves an absent `?view=` to the **model's actual default
  view_type** (mirroring `DynamicView.resolveActiveView`), so a view-less URL
  lights the board on a kanban-default model and the list on a list-default model
  — never both, never the wrong one. Explicit `?view=kanban`/`?view=list` URLs
  match their item directly.
  - `checkIsActive(href, item, mainNav?, defaultView?)` gains an optional
    `defaultView` (the model's `view_type`). `NavLinkItem` gains an optional
    `defaultView` field; `NavGroup` threads it into every `checkIsActive` call.
    Hosts populate it from `metadata.view_type`. Omitted → an absent `?view`
    resolves to `''` (a view-less URL only matches a view-less item, never two
    explicit-view siblings). Ported to the `starter-core` scaffold copy.
  - Tests: 21 matcher cases (covers default=kanban → only board, default=list →
    only list, explicit `?view=kanban`/`?view=list`, and the no-default fallback).

  **Mobile header overflow (`HeaderActions`).** On phones the secondary header
  toggles (search, dark-mode, print, settings, update badge, notifications…)
  overflowed and looked cramped. New `HeaderActions` component (exported from
  `@asteby/metacore-ui/layout`): renders its children inline on `sm:`+ and, below
  `sm`, collapses them into a single kebab overflow trigger that opens a popover
  with the toggles stacked. A pending count bubbles onto the trigger via
  `overflowBadge` so notifications stay visible while collapsed. Purely
  Tailwind-driven (`hidden sm:flex` / `flex sm:hidden`) — no resize listeners; a
  Popover (not a DropdownMenu) hosts the overflow so toggles that open their own
  menus still work. Hosts wrap their `headerChildren` with `<HeaderActions
overflowBadge={…}>…</HeaderActions>`; the avatar stays a sibling outside it.

## 2.6.1

### Patch Changes

- eb6c65f: Kanban responsive board + cards truncate; sidebar nav lights the default view on a view-less landing

  Two frontend UX fixes reported against the ops board.

  **Kanban now adapts instead of overflowing (`@asteby/metacore-runtime-react`).**
  `DynamicKanban` lanes were fixed-width (`w-72 shrink-0`), so with 4+ stages the
  last lane was clipped off-viewport and long card text was cut by the card edge
  with no ellipsis. Lanes are now responsive — `flex-1 min-w-[220px] max-w-[320px]`
  — so they shrink to fit the available width and only scroll horizontally when
  they genuinely can't fit. Card titles now `line-clamp-2 break-words` and the
  secondary field rows carry `min-w-0` so long values ellipsize _inside_ the card
  rather than being clipped by the border. The optimistic drag-to-move (PUT
  `<base>/<id>`) is untouched.

  **Sidebar nav active-state on the default/view-less landing (`@asteby/metacore-ui`,
  `@asteby/metacore-starter-core`).** Landing on a model's bare list surface
  (e.g. `/m/github_issues?per_page=15` — a transient param, no `view`) lit
  _neither_ the "Tablero" (`?view=kanban`) nor the "Issues" (`?view=list`) nav
  item, because the empty view bucket matched neither sibling's explicit view.
  `checkIsActive` now treats the empty/`view=list`/`view=table` buckets as
  "default-equivalent": a view-less current URL lights the list/default item while
  the board (`?view=kanban`, never a default bucket) stays mutually exclusive. The
  prior Board-vs-Issues exclusivity, `f_` filter and transient (page/sort/search)
  behaviour are all preserved (18 matcher tests, +4 new). Ported to the
  `starter-core` scaffold's embedded copy for parity.

## 2.6.0

### Minor Changes

- 3f41073: Sidebar nav: exact, view-aware active-state so sibling navs over the same model light up one at a time

  The `NavGroup` active-state matcher (`checkIsActive`) now treats `view`/`group_by`
  query params as the _identity_ of a view-style nav item. Two navs over the same
  model that differ only by their view — e.g. a "Board" (`?view=kanban&group_by=stage`)
  and an "Issues" (`?view=list`, or a query-less default list) — are mutually
  exclusive: only the item whose view identity equals `currentHref` stays active,
  fixing the bug where both lit up at once.
  - `@asteby/metacore-ui`: the matcher is extracted into a pure, React-free
    `layout/nav-active` module (`checkIsActive`, `splitHref`, `declaredFiltersMatch`,
    `VIEW_PARAMS`) and re-exported from `@asteby/metacore-ui/layout` for hosts and
    unit tests. `f_` filter and transient (page/sort/search) highlight behaviour is
    unchanged — a query-less link still highlights under filters/pagination, and
    per-status entries still light up one at a time.
  - `@asteby/metacore-starter-core`: the scaffold's `nav-group` matcher gains the
    same view/query/filter-aware logic.
  - `@asteby/metacore-runtime-react`: `DynamicView` now reads the active view from
    the per-nav signal — an explicit `view` prop (host router) or the `?view=`
    query — and prefers it over the model-level `metadata.view_type`, so the same
    model can route `?view=kanban` to `DynamicKanban` and `?view=list` to
    `DynamicTable` with no per-model metadata change. New pure helpers
    `readViewFromSearch` / `resolveActiveView` are exported.

## 2.5.2

### Patch Changes

- 28e1939: Header: hide the vertical separator next to the sidebar trigger on phones — in the compressed mobile header it sat visually glued to the next control (search, icons) and read as a stray line behind it.

## 2.5.1

### Patch Changes

- 0d0d652: Column sort menu gains a "Quitar orden" item (shown only when the column is
  sorted) that clears the column's sort via `column.clearSorting()`, returning it
  to the neutral unsorted (↕) state.

## 2.5.0

### Minor Changes

- 8439e9e: NavGroup: nav items now accept a numeric `badge` (`badge?: number | string`),
  rendered as a small pill to the right of the label. A numeric `0` is treated as
  "no badge" and renders nothing, so consumers can pass a raw count without
  guarding the falsy-zero JSX case. Works on link, collapsible and collapsed
  dropdown items.

## 2.4.2

### Patch Changes

- b5c8f5f: Data-table filter polish:
  - The selected-option checkbox in the column filter dropdown now uses the
    contrast-guaranteed `foreground`/`background` pair, so the checkmark stays
    legible in dark mode even when a brand's `primary`/`primary-foreground` pair
    collapses to dark-on-dark.
  - `FilterableColumnHeader` (`@asteby/metacore-ui`) gains the `date_range`
    filter: a compact range calendar for date/datetime columns (react-day-picker,
    already a dependency), emitting a `"YYYY-MM-DD_YYYY-MM-DD"` value.

## 2.4.1

### Patch Changes

- 5047fb9: Fix sidebar active-state for per-status nav entries. `checkIsActive` /
  `splitHref` previously stripped ALL `f_` filter params as "transient table
  state", so addon nav entries that encode their identity in an `f_` filter
  (e.g. an Orders group with Reception / In Progress / Ready / Delivered each
  pointing at `/m/orders?f_status=eq:<status>`) collapsed to the same path and
  ALL highlighted at once. Now `f_` filters an item declares in its OWN url are
  treated as its identity (must be present in the current href), while items
  that declare no filter still highlight on path alone — so a manually-filtered
  table keeps its base item lit. One status entry lights up at a time.

## 2.4.0

### Minor Changes

- 5f864d9: Make declarative dynamic-table option badges and relation chips feel alive.

  Options/select/status badges that ship without an explicit `color` from the
  backend now get a deterministic, cohesive color derived from the option value
  (fallback label) instead of rendering as dead gray text. Same value always maps
  to the same hue, and equal words share a color.
  - `@asteby/metacore-ui/lib` adds `optionColor(key)` (curated 16-hue Tailwind-500
    palette, FNV-1a hash, light/dark safe), plus `optionColorBadgeStyles`,
    `relationChipStyles`, and the exported `OPTION_PALETTE`.
  - `OptionBadge` uses the explicit `color` when present, otherwise derives one via
    `optionColor`, and renders the option's lucide `icon` before the label.
  - `RelationCell` (resolved FK chips for category/brand/supplier/…) now gets a
    subtle deterministic color keyed on the related label — kept lighter than enum
    badges (soft tint, no heavy fill) so the two remain distinguishable.

  All colors come from hex-derived inline styles, so they render correctly
  regardless of the host's tailwind safelist.

## 2.3.0

### Minor Changes

- ab41d75: Make declarative dynamic-table option badges and relation chips feel alive.

  Options/select/status badges that ship without an explicit `color` from the
  backend now get a deterministic, cohesive color derived from the option value
  (fallback label) instead of rendering as dead gray text. Same value always maps
  to the same hue, and equal words share a color.
  - `@asteby/metacore-ui/lib` adds `optionColor(key)` (curated 16-hue Tailwind-500
    palette, FNV-1a hash, light/dark safe), plus `optionColorBadgeStyles`,
    `relationChipStyles`, and the exported `OPTION_PALETTE`.
  - `OptionBadge` uses the explicit `color` when present, otherwise derives one via
    `optionColor`, and renders the option's lucide `icon` before the label.
  - `RelationCell` (resolved FK chips for category/brand/supplier/…) now gets a
    subtle deterministic color keyed on the related label — kept lighter than enum
    badges (soft tint, no heavy fill) so the two remain distinguishable.

  All colors come from hex-derived inline styles, so they render correctly
  regardless of the host's tailwind safelist.

## 2.2.0

### Minor Changes

- 6299af7: Pro dynamic-table cells + relation/option multi-select filters

  `DynamicTable` now renders resolved FK relations and option/type columns, and
  filters them server-side — generically, for every declarative addon.

  **Cells (`dynamic-columns.tsx`)**
  - `relation` renderer: a column carrying a `ref` (belongs_to FK) or
    `cellStyle: 'relation'` renders the backend-resolved sibling
    `row[<key without _id>] = { value, label }` as a clean truncated chip
    (e.g. `category_id` → `row.category.label`). Falls back to the raw id, then
    to an empty marker. Mirrors how `created_by` ships as a `{ name, avatar }`
    sibling for the `creator` renderer.
  - option/type badge: a `select`-style column shipping inline localized
    `options: [{ value, label, color, icon }]` renders the matched option's label
    as a colored `OptionBadge` (e.g. `product_type: "storable"` → the
    "Almacenable" badge), reusing the same badge path as `badge`/`status`.

  **Filters (`dynamic-table.tsx` + `FilterableColumnHeader`)**
  - New `dynamic_select` filter type: a `filterable` `ref` column loads its
    options from `searchEndpoint = /options/<ref>` (prefetched + cached into
    `filterOptionsMap`) and renders the same multi-value checkbox combobox as
    `select`. The backend's explicit `column.filterType` wins; otherwise it is
    inferred from the column shape.
  - `select` and `dynamic_select` filters support MULTIPLE selected values
    (already Set-based in the header; the gate/active-count/loading states were
    generalized to cover `dynamic_select`).

## 2.1.2

### Patch Changes

- da8139d: feat(dynamic-form,nav): FK→searchable picker, image thumbnails, media→upload, query-aware nav
  - **resolveWidget**: a field that declares an FK target (`ref`, or the
    snake_case `source`/`relation` the kernel may serve) now resolves to
    `dynamic_select` BEFORE the type switch, so any declared relation renders a
    searchable picker instead of a raw text input — regardless of the column's
    SQL type. `image`/`media`/`file` types resolve to the `upload` widget.
  - **DynamicSelectField**: renders the option's `image` as a small thumbnail in
    the trigger (selected option) and in each dropdown row, with a neutral
    placeholder fallback. Thumbnails only appear when the resolved options carry
    images, so image-less relations keep their plain text list. Also tolerates
    the `source`/`relation` ref aliases for option resolution and inline-create.
  - **NavGroup.checkIsActive**: now query-aware. Order-status style items that
    share a path but differ only by a query param (`?status=reception` vs
    `?status=delivery`) light up one at a time instead of all together; an item
    that declares query params must match the current href's query exactly
    (after normalization, with transient `f_` filter params stripped), while
    query-less links keep matching on path alone.

## 2.1.1

### Patch Changes

- bd5981a: fix(data-table): responsive toolbar on mobile. The toolbar was a single non-wrapping `justify-between` row, so on a phone the search input plus the Exportar/Importar action buttons overflowed off-screen. It now stacks vertically on mobile (full-width search on top, wrapping action buttons below) and keeps the horizontal layout from `sm` up.

## 2.1.0

### Minor Changes

- 3b40ed5: Helpers genéricos de navegación de addons en `@asteby/metacore-ui/layout`: `resolveIconName` (resuelve cualquier ícono Lucide con fallback neutro), `humanizeNavKey`/`translateNavTitle` (red de seguridad i18n: una key namespaced sin traducir degrada al último segmento humanizado en vez de filtrar la key cruda) y `addonGroupToCollapsibleItem` (convierte un grupo de addon en un item padre colapsable con ícono e hijos indentados, la forma que `<NavGroup>` renderiza como dropdown). Con esto cualquier addon de terceros se ve pro por defecto, sin que el autor declare íconos ni i18n.

## 2.0.1

### Patch Changes

- 8ce56cb: fix(layout): prevent horizontal overflow on mobile in authenticated shell

  The authenticated shell could overflow horizontally on narrow viewports
  (~390px), cutting off the search button under the SidebarTrigger and
  pushing dashboard cards out of view.

  Root causes:
  - `SidebarInset` is a flex item but lacked `min-w-0`, so its children
    could expand it beyond the viewport (flex items default to
    `min-width: auto`).
  - The `Header` inner row used a fixed `gap-3 p-4` even on small screens,
    and `SidebarTrigger` + `Separator` were not marked `shrink-0`, allowing
    the layout to negotiate widths unpredictably.
  - The `headerChildren` wrapper in `AuthenticatedLayout` did not establish
    `min-w-0`, so wide children (e.g. a search button with `w-full flex-1`)
    could push the header beyond the inset.

  Fixes are purely stylistic and backward compatible: added `min-w-0` to
  `SidebarInset`, the header inner row, and the `headerChildren` wrapper;
  tightened mobile padding to `px-3 py-2` (full padding restored at `sm:`);
  marked `SidebarTrigger` and the vertical `Separator` as `shrink-0`.

## 2.0.0

### Minor Changes

- 64de425: Promote shared app components into `@asteby/metacore-ui/shared`:
  - `DatePicker` — a `react-day-picker`-backed popover field, brand-neutral.
  - `ComingSoon` — translated placeholder for routes that aren't built yet. Translation keys: `coming_soon.default_title`, `coming_soon.default_description`, `coming_soon.access_soon`.
  - `Search` — header search trigger button. Now decoupled from `useSearch`; consumers pass an `onOpen` callback (typically wired to `useSearch().setOpen(true)` from `@asteby/metacore-app-providers`).

  `date-fns` is now an optional peer dependency (already pulled in transitively via `react-day-picker`; declaring it explicitly avoids module-resolution surprises in apps that shake out the transitive copy).

  Existing `LongText`, `PasswordInput`, and `SelectDropdown` (already shipped under `./dialogs`) cover three of the components that were duplicated in `link/` and `ops/` — apps should drop their local copies and import from `@asteby/metacore-ui` instead.

## 0.7.0

### Minor Changes

- 3450876: Add `getInitials(name)` helper to `@asteby/metacore-ui/lib`.

  Pulls a duplicated 6-line snippet (`name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()`) out of every avatar across the platform — chat headers, profile dropdowns, dynamic-table avatar cells, sidebar nav. Trims whitespace, caps token count, and falls back to a single character when the input is empty.

  `runtime-react`'s avatar cell renderer now uses it; visually identical, one less inline lambda.

## 0.6.0

### Minor Changes

- 1c93e68: Widen `ColumnFilterMeta` to cover every filter shape metacore apps use today.
  - New `ColumnFilterType` export — canonical union for `filterType`, now
    including `'date_range'` (used by date-picker-backed columns in
    dynamic-table).
  - New optional `filterSearchEndpoint` field — async server-driven option
    lookup for large option sets, consumed by the app's
    `/api/options/:model?field=` endpoint (as produced by
    `kernel/dynamic.Service.Options`).

  Both additions are backwards compatible: existing `ColumnFilterMeta`
  consumers keep compiling, the new variants are opt-in. Apps that were
  widening the type locally (e.g. with
  `ColumnFilterMeta & { filterSearchEndpoint?: string }`) can drop the
  intersection.

## 0.5.0

### Minor Changes

- 317b021: Add two new subpath exports that apps were maintaining as byte-duplicated
  local copies:
  - **`/icons`**, **`/icons/brand`**, **`/icons/custom`** — 16 brand icons
    (Discord, Docker, Facebook, Figma, GitHub, GitLab, Gmail, Medium,
    Notion, Skype, Slack, Stripe, Telegram, Trello, WhatsApp, Zoom) and
    9 custom icons (layout variants, sidebar variants, theme variants).
    `IconDir` stays in the apps for now — it consumes a direction
    provider that is a separate promotion candidate.
  - **`/error-pages`** — `NotFoundError`, `GeneralError`, `UnauthorisedError`,
    `ForbiddenError`, `MaintenanceError`. Standard full-page error
    components using `@tanstack/react-router`. Apps drop their copies in
    `features/errors/*` and import from here.

## 0.3.0

### Minor Changes

- e23eede: Publicación inicial a npm del ecosistema metacore.

  Propaga los 13 paquetes del SDK al registry público para que las host applications consumidoras migren de `file:` a semver y Renovate pueda propagar updates.

## 0.2.0

### Minor Changes

- Add primitives: accordion, calendar, card, context-menu, multi-select, progress, radio-group. Descartados por no ser genéricos: image-upload (host-app-específico), code-editor (Monaco pesado), phone-input (i18n hardcoded).
- 6d243b0: Initial release of the metacore frontend ecosystem.

  11 packages extracted from host application frontends into a publishable monorepo with auto-propagation via Changesets + Renovate.
