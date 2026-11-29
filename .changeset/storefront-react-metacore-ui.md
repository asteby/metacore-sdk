---
"@asteby/storefront-react": minor
---

Depend on `@asteby/metacore-ui` as a peer dependency (`>=2.41.0`), consumed only per file (`@asteby/metacore-ui/primitives/<file>`), never the barrel. `Select` now renders its no-JS / pre-hydration control with metacore-ui's `NativeSelect`; its public API, markup hooks (`data-select*`, `.select`) and enhanced listbox behaviour are unchanged. A new size-budget test fails if `react-i18next`, `react-hook-form` or the `./primitives` barrel enter any entry of the package. Stores must add the `@source` line for `@asteby/metacore-ui/dist` documented in the README (the native select also ships plain-CSS fallbacks in `ui.css`). The native `<dialog>` helper (`useModalDialog`) is intentionally kept: its public `classNames`/data-attribute contract is native-dialog based.
