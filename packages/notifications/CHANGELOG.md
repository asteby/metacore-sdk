# @asteby/metacore-notifications

## 42.4.0

### Minor Changes

- 52793aa: Add `./preferences` and `./selection` subpath exports so hosts can import the notification preferences panel and selection helpers without pulling the whole index into shared chunks. The root index is unchanged.

## 42.3.0

### Minor Changes

- d83f7bc: Per-user notification choice and per-role notification capabilities, aligned with metacore-kernel v0.339 (`notifications/choice.go`).

  - `NotificationPreferencesPanel` uses the kernel choice model `{mode: 'all' | 'custom', rules, except}`: "All" lets the user switch single rules or a whole addon off (they go to `except`, new rules keep arriving); "Custom" lists only what is ticked (`addon.*` wildcards). A rejected change (unknown rule, empty catalog) shows `labels.choiceError` and leaves the choice untouched.
  - New pure helpers with exact kernel semantics and parity tests built from the kernel's own cases: `tick`, `untick`, `expand`, `fromMuted`, `decide`, `allowedByChoice`, `covers`, `splitRuleId`, `validRuleId`, `ruleId`, `notificationCapability`, `NotificationChoiceError`. Unticking in "custom" expands only the wildcard of that rule's addon.
  - `RoleNotificationCeilingPanel` is an embeddable component for ONE role (`roleId`), to be mounted in the role / permissions editor: each notification is the capability `notifications.<addon>.<key>`, shown as granted / not granted, with a per-addon switch. Saving is delegated to the injected client (`setRoleCapabilities(roleId, granted)`); the host owns the endpoints. It replaces the denial list per role.
  - Both panels: loading / empty / error states, accessible names, unsaved-changes indicator (`onDirtyChange`, discard, `beforeunload`), per-role drafts, injectable labels.
  - `createNotificationPreferencesClient` gains `getChoice`, `listNotifications`, `getRoleCapabilities`, `setRoleCapabilities`; it replaces `getRoleCeilings` / `saveRoleCeiling` (`useRoleNotificationCeilings` becomes `useRoleNotificationCapabilities`). It unwraps the envelope with `@asteby/metacore-lib/envelope` (new dependency).

## 42.2.2

### Patch Changes

- 5dae350: Postbuild fix-dist-esm-imports: los imports relativos de dist/ llevan extension (.js) para que Node ESM los resuelva; i18n importa sus JSON con `with { type: 'json' }`.

## 42.2.1

### Patch Changes

- 3a77028: Skeletons por tokens y densidad: `Skeleton` toma el radio de `--skeleton-radius`; nuevos `SkeletonRow`/`SkeletonList` dimensionados por `--skeleton-row-h`, `--skeleton-avatar` y `--skeleton-line-h`, que se compactan con `data-ui-density='compact'` (tokens en `@asteby/metacore-theme`). El dropdown de notificaciones muestra filas esqueleto del tamano de la fila real en vez de texto; el esqueleto de `inbox` usa los mismos tokens.

## 42.2.0

### Minor Changes

- 732ca08: Avatar de notificaciones: el icono explícito (`icon` no vacío o `metadata.color`) gana a las iniciales y al avatar de `user`, de modo que las notificaciones del sistema ya no salen con «UN» cuando la API devuelve al destinatario en `user`. Nuevo campo opcional `actor?: {name?, avatar?}` (autor, con prioridad sobre `user`, que queda como compatibilidad). Nueva función pura `resolveAvatarChoice`. Prioridad: imagen, icono explícito, avatar del autor, iniciales, icono por tipo.

## 42.1.0

### Minor Changes

- 4c1e9ff: Origen de avisos y etiquetas de enum siempre traducidos. notifications: el chip/eyebrow usa el nombre registrado por el host (`registerModuleLabel`/`registerModuleLabels`), luego `metadata.addon_name` del servidor y, si falta, la clave humanizada («Channel Orders»), nunca la clave cruda. runtime-react: la columna de etapa (`stage_field`) sin `options` pinta la etiqueta traducida de `stages[]` («Listo», no «Ready») y una opción con `labelKey` sin resolver se traduce en el cliente.

## 42.0.0

### Patch Changes

- @asteby/metacore-websocket@9.0.0

## 41.0.0

### Minor Changes

- 47d97d9: Toasts de notificación: el cuerpo ya no lleva `block`, que anulaba `line-clamp-2`; el título se trunca a una línea con el texto completo en `title`. Nuevas opciones `summary` (texto plano que sustituye al cuerpo en el toast) y `actions` (botones extra), también en `installUnifiedToasts` y en la ingesta en vivo (`payload.summary`/`payload.actions` o `metadata.summary`/`metadata.actions` con `{label, link}`, validados con `linkActions`). El temporizador de cierre se pausa mientras el toast tiene el foco.

