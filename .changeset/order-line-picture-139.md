---
"@asteby/storefront": minor
"@asteby/storefront-react": minor
---

Contrato Storefront API 1.39.0 (aditivo): las líneas de los pedidos del comprador traen `variant_id` y `product_id` (`string | null`), y el servidor resuelve `image` (foto de la variante, si no la del producto) y `variant_title` por lote; antes llegaban `null` en todas las líneas.

`@asteby/storefront`: `OrderLine` gana `variant_id?` y `product_id?` (opcionales: las respuestas de servidores anteriores, sin ellos y con `image: null`, siguen siendo válidas). El mock devuelve los campos en las líneas del pedido de ejemplo (una con foto de variante, una con foto de producto, una sin foto).

`@asteby/storefront-react`: `<OrderLines>` y `<OrderProductsStack>` aceptan `loader` (`ImageLoader`, para `?w=&fm=webp`), como `ProductThumb`/`ProductThumbStack`. La foto de `<ProductThumb>` ya no se mezcla ni se oscurece en ningún tema: se elimina `mix-blend-mode` y la superficie del marco es clara fija (`--sf-thumb-surface`, por omisión `#f4f4f5`) también en tema oscuro, para que las fotos de producto sobre fondo blanco se vean tal cual; el marcador de iniciales solo aparece sin foto o con foto rota.
