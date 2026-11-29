# Alcance de caché: la sucursal como parte de primera clase

Todas las memorias del cliente que guardan respuestas del servidor
(`useMetadataCache`, el lote `/q` con sus partes `mm:`/`m:`/`i:`, las listas de
opciones, la caché de filas de la tabla y el fitment) se aíslan por el alcance
que devuelve `cacheScope()` de `@asteby/metacore-runtime-react`:
`org:user:lang`, más segmentos opcionales de sucursal y mercado.

Una respuesta del servidor puede depender de la sucursal activa (cabecera
`X-Branch-ID`): `/metadata/modal`, existencias, opciones filtradas por mercado.
Sin la sucursal en el alcance, una memoria de 30 s llenada en la sucursal A se
serviría en la B.

## Contrato

```ts
import { setCacheScopeBranchProvider, syncCacheScope } from '@asteby/metacore-runtime-react'

setCacheScopeBranchProvider(() => activeBranchId) // string | number | null | undefined
// al cambiar de sucursal:
syncCacheScope()
```

- Valor no vacío: la clave pasa a `org:user:lang:branch=id=<id codificado>:market=legacy`
  (mismo formato que ya usaba `branch` en `CacheScopeParts`; `scopedDimension`
  y `composeScope` son el único sitio que lo construye).
- Sin proveedor, o con `null`/`undefined`/`''`: la clave es EXACTAMENTE la de
  antes (`org:user:lang`). Hay pruebas que fijan el formato.
- Funciona con las dos vías de lectura: `auth_user` en `localStorage` y
  `setCacheScopeProvider`. Si el objeto de `setCacheScopeProvider` trae
  `branch` (incluso `null` = «todas»), manda ese; el proveedor de sucursal solo
  rellena el `undefined`.
- Falla cerrado: si el proveedor lanza, el alcance es `null` y nada se lee ni
  se guarda en memoria.
- Reacciona igual que un cambio de idioma o usuario: al cambiar el alcance,
  `syncCacheScope()` (o cualquier llamada a `cacheScope()`) avisa a las memorias
  registradas con `onCacheScopeChange`, que se vacían. `flushQueryBatch`
  compara `cacheScope()` al lanzar y al volver la respuesta, así que lo que
  viajaba para la sucursal anterior se descarta (`batch scope changed`).
- Ningún consumidor asume tres segmentos: se revisaron todos los usos de
  `cacheScope()`/`peekCacheScope()`; solo `bulk-image-wizard` parte la clave y
  toma los dos primeros segmentos (org:user), que no cambian.

## Relación con lo que ya existía

- `optionsScope()` (listas de opciones) añade `|<active_branch_id>` leído de
  `localStorage`. Se conserva para los hosts que solo guardan esa llave (su
  clave no cambia) y ahora usa `readActiveBranchId()` (antes duplicaba la
  lectura). Un host que alimenta el proveedor de sucursal queda aislado por el
  alcance mismo; el sufijo es redundante pero inofensivo.
- Los selectores de relación reaccionan a la sucursal con
  `useActiveBranchSignature()` (refetch en caliente); eso es de UI, no de
  caché, y sigue igual.

## Cómo lo usa un host (Ops)

Ops hoy devuelve `lang@branch:<id>` desde el proveedor de idioma
(`cache-scope-sync.ts`, `cacheScopeVariant`) para colar la sucursal. Al adoptar
esta API:

1. `setCacheScopeBranchProvider(() => useBranchStore.getState().activeBranchId)`.
2. El proveedor de idioma devuelve solo el idioma.
3. Retirar `cacheScopeVariant` y llamar `syncCacheScope()` al cambiar de
   sucursal (donde hoy lo hace para el idioma).

El cambio de clave vacía las memorias una vez, en el primer arranque tras la
adopción.
