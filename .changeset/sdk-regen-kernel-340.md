---
'@asteby/metacore-sdk': minor
---

Regenera `manifest-v3.ts` y `manifest.ts` (tygo) contra metacore-kernel v0.340.0 (antes v0.321.0). Tipos nuevos, solo aditivos: `RelationSummary` y `ModelRelation.summary` (columna de resumen de relación en la lista) y los demás campos que el kernel agregó entre ambas versiones. `go.mod` fija el kernel v0.340.0 para que el gate de codegen compare contra él.
