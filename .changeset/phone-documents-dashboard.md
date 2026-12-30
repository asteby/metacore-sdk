---
"@asteby/metacore-runtime-react": minor
"@asteby/metacore-charts": minor
---

Documents and dashboard on phones.

- Line items: quantity, price, discount and tax accept decimals as they are typed (`12.5` and `12,5`). An emptied field goes back to the value it had when the user entered it.
- Line items render as cards below 640px, with the product search on top and 44px targets. Tapping a card opens the rest of its columns. The table stays from 640px up.
- `DocumentFormDialog` fills the screen below 768px and asks for confirmation before closing with unsaved lines or header changes. `DocumentEditor` gains the optional `onDirtyChange`.
- `DocumentEditor` on phones shows the total next to the primary action and starts "Cargar desde…" folded.
- Reopening `DocumentFormDialog` always starts from the type's defaults, never from what was left in the previous opening.
- Dashboard on phones: list widgets show 5 rows and a "Ver todo" control, KPI cards are shorter, and `spanClass` gives charts the full row even with `size: "sm"`.
- Charts: in a narrow container on a phone, pie and donut stack their legend with the 4 largest slices plus the rest added up (`othersLabel`, default "Otros"), and the default height is 140px. Desktop output is unchanged.
