---
"@asteby/metacore-ui": minor
---

Add per-file primitive entry points (`@asteby/metacore-ui/primitives/*`, with types) so consumers can import `button`, `sheet`, `dialog`, `segmented-control`, etc. without pulling `react-i18next` or `react-hook-form`; the `./primitives` barrel is unchanged. Add the `NativeSelect` primitive (native `<select>` with shadcn styling, works without JS/SSR), exported per file at `primitives/native-select`.
