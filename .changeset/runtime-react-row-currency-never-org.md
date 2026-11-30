---
'@asteby/metacore-runtime-react': minor
---

Un importe nunca se pinta con la moneda de la organización si su fila trae la suya. Resolutor único `rowCurrency` (money.ts): columna declarada en `styleConfig.currency_field` > moneda fija de la columna > convención de la fila (`currency_code`, `currency`, `moneda`, solo código ISO de 3 letras, en un solo sitio: `conventionRowCurrency`) > moneda del alcance que da el host. Si nada resuelve, `formatMoney` ya no inventa USD: imprime el número neutro con el marcador «sin moneda» (`noCurrencyLabel` lo sobreescribe) y el grupo '' del pie de totales sale como línea aparte, no se mezcla con la moneda del alcance. `TableMetadata.currency_field` (raíz) se aplica a las columnas money sin origen propio (`withRootCurrencyField`) en tabla y kanban. Compatibilidad: un host que no pase `currency` a `OrgRuntimeProvider` y cuyas filas no traigan moneda verá «sin moneda» en lugar de USD.
