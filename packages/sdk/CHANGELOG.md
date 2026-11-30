# @asteby/metacore-sdk

## 3.27.0

### Minor Changes

- 53f678c: Regenera `manifest-v3.ts` y `manifest.ts` (tygo) contra metacore-kernel v0.340.0 (antes v0.321.0). Tipos nuevos, solo aditivos: `RelationSummary` y `ModelRelation.summary` (columna de resumen de relación en la lista) y los demás campos que el kernel agregó entre ambas versiones. `go.mod` fija el kernel v0.340.0 para que el gate de codegen compare contra él.

## 3.26.0

### Minor Changes

- 5519824: Soporte del lado del cliente: un solo vocabulario de estados, eventos como tarjetas y varios tickets por persona (chat de equipo, widget flotante y embed).

  - `support-ui`: vocabulario unico `Nuevo / En atencion / Esperando tu respuesta / Resuelto / Reabierto / Finalizado` (`SUPPORT_STATE_META`, `clientStateOf`, textos `supportThread.state.*`), nuevos `SupportStatusBadge` (con tooltip), `SupportEventCard` (tarjeta de evento: abierto, resuelto, reabierto, finalizado), `SupportTicketList` (agrupada por estado, no leidos, carga de finalizados bajo demanda), `SupportTicketHeader` (volver + selector de ticket), `SupportNewTicketForm` (avisa si ya hay un ticket abierto), `SupportResolvedPrompt` («¿Se resolvio?»: Reabrir, Finalizar, Abrir otro) y `SupportDuplicateNotice`. `SupportThread` usa el vocabulario nuevo, el prompt de resuelto y props opcionales `onBack`, `others`, `onSwitch`, `showHint`, `onFinalize`, `onOpenAnother`; el hook gana `close`. Cambio visible: la insignia de un caso abierto ahora dice Nuevo / En atencion / Esperando tu respuesta en vez de «Abierto», y «Cerrado» pasa a «Finalizado» en las superficies nuevas.
  - `sdk` (`/support`): `SupportLifecycle`, `lifecycle?` y `unread?` aditivos en `SupportCase` / `SupportCaseSummary`, y `api.close?` (`POST /cases/:folio/close`).
  - `agent-workspace`: un contacto con `channel.sub_threads` muestra la lista de tickets (`GET /internal-chat/channels/:id/threads`) y cada ticket es su propio hilo (`thread_id` en los mensajes en vivo), con encabezado, selector, «Nuevo ticket» (`new_thread`) y pie de resuelto; los adjuntos `support_case` con `event` se pintan como tarjetas de sistema, no burbujas (campos aditivos `event`, `state`, `at`, `actions` con `request` declarado por el servidor). Igual en `TeamChat` y en el widget flotante. Sin `sub_threads` ni `event` todo se ve como antes.
  - `support-embed`: al abrir muestra la lista de tickets del visitante con su estado y no leidos (en vez de un hilo mezclado), «Nuevo ticket» siempre visible, aviso con el folio si ya hay uno abierto, y «¿Se resolvio?» con Reabrir (si el canal lo permite) y Abrir otro. «Finalizar» solo aparece donde el transporte ofrece `close` (el widget del Hub aun no).
  - `i18n`: claves `supportThread.state|action|event|resolvedPrompt|closedPrompt|tickets|duplicate|newTicket` (es/en).

## 3.25.1

### Patch Changes

- eeb0a64: Tipos generados del contrato de soporte: `SupportPublicProfile` incluye los campos de presentacion del embed (`display_mode`, `inline_target`, `inline_height`, `panel_width`, `offset`, `launcher_shape`, `launcher_label`) a partir de los fixtures del kernel v0.329.0.

## 3.25.0

### Minor Changes

- be5e368: `@asteby/metacore-sdk/support`: `SupportCase`/`SupportMessage` ya no se escriben a mano, derivan de los tipos generados `SupportCaseView`/`SupportMessageView` (CaseView/MessageView del contrato de canales; ahora con `case_id` y `channel` opcionales). Compatible: los campos y uniones de la UI no cambian. El generador (`scripts/gen-support-types.mjs`) suma las familias `SupportCaseView`, `SupportMessageView`, `SupportEmbedSessionClaims`, `SupportPublicProfile`, `SupportVisitorErasedEvent` y los campos aditivos de `desk_case_opened` (`case_id`, `channel`, `requester`, `instance_context.plan/last_heartbeat`, opcionales). Nuevo `projectSupportEvent` (espejo de `ProjectEvent` del kernel) que usa `applySupportEvent`: `desk_resolved`/`issue_closed`/`desk_reopened` ahora tambien agregan el mensaje de sistema con la solucion, como el kernel. Codigos de error nuevos (`origin_not_allowed`, `channel_inactive`, `session_expired`, `identity_invalid`, `captcha_required`, `channel_quota_exceeded`, `channel_ai_cap_reached`, `already_resolved`).
- be5e368: Nuevo `createEmbedTransport` en `@asteby/metacore-sdk/support`: sesion de embed de corta vida (apertura, renovacion al 80 % del TTL, reintento ante `session_expired`, token solo en la clausura), adaptacion de `createSupportApi` a la API del widget del Hub y tiempo real por SSE con `fetch`. Base, rutas, almacen del token de visitante y `fetch` se inyectan.
- be5e368: Alineado con la API de casos de OPS: `createSupportApi` expone paginación keyset (`listCases`, `getCase({before})`, `listMessages` con `X-Next-Cursor`), `reopen`, `channel` en `createCase` y `supportErrorCode` para los códigos `{error:{code}}`; el transporte devuelve `{ data, headers }`. `SupportThread` carga mensajes anteriores, reabre con `api.reopen` y mapea `support_disabled`, `forbidden`, `not_found`, `rate_limited` y `case_resolved` a estados de UI.
- be5e368: Nuevo subpath `@asteby/metacore-sdk/support`: tipos del contrato de soporte generados desde los fixtures del kernel (`node scripts/gen-support-types.mjs --src <testdata>`), `applySupportEvent` (reductor puro de eventos del callback), `isAttachmentExpired` y `createSupportApi(transport, { basePath, events })` desacoplado del transporte.

