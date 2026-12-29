---
"@asteby/metacore-theme": minor
---

glass: layers that cover content are opaque. New `--surface-cover` token (consume it as `background`) and `data-surface="cover"` attribute; `bg-background`/`bg-card` with `fixed`, `sticky` or `absolute`, sticky table cells and neutral toasts use it automatically. Below 768px dialogs, sheets, popovers, selects, menus and the mobile sidebar are opaque too, the light overlay is darker, and `[data-mobile-fullscreen]` drops the rim and radius. On desktop dialogs and menus keep their glass, and `ResponsiveDialog` now gets the same dense glass as `Dialog`.
