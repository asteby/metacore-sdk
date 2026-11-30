---
'@asteby/metacore-runtime-react': minor
---

Seguimiento de «moneda por fila» (#1701), con una sola regla para cada caso.

- `rowCurrency`: la convención de la fila (`currency_code`, `currency`, `moneda`) solo aplica cuando la columna NO nombra ninguna fuente. Una columna que declara `currency_field` y cuya fila lo trae vacío ya no lee OTRA columna (p. ej. `change_amount` con `change_currency_code` vacío tomaba `currency_code` de la forma de pago, que puede ser otra moneda): cae a la moneda del alcance o, si no hay, a «sin moneda». El orden queda: fuente declarada > moneda fija de la columna > convención (solo sin fuente declarada) > moneda del alcance.
- El marcador «sin moneda» ya no está fijo en español: sale en el idioma del host (es/en, clave `money.no_currency` en su i18next, que puede sobrescribirla por tenant) y `noCurrencyLabel` sigue sobrescribiéndolo. Nuevo `noCurrencyLabelFor(language?)` y la opción `language` de `formatMoney`.
- Totales por moneda: el grupo sin moneda sale SIEMPRE aparte y al final («2.00 sin moneda»), en el pie de la lista y en la cabecera del carril del tablero; nunca se une a una moneda real, tampoco a la del alcance (`currencyTotalLines` ya no lo suma a la moneda del alcance). Un grupo vacío que viene solo es la cifra de toda la columna y se lee en la moneda de la columna/alcance.

Cambio visible de comportamiento (compatibilidad): un host que no pase `currency` a `OrgRuntimeProvider` y cuyas filas no traigan moneda verá «sin moneda» en lugar de USD (ya ocurría desde 53.47.0; este cambio lo hace explícito y traducible), y una lista con filas sin moneda junto a filas con moneda muestra una línea extra «sin moneda» en el pie en lugar de sumarlas a la moneda del alcance. Se publica como `minor` porque es un cambio de salida; es aceptable porque Ops fija la versión exacta del paquete, así que ningún host lo recibe sin subirla a propósito.