### Patch Changes

- Updated dependencies [944dd83]
  - @asteby/metacore-ui@2.28.0

## 40.0.0

### Patch Changes

- Updated dependencies [019192d]
- Updated dependencies [bdc8a60]
  - @asteby/metacore-ui@2.27.0

## 39.0.0

### Patch Changes

- Updated dependencies [b616c74]
- Updated dependencies [a8b3bce]
  - @asteby/metacore-ui@2.25.0

## 38.2.0

### Minor Changes

- 8422cad: El toast unificado respeta los saltos de línea del cuerpo (`white-space: pre-line`) y amplía el recorte a 6 líneas solo cuando el cuerpo es multilínea; los cuerpos de una línea no cambian.

## 38.1.0

### Minor Changes

- 1402a18: `NotificationsDropdown` configurable para hosts con contrato propio, todo opcional y retrocompatible: `listParams`, `parseList` (con `unreadCount` del servidor), `normalizeItem` (filas y payloads en vivo), ids `string | number`, `onMarkRead`/`onMarkAllRead`/`onDelete` con actualización optimista y rollback, `fetchUnreadCount` + `unreadPollMs` (solo pestaña visible), `badgeMax`, `triggerAriaLabel`, `onIngest`, `footer`, `closeOnClick`, `renderAvatar`/`item.user`, `reloadAfterPermission` y `richText={false}` (cuerpo como texto plano) también en `showNotificationToast`. Los estados de carga y error (con reintentar) son opt-in con `showLoadStates` (por defecto se muestra el texto de vacío como antes). Entrada por teclado para eliminar (Supr dos veces, con anuncio aria-live), rollbacks incrementales ante acciones concurrentes, el sondeo no pisa el contador optimista, enlaces con `noopener,noreferrer` e id de toast `ntf-<id>`. `NotificationsApiClient` admite `post`/`delete` opcionales. El sanitizador de texto enriquecido se endurece (ya no deja pasar `<b/onclick=…>` ni `<` sueltos) y gana pruebas de entradas hostiles.

## 38.0.0

### Patch Changes

- @asteby/metacore-websocket@8.0.0

## 37.0.0

### Patch Changes

- @asteby/metacore-websocket@7.0.0

## 36.0.0

### Patch Changes

- Updated dependencies [4371f2c]
  - @asteby/metacore-ui@2.24.0

## 35.0.0

### Patch Changes

- @asteby/metacore-websocket@6.0.0

## 34.0.0

### Patch Changes

- @asteby/metacore-websocket@5.0.0

## 33.0.0

### Patch Changes

- @asteby/metacore-websocket@4.0.0

## 32.0.0

### Patch Changes

- Updated dependencies [afce99b]
- Updated dependencies [80ff0ba]
  - @asteby/metacore-ui@2.23.0

## 31.0.0

### Patch Changes

- Updated dependencies [7128a39]
- Updated dependencies [9292ef9]
  - @asteby/metacore-ui@2.22.0
  - @asteby/metacore-websocket@3.0.0

## 30.0.0

### Patch Changes

- Updated dependencies [bd81d54]
  - @asteby/metacore-ui@2.21.0

## 29.0.0

### Patch Changes

- Updated dependencies [d78aacf]
  - @asteby/metacore-ui@2.20.0

## 28.0.1

### Patch Changes

- a90d909: El realce de números en toasts y avisos ya no recorta montos: «MX$1,060.00» se mostraba «MX$1,06.00» porque «1,060» se leía como decimal con coma. Solo se abrevia un decimal sin ambigüedad (un separador, sin símbolo de moneda, fracción distinta de 3 dígitos) y ya no se anida el realce de enteros con unidad.

## 28.0.0

### Patch Changes

- @asteby/metacore-websocket@2.0.0

## 27.0.0

### Patch Changes

- Updated dependencies [5f872f0]
  - @asteby/metacore-ui@2.18.0

## 26.0.1

### Patch Changes

- 17d2328: Coalesce system prompts (stable toast ids), honor "Ahora no" with a long snooze, run toast actions before dismiss to avoid SSE races, and dispatch the push-permission event at most once per page load.

## 26.0.0

### Patch Changes

- Updated dependencies [d1ffa4f]
  - @asteby/metacore-websocket@1.0.0

## 25.0.1

### Patch Changes

- 768e15b: Derive a deterministic notification id (ntf:<event>:<record_id> from the
  payload metadata) before falling back to randomUUID in ingestWsPayload —
  the same notification arrives over both WS and SSE by design, and the
  random fallback on one path made seenIdsRef unable to collapse the pair,
  rendering every declarative notification twice.

## 25.0.0

### Patch Changes

- Updated dependencies [6fb08b7]
  - @asteby/metacore-ui@2.17.0

