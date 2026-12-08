---
'@asteby/storefront': minor
'@asteby/storefront-react': minor
---

First-party storefront analytics, phase 1 (SDK only).

`@asteby/storefront/analytics` (also re-exported from `/merchant`): the event contract (`domain.verb` names, per-event allow-list of props, limits), PII guards (`normalizeQuery` discards searches with `@` or 7+ digits), `sanitizeBatch` for receivers, and `classifyTraffic` with the four AI classes, reusing the SEO kit lists. `AI_REFERRER_HOSTS` gains grok, meta.ai, Mistral, DeepSeek, Kimi and Phind, plus `AI_SOURCE_NAMES`.

`@asteby/storefront-react/analytics`: `AnalyticsProvider`, `useTrack`, `useAnalyticsConsent`, `createAnalytics`; idle init, `sendBeacon` text/plain batches, session id in `sessionStorage`, GPC/DNT respected, `essential` mode without cookies, `data-sf-track` autocapture and a `contact.whatsapp` helper that never carries the phone.
