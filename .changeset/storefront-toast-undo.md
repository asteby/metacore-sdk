---
"@asteby/storefront-react": minor
---

`<ToastProvider>` y `useToast()` en `@asteby/storefront-react/ui` (aditivo): avisos con acción «Deshacer» (`toast({ message, action: { onAction }, tone, duration, id })`). La región viva etiquetada existe desde el HTML del servidor, cada aviso es un `status` educado que no roba el foco, el temporizador se pausa con el cursor encima y con foco dentro (WCAG 2.2.1), el mismo `id` reemplaza en sitio, `max` limita los visibles, respeta `prefers-reduced-motion` y en móvil sube sobre `<BottomNav>`. Textos es/en en `shopMessages`; estilos solo con tokens en `toast.css`. Correcciones halladas con axe en Chromium real: el chip `tone="sale"` ahora cumple contraste AA, `<ProductCard headingLevel>` para no romper el orden de encabezados, y el corazón de favoritos pulsado se rellena por completo.
