---
"@asteby/storefront": minor
"@asteby/storefront-react": minor
---

Delivery options "pro" presentation. `ShippingRate.delivery_type` now accepts the kernel values (`door | branch | same_day | on_demand | pickup`) next to the legacy `home` / `pickup_point` (new `DeliveryType` type, backwards compatible) and `ShippingRate` gains `x_eta_minutes_min/max`. `<DeliveryOptions>` shows an "Exprés" (`on_demand`) / "Mismo día" (`same_day`) chip, the express arrival window in minutes or hours ("Llega en 60 a 90 min", "Llega en 2 a 4 h"), and "Más económico / Más rápido" now compare minutes as well as business days. New optional `groupBy="provider"` (and `recommendRates({ groupBy })`) groups "more options" by integration. New messages `express`, `sameDay`, `etaMinutes*`, `etaHours*` (es/en, overridable); helpers `rateSpeed`, `rateEtaMinutes`, `rateEtaWindowMinutes`; `noventa9minutos` resolves to the existing 99minutos brand (no new logos).
