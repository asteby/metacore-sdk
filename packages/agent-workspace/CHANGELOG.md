# @asteby/metacore-agent-workspace

## 6.5.1

### Patch Changes

- 454da38: Phones: less covered content.

  - theme: with `glass`, the card of an unstyled custom toast (`toast.custom` with `.bg-card`) is opaque too.
  - ui: on touch (`pointer: coarse`), `PopoverContent` no longer focuses the search box of a list when it opens, so the on-screen keyboard does not cover the options. A mouse keeps the focus on the box, popovers without a search box are unchanged, and a caller's `preventDefault()` in `onOpenAutoFocus` still wins.
  - runtime-react: `RecordPicker` and the icon picker follow the same rule, and `ProductPicker` ignores `autoFocus` on touch. Opening a `RecordPicker` with a hardware keyboard still focuses its box.
  - runtime-react: `DashboardFilters` takes one row on phones while folded: the period dates are inside the toggle and Refresh is icon only. The full period line shows when the filters are open. Desktop is unchanged.
  - runtime-react: infinite scroll works when the list mounts after its loading skeleton (`DynamicTable`, `DynamicRelation`, Kanban lanes). The observer was created only on the first render.
  - runtime-react: the empty-totals hint of `DocumentEditor` no longer mentions a table when lines are cards (new text key `documentEditor.totals_empty_phone`).
  - agent-workspace, ai-chat: the floating chat button stays above `--app-bottombar-h`, and hides below 768px while a `data-surface="cover"` layer or a `data-mobile-fullscreen` dialog is open. `fabStyle.bottom` of `useDraggableFab` is now a CSS string.

## 6.5.0

### Minor Changes

- 5519824: Soporte del lado del cliente: un solo vocabulario de estados, eventos como tarjetas y varios tickets por persona (chat de equipo, widget flotante y embed).

  - `support-ui`: vocabulario unico `Nuevo / En atencion / Esperando tu respuesta / Resuelto / Reabierto / Finalizado` (`SUPPORT_STATE_META`, `clientStateOf`, textos `supportThread.state.*`), nuevos `SupportStatusBadge` (con tooltip), `SupportEventCard` (tarjeta de evento: abierto, resuelto, reabierto, finalizado), `SupportTicketList` (agrupada por estado, no leidos, carga de finalizados bajo demanda), `SupportTicketHeader` (volver + selector de ticket), `SupportNewTicketForm` (avisa si ya hay un ticket abierto), `SupportResolvedPrompt` («¿Se resolvio?»: Reabrir, Finalizar, Abrir otro) y `SupportDuplicateNotice`. `SupportThread` usa el vocabulario nuevo, el prompt de resuelto y props opcionales `onBack`, `others`, `onSwitch`, `showHint`, `onFinalize`, `onOpenAnother`; el hook gana `close`. Cambio visible: la insignia de un caso abierto ahora dice Nuevo / En atencion / Esperando tu respuesta en vez de «Abierto», y «Cerrado» pasa a «Finalizado» en las superficies nuevas.
  - `sdk` (`/support`): `SupportLifecycle`, `lifecycle?` y `unread?` aditivos en `SupportCase` / `SupportCaseSummary`, y `api.close?` (`POST /cases/:folio/close`).
  - `agent-workspace`: un contacto con `channel.sub_threads` muestra la lista de tickets (`GET /internal-chat/channels/:id/threads`) y cada ticket es su propio hilo (`thread_id` en los mensajes en vivo), con encabezado, selector, «Nuevo ticket» (`new_thread`) y pie de resuelto; los adjuntos `support_case` con `event` se pintan como tarjetas de sistema, no burbujas (campos aditivos `event`, `state`, `at`, `actions` con `request` declarado por el servidor). Igual en `TeamChat` y en el widget flotante. Sin `sub_threads` ni `event` todo se ve como antes.
  - `support-embed`: al abrir muestra la lista de tickets del visitante con su estado y no leidos (en vez de un hilo mezclado), «Nuevo ticket» siempre visible, aviso con el folio si ya hay uno abierto, y «¿Se resolvio?» con Reabrir (si el canal lo permite) y Abrir otro. «Finalizar» solo aparece donde el transporte ofrece `close` (el widget del Hub aun no).
  - `i18n`: claves `supportThread.state|action|event|resolvedPrompt|closedPrompt|tickets|duplicate|newTicket` (es/en).

