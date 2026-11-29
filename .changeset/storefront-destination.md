---
"@asteby/storefront": minor
---

Add destinations (one domain per branch, optional path prefixes) as the replacement of the market contract: `resolveDestinationFromUrl`, `destinationUrlFor`, `alternateLinks` (hreflang only for alternates OPS confirms), `suggestDestination` (shares its core with `suggestMarket`), `paymentBlock`/`cartMatchesDestination` (charge-blocking by currency, no conversion) and typed `destinationErrorKind`/`matchDestinationError`. The client gains the `destination` option (`X-Storefront-Destination` next to `X-Storefront-Domain: <host>`) and `sf.destinations.profile()`; the mock serves a profile. `market` options and helpers keep working and are marked deprecated.
