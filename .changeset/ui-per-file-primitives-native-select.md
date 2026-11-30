---
"@asteby/metacore-ui": minor
---

Add per-file primitive entry points (`@asteby/metacore-ui/primitives/*`, with types) so consumers can import `button`, `sheet`, `dialog`, `segmented-control`, etc. without pulling `react-i18next` or `react-hook-form`; the `./primitives` barrel is unchanged. Add the `NativeSelect` primitive (native `<select>` with shadcn styling, works without JS/SSR), exported per file at `primitives/native-select`.

Also add `NativeSelectBase` (per file at `primitives/native-select-base`): the same markup and `data-slot` hooks as `NativeSelect` with no default utilities and no `tailwind-merge`/`clsx`, for consumers that style the control with their own CSS. `NativeSelect` is now `NativeSelectBase` plus the shadcn utilities merged with `cn`; its output is unchanged.
