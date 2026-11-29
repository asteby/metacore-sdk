---
"@asteby/metacore-runtime-react": minor
---

The branch destination gate now applies only to an alta (`placement: create` or `replaces_create`), not to every action without a record id. New public API for custom forms: `CreateDestinationBoundary`, `BranchCreateDestinationSummary`, `useCreateDestination()` and the `BranchPicker` primitive. `Cambiar sucursal` confirms before discarding a draft, aborts pending reads and ignores late answers of the previous branch. The summary announces with `aria-live="polite"` only when the branch changes.
