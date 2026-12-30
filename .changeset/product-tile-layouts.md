---
"@asteby/metacore-ui": minor
---

`ProductTile`: optional `layout` (`card` default and unchanged, `compact`, `row`) and `trailing` (controls at the right edge of a `row`, outside the clickable area). `ProductTileSkeletonGrid` accepts the same `layout`. New `PRODUCT_TILE_LAYOUTS` / `ProductTileLayout`, so addons can detect support.

Phones: `ResponsiveDialog` with `mobile='fullscreen'` stays above the on-screen keyboard; the `Dialog` close button has a 44px touch area; `DataTableBulkActions` is opaque and fits the viewport and the safe area; the `MasterDetailShell` detail is an opaque layer and the list under it is `inert`; `PillTabsList` is opaque in glass.