## 3.24.0

### Minor Changes

- 668cfa5: Loom: regla de `apply: 'auto'` (RFC 0005). Una propuesta solo se aplica directa (con «Deshacer») si la Part declara su propio paso de revisión (`PartDef.selfReview` / `GraftDef.selfReview`) y ningún campo del parche es de clase `secret` (`SeamContract.fieldClasses`; `DynamicRecordDialog` marca `type/widget: password` y `data_class: secret`). En cualquier otro caso se baja a diff revisable, también para el parche que viaja en la intención `record.edit`. `effectiveApply` exportado.

  `registerRecordPrefill` queda en desuso (aviso una vez por sesión): usar `registerGraft` en el seam `record.dialog.header`. Sigue funcionando dos versiones menores con el aviso y después queda como adaptador permanente.

## 3.23.0

### Minor Changes

- a81346d: `timeout` por llamada y `defaultTimeout` en el cliente HTTP del host (validado, topado por `createHostApi({ maxTimeoutMs })`, 10 min por defecto), y `freshness: 'network'` para lecturas que no deben salir del caché offline (el host debe leer `metacoreFreshness`). `HostApiRequestOptions` y `HostRequestConfig` coherentes; `PROTECTED_HOST_HEADERS` sin cambios.

## 3.22.0

### Minor Changes

- 5dae350: `createHostApiClient(api, { defaultHeaders })`, `useHostApiClient({ defaultHeaders })` y `headers` por llamada (`X-Correlation-ID`...), aditivo. El host descarta las cabeceras que posee (Authorization, X-Organization-ID, X-Branch-ID, Accept-Language, Cookie...; `PROTECTED_HOST_HEADERS`). `HostApiRequestOptions.headers` en sdk. Ademas sdk, genui, ui y runtime-react reescriben en postbuild sus imports relativos de `dist/` con extension (`.js`) para que Node ESM los resuelva.

## 3.21.0

### Minor Changes

- 4b0ce51: Kernel v0.295.1: tipos regenerados (`rules[].enabled_setting`, `stage_authority`, `Transition.reopen`, `addon_requires`).

## 3.20.0

### Minor Changes

- 769c44c: `manifest-v3.ts` regenerado desde `metacore-kernel` v0.291.0 (R2-a): `Transition.{guard,roles,requires_fields,approval,sla,reopen}`, `Stage.editable_when_locked`, secuencias v2 (`scope: column`, `period`, `gapless`, `assign_on`) y `contributions.rules[].then.kind: request_approval` + `then.approval`. `codegen-post.mjs` resuelve ahora las constantes que referencian a otra declarada despues (TS2448).

## 3.19.0

### Minor Changes

- e21acd8: `loadFederatedAddon(spec, addonKey?, version?, options?)` acepta `{ requireIntegrity, timeoutMs }`. `requireIntegrity` rechaza un remoto sin `frontend.integrity` (útil para addons privados); `timeoutMs` rechaza un remoto colgado y libera la caché para reintentar. Sin opciones el comportamiento es el de siempre. Exporta el tipo `LoadFederatedAddonOptions`.

## 3.18.1

### Patch Changes

- df18012: Tipos TS del contrato v3 regenerados desde el kernel (aparecen `card_role`, `read_permission`, `display_for`, `guides`, entre otros) y nuevo gate de CI `codegen` que falla si `packages/sdk/src/generated` no coincide con lo que genera tygo desde el kernel fijado en `go.mod`.

## 3.18.0

### Minor Changes

