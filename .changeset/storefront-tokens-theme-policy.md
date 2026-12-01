---
"@asteby/storefront-react": minor
---

Tokens de diseño semánticos y política de tema por tienda (todo aditivo). Nuevo `@asteby/storefront-react/tokens.css`: valores por omisión (en `:where(:root)`, la tienda los pisa sin pelear) de superficies `--surface-1/2/3`, estados `--success|--warning|--error` con `-text`/`-wash`/`-line` en claro y oscuro, `--radius-control`, `--radius-card`, la sombra única `--shadow-soft`, la escala `--text-xs..--text-3xl` (mínimo 12 px) y `--tap-size` (44 px). `themeToCss` / `themeToCssVariables` / `<ThemeStyle>` aceptan `policy` (`allow`: solo nombres semánticos de `THEME_TOKEN_NAMES`; `minContrast`: descarta un par texto/fondo hex que no llegue a AA para que apliquen los valores por omisión) y `dark: true` (tokens `dark.<nombre>` solo para el tema oscuro). Nuevas exportaciones: `applyThemePolicy` (devuelve el tema y lo rechazado), `contrastRatio`, `THEME_TOKEN_NAMES`. Sin `policy` el comportamiento no cambia.
