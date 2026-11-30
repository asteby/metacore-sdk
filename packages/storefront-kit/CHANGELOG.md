# @asteby/storefront-kit

## 0.1.1

### Patch Changes

- b35e433: Chore: republicar para validar la configuración de Trusted Publishing (OIDC) de npm, que caduca si no hay un publish por `release-npm.yml` antes del plazo. Sin cambios de código.

## 0.1.0

### Minor Changes

- a0ecd61: Nuevo paquete `@asteby/storefront-kit`: adaptador de React Router v7 para tiendas de `@asteby/storefront`. Esqueleto con las subrutas `./session`, `./cache`, `./server`, `./routes` y `./css` (tipadas y documentadas, aún sin comportamiento) y el contrato de extensión (`store.extensions.json`). `react-router` es peer del kit y no entra en `@asteby/storefront-react`.