- 1f87680: `ResponsiveDialog` en `@asteby/metacore-ui/modal` (PR S-3 del plan UI/UX móvil): diálogo centrado desde 768px y bottom sheet por debajo (asa, deslizar para cerrar, `max-h-[92dvh]`, cuerpo con scroll, pie sticky con safe-area y teclado). El pie es declarativo con jerarquía fija (`primary`, `secondary`, `destructive` con confirmación integrada y `extra` del host). `Modal` y `FormModal` pasan a montarse encima, con las mismas props más `footerActions`/`mobile` y `footerExtra`; en móvil ahora se abren como bottom sheet (`mobile='dialog'` conserva el centrado). En `@asteby/metacore-sdk`: `ModalProps.footerExtra` y `ActionModalProps.footerExtra` opcionales (`ModalFooterAction[]`), para que el host añada acciones al pie sin portales.

## 3.17.0

### Minor Changes

- 5fcb647: Coherencia de cachés en el cliente. El backend mueve una época de caché cada vez que cambia algo de lo que se deriva la UI (addon instalado, actualizado, habilitado, deshabilitado o desinstalado; reinicio) y la anuncia en `X-Cache-Epoch` y en el mensaje WebSocket `CACHE_EPOCH_CHANGED`.

  - `sdk`: `cache-epoch` (`observeCacheEpoch`, `onCacheEpochChange`, `wireCacheEpochPush`, `attachCacheEpoch`, `isStaleStateError`, `withStaleRetry`); `MarketplaceClient` reporta la época, revalida los GET (`cache: "no-cache"`) y reintenta una vez ante un plan desfasado (SQLSTATE 0A000/26000); `MetacoreProvider` revalida manifests y navegación al cambiar la época; hook `useCacheEpochPush`.
  - `runtime-react`: `ApiProvider` reporta la época de cada respuesta y reintenta una vez ante estado desfasado; `useCacheEpochSync` vacía metadatos, lote de lecturas (incluidos metadatos/i18n) y opciones y marca react-query; `invalidateAddonQueries`.
  - `marketplace`: el fetcher reporta la época y reintenta una vez; instalar/actualizar/desinstalar invalidan todo lo del addon (`invalidateAddon`), no solo el slice `marketplace`.
  - `i18n`: `invalidateAddonI18n`; los bundles de addon se vuelven a pedir cuando cambia la época.

## 3.16.0

### Minor Changes

- fa551df: HostApi: `responseType: "blob"` request option. Federated pages can fetch PDFs and other binary documents (print tickets, download exports) through `useHostApi()` and get a `Blob` back, without reading tokens from `localStorage`. Error bodies of failed blob requests are decoded so `HostApiError.code`/`message` still work. Default (`"json"`) behavior is unchanged.

## 3.15.0

### Minor Changes

- df0c760: Páginas federadas (`frontend.pages[]`): nuevo subpath `@asteby/metacore-sdk/page` con `AddonPageProps`, `definePage`, `resolvePageModule` y los helpers de ruteo del host (`effectivePageLayout`, `pageMountPath`, `resolveAddonUrl`, `findPage`, `PAGE_SHARES`, `pageBudgetKB`) que reflejan las reglas del kernel. Contrato del host para remotes: `HostApi` (cliente autenticado que nunca expone el token), `HostApiError`, `HostOrg`, `HostUser`, `HostBranch`, `Breadcrumb`, `PageChrome`; `AddonHostContext` gana `org`, `branch`, `locale` e `installedAddons`. SRI para la ruta de Module Federation: `ensureRemoteIntegrity` (modulepreload con `integrity` y verificación por WebCrypto), `computeIntegrity`, `RemoteIntegrityError`. Los tipos de páginas y vistas declarativas (`FrontendPage`, `NavView`, `MapView`, `TimelineView`, `CalendarView`, `ChartView`, `SplitView`, `ModelDetail`, `DetailPanel`…) se regeneran del kernel v0.210.0.

## 3.14.0

### Minor Changes

- f9616d1: Un solo registro para modales, slots y acciones, y acciones secundarias fuera de la vista principal:

  - `@asteby/metacore-sdk` es la única fuente de verdad: `registerModalComponent` (modales por slug, con addon dueño y `load` perezoso), `registerRecordAction` (acciones secundarias sobre registros con su proveedor `requires: { addon | capability }`) y `slotStore`. `Registry.scope(addon).registerModal/registerAction/registerSlot` escriben ahí (antes `registerModal` no tenía lector) y `unbind` lo retira todo. `adaptActionProps` entrega a un remote ambos contratos de props (ActionModalProps y recordId/payload/close).
  - `registerFederatedModal` queda como alias deprecado y compatible de `registerModalComponent`; `slotRegistry` y `<Slot>` de runtime-react leen el `slotStore` del SDK y no pintan contribuciones de addons no instalados.
  - Acciones primarias/secundarias: `priority` del manifest v3 (o convención por clave: print, share, email, mail, whatsapp, chat, download, pdf, xml, acuse). `RowActionsMenu` (menú «…» por defecto de DynamicTable) muestra una primaria destacada y agrupa las secundarias y las aportadas por addons en «Más…»; las acciones por capacidad sin proveedor activo no se ofrecen. `DocumentPage` manda las secundarias de su layout a `DocumentSecondaryBar` (pie) y `resolveActions` devuelve el nuevo grupo `footer`.
  - i18n: `datatable.more_actions`, `datatable.open_menu`, `datatable.secondary_actions` (es/en).

