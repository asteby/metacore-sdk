---
"@asteby/metacore-runtime-react": minor
---

Money renders in the currency of its ROW and totals are one figure per currency (never a conversion).

- New `money` primitives (`formatMoneyIn`, `rowCurrency`, `currencyTotalLines`, ...): `formatMoney` never throws (an invalid or empty code renders `<code> 1,234.56`, empty falls back to the scope currency) and honours `minor_units`/`decimals`. The table cell, the footer total (`formatAggregateTotal`, which no longer throws on a bad code and now honours `minor_units`) and the record dialog (`ViewValue`, which used to ignore `currency_field`) all use it.
- `DynamicTable` footer reads `meta.by_currency` from `/aggregate`: one line per currency (the scope's first, the `''` group joins it). With one currency, or an older server without `by_currency`, it reads as before; a `null` total shows a dash.
- `DynamicKanban` lane headers show `a · b` per currency, with the optimistic deltas of in-flight moves applied per currency (`applyLaneCurrencyOnMove`, `laneDeltasFromOverrides` 5th argument).
- `DynamicRelations` prints the child rows' money in the PARENT record's currency (the `currencyField` the server serves) instead of the organization's, through a new `RowCurrencyContext`.
- `TableMetadata.currency_field` typed.

Kanban cards and the activity diff now print money through the same primitive (`formatMoney` / `rowCurrency` / `columnMoneyOptions`): the currency of the card or snapshot, never throwing on an invalid code, honouring `minor_units`. `ActivityValueRenderer` takes an optional `row`. `DynamicRelations` no longer guesses `currency_code`: it uses only the `currencyField` the server serves.
