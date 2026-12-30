---
"@asteby/metacore-theme": minor
"@asteby/metacore-ui": patch
---

Glass is translucent again everywhere: header, toasts, cards, menus, dialogs and sticky cells recover their blur on every screen size. The bulk actions bar and the pill tabs are frosted again too. Only layers with `data-surface="cover"` are opaque. The sticky header and sticky cells now really blur what scrolls under them: the main panel no longer has a blur of its own, which left the sharp text visible.