## 6.4.0

### Minor Changes

- b9c00bf: Chat de equipo: capacidades por canal y tarjeta de caso de soporte.

  - `TeamChatChannel.capabilities?: { calls, reactions, replies, attachments }` (todas `true` por omision; solo un `false` explicito apaga). `TeamChat` oculta llamadas/unirse, el menu de reacciones y de respuesta, y adjuntos/notas de voz segun lo que declare el servidor. Un canal sin la clave se comporta exactamente como antes. Nuevo `resolveChannelCapabilities` y `DEFAULT_CHANNEL_CAPABILITIES`. `TeamChatChannel.thread` (clave del contacto virtual) queda tipado.
  - Un adjunto `{type:"support_case", status, folio, subject?, solution?}` se pinta como tarjeta de caso (estado abierto/resuelto/cerrado, folio, asunto, solucion) en lugar del texto del cuerpo; con estado invalido o sin folio cae al texto. `ChatAttachment` gana `folio`, `subject` y `solution`.
  - Secciones fijadas genericas: `sections` en la respuesta de canales (`{key,title,hint?,actions:[{id,label,icon?,href?}]}`) y `channel.section`; `TeamChat` gana la prop `onSectionAction(sectionKey, actionId)`. Sin `sections` la lista no cambia.
  - `support-ui`: nuevo `SupportCaseCard` (+ `STATUS_VARIANT`, `isSupportCaseStatus`), reutilizado por `SupportThread` y por el chat. `agent-workspace` pasa a tener `@asteby/metacore-support-ui` como peer dependency.
  - `i18n`: claves `supportThread.card.*` (es/en).

## 6.3.1

### Patch Changes

- 5dae350: Postbuild fix-dist-esm-imports: los imports relativos de dist/ llevan extension (.js) para que Node ESM los resuelva; i18n importa sus JSON con `with { type: 'json' }`.
- Updated dependencies [5dae350]
  - @asteby/metacore-lib@0.12.1

## 6.3.0

### Minor Changes

- c1d0bf9: Las rutas fijas `/api/...` ya no ignoran el baseURL del host: el beacon de salida de llamadas y el atlas de mapas del workspace usan el cliente inyectado (`apiBaseUrl` opcional en el host, o `http.defaults.baseURL`), y `resolveTillImageUrl` acepta una base de media configurable. Sin cambios para quien no configure nada.

### Patch Changes

- Updated dependencies [4b0ce51]
  - @asteby/metacore-lib@0.12.0

## 6.2.2

### Patch Changes

- Updated dependencies [2393365]
  - @asteby/metacore-lib@0.11.0

## 6.2.1

### Patch Changes

- 46da5c6: `@asteby/metacore-lib/envelope`: una sola implementación del envelope `{success,data,meta}` y de los mensajes de error. Nuevos `unwrapEnvelope(body)`, `unwrapResponse(res)`, `unwrapList(body)` / `unwrapListResponse(res)` (`items` + `meta.total`), `ApiError` / `isApiError`, `isEnvelope`, `getApiErrorMessage(err, fallback)` e `isAbortError`. Los `unwrap` locales de automations, dataload, org-ai, billing, runtime-react y agent-workspace usan ahora este módulo (agent-workspace sigue re-exportando `getApiErrorMessage`). CI rechaza `.data.data` nuevo (`scripts/check-no-data-data.mjs`, baseline ratcheteado).
- Updated dependencies [46da5c6]
  - @asteby/metacore-lib@0.10.0

## 6.2.0

### Minor Changes

