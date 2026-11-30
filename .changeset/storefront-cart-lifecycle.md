---
"@asteby/storefront": minor
---

Módulo puro `cart-lifecycle` (superset de las copias de `stale-cart.server.ts` de Gods, Protek y 7Leguas): `cartFate`, `isConvertedCart`, `isConvertedCartError`, `wasPaymentDeclined`, `carryOverCart`, `handleConvertedCart`, `resolvePayingCart`, `recoverConvertedCart` y `reopenForEdit`, sobre un puerto `CartsPort`. Sin React, router ni cookies: devuelven el resultado como datos (carrito reabierto, soltado o pago abierto) y la tienda decide la redirección, la cookie y el aviso. Aditivo: no cambia ninguna exportación existente.
