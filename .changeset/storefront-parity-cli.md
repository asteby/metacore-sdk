---
'@asteby/storefront': minor
---

Add `storefront parity snapshot|diff`, a CI command that proves a store migration changed nothing observable. It crawls the sitemap plus an optional URL list and records status, redirects, configurable headers, Set-Cookie shape (never values), title, canonical, hreflang, robots and JSON-LD types in a deterministic, diff-friendly JSON snapshot; `diff` exits 1 when anything changed. Also fixes `writeFileAtomic` temp-file naming on Windows paths.
