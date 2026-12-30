# @asteby/metacore-ai-chat

## 7.0.2

### Patch Changes

- 454da38: Phones: less covered content.

  - theme: with `glass`, the card of an unstyled custom toast (`toast.custom` with `.bg-card`) is opaque too.
  - ui: on touch (`pointer: coarse`), `PopoverContent` no longer focuses the search box of a list when it opens, so the on-screen keyboard does not cover the options. A mouse keeps the focus on the box, popovers without a search box are unchanged, and a caller's `preventDefault()` in `onOpenAutoFocus` still wins.
  - runtime-react: `RecordPicker` and the icon picker follow the same rule, and `ProductPicker` ignores `autoFocus` on touch. Opening a `RecordPicker` with a hardware keyboard still focuses its box.
  - runtime-react: `DashboardFilters` takes one row on phones while folded: the period dates are inside the toggle and Refresh is icon only. The full period line shows when the filters are open. Desktop is unchanged.
  - runtime-react: infinite scroll works when the list mounts after its loading skeleton (`DynamicTable`, `DynamicRelation`, Kanban lanes). The observer was created only on the first render.
  - runtime-react: the empty-totals hint of `DocumentEditor` no longer mentions a table when lines are cards (new text key `documentEditor.totals_empty_phone`).
  - agent-workspace, ai-chat: the floating chat button stays above `--app-bottombar-h`, and hides below 768px while a `data-surface="cover"` layer or a `data-mobile-fullscreen` dialog is open. `fabStyle.bottom` of `useDraggableFab` is now a CSS string.

## 7.0.1

### Patch Changes

- 5dae350: Postbuild fix-dist-esm-imports: los imports relativos de dist/ llevan extension (.js) para que Node ESM los resuelva; i18n importa sus JSON con `with { type: 'json' }`.

## 7.0.0

### Patch Changes

- @asteby/metacore-app-providers@153.0.0

## 6.0.0

### Patch Changes

- @asteby/metacore-app-providers@152.0.0

## 5.0.0

### Patch Changes

- @asteby/metacore-app-providers@151.0.0

## 4.0.0

### Patch Changes

- Updated dependencies [944dd83]
  - @asteby/metacore-app-providers@150.0.0

## 3.0.0

### Patch Changes

- @asteby/metacore-app-providers@149.0.0

## 2.0.0

### Patch Changes

- @asteby/metacore-app-providers@148.0.0

## 1.3.0

### Minor Changes

- cb66668: Markdown + GFM seguro en las respuestas de IA (listas, tablas, código con copiar, links endurecidos, sin HTML crudo, streaming-friendly); inbox de canales inyectable (`channels: ChannelAdapter`, kinds `bot | agent | team`, no leídos en el FAB, último canal recordado); modo pantalla completa del widget (`defaultExpanded`, botón expandir, Escape escalonado, `fullscreenHref` / `onOpenFullscreen`, `hidden`); badge demo ahora lo marca el backend (`demo` en la respuesta) además del prop; `CopilotChat` acepta `title/subtitle/avatar/headerStart/headerEnd/onEscape`. Aditivo: sin `channels` el widget se comporta como antes.

## 1.2.0

### Minor Changes

- 7733df3: ai-chat: `CopilotWidget` now accepts and forwards `sessions`, `onSelectSession` and `demo` to `CopilotChat`; Escape closes the open panel from anywhere in the document (e.g. focus on a toast), yielding to other modal dialogs, text fields outside the panel, handled events and IME composition.

  permissions: `useMyPermissions` accepts `scope: string | null | undefined`. Without a scope the query still runs but the persisted snapshot is neither read nor written (a scopeless entry could leak between orgs); string scopes behave as before.

## 1.1.0

### Minor Changes

- ced35ad: Accessibility and states: dialog semantics, Escape to close, focus in/out, 44px targets, focus ring, reduced motion; offline, retry on error, handled `decideProposal`/`loadHistory` failures, empty state, `demo` badge (`demo` prop) and optional session picker (`sessions`/`onSelectSession`). Proposals now accept `title/summary` or `action/model/payload` (normalized). New labels: `retry`, `offline`, `demo`, `decideError`, `historyError`, `sessions`, `newSession`.

## 1.0.1

### Patch Changes

- 3332536: Fix crash when opening the chat: the scroll effect returned the Promise from `scrollIntoView` as its cleanup, which made React throw (`destroy is not a function`) in Chromium.

## 1.0.0

### Patch Changes

- @asteby/metacore-app-providers@147.0.0

## 0.1.0

### Minor Changes

- d1ccd6e: New package: copilot chat (widget with draggable FAB, chat panel, starter prompts, proposals) with injected chat client, permissions, branding and suggestions; extracted from the ops app.
