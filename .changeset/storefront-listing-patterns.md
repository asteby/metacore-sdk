---
"@asteby/storefront-react": minor
---

Patrones de listado en `@asteby/storefront-react/ui` (subidos de la tienda de Gods, genéricos y aditivos): `activeFilters(search, pathname, { facets, facetPrefix, flags, valueLabels, drop })` y `clearFiltersHref` (filtros activos derivados solo de la URL, cada uno con el enlace que lo quita), `<ActiveFilterChips>` (enlaces, sin JS; "limpiar todo" desde 2 filtros; `renderLink` para el router), `<ResultCount>` (plural por locale, región `status` educada, "Mostrando X de Y") y `<ListEmptyState>` (estado vacío con salida). Textos es/en en `shopMessages`, sobrescribibles; estilos solo con tokens en `listing.css` (dentro de `ui.css`).
