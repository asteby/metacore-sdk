---
"@asteby/metacore-runtime-react": patch
---

`PermissionsManager` and `SidebarLayoutManager` load on first use instead of travelling in the package index, so a federated host downloads less before sign-in. Same names, props and helpers.
