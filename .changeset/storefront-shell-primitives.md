---
"@asteby/storefront-react": minor
---

Piezas de cascarón de tienda en `@asteby/storefront-react/ui` (todo aditivo, solo tokens, es/en, SSR sin JS): `<BottomNav>` (barra inferior móvil: `items` con `href`, `label`, `icon`, `match`, `badge`; `aria-current` desde `pathname`, objetivos de 44 px, `safe-area`, espacio reservado sin CLS, oculta por `hideOn` y por `hideFrom`), `<Accordion>` sobre `<details>` (con `exclusive` nativo), `<PillTabs>` (enlaces `pill` o `segmented` con `aria-current`), `<TrustStrip>`, `<PromoChip>`; `<AnnouncementBar>` entiende `starts_at` / `ends_at` por mensaje (`activeAnnouncements`, `now`). Nuevo `tokens.css`: `--primary-text` (el primario como texto sobre la página). `shopMessages` / `fillMessage` (textos es/en sobrescribibles). Hoja `shell.css` incluida en `ui.css`.
