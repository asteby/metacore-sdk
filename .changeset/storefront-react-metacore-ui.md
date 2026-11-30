---
"@asteby/storefront-react": minor
---

`Select` now renders its no-JS / pre-hydration control with metacore-ui's unstyled `NativeSelectBase` (no `tailwind-merge`, no Tailwind utilities, look still from `ui.css`); its API, the `[data-select-native]` / `[data-select-chevron="floating"]` hooks, the `.select` class and the enhanced listbox are unchanged. Markup changes: the `<select>` and its arrow are now rendered by `NativeSelectBase` (the wrapper carries `data-select-native`, so nesting is unchanged), the arrow is a lucide `<svg>` (same hook, 18 px via `ui.css`) with extra `data-slot="native-select-*"` attributes, it is also present, clipped, after hydration, and the `<option>`s carry `data-slot="native-select-option"`.

No new dependency and no new peer: `@asteby/metacore-ui/primitives/native-select-base` (only that file, ~1.4 KB, single source in metacore-ui) is bundled into `dist/ui.js` / `dist/ui.cjs` (tsup `noExternal`, together with the one lucide icon it uses), so `@asteby/storefront-react/ui` keeps working in a store without metacore-ui, Tailwind 4 or `react-i18next`, and no `@source` line is needed (the look comes from `ui.css`). `metacore-ui` is only a workspace devDependency. Size: `Select` grows ~1.8 KB gzip over its previous size; `metacore-ui-budget.test.ts` fails if any built entry imports `@asteby/metacore-ui`, `lucide-react`, `react-i18next`, `react-hook-form`, `tailwind-merge` or `clsx`, if the peer reappears, or if the growth exceeds 2 KB.

Not done: the native `<dialog>` helper (`useModalDialog`, 6 components) is NOT migrated to metacore-ui Dialog/Sheet; it stays as a tracked pending item (see the PR).
