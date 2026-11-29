---
"@asteby/storefront-react": minor
---

Depend on `@asteby/metacore-ui` as a peer dependency (`>=2.41.0`), consumed only per file (`@asteby/metacore-ui/primitives/<file>`), never the barrel. `Select` now renders its no-JS / pre-hydration control with metacore-ui's unstyled `NativeSelectBase` (no `tailwind-merge`, no Tailwind utilities, look still from `ui.css`); its API, the `[data-select-native]` / `[data-select-chevron="floating"]` hooks, the `.select` class and the enhanced listbox are unchanged. Markup changes: the `<select>` and its arrow are now rendered by `NativeSelectBase` (the wrapper carries `data-select-native`, so nesting is unchanged), the arrow is a lucide `<svg>` (same hook, 18 px via `ui.css`) with extra `data-slot="native-select-*"` attributes, it is also present, clipped, after hydration, and the `<option>`s carry `data-slot="native-select-option"`.

Compatibility: `@asteby/metacore-ui` is a REQUIRED peer of the whole `./ui` entry (it is imported statically by `dist/ui.js`), so every consumer of `@asteby/storefront-react/ui` must have it installed even if it never renders `Select`; metacore-ui itself declares `react-i18next` (>=13) and `tailwindcss` (>=4) as peers (not bundled). Size: `Select` grows ~1.8 KB gzip over its previous size (guarded by `metacore-ui-budget.test.ts`, max +2 KB, which also fails if `react-i18next`, `react-hook-form` or `tailwind-merge` enter any entry).

Not done: the native `<dialog>` helper (`useModalDialog`, 6 components) is NOT migrated to metacore-ui Dialog/Sheet; it stays as a tracked pending item (see the PR).