## 24.0.9

### Patch Changes

- 431f813: Strip trailing zeros on quantity tokens in notification bodies (e.g. `-1.0000 ud` → `-1 ud`).

## 24.0.8

### Patch Changes

- d26f5ad: Make toast action buttons (Recargar / Actualizar) reliably clickable: pointer-events, defer handler after dismiss.

## 24.0.7

### Patch Changes

- d3c3cd6: Bell dropdown: drop the left accent bar and vertically center the icon against the text block.

## 24.0.6

### Patch Changes

- ae83011: Polish bell dropdown + toast: compact rows, high-contrast white icons, straight accent bar, and rich body text (safe HTML + auto-emphasis for folios/quantities).

## 24.0.5

### Patch Changes

- 0048532: Clean up the notifications bell dropdown: remove scalloped left borders, flatter rows, readable module chips, quieter badge.

## 24.0.4

### Patch Changes

- 9bf2beb: Restore toast action/cancel buttons (Recargar, Actualizar) and use a fixed 360px card width for every unified toast.

## 24.0.3

### Patch Changes

- 205cb4b: Center toast title vertically when there is no description (or module chip).

## 24.0.2

### Patch Changes

- ff08865: Toast stack without ghost card (unstyled), unique ids for concurrent toasts, and optional persist hook so control toasts land in the bell inbox.

## 24.0.1

### Patch Changes

- b7c5480: Republish SSE stream, unified toast, and dynamic visuals — npm already had a stale 24.0.0 (Aug 23) so the major release could not publish the new code under that version.

## 24.0.0

### Major Changes

- 3ae1afb: Unified next-level notifications: SSE stream, canonical card toast (installUnifiedToasts), dynamic Lucide icons / severity colors / module chips (addon_key).

## 23.0.1

### Patch Changes

- 7Leguas wave: registry action bridge, dynamic record/columns display, addon-loader error UX, notifications dropdown polish.

## 23.0.0

### Patch Changes

- Updated dependencies [d122ae0]
  - @asteby/metacore-ui@2.15.0

## 22.0.0

### Patch Changes

- Updated dependencies [30fe202]
  - @asteby/metacore-ui@2.14.0

## 21.0.0

### Patch Changes

- Updated dependencies [e801041]
  - @asteby/metacore-ui@2.13.0

## 20.0.0

### Patch Changes

- Updated dependencies [46f4cce]
  - @asteby/metacore-websocket@0.5.0

## 19.0.0

### Patch Changes

- Updated dependencies [9bd4d4e]
  - @asteby/metacore-ui@2.12.0

## 18.0.0

### Patch Changes

- Updated dependencies [ee5f7e8]
  - @asteby/metacore-ui@2.11.0

## 17.0.0

### Patch Changes

- Updated dependencies [0704d54]
  - @asteby/metacore-ui@2.10.0

## 16.0.0

### Patch Changes

- Updated dependencies [25a78e7]
  - @asteby/metacore-ui@2.9.0

## 15.0.0

### Patch Changes

- Updated dependencies [bd30e57]
  - @asteby/metacore-ui@2.8.0

## 14.0.0

### Patch Changes

- Updated dependencies [84aeaf2]
  - @asteby/metacore-ui@2.7.0

## 13.0.0

### Patch Changes

- Updated dependencies [3f41073]
  - @asteby/metacore-ui@2.6.0

## 12.0.0

### Patch Changes

- Updated dependencies [8439e9e]
  - @asteby/metacore-ui@2.5.0

## 11.0.0

### Patch Changes

- Updated dependencies [5f864d9]
  - @asteby/metacore-ui@2.4.0

## 10.0.0

### Patch Changes

- Updated dependencies [ab41d75]
  - @asteby/metacore-ui@2.3.0

## 9.0.0

### Patch Changes

- Updated dependencies [6299af7]
  - @asteby/metacore-ui@2.2.0

## 8.0.0

### Patch Changes

- Updated dependencies [3b40ed5]
  - @asteby/metacore-ui@2.1.0

## 7.0.0

### Patch Changes

- Updated dependencies [0f3efbe]
  - @asteby/metacore-websocket@0.4.0

## 6.0.0

### Patch Changes

- Updated dependencies [64de425]
  - @asteby/metacore-ui@2.0.0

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
  - @asteby/metacore-websocket@0.3.0

## 1.0.0

### Minor Changes

- 6d243b0: Initial release of the metacore frontend ecosystem.

  11 packages extracted from host application frontends into a publishable monorepo with auto-propagation via Changesets + Renovate.

### Patch Changes

- Updated dependencies
- Updated dependencies [6d243b0]
  - @asteby/metacore-ui@0.2.0
  - @asteby/metacore-websocket@0.2.0
