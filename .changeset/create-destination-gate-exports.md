---
"@asteby/metacore-runtime-react": minor
---

The branch destination gate now applies only to an alta (`placement: create` or `replaces_create`), not to every action without a record id. New public API for custom forms: `CreateDestinationBoundary`, `BranchCreateDestinationSummary`, `useCreateDestination()` and the `BranchPicker` primitive. `Cambiar sucursal` is opt-in (`changeable: true`), confirms before discarding a draft, aborts pending reads, ignores late answers of the previous branch and re-mounts the host chooser with `reselect: true` / `previousBranchId` (the host must not auto-confirm). The switch is announced with `aria-live="polite"` from the boundary, only when the branch changes.