## 3.13.0

### Minor Changes

- 7532829: Primitivos de negocio para hosts y addons federados:

  - `InstalledAddonsProvider` + `useAddonInstalled` / `useCapabilityProvided` / `useInstalledAddons`: una sola respuesta a «¿qué hay instalado?» (sin provider devuelven `undefined`, nunca «ausente»).
  - `allocatePayment` / `validateAllocation` (PaymentAllocator) y `computeAging` / `bucketFor` (AgingTable) como funciones puras.
  - Bandeja de aprobaciones: `approvalsClient`, `registerApprovalCategory`, `groupApprovals` y el tipo `ApprovalRequestDTO`.
  - Contribuciones federadas por documento: `registerDocumentContribution` (con disposer y carga perezosa), `resolveContributions` (pura) y el hook `useDocumentContributions`.
  - Modales federados: `registerFederatedModal` / `resolveFederatedModal`. `ActionModalDispatcher` pinta el modal registrado sin esperar al host y, si el addon del `modal` no está instalado, abre el formulario genérico de la acción de inmediato en lugar de esperar 20 s.
  - Tipos de documento (`registerDocumentKind`, `CORE_DOCUMENT_KINDS`) y contratos de PartyCard / TotalsPanel / PreviewPanel / ValidationChecklist.
  - Manifest `document_forms`: `lines.kind`, `lines.open_documents`, `sources`, `preview` y `submit_action` en los tipos.
  - Ayudantes de captura por modelo: `registerRecordPrefill` (también en `registry.scope(addon)`, se retira en el `unbind`) y `RecordPrefillBar`, que `DynamicRecordDialog` monta arriba del formulario; solo aplica claves que el formulario declara.

## 3.12.0

### Minor Changes

- e0ad13c: Acciones con `supervisor_policy` (POS-2 / PER-2): `ActionMetadata.supervisorPolicy` (servido por el host) hace que los modales de acción (confirmación, formulario y wizard) pidan el PIN del supervisor con `useSupervisor().authorize()` antes de despachar y manden la autorización como `approval_id` (`withApproval`). Quien tiene `general.approve_<política>` no ve el diálogo. Los modales federados usan el mismo hook.

## 3.11.0

### Minor Changes

- 42c0e43: Acciones que requieren un addon opcional (`requiresAddon`). Cuando el host marca una acción con `requires_addon` / `requiresAddon` (`{ key, name?, reason? }`), la acción sigue visible pero bloqueada en el menú de fila (tabla y kanban) y en `ModelActionToolbar`: candado + tooltip "Requiere «name»". Al hacer clic no abre el dispatcher, el modal federado ni llama al backend; abre un diálogo "Esta acción requiere «name»" con "Instalar" y "Cancelar". "Instalar" invoca el handler registrado con `setAddonInstallHandler(fn)` o, si no hay, navega con el router a `/marketplace/<key>`. Nuevas exportaciones: `resolveRequiresAddon`, `setAddonInstallHandler`, `getAddonInstallHandler`, `requiresAddonName`, `useRequiresAddonLabel`, `RequiresAddonLock`, `RequiresAddonDialog`, tipo `RequiresAddon`.

## 3.10.0

### Minor Changes

- 35f19fd: Los modals federados de acciones abren siempre el componente del addon, nunca un confirmatorio genérico.

  - sdk: `subscribeActionComponents(listener)` en el registry de acciones; registrar o quitar un componente notifica a los suscriptores.
  - runtime-react: `ActionModalDispatcher` lee el registry de forma reactiva (`useSyncExternalStore`). Una acción con `modal` muestra "Cargando…" mientras el remote carga, pinta el componente en cuanto se registra y, si no llega en 20 s (`FEDERATED_ACTION_MODAL_TIMEOUT_MS`) muestra el error explícito y lo registra con `console.error`. Un slug sin prefijo `addon.nombre` también se pide al host y espera el timeout. `modal` se respeta venga del manifest del addon o de un override inyectado por el host.
  - runtime-react: `setFederatedActionLoader(fn)` / `FederatedActionLoader` para que el host cargue el remote; el dispatcher lo invoca con `{ model, actionKey, modal }` al abrir y cada 2 s mientras espera.
  - runtime-react: `useDynamicRowActions` y `ModelActionToolbar` pasan la definición completa de la acción (antes se perdía `modal`; en la barra, las acciones `placement: "create"` con `modal` abrían el confirmatorio y ejecutaban sin registro) y el menú de fila abre el dispatcher también para acciones que solo declaran `modal`.

## 3.9.0

### Minor Changes

