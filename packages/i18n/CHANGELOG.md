# @asteby/metacore-i18n

## 32.11.0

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

## 32.10.1

### Patch Changes

- 4ade407: `<DashboardFilters>`: «Período» y «Comparar» dejan de ser `<select>` nativos del navegador y pasan al `Select` de shadcn/Radix de `@asteby/metacore-ui` (teclado completo con type-ahead, `aria-labelledby` por campo, claro/oscuro y móvil como el resto del panel). El selector de sucursales conserva la selección múltiple y añade un buscador desde 8 sucursales. Sin cambios de API: mismas props, misma forma de `DashboardFilter`, `onChange` y parámetros de URL. `@asteby/metacore-i18n`: claves es/en `dashboardFilters.branchesSearch` y `dashboardFilters.branchesEmpty`.

## 32.10.0

### Minor Changes

- e538d05: Filtros del tablero (aditivo, sin romper `DashboardGrid`): `<DashboardFilters>` (presets de período con calendario de rango, selector múltiple de sucursales que se oculta con ≤1, comparativo ninguno / período anterior / mismo período del año pasado, botón «Actualizar» con estado de carga, etiqueta del período resuelto y plegado en móvil), el hook `useDashboardFilter(initial, { url, storage })` con helpers `dashboardFilterToSearch`/`dashboardFilterFromSearch` (`?preset=&from=&to=&compare=&branches=`) y `resolveDashboardPeriod`. `LoadWidgetData` pasa a `(keys, filter?)` y `DashboardGrid` recibe `filter` (el lote recarga cuando cambia por valor; sin `filter` la llamada es la de siempre). Los tipos `DashboardFilter` y `DashboardWidget.params` (`period_override`, `compare`, `branch_scope`, `currency`) coinciden con el contrato del kernel. `WidgetData` suma `currency`, `by_currency`, `by_branch`, `unavailable`/`reason`, `series_by_currency` y `compare_period`: KPI con una línea por moneda sin mezclar (`MultiCurrencyStat`, `currencyLines`, `branchGroups` suben desde Ops con los mismos nombres), tarjeta informativa cuando no hay total honesto, delta con ▲/▼ + texto + «vs 01/10–31/10» y frase para lector de pantalla, insignia «Fijo» en widgets con `period_override: false`. `@asteby/metacore-charts`: `ChartBodyProps.groups` dibuja una serie por moneda con leyenda y patrón de trazo en barras/línea/área. `@asteby/metacore-i18n`: textos es/en `dashboardFilters.*` y `dashboardWidget.*`.

## 32.9.1

### Patch Changes

