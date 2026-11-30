---
'@asteby/metacore-runtime-react': minor
'@asteby/metacore-i18n': minor
---

Nuevo cellStyle `relation_summary`: la lista de un modelo muestra un resumen corto de las filas hijas de una relación (los productos de un pedido) como chips accesibles con «y N más», en la tabla y en la tarjeta móvil (la tarjeta reutiliza el renderer de celda). El kernel sirve el valor `{items, total, more, text}` en una sola consulta por página (`relations[].summary`, kernel con ese soporte); un valor que no cumple el contrato se pinta como «-». Se exportan `RelationSummaryCell` y `parseRelationSummary`. Texto «+N más» en `datatable.relation_summary_more` (es/en). Sin la columna en el metadata no cambia nada.

Pendiente tras publicar el kernel con `relations[].summary`: un PR aparte regenera `manifest-v3.ts` (tygo).