- 7128a39: Primer pintado estable del shell al recargar.

  - runtime-react: `usePersistedQuery` y `createPersistedSnapshot`. Una query sembrada desde localStorage (versionada y con scope por org/usuario): el primer render ya tiene el último valor, se revalida una vez por carga en segundo plano y cada valor nuevo (refetch o `setQueryData`) se vuelve a guardar.
  - ui: `resolveIconName` guarda los datos de cada glifo Lucide cargado y en la siguiente carga lo dibuja sin Suspense, sin pasar por el ícono de reserva. Los nombres con dígito (`Undo2`) resuelven a su glifo (`undo-2`). Las carpetas del sidebar que el usuario dejó abiertas siguen abiertas al recargar.
  - sdk: `MetacoreProvider` acepta `cacheScope` y exporta `catalogCacheKey(scope)`, para que el catálogo persistido no se comparta entre orgs o usuarios del mismo origen.

## 3.8.0

### Minor Changes

- 5b64c23: Shell cold path: `manifestsLite()` prefers `?lite=1` when revalidating the catalog, and `FrontendSpec.load?` is typed for `eager|route|action|idle` so hosts can honor the kernel contract without host-only hacks.

## 3.7.0

### Minor Changes

- d1ffa4f: Contrato realtime para addons: `RealtimeAPI` (`subscribe({models,events}, handler) → unsubscribe`, `status()`, `onStatus?`), `DataEvent` (frame `DATA_EVENT` org-scoped y sin valores de fila), `AddonHostContext` (shape del prop `host` de rutas inmersivas), `RealtimeInfo` (`GET /api/realtime/info`), constantes `REALTIME_MESSAGE` / `REALTIME_COMMAND` y `dataEventMatches`. `AddonAPI.realtime?` queda disponible para `register(api)`.

## 3.5.0

### Minor Changes

- Addon fiber hot-swap without a page reload: Registry.scope/unbind, Plugin.register
  may return a Disposable, AddonLoader re-registers federation remotes when `?v=`
  changes, and purgeAddonFrontendCache drops only that addon's SW cache (L1).
  Hosts call acknowledgeRunningVersion after a successful swap instead of
  location.reload / unregistering the service worker.
- 7Leguas wave: registry action bridge, dynamic record/columns display, addon-loader error UX, notifications dropdown polish.

## Unreleased

### Minor Changes

- Product identity contract: `BrandManifest` + `brandAssetURL()` at
  `{origin}/api/brand/{icon,logo,og}`. Distinct from tenant
  `/api/platform/branding`. `CatalogAddon.icon_url` is the hub-served SVG
  for addons/presets that ship artwork.

## 3.4.0

### Minor Changes

- c676dd0: MetacoreProvider revalida el catálogo de addons solo (al volver el foco a la
  pestaña y cada 5 min) y expone `updatedAddons` en el contexto: los addons cuya
  versión servida cambió desde que esta ventana los cargó. Los hosts lo usan para
  avisar "addon actualizado — recargar" en ventanas abiertas (un contenedor de
  federation solo se carga una vez por página).

## 3.3.0

### Minor Changes

- 711bdfc: Nuevo flag declarativo `lock_rows` en campos de line-items (`type: "array"`): cuando está activo, el renderer fija las filas — oculta el botón "Agregar renglón" y los botones de borrar por fila, dejando solo editables las celdas de las filas ya presentes. Primitivo genérico del framework (se lee snake_case `lock_rows` con alias camelCase `lockRows`).

## 3.2.1

### Patch Changes

- 9e59bb0: feat(react): cache installed-addon catalog for instant reload

  `MetacoreProvider` fetched manifests + navigation into empty state, so a full
  reload showed the sidebar without its addon modules ("Módulos") until both calls
  resolved. Persist the catalog to localStorage and hydrate the initial state from
  it so a reload paints the addon modules instantly and revalidates in the
  background (stale-while-revalidate).

## 3.2.0

### Minor Changes

- 8a4a315: Add `filter` to the `NavItem` type. A v3 nav entry may now declare a static
  column→value filter (e.g. `{"status":"open"}`) so an addon can publish one
  sidebar entry per status all pointing at the same model. Hosts read it to
  deep-link each entry to a distinct, pre-filtered list URL (`?f_<col>=eq:<val>`),
  which the SDK's `<DynamicTable>` applies on mount via `enableUrlSync`. The field
  already exists in the kernel v3 contract and the navigation aggregator; this
  catches the generated TypeScript types up so consumers can read it type-safely.

## 3.1.0

### Minor Changes

- 7ea7caa: Acciones con `placement` (`row` | `table` | `create`) y nuevo primitivo `<ModelActionToolbar>`.

  `ActionMetadata`/`ActionDefinition` ganan `placement`, espejando `manifest/v3` Action.placement del kernel (v0.30.0):
  - `row` (default) — acción por fila dentro de `<DynamicTable>` (comportamiento actual).
  - `table` — botón en la toolbar de la página, sin contexto de record.
  - `create` — botón en la toolbar que **reemplaza** el botón "crear" genérico, para addons que traen una experiencia de creación custom (p.ej. un asiento contable con líneas débito/crédito).

  `<ModelActionToolbar>` (+ hook `useModelActions`) es el primitivo genérico que renderiza esos triggers de nivel página y monta el `ActionModalDispatcher` (record vacío para `create`). Resuelve tanto modales federados custom (vía el action registry) como el form declarativo genérico. `DynamicCRUDPage` lo consume internamente y suprime su botón crear cuando existe una acción `create`; `DynamicTable` excluye los placements `table`/`create` de la columna de acciones por fila. Los hosts ya no reimplementan el plumbing de botones de acción — montan `<ModelActionToolbar>` y listo.