- 394d205: Edit payload no longer overwrites columns the user can write but not read. A column absent from the record (omitted by the kernel's column read permission) is not sent empty on PUT/PATCH unless the user explicitly edits it, and the edit modal shows an accessible "no permission to view this field" hint (es/en).

## 32.9.0

### Minor Changes

- ab1d521: Nuevo cellStyle `relation_summary`: la lista de un modelo muestra un resumen corto de las filas hijas de una relación (los productos de un pedido) como chips accesibles con «y N más», en la tabla y en la tarjeta móvil (la tarjeta reutiliza el renderer de celda). El kernel sirve el valor `{items, total, more, text}` en una sola consulta por página (`relations[].summary`, kernel con ese soporte); un valor que no cumple el contrato se pinta como «-». Se exportan `RelationSummaryCell` y `parseRelationSummary`. Texto «+N más» en `datatable.relation_summary_more` (es/en). Sin la columna en el metadata no cambia nada.

  Pendiente tras publicar el kernel con `relations[].summary`: un PR aparte regenera `manifest-v3.ts` (tygo).

## 32.8.0

### Minor Changes

- 5519824: Soporte del lado del cliente: un solo vocabulario de estados, eventos como tarjetas y varios tickets por persona (chat de equipo, widget flotante y embed).

  - `support-ui`: vocabulario unico `Nuevo / En atencion / Esperando tu respuesta / Resuelto / Reabierto / Finalizado` (`SUPPORT_STATE_META`, `clientStateOf`, textos `supportThread.state.*`), nuevos `SupportStatusBadge` (con tooltip), `SupportEventCard` (tarjeta de evento: abierto, resuelto, reabierto, finalizado), `SupportTicketList` (agrupada por estado, no leidos, carga de finalizados bajo demanda), `SupportTicketHeader` (volver + selector de ticket), `SupportNewTicketForm` (avisa si ya hay un ticket abierto), `SupportResolvedPrompt` («¿Se resolvio?»: Reabrir, Finalizar, Abrir otro) y `SupportDuplicateNotice`. `SupportThread` usa el vocabulario nuevo, el prompt de resuelto y props opcionales `onBack`, `others`, `onSwitch`, `showHint`, `onFinalize`, `onOpenAnother`; el hook gana `close`. Cambio visible: la insignia de un caso abierto ahora dice Nuevo / En atencion / Esperando tu respuesta en vez de «Abierto», y «Cerrado» pasa a «Finalizado» en las superficies nuevas.
  - `sdk` (`/support`): `SupportLifecycle`, `lifecycle?` y `unread?` aditivos en `SupportCase` / `SupportCaseSummary`, y `api.close?` (`POST /cases/:folio/close`).
  - `agent-workspace`: un contacto con `channel.sub_threads` muestra la lista de tickets (`GET /internal-chat/channels/:id/threads`) y cada ticket es su propio hilo (`thread_id` en los mensajes en vivo), con encabezado, selector, «Nuevo ticket» (`new_thread`) y pie de resuelto; los adjuntos `support_case` con `event` se pintan como tarjetas de sistema, no burbujas (campos aditivos `event`, `state`, `at`, `actions` con `request` declarado por el servidor). Igual en `TeamChat` y en el widget flotante. Sin `sub_threads` ni `event` todo se ve como antes.
  - `support-embed`: al abrir muestra la lista de tickets del visitante con su estado y no leidos (en vez de un hilo mezclado), «Nuevo ticket» siempre visible, aviso con el folio si ya hay uno abierto, y «¿Se resolvio?» con Reabrir (si el canal lo permite) y Abrir otro. «Finalizar» solo aparece donde el transporte ofrece `close` (el widget del Hub aun no).
  - `i18n`: claves `supportThread.state|action|event|resolvedPrompt|closedPrompt|tickets|duplicate|newTicket` (es/en).

## 32.7.0

### Minor Changes

- b9c00bf: Chat de equipo: capacidades por canal y tarjeta de caso de soporte.

  - `TeamChatChannel.capabilities?: { calls, reactions, replies, attachments }` (todas `true` por omision; solo un `false` explicito apaga). `TeamChat` oculta llamadas/unirse, el menu de reacciones y de respuesta, y adjuntos/notas de voz segun lo que declare el servidor. Un canal sin la clave se comporta exactamente como antes. Nuevo `resolveChannelCapabilities` y `DEFAULT_CHANNEL_CAPABILITIES`. `TeamChatChannel.thread` (clave del contacto virtual) queda tipado.
  - Un adjunto `{type:"support_case", status, folio, subject?, solution?}` se pinta como tarjeta de caso (estado abierto/resuelto/cerrado, folio, asunto, solucion) en lugar del texto del cuerpo; con estado invalido o sin folio cae al texto. `ChatAttachment` gana `folio`, `subject` y `solution`.
  - Secciones fijadas genericas: `sections` en la respuesta de canales (`{key,title,hint?,actions:[{id,label,icon?,href?}]}`) y `channel.section`; `TeamChat` gana la prop `onSectionAction(sectionKey, actionId)`. Sin `sections` la lista no cambia.
  - `support-ui`: nuevo `SupportCaseCard` (+ `STATUS_VARIANT`, `isSupportCaseStatus`), reutilizado por `SupportThread` y por el chat. `agent-workspace` pasa a tener `@asteby/metacore-support-ui` como peer dependency.
  - `i18n`: claves `supportThread.card.*` (es/en).

## 32.6.0

### Minor Changes

- be5e368: Claves `supportThread.embed.*` (es/en) para el widget de soporte embebido.
- be5e368: i18n: claves `supportThread.*` (es/en) para `SupportThread`. inbox: `Composer` acepta `formatting={false}` para ocultar los botones de formato Markdown y dejar solo el de adjuntar.

## 32.5.0

### Minor Changes

- 14be603: genui: los textos fijos de v2, paginas y bloques de tablero salen del `t` del `GenUIProvider` (claves `genui.*`, respaldo en espanol; hook `useGenUILabel`). i18n: claves `genui.*` en es y en.

## 32.4.0

### Minor Changes

- a779779: ui: `Tone`/`toneClasses`/`toTone`/`toneVar`, `ToneBadge`, `ToneDot`, `ToneAlert`, `Delta` (i18n `ui.delta.*` es/en) y `KpiCard` en `@asteby/metacore-ui/shared`, y `FloatingNumpad` (teclado numérico flotante sobre `VirtualKeyboard`) en `/touch`. charts: `Sparkline` admite `responsive` y `endDot` (punto final fuera del SVG, sin deformarse).

## 32.3.1

### Patch Changes

- 5dae350: Postbuild fix-dist-esm-imports: los imports relativos de dist/ llevan extension (.js) para que Node ESM los resuelva; i18n importa sus JSON con `with { type: 'json' }`.

## 32.3.0

### Minor Changes

- f1a8458: Estados de carga que siempre resuelven: nuevo primitivo `<LoadState>` y hook `useLoadingGuard` (timeout configurable, error con boton de reintentar, `aria-busy`/`aria-live`, textos i18n `loadState.*` es/en). Usado en el esqueleto de `AppSidebar` (props `isError`/`onRetry`/`loadTimeoutMs`), `DashboardGrid` (`loadTimeoutMs`; un lote que falla ahora muestra error con reintento en vez de tarjetas vacias) y `DynamicTable` (`loadTimeoutMs`; metadata y lista).

## 32.2.0

### Minor Changes

- 48f66ab: Notificaciones pro "saber a dónde ir": `NavBadge` (tono por severidad info/attention/urgent/critical, tope 99+, aria-label con el número exacto, pulso solo con motion-safe), `NavLinkItem.badge` acepta `NavBadgeValue` y `badgeId`, `AlertCard` (KPI con CTA), `useNavBadges` (un batch a `/nav/counts`, refresco por realtime, sin polling), `applyNavBadges` (carpetas suman deduplicando por id), `useDocumentAttention` (título "(99+) App" + punto en favicon) y el sistema de vistas: `ModelView`, `ViewSwitcher` (Tarjetas | Datos | Mapa opcional, etiqueta de tarjetas sobreescribible por manifest), `ViewToolbar` (búsqueda, chips rápidos, contador+orden, vistas guardables por usuario), estado de filtros compartido por URL entre modos y `ConfigurableCard` definida por `CardSpec`.

## 32.1.1

### Patch Changes

- c30b3ce: Booleanos opcionales con NULL: el panel ya no convierte NULL en `false` ni lo pinta como «No».

  El kernel v0.248.4 (metacore-kernel #573, ops #2252) conserva NULL en los booleanos opcionales del CRUD dinámico y Get/List devuelven `null`. Ejemplo real: `mp_payments.sandbox` usa NULL para «modo desconocido»; si un operador editaba esa fila y el formulario mandaba `false`, un pago de prueba pasaba a parecer real.

  - **Formularios y modales de acción** (`DynamicRecordDialog`, `DynamicForm`, `GenericActionModal`/wizard, renglones de `DynamicLineItems`): un booleano opcional que llega en NULL se siembra `null` (no cae al default ni a `false`). Si el usuario no lo toca, la llave **no viaja** en el payload. Sí / No viajan como `true` / `false`; elegir «Sin definir» manda `null` JSON (nunca `""` ni el texto `"null"`). Con `editPayload: 'declared'` el null del booleano opcional se conserva (antes pasaba a `''`).
  - **Control de tres estados** `TriStateBooleanField` (Sí / No / Sin definir) sobre `SegmentedControl` de metacore-ui: `radiogroup` accesible con flechas, i18n es/en (`common.yes`, `common.no`, `common.unset`). Se carga diferido (`React.lazy`) para no sumar al shell. Se usa cuando el booleano no es `required` y el servidor lo declara `nullable: true` (el kernel lo sirve en los campos que deriva) o el registro lo trae en NULL; así un flag opcional de una acción sin `nullable` sigue con su switch. **En ops hoy el modal que arma desde las columnas (`backend/services/metadata.go`) no sirve `nullable` ni `defaultValue`, así que ahí el control de tres estados sólo aparece cuando el registro ya trae NULL**; los demás booleanos opcionales siguen con su switch. El radiogroup toma la etiqueta visible y traducida por `aria-labelledby` (`FieldLabel` acepta `id`). Los booleanos `required` siguen con switch/checkbox de dos estados y su comportamiento no cambia. Los defaults al crear no cambian; si al crear se elige «Sin definir», la fila toma el DEFAULT de la columna (ops `applyColumnDefaults`), no necesariamente NULL.
  - **Modales de acción**: un booleano NULL del registro que no se tocó ya no viaja al endpoint de la acción (antes iba `false` o el default).
  - **Celdas y vistas**: NULL se pinta «—» (nombre accesible «Sin definir»), igual que `formatDisplayValue`, en la celda de `DynamicTable`, la vista y el campo de solo lectura del registro, y la celda legacy de starter-core. `false` sigue siendo «No».
  - **Filtro booleano**: se agrega la opción «Sin definir», que viaja como `f_<col>=NULL` (`OpNull` del dialecto de filtros de ops del kernel, `IS NULL`). «No» sigue siendo `= false` y excluye NULL a propósito: el kernel no tiene OR entre operadores, así que en el filtro booleano (`ColumnFilterControl` de metacore-ui) Sí / No / Sin definir son excluyentes. El filtro por carril del kanban (`cardMatchesLaneFunnel`) también hace casar `NULL` con tarjetas cuyo valor es `null` explícito (no con columna ausente ni `''`). Los ids de etiqueta del control son únicos por instancia (`useId`).

## 32.1.0

### Minor Changes

- 5fcb647: Coherencia de cachés en el cliente. El backend mueve una época de caché cada vez que cambia algo de lo que se deriva la UI (addon instalado, actualizado, habilitado, deshabilitado o desinstalado; reinicio) y la anuncia en `X-Cache-Epoch` y en el mensaje WebSocket `CACHE_EPOCH_CHANGED`.

  - `sdk`: `cache-epoch` (`observeCacheEpoch`, `onCacheEpochChange`, `wireCacheEpochPush`, `attachCacheEpoch`, `isStaleStateError`, `withStaleRetry`); `MarketplaceClient` reporta la época, revalida los GET (`cache: "no-cache"`) y reintenta una vez ante un plan desfasado (SQLSTATE 0A000/26000); `MetacoreProvider` revalida manifests y navegación al cambiar la época; hook `useCacheEpochPush`.
  - `runtime-react`: `ApiProvider` reporta la época de cada respuesta y reintenta una vez ante estado desfasado; `useCacheEpochSync` vacía metadatos, lote de lecturas (incluidos metadatos/i18n) y opciones y marca react-query; `invalidateAddonQueries`.
  - `marketplace`: el fetcher reporta la época y reintenta una vez; instalar/actualizar/desinstalar invalidan todo lo del addon (`invalidateAddon`), no solo el slice `marketplace`.
  - `i18n`: `invalidateAddonI18n`; los bundles de addon se vuelven a pedir cuando cambia la época.

## 32.0.0

### Minor Changes

- 420ff5b: Procedencia de registros: `ProvenanceBadge`, `AuthorshipCell`, `ProvenanceActorChip` y `NotificationProvenanceAvatar` muestran persona sola, agente solo (nombre/avatar de `OrgRuntimeProvider agentActor`), sistema/integración con su origen y «persona con agente» con avatar superpuesto y tooltip accesible (quién autorizó, qué propuso el agente y cuándo). La columna created_by de las tablas dinámicas, el detalle del registro, `AuditInfo`, `RecordHistory` y `ActivityTimeline` los usan por defecto cuando la fila trae `created_by.provenance` (kernel `provenance`). Nuevos `agentActor` y `provenanceOrigin` en `OrgRuntimeProvider`; claves i18n `provenance.*` en es/en.

### Patch Changes

- Updated dependencies [944dd83]
  - @asteby/metacore-ui@2.28.0

## 31.0.0

### Patch Changes

- Updated dependencies [019192d]
- Updated dependencies [bdc8a60]
  - @asteby/metacore-ui@2.27.0

## 30.0.0

### Patch Changes

- Updated dependencies [b616c74]
- Updated dependencies [a8b3bce]
  - @asteby/metacore-ui@2.25.0

## 29.1.2

### Patch Changes

- 12b6d10: DocumentEditor «Cargar desde…»: al precargar solo lo pendiente de un renglón, el descuento en importe (`discount_mode: amount`) se prorratea a esa cantidad (cotización de 6 piezas con $1,200 de descuento y 4 pendientes → $800), en vez de arrastrar el importe completo y chocar con «El descuento no puede superar el importe». Un descuento en porcentaje no cambia. Avisos de carga en español más claro («con lo que falta · ya completos (omitidos)», «Documento de origen»).

## 29.1.1

### Patch Changes

- 4fca0af: DocumentEditor a pantalla completa para documentos con renglones (factura, cotización, pedido, OC).

  - **Pantalla completa:** DocumentFormDialog abre el editor de un tipo `layout: "editor"` con renglones de venta o compra en un diálogo que ocupa la pantalla (máx. 1440 px). En pantallas anchas va a dos columnas: captura a la izquierda; totales, revisión y vista previa a la derecha. NC y cobro/REP siguen en el diálogo de 960 px.
  - **Divulgación progresiva:** lo obligatorio que el tipo declara queda a la vista aunque sea de extensión (`fiscal_data.metodo_pago`, `fiscal_data.forma_pago` de la factura); las extensiones que llegan del metadata siguen plegadas en «Opciones fiscales».
  - **Tarjeta de la contraparte:** sus filas usan las etiquetas del formulario del modelo de la contraparte (`/metadata/modal/<party.model>`): «RFC», «Régimen fiscal», «Uso CFDI» en vez de `tax_id` o `regimen_receptor`.
  - **«Cargar desde…»:** con varias fuentes, botones por tipo de origen (venta, OT, cotización) en lugar de un `<select>`. Un origen sin dato de impuesto (p. ej. una OT de taller) toma la tasa de la org, como un renglón nuevo.
  - **Vista previa local:** un tipo con renglones y sin acción `preview` del servidor ofrece una vista previa plegada del documento (encabezado, renglones y totales) sin crear borrador.
  - i18n es/en: `documentEditor.source_kind`, `documentEditor.preview`, `documentEditor.advanced`.

## 29.1.0

### Minor Changes

- 4d97e6b: «Crear desde» con renglones y cantidad pendiente en el DocumentEditor. Una fuente (`document_forms.types[].sources[]`) que declara `line_link_field`, `remaining_qty_field` o `remaining_endpoint` precarga sus renglones desde lo que sirve el host (`<endpoint>/source-lines`, kernel ≥ v0.191): la cantidad sugerida y el tope son lo pendiente (cantidad − lo ya facturado/devuelto, calculado en el servidor), los renglones ya cubiertos se omiten con un aviso breve y cada renglón guarda `source_line_id`, que se envía en la columna `line_link_field` para que el servidor valide al guardar (su rechazo en español se muestra tal cual). Sin `source-lines` (404) cae a la relación como antes. Un tipo con `sources` usa el editor salvo `layout: "wizard"`; `DocumentFormDialog` abre el editor cuando recibe `initialSource`, y `DynamicCRUDPage` acepta `initialCreate` para abrir el alta con tipo y origen (p. ej. desde la URL). Las acciones de fila `type: "link"` con query (`?create=…&from_id={id}`) navegan con `search` (antes la query quedaba en el path y la ruta no casaba); los valores interpolados van codificados. `serializeLineItems(lines, { sourceLineField })`, `sourceLoadSummary` y `sourceTracksRemaining` exportados del modelo del editor; cada renglón serializado lleva además `subtotal` y `tax_amount` calculados (modelos de renglón sin tasa no pierden el IVA) y `linesFromSource` respeta `discount_mode: "amount"`. i18n es/en de los avisos de carga.

### Patch Changes

- f9616d1: Un solo registro para modales, slots y acciones, y acciones secundarias fuera de la vista principal:

  - `@asteby/metacore-sdk` es la única fuente de verdad: `registerModalComponent` (modales por slug, con addon dueño y `load` perezoso), `registerRecordAction` (acciones secundarias sobre registros con su proveedor `requires: { addon | capability }`) y `slotStore`. `Registry.scope(addon).registerModal/registerAction/registerSlot` escriben ahí (antes `registerModal` no tenía lector) y `unbind` lo retira todo. `adaptActionProps` entrega a un remote ambos contratos de props (ActionModalProps y recordId/payload/close).
  - `registerFederatedModal` queda como alias deprecado y compatible de `registerModalComponent`; `slotRegistry` y `<Slot>` de runtime-react leen el `slotStore` del SDK y no pintan contribuciones de addons no instalados.
  - Acciones primarias/secundarias: `priority` del manifest v3 (o convención por clave: print, share, email, mail, whatsapp, chat, download, pdf, xml, acuse). `RowActionsMenu` (menú «…» por defecto de DynamicTable) muestra una primaria destacada y agrupa las secundarias y las aportadas por addons en «Más…»; las acciones por capacidad sin proveedor activo no se ofrecen. `DocumentPage` manda las secundarias de su layout a `DocumentSecondaryBar` (pie) y `resolveActions` devuelve el nuevo grupo `footer`.
  - i18n: `datatable.more_actions`, `datatable.open_menu`, `datatable.secondary_actions` (es/en).

## 29.0.0

### Patch Changes

- Updated dependencies [4371f2c]
  - @asteby/metacore-ui@2.24.0

## 28.0.0

### Patch Changes

- Updated dependencies [afce99b]
- Updated dependencies [80ff0ba]
  - @asteby/metacore-ui@2.23.0

## 27.0.0

### Minor Changes

- 9292ef9: Los toasts se cierran con una "x" al estilo de macOS. El `Toaster` de `@asteby/metacore-ui/primitives` agrega a cada toast (success, error, info, warning, loading, con acción y `toast.custom`) un botón circular de 18 px en la esquina superior izquierda, de vidrio con los tokens del tema, que aparece con fade y escala al pasar el mouse o enfocar con teclado y queda siempre visible en pantallas táctiles. El auto-cierre sigue pausado mientras el mouse está encima. Se desactiva con `closeButton={false}` (o por toast con `closeButton: false` / `dismissible: false`); `closeButtonLabel` fija el `aria-label`, que por defecto sale de la clave `toast.dismiss` ("Cerrar notificación" / "Dismiss notification"), nueva en `@asteby/metacore-i18n`. El `Toaster` de `@asteby/metacore-starter-core` ahora envuelve el de `@asteby/metacore-ui`.

### Patch Changes

- Updated dependencies [7128a39]
- Updated dependencies [9292ef9]
  - @asteby/metacore-ui@2.22.0

## 26.0.0

### Patch Changes

- Updated dependencies [bd81d54]
  - @asteby/metacore-ui@2.21.0

## 25.0.0

### Patch Changes

- Updated dependencies [d78aacf]
  - @asteby/metacore-ui@2.20.0

## 24.0.0

### Patch Changes

- Updated dependencies [5f872f0]
  - @asteby/metacore-ui@2.18.0

## 23.0.0

### Patch Changes

- Updated dependencies [6fb08b7]
  - @asteby/metacore-ui@2.17.0

## 22.0.1

### Patch Changes

- 7bff072: Locale-aware FilePickButton: hide native file chrome so labels follow app language (es/en). UploadField and ImportDialog use it.

## 22.0.0

### Patch Changes

- Updated dependencies [5c51b7f]
  - @asteby/metacore-ui@2.16.0

## 21.0.0

### Patch Changes

- Updated dependencies [d122ae0]
  - @asteby/metacore-ui@2.15.0

## 20.0.0

### Patch Changes

- Updated dependencies [30fe202]
  - @asteby/metacore-ui@2.14.0

## 19.0.0

### Patch Changes

- Updated dependencies [e801041]
  - @asteby/metacore-ui@2.13.0

## 18.0.0

### Patch Changes

- Updated dependencies [9bd4d4e]
  - @asteby/metacore-ui@2.12.0

## 17.0.0

### Patch Changes

- Updated dependencies [ee5f7e8]
  - @asteby/metacore-ui@2.11.0

## 16.0.0

### Patch Changes

- Updated dependencies [0704d54]
  - @asteby/metacore-ui@2.10.0

## 15.0.0

### Patch Changes

- Updated dependencies [25a78e7]
  - @asteby/metacore-ui@2.9.0

## 14.0.0

### Patch Changes

- Updated dependencies [bd30e57]
  - @asteby/metacore-ui@2.8.0

## 13.0.0

### Patch Changes

- Updated dependencies [84aeaf2]
  - @asteby/metacore-ui@2.7.0

## 12.0.0

### Patch Changes

- Updated dependencies [3f41073]
  - @asteby/metacore-ui@2.6.0

## 11.0.0

### Patch Changes

- Updated dependencies [8439e9e]
  - @asteby/metacore-ui@2.5.0

## 10.0.0

### Patch Changes

- Updated dependencies [5f864d9]
  - @asteby/metacore-ui@2.4.0

## 9.0.0

### Patch Changes

- Updated dependencies [ab41d75]
  - @asteby/metacore-ui@2.3.0

## 8.0.0

### Patch Changes

- Updated dependencies [6299af7]
  - @asteby/metacore-ui@2.2.0

## 7.0.1

### Patch Changes

- a9db218: fix(addon-i18n): never overwrite a cached bundle with an empty fetch result

  useAddonI18n re-validates the addon i18n bundle from the Hub in the background.
  fetchAddonI18n returns `{}` on a 404 or empty response, and the hook applied it
  unconditionally — so a transient Hub hiccup blanked the live labels AND wrote `{}`
  to localStorage, poisoning the cache for 6h. The sidebar then fell back to
  humanized keys (e.g. "accounting.nav.group" → "Group") intermittently. An empty
  result is now treated as "no update", leaving the cached/installed bundle intact.

## 7.0.0

### Patch Changes

- Updated dependencies [3b40ed5]
  - @asteby/metacore-ui@2.1.0

## 6.0.0

### Patch Changes

- Updated dependencies [64de425]
  - @asteby/metacore-ui@2.0.0

## 5.1.0

### Minor Changes

- 0d1a6f5: Add `useAddonI18n` + `useAddonNames` hooks under `@asteby/metacore-i18n/addon-i18n` that fetch each addon's manifest i18n bundle from the Hub and stay reactive to `useLocale()`. Memory + localStorage cache with 6h TTL. The starter sidebar now uses `useAddonNames` so the installed-addon list shows the localised display name and live-updates on language switch — no reinstall required.

  Resolution order in the sidebar: Hub-published manifest i18n → install-time `row.name` (set by the Hub iframe at click time) → raw `addon_key`.

  Pairs with `asteby-hq/hub#73` adding the `/v1/addons/{key}/i18n/{lang}.json` endpoint.

## 5.0.1

### Patch Changes

- db1a224: Fix raw i18n keys leaking into the auto-generated CRUD actions dropdown.

  The auto-Actions column shipped in 7.1.0 looked up `datatable.view_record`, `datatable.edit` and `datatable.delete` — keys that didn't exist in `@asteby/metacore-i18n/locales`, so i18next fell back to the key string and the dropdown rendered "datatable.view_record" instead of "Ver".

  Two fixes:
  - `@asteby/metacore-i18n`: add `datatable.edit` and `datatable.delete` to the base ES/EN bundles (alongside the pre-existing `datatable.view`).
  - `@asteby/metacore-runtime-react`: lookup `datatable.view` (the real key) and pass `{ defaultValue }` to every action label so a missing bundle never leaks the key into the UI.

## 5.0.0

### Patch Changes

- Updated dependencies [3450876]
  - @asteby/metacore-ui@0.7.0

## 4.0.0

### Patch Changes

- Updated dependencies [1c93e68]
  - @asteby/metacore-ui@0.6.0

## 3.0.0

### Patch Changes

- Updated dependencies [317b021]
  - @asteby/metacore-ui@0.5.0

## 2.0.0

### Minor Changes

- e23eede: Publicación inicial a npm del ecosistema metacore.

  Propaga los 13 paquetes del SDK al registry público para que las host applications consumidoras migren de `file:` a semver y Renovate pueda propagar updates.

### Patch Changes

- Updated dependencies [e23eede]
  - @asteby/metacore-ui@0.3.0

## 1.0.0

### Minor Changes

- 6d243b0: Initial release of the metacore frontend ecosystem.

  11 packages extracted from host application frontends into a publishable monorepo with auto-propagation via Changesets + Renovate.

### Patch Changes

- Updated dependencies
- Updated dependencies [6d243b0]
  - @asteby/metacore-ui@0.2.0
