---
"@asteby/metacore-runtime-react": patch
---

DocumentEditor, «Cargar desde…»: el renglón del origen entra con nombre aunque su FK no se llame como el campo (`map: { product_id: 'product_variant_id' }` en compras OC → recepción: el host sirve el nombre en el hermano `product_variant`, no en `product`) y un `description` vacío (`''`) ya no tapa el nombre del producto.
