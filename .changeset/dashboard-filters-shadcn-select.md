---
"@asteby/metacore-runtime-react": patch
"@asteby/metacore-i18n": patch
---

`<DashboardFilters>`: «Período» y «Comparar» dejan de ser `<select>` nativos del navegador y pasan al `Select` de shadcn/Radix de `@asteby/metacore-ui` (teclado completo con type-ahead, `aria-labelledby` por campo, claro/oscuro y móvil como el resto del panel). El selector de sucursales conserva la selección múltiple y añade un buscador desde 8 sucursales. Sin cambios de API: mismas props, misma forma de `DashboardFilter`, `onChange` y parámetros de URL. `@asteby/metacore-i18n`: claves es/en `dashboardFilters.branchesSearch` y `dashboardFilters.branchesEmpty`.