## 3.0.0

### Major Changes

- 26063a4: Migrate the SDK toolchain from Module Contract v2 to v3.

  The CLI now validates and emits **v3** manifests (`apiVersion:
"asteby.com/v3"`) via the kernel's strict `manifest/v3` parser, and the kernel
  dependency is bumped to `v0.20.0`. `metacore init` and `create-metacore-addon`
  scaffold v3 manifests (`kind`, nested `metadata{}`, `compatibility{}`,
  `models[]`, `contributions{}`, `extension_points{}`, `rbac{}`).

  **Breaking — `@asteby/metacore-sdk`:** the canonical `Manifest` and related
  exported types now mirror the v3 contract (`metadata.key`, `models[]`,
  `contributions.actions[]`, …). The legacy v2 types remain available — the
  v2-only names (`ModelDefinition`, `ColumnDef`, `ActionDef`, `BackendSpec`,
  `HookDef`, `ToolDef`, …) are re-exported unchanged, and the names that collide
  with v3 (`Manifest`, `Capability`, `NavGroup`, …) are re-exported under a
  `Legacy*` alias. Runtime/host-facing surfaces (`MarketplaceClient`,
  `AddonAPI`, `MetacoreProvider`) consume the host's legacy/flat manifest
  projection (`LegacyManifest`), which is unchanged.

  The kernel continues to dual-read v2 manifests during the 3.x line, so
  already-published v2 addons keep installing.

## 2.6.0

### Minor Changes

