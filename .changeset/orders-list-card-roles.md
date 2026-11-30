---
'@asteby/metacore-runtime-react': minor
---

DynamicTable honra `Column.card_role` (`title|subtitle|metric|status|hidden`): las columnas con rol abren la lista en ese orden (título y subtítulo primero, estado y cifras al final) y la tarjeta móvil se arma como título + estado, subtítulo y cifras en cuadrícula; `hidden` la deja fuera de la tarjeta. Sin roles no cambia nada. Nuevo cellStyle `address` que muestra un `jsonb` de dirección en una línea legible (`formatAddressLine`).
