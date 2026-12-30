---
"@asteby/metacore-theme": patch
"@asteby/metacore-ui": minor
"@asteby/metacore-runtime-react": minor
"@asteby/metacore-agent-workspace": patch
"@asteby/metacore-ai-chat": patch
---

Phones: less covered content.

- theme: with `glass`, the card of an unstyled custom toast (`toast.custom` with `.bg-card`) is opaque too.
- ui: on touch (`pointer: coarse`), `PopoverContent` no longer focuses the search box of a list when it opens, so the on-screen keyboard does not cover the options. A mouse keeps the focus on the box, popovers without a search box are unchanged, and a caller's `preventDefault()` in `onOpenAutoFocus` still wins.
- runtime-react: `RecordPicker` and the icon picker follow the same rule, and `ProductPicker` ignores `autoFocus` on touch. Opening a `RecordPicker` with a hardware keyboard still focuses its box.
- runtime-react: `DashboardFilters` takes one row on phones while folded: the period dates are inside the toggle and Refresh is icon only. The full period line shows when the filters are open. Desktop is unchanged.
- runtime-react: infinite scroll works when the list mounts after its loading skeleton (`DynamicTable`, `DynamicRelation`, Kanban lanes). The observer was created only on the first render.
- runtime-react: the empty-totals hint of `DocumentEditor` no longer mentions a table when lines are cards (new text key `documentEditor.totals_empty_phone`).
- agent-workspace, ai-chat: the floating chat button stays above `--app-bottombar-h`, and hides below 768px while a `data-surface="cover"` layer or a `data-mobile-fullscreen` dialog is open. `fabStyle.bottom` of `useDraggableFab` is now a CSS string.
