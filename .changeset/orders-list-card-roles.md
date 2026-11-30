---
'@asteby/metacore-runtime-react': minor
---

DynamicTable honra `Column.card_role` (`title|subtitle|metric|status|hidden`): las columnas con rol abren la lista en ese orden (título y subtítulo primero, estado y cifras al final) y la tarjeta móvil se arma como título + estado, subtítulo y cifras en cuadrícula; `hidden` la deja fuera de la tarjeta. Sin roles no cambia nada. Nuevo cellStyle `address` que muestra un `jsonb` de dirección en una línea legible (`formatAddressLine`).

Los roles se aplican también a hosts con su propio `getDynamicColumns` (DynamicTable copia el rol del metadata al `meta` de la columna), la casilla de selección no entra en el reordenamiento, `formatAddressLine` acepta `line1`/`line2`/`postal_code`, y la tarjeta usa `dl/dt/dd` para las cifras y `role="heading"` para el título. Se exportan `columnCardRole`, `orderColumnsByCardRole` y `formatAddressLine`. Documentado en `docs/dynamic-ui.md`.
