---
"@asteby/metacore-runtime-react": minor
---

Cache scope: the active branch is now a first-class part of `cacheScope()`. New `setCacheScopeBranchProvider(fn)` feeds it on both read paths; with no provider or an empty value the scope key is unchanged, and a provider that throws fails closed. `optionsScope()` reuses `readActiveBranchId()`.