- dee623a: docs: documenting `ModalProps.payload` widening and federation canonical helper.

  Two contract changes that existed in code but had no docs:
  1. **`ModalProps.payload` widening.** `packages/sdk/src/registry.ts` declares
     `payload: Record<string, unknown>` — the registry holds modals from any
     addon, so the typed shape cannot survive contravariance. Addons that used
     to declare a narrow `payload: { ticketId }` directly on the prop type need
     to switch to the **narrow-at-entry** pattern: type the component as
     `ModalProps`, then `const { ticketId } = props.payload as unknown as MyPayload`
     inside the body. The runtime contract is unchanged. See the new
     [`docs/modals.md`](https://github.com/asteby/metacore-sdk/blob/main/docs/modals.md)
     and the new "Modals" section in `packages/sdk/README.md`.
  2. **`metacoreFederationShared()` is the canonical federation helper.**
     `@originjs/vite-plugin-federation` >= 1.4 dropped `singleton` from its
     public `SharedConfig` TypeScript type (the runtime still honours the
     field). Any addon authoring a `shared:` block against the plugin's own
     type will fail to typecheck on the next bump. The new
     [`docs/federation.md`](https://github.com/asteby/metacore-sdk/blob/main/docs/federation.md)
     promotes `metacoreFederationShared()` from `@asteby/metacore-starter-config/vite`
     as the **only** documented way to wire federation, with a worked sample,
     a warning against the plugin's direct type, and a fallback for the rare
     case where the helper does not fit. The starter-config README links to
     it, and the `addon-cookbook.md` "How do I bundle a frontend extension"
     recipe + the `full-page-federation.md` sample now use the helper instead
     of the legacy inline `shared:` array.

  No runtime or public type changes — docs only.

### Patch Changes

- 56d2013: feat(marketplace): expand `CatalogAddon` and `AddonVersion` with the
  fields the hub catalog UI needs to render version selectors, install
  gates, and entitlement state.

  All new fields are optional so existing consumers keep compiling
  unchanged.

  Added to `AddonVersion`:
  - `changelog?: string` — per-version release notes (markdown).
  - `review_status?: AddonVersionReviewStatus` — `"pending" | "approved" |
"rejected" | "scan_failed" | "deprecated"`, used to badge versions
    in the version selector. Also exported as a named type.

  Added to `CatalogAddon`:
  - `installable?: boolean` — server-side gate, used to disable the
    install button when the hub already knows the install would fail
    (ABI mismatch, region block, publisher suspended, etc.).
  - `entitled?: boolean` — whether the caller's tenant already holds a
    valid licence for this addon. Drives the "Install" vs "Buy" /
    "Upgrade plan" branch in the UI.
  - `reason?: string` — human-readable explanation when `installable`
    or `entitled` is `false` ("License required", "Upgrade to Pro",
    "Requires kernel ≥ 1.4", etc.).

  These fields are populated by the hub from
  `GET /v1/catalog/addons[/{key}]` and
  `GET /v1/catalog/addons/{key}/versions`; see the JSDoc on each field
  for the exact semantics.

- 1c4a108: feat(marketplace): phase 2 — add `tags`, `screenshots`, `maintainer`,
  `pricing`, kernel-compat range, artifact size, and signing identity to
  the marketplace types.

  Follow-up to the phase-1 expansion that added `installable` /
  `entitled` / `reason` / `changelog` / `review_status`. All new fields
  are optional so existing consumers keep compiling unchanged.

  Added to `AddonVersion`:
  - `min_kernel_version?: string` / `max_kernel_version?: string` —
    inclusive semver bounds, used by the catalog UI to pre-filter
    selectable versions client-side without waiting on the server-side
    `installable` gate.
  - `size_bytes?: number` — raw artifact size, surfaced as "Downloads
    2.3 MB" in the install confirmation dialog.
  - `signed_by?: SigningInfo` — signing-key identity (`fingerprint`,
    optional `key_id`) so the UI can render "Signed by …" provenance.
    Verification of the signature itself remains a kernel-side concern.

  Added to `CatalogAddon`:
  - `tags?: string[]` — free-form keyword tags complementing the single
    `category` for filtering and search.
  - `screenshots?: Array<{ url: string; alt?: string }>` — detail-page
    gallery. Objects (not bare URLs) so we can extend with a11y / lazy-
    load metadata without breaking the wire format.
  - `maintainer?: MaintainerInfo` — publisher display info (`name`,
    optional `url` / `email` / `verified`), preferred over the
    manifest's `author` / `website` for catalog UX. `verified` matches
    the developer-account flag on the hub.
  - `pricing?: PricingInfo` — marketing-level price summary
    (`model: "free" | "one_time" | "subscription"`, `price_cents`,
    `currency`, `trial_days`), so the catalog card can render a price
    tag without a second round-trip to the billing service.

  New named types: `MaintainerInfo`, `PricingInfo`, `PricingModel`,
  `SigningInfo`.

  These fields are populated by the hub from
  `GET /v1/catalog/addons[/{key}]` and
  `GET /v1/catalog/addons/{key}/versions`; see the JSDoc on each field
  for the exact semantics.

- 3a3ea4b: fix: unify slot priority ordering across SDK and runtime-react (was
  inconsistent — DESC is now canonical, see `docs/slot-priority.md`).

  `Registry.registerSlot` in `@asteby/metacore-sdk` sorted ascending
  ("lower renders first") while `slotRegistry` in
  `@asteby/metacore-runtime-react` sorted descending ("higher renders
  first"). The runtime-react behaviour matches `docs/dynamic-ui.md`,
  `mergeNavigation` and every other priority sort in the codebase, so the
  SDK has been flipped to match. Addons that register a single
  contribution per slot — i.e. every in-tree consumer we audited — are
  unaffected. Addons relying on the inverted SDK order will need to swap
  their priority values.

## 2.5.0

### Minor Changes

- 9ce8269: feat: hot-swap reload policy (RFC-0001 D4 close)

  Closes the gap between `useManifestHotSwapSubscriber` (already invalidates
  the metadata cache) and the federation container of an already-mounted
  addon, which keeps the old code in memory until something forces a
  re-evaluation.

  **runtime-react:**
  - New `hotswap-reload-policy` module ships three policies and a single
    hook that wires the chosen policy to the manifest hot-swap stream:
    - `useHotSwapReload(client, { strategy })` returns `{ addonVersionMap }`
      — a reactive map `addonKey → hashShort` that hosts wire into
      `<AddonRoute version={addonVersionMap[addonKey]} ... />`. Default
      strategy is `"rekey"`: React unmounts and remounts the addon subtree
      on every swap, which forces the federation loader to re-fetch
      `remoteEntry.js?v=<hash8>` and re-evaluate the exposed module.
    - `strategy: "page-reload"` is an opt-in `window.location.reload()`
      escape hatch for immersive addons with critical in-progress state
      (POS, kitchen-display). Pair with `onBeforeReload` to surface an
      "unsaved changes" prompt — returning `false` cancels the reload.
    - `strategy: "manual"` only invokes `onSwap` with the message;
      the host decides what to do.
  - `clearFederationContainer(scope)` helper for hosts that hit
    `Container already registered` after a re-key; call it from the
    `onSwap` callback before the addon route re-mounts.
  - `applyHotSwapReload` exported for non-React shells that want to
    drive the policy from a vanilla container.

  **sdk:**
  - `loadFederatedAddon(spec, addonKey, version?)` accepts an optional
    `version` so the loader cache-busts `remoteEntry.js` via
    `?v=<hash8>` when the manifest hash bumps. Cache key includes the
    version so a fresh hash triggers a fresh load instead of returning
    the memoized old container.
  - New `withVersionParam(url, hash)` helper (idempotent, fragment-safe,
    replaces prior `v=` entries) exported for symmetry — the
    runtime-react module re-uses the same algorithm.

  **starter-core:**
  - `<AddonRoute>` accepts a new optional `version?: string` prop. When
    it changes, the route's children are wrapped in a `Fragment` with a
    new `key`, forcing the federation loader to re-evaluate.

  ### Host wire-up (4-5 lines)

  ```tsx
  const ws = useWebSocket()
  useManifestHotSwapSubscriber(ws)                         // metadata cache
  const { addonVersionMap } = useHotSwapReload(ws, { strategy: 'rekey' })
  // …in your router:
  <AddonRoute version={addonVersionMap[addonKey]} shell={renderShell}>
    <AddonLoader scope={addonKey} url={remoteEntryUrl} api={api} />
  </AddonRoute>
  ```

  Re-keying is intentionally destructive: any state inside the addon is
  lost because the code version changed. Hosts that need a confirmation
  gate should pass `onBeforeReload` and prompt the user before the swap
  applies.

- 04362f2: feat: immersive layout, federation shared-deps helper polish, wasm client

  **sdk:**
  - `FrontendSpec` now carries `layout?: "shell" | "immersive"`. Mirrors the
    upcoming kernel-side `manifest.FrontendSpec.Layout` field. `undefined` is
    treated as `"shell"` (legacy behaviour) so the change is purely additive.
    Exposed as the `AddonLayout` type alias for explicit consumers.
  - New `wasm-client` module — frontend twin of `kernel/runtime/wasm`. Ships
    `loadAddonWasm({ url, integrity, imports })` (SRI verification + instantiate
    pipeline) and `callAddonExport(instance, fn, payload)` honouring the same
    `ptr<<32 | len` packed ABI the Go example backends use (`alloc`, `free`,
    `memory`). Lets POS / kitchen-display / signage addons run their compiled
    module locally for sub-50ms latency without a webhook round trip. Typed
    errors (`WasmIntegrityError`, `WasmAbiError`) surface failure cause cleanly.

  **runtime-react:**
  - New `<AddonLayoutProvider>`, `useAddonLayout()`, `useAddonLayoutControl()`
    and `useDeclareAddonLayout()` API in `addon-layout-context`. The host shell
    reads the active layout and hides Sidebar / Topbar / breadcrumbs when an
    addon declares `layout: "immersive"`. Cleanup restores chrome on unmount,
    so navigating away from an immersive addon brings the shell back.
  - `<AddonLoader>` accepts an optional `layout` prop and propagates it through
    the context, so hosts get the chrome switch wired without per-route plumbing.

  **starter-config:**
  - `metacoreFederationShared()` now accepts `extra: Record<string, ShareConfig>`
    for the typical "I just want to add a package with explicit config" case
    (`extra: { lodash: { singleton: true } }`). The existing `extras: string[]`
    and `overrides` knobs are retained for backwards compatibility.
  - `METACORE_FEDERATION_SINGLETONS` adds `@asteby/metacore-app-providers` so
    the SDK's transport-agnostic platform provider keeps a single instance
    between host and addons.

## 2.4.0

### Minor Changes

- ec9ad56: feat(sdk): regenerar tipos TS del manifest para reflejar nuevos campos en `ColumnDef`, `RelationDef` y `ActionDef.Trigger`.
  - `ColumnDef` extendido con `visibility?` (`"table"|"modal"|"list"|"all"`), `searchable?`, `validation?` (regex/min/max/custom) y `widget?`. Nuevo `ValidationRule`. Backwards compat: zero-value mantiene el comportamiento actual.
  - Nuevo `RelationDef` (`kind: "one_to_many"|"many_to_many"`, `through`, `foreign_key`, `references?`, `pivot?`, `name`) y campo `relations?: RelationDef[]` en `ModelDefinition`.
  - Nuevo `ActionTrigger` (`type: "wasm"|"webhook"|"noop"`, `export?`, `run_in_tx?`) y campo `trigger?: ActionTrigger` en `ActionDef`. Nil = comportamiento legacy webhook.

  Cambios mecánicos:
  - `packages/sdk/src/generated/manifest.ts`: regenerado vía `pnpm codegen`.
  - `packages/sdk/src/types.ts`: re-export añadido para `ActionTrigger`, `ValidationRule`, `RelationDef`.

  No breaking. Apps consumidoras que no lean los campos nuevos no requieren cambios. Apps Fase 2 (runtime-react `dynamic-table`/`dynamic-form`) los empezarán a consumir en PRs siguientes.

## 2.3.0

### Minor Changes

- c91d778: Export marketplace types via new `@asteby/metacore-sdk/marketplace` sub-path. Adds CatalogAddon, AddonDetail, AddonVersion (hub catalog shapes) and re-exports the manifest types so hub/landing and hub/frontend stop redeclaring them.

## 2.2.0

### Minor Changes

- e23eede: Publicación inicial a npm del ecosistema metacore.

  Propaga los 13 paquetes del SDK al registry público para que las host applications consumidoras migren de `file:` a semver y Renovate pueda propagar updates.

## 2.1.0

### Minor Changes

- Manifest types ahora se generan desde Go via tygo. Fuente: pkg/manifest/manifest.go.
- 6d243b0: Initial release of the metacore frontend ecosystem.

  11 packages extracted from host application frontends into a publishable monorepo with auto-propagation via Changesets + Renovate.