- 40fa7a5: `GenUIBody` pasa al SDK con un adaptador de host inyectable (`genui.host/v1`) y el chat de Aby pinta embeds `type:"ui"` genui/v2 con ese mismo componente.

  **genui** (`@asteby/metacore-genui`, submodulo `host`)
  - `GenUIBody({ scope, ui, host, syncUrl, refetchIntervalMs, loadingFallback })`: reutiliza `GenUIProvider` + `PageView` (PageProvider/PageBlocks); no dibuja bloques por su cuenta. Un solo camino de render para paginas, Tablero y chat.
  - `GenUIHostAdapter` (todo opcional): `sources: SourceResolver` (el host implementa `q:`/`t:`/`r:`/`widget`/`inline` por su compuerta; sin resolver las fuentes quedan en «sin acceso», nunca se inventan filas), `can`, `onAction`, `onNavigate` (el SDK solo entrega rutas internas seguras), `t`, `locale`, `currency`, `ctx`, `resolveIcon`, `urlState`, `connectBus`, `customBlocks(names)`, `lazyBlocks` (carga perezosa por tipo de bloque, p. ej. `map`), `allowExternalLinks` (default `false`), `labels`.
  - Estados por fuente aislados: cargando / error con reintento / sin permiso (`SourceDeniedError`, `denied === true`); una fuente caida no tumba las demas. Los bloques hoja (`metric`, `chart`, `table`...) muestran el estado de su fuente en vez de quedarse en blanco.
  - `chart`, `table` y demas bloques v1 con `source` ahora reciben las filas de la fuente del host (antes solo leian `rows` inline).
  - Utilidades genericas que los hosts duplicaban: `isSafeInternalPath`, `collectCustomBlockNames`, `collectBlockTypes`, `createHistoryUrlAdapter` (+ `encode/decodeUrlStateValue`), `createActionHandler(policy)` (lista blanca de verbos y de ids de `emit`; lo no permitido se ignora y se reporta con `onBlocked`).

  **agent-workspace**
  - Registra el renderer de `ui` (`createAgentUiResult`, `prepareAgentUi`): valida con `allowExternalLinks:false`, mejora v1 a v2, degrada a las capacidades del chat (`AGENT_UI_CHAT_BLOCKS`, `fallback` por bloque), nunca monta `ext`/`slot`/`component`, y si el documento no valida muestra su texto plano. Adaptador por defecto seguro: sin enlaces externos, fuentes solo `inline`, `can` niega todo, acciones limitadas a `navigate` interno y `emit` de ids en lista blanca (`invoke`/`submit` nunca llegan a ningun host). El host lo sustituye con `registerAgentResultRenderer('ui', createAgentUiResult({ host: { sources, can, ... } }))`.
  - Los renderers `chart` (`AbyChartEmbed`) y el v1 (`createGenerativeUIResult`) siguen intactos; se retiran en la fase F7 del plan.
  - Nueva dependencia (peer/dev) en `@asteby/metacore-genui`.

  **Cambio exacto para Ops (PR asteby-hq/ops#2373, NO incluido aqui)**: `features/metacore/genui-body.tsx` pasa a ser un wrapper fino de `GenUIBody` del SDK:
  - `host.sources = { resolve: ({ def }) => resolveSource(api, def) }` (lanzar `SourceError` con `denied`; ya cumple el contrato) y `react-query` deja de ser necesario en el cuerpo (si se quiere cache compartida, envolver `resolve` con `queryClient.fetchQuery`).
  - `host.can`, `host.onNavigate` (con `splitHref` + `router.navigate`), `host.t`, `host.locale/currency`, `host.ctx = { locale, branch_id, org_id }`.
  - `host.urlState = createHistoryUrlAdapter(router.history)` (borrar `page-url-state.ts`; sus exports `encodeUrlStateValue`/`decodeUrlStateValue`/`URL_STATE_PREFIX` ya salen del SDK).
  - `host.connectBus = (bus, { addon, page }) => connectHostPageBus({ bus, addon, page })` (`page-host-events.ts` se queda en Ops).
  - `host.customBlocks = (names) => defsFromManifests(names)` con la logica de `page-custom-blocks.tsx` (`registerBlocks` devuelve las `BlockDefinition`; `collectCustomBlockNames` y `usePageBlockBridge` pasan a ser innecesarios).
  - `host.lazyBlocks = { map: ensureGenUIMapBlock }` en lugar de `hasMapBlock` + estado `mapReady`.
  - `host.onAction`: `createActionHandler({ verbs, emitIds, onNavigate, onEmit })` en lugar del `console.warn`.
  - `isSafeInternalPath` se importa del SDK (borrar la copia de `declarative-page.ts` si es identica).

## 6.1.0

### Minor Changes

- 9134fa7: abyGuidance emite `ops:aby-guide-stopped` ({ guideId, stepIndex }) cuando el usuario descarta un tour en curso, para que el host registre un tour saltado. El fin de tour ya emitía `ops:aby-guide-completed`.

## 6.0.0

### Patch Changes

- Updated dependencies [df0c760]
  - @asteby/metacore-runtime-react@53.0.0
  - @asteby/metacore-app-providers@153.0.0
  - @asteby/metacore-starter-core@162.0.0

## 5.0.0

### Patch Changes

- ecaa56c: recharts sale del grafo estático del índice de `runtime-react`. Los widgets `BarWidget`, `LineWidget`, `AreaWidget`, `PieWidget` y `DonutWidget` del índice (y `WidgetRenderer`/`DashboardGrid`) ahora son fachadas con `React.lazy` que descargan recharts solo cuando un tablero pinta una gráfica; antes el share de runtime-react lo arrastraba al primer pintado del shell. Los componentes con recharts viven en el nuevo subpath `@asteby/metacore-runtime-react/charts`, y `preloadWidgetCharts()` calienta el chunk. Los nombres exportados no cambian.

  Una sola versión de recharts en el ecosistema: `runtime-react` pasa de `^2.15.0` a `^3.8.1` (la que ya usan OPS y `agent-workspace`), y el peer de `agent-workspace` sube a `>=3`. Un test de grafo estático (`index-static-graph`) falla si recharts, maplibre-gl u otras librerías pesadas vuelven a entrar al índice.

- Updated dependencies [ecaa56c]
  - @asteby/metacore-runtime-react@52.1.0
  - @asteby/metacore-app-providers@152.0.0
  - @asteby/metacore-starter-core@161.0.0

## 4.0.0

### Patch Changes

- 0cd5ba5: El chat flotante muestra la mascota de la plataforma (piel y estado animado, `mascot_skin`) en la fila de Aby y en la cabecera de su conversación, igual que la bandeja de `/team-chat`, en vez de un ícono genérico de Lucide.
  - @asteby/metacore-app-providers@151.0.0

## 3.1.0

### Minor Changes

- 3ed6083: `openAbyWidget({ message, send: true })` abre una conversación nueva con Aby y envía la pregunta en cuanto se abre el panel (buscador, tablero, voz). Además, un borrador sin conversación previa ya no deja el panel en la lista de conversaciones con el texto escondido: abre una conversación nueva con el texto en el compositor.

## 3.0.0

### Minor Changes

- 47d97d9: Chat del asistente: al recargar el historial, los avisos de turno fallido guardados (`metadata.turn_error`) vuelven como burbuja de error con «Reintentar» (reenvía la pregunta previa) en lugar de texto plano; nuevo `abyTurnErrorFromMeta`. `pollAbyAssistantReply` ya no sondea el historial ~5 min con la red caída: se detiene si el navegador está sin conexión o tras `maxNetworkFailures` (3) fallos consecutivos sin respuesta HTTP (`AbyNetworkDownError`), y un aviso `turn_error` encontrado al sondear se reporta como error clasificado (`AbyHistoryTurnError`) en vez de como respuesta.

### Patch Changes

- Updated dependencies [944dd83]
- Updated dependencies [420ff5b]
- Updated dependencies [47d97d9]
  - @asteby/metacore-app-providers@150.0.0
  - @asteby/metacore-ui@2.28.0
  - @asteby/metacore-runtime-react@52.0.0
  - @asteby/metacore-starter-core@160.0.0

## 2.0.0

### Patch Changes

- Updated dependencies [bdc8a60]
- Updated dependencies [019192d]
- Updated dependencies [bdc8a60]
- Updated dependencies [bdc8a60]
  - @asteby/metacore-runtime-react@51.0.0
  - @asteby/metacore-ui@2.27.0
  - @asteby/metacore-starter-core@159.0.0
  - @asteby/metacore-app-providers@149.0.0

## 1.0.0

### Patch Changes

- Updated dependencies [b285f48]
  - @asteby/metacore-runtime-react@50.2.0
  - @asteby/metacore-app-providers@148.0.0
  - @asteby/metacore-starter-core@158.0.0

## 0.3.1

### Patch Changes

- 33e73fb: Chat de equipo: el encabezado de la lista ya no pinta un fondo sólido (se veía como un cuadro en el tema glass) y el hilo usa la superficie de tarjeta en escritorio.

## 0.3.0

### Minor Changes

- 56448c3: Sincroniza con ops (mascot-face-store, agent-suggestions, mascotName en el PiP, speech-dictation) y exporta ImmersiveCopilot, sonidos y stores.

## 0.2.0

### Minor Changes

- 3812cb9: Nuevo paquete: espacio de trabajo del agente completo (chat con historial, widget, chat de equipo con llamadas, guías) con todos los acoplamientos del host inyectados por puertos.
