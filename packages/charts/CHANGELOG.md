# @asteby/metacore-charts

## 0.4.0

### Minor Changes

- 454da38: Documents and dashboard on phones.

  - Line items: quantity, price, discount and tax accept decimals as they are typed (`12.5` and `12,5`). An emptied field goes back to the value it had when the user entered it.
  - Line items render as cards below 640px, with the product search on top and 44px targets. Tapping a card opens the rest of its columns. The table stays from 640px up.
  - `DocumentFormDialog` fills the screen below 768px and asks for confirmation before closing with unsaved lines or header changes. `DocumentEditor` gains the optional `onDirtyChange`.
  - `DocumentEditor` on phones shows the total next to the primary action and starts "Cargar desde…" folded.
  - Reopening `DocumentFormDialog` always starts from the type's defaults, never from what was left in the previous opening.
  - Dashboard on phones: list widgets show 5 rows and a "Ver todo" control, KPI cards are shorter, and `spanClass` gives charts the full row even with `size: "sm"`.
  - Charts: in a narrow container on a phone, pie and donut stack their legend with the 4 largest slices plus the rest added up (`othersLabel`, default "Otros"), and the default height is 140px. Desktop output is unchanged.

## 0.3.2

### Patch Changes

- 9437e41: Show totals and category shares on distribution charts, keep all labels accessible, and support optional country flags in geographic dashboard rankings.

## 0.3.1

### Patch Changes

- 5412c1f: Keep long labels readable in dashboard rankings, render zero values without a filled bar, and shorten ISO date ticks without changing the tooltip labels.

## 0.3.0

### Minor Changes

- e538d05: Filtros del tablero (aditivo, sin romper `DashboardGrid`): `<DashboardFilters>` (presets de período con calendario de rango, selector múltiple de sucursales que se oculta con ≤1, comparativo ninguno / período anterior / mismo período del año pasado, botón «Actualizar» con estado de carga, etiqueta del período resuelto y plegado en móvil), el hook `useDashboardFilter(initial, { url, storage })` con helpers `dashboardFilterToSearch`/`dashboardFilterFromSearch` (`?preset=&from=&to=&compare=&branches=`) y `resolveDashboardPeriod`. `LoadWidgetData` pasa a `(keys, filter?)` y `DashboardGrid` recibe `filter` (el lote recarga cuando cambia por valor; sin `filter` la llamada es la de siempre). Los tipos `DashboardFilter` y `DashboardWidget.params` (`period_override`, `compare`, `branch_scope`, `currency`) coinciden con el contrato del kernel. `WidgetData` suma `currency`, `by_currency`, `by_branch`, `unavailable`/`reason`, `series_by_currency` y `compare_period`: KPI con una línea por moneda sin mezclar (`MultiCurrencyStat`, `currencyLines`, `branchGroups` suben desde Ops con los mismos nombres), tarjeta informativa cuando no hay total honesto, delta con ▲/▼ + texto + «vs 01/10–31/10» y frase para lector de pantalla, insignia «Fijo» en widgets con `period_override: false`. `@asteby/metacore-charts`: `ChartBodyProps.groups` dibuja una serie por moneda con leyenda y patrón de trazo en barras/línea/área. `@asteby/metacore-i18n`: textos es/en `dashboardFilters.*` y `dashboardWidget.*`.

## 0.2.0

### Minor Changes

- a779779: ui: `Tone`/`toneClasses`/`toTone`/`toneVar`, `ToneBadge`, `ToneDot`, `ToneAlert`, `Delta` (i18n `ui.delta.*` es/en) y `KpiCard` en `@asteby/metacore-ui/shared`, y `FloatingNumpad` (teclado numérico flotante sobre `VirtualKeyboard`) en `/touch`. charts: `Sparkline` admite `responsive` y `endDot` (punto final fuera del SVG, sin deformarse).

## 0.1.2

### Patch Changes

- Updated dependencies [4b0ce51]
  - @asteby/metacore-lib@0.12.0

## 0.1.1

### Patch Changes

- 2393365: Formateo unificado en `@asteby/metacore-lib`, sin defaults regionales.

  - lib (minor): `formatAmount` (moneda con decimales propios de la divisa via Intl: JPY 0, KWD 3; sin moneda -> numero plano sin simbolo), `formatLocalizedDate`, `relativeTime`, `formatBytes`, `compareVersions`. `formatCurrency` queda `@deprecated` con el mismo comportamiento. Solo presentacion: el calculo/redondeo va en `MoneyValue` y en moneykit del backend.
  - app-providers: nuevo `useFormatMoney()` (moneda y locale de `useOrgConfig`). `FALLBACK_ORG_CONFIG` ahora tiene `currency`/`locale` vacios (antes `USD`/`en-US`): una org sin configurar ya no inventa moneda.
  - genui, runtime-react (panels, card-spec), charts: se quitan los fallbacks `MXN`/`USD`; sin moneda se muestra el numero sin simbolo. `ConfigurableCard`/`resolveCard` aceptan `currency`.
  - dataload, inbox: `formatBytes` delega en lib (inbox: 10-100 KB ahora muestra un decimal).

- Updated dependencies [2393365]
  - @asteby/metacore-lib@0.11.0

## 0.1.0

### Minor Changes

- bb03d31: New `@asteby/metacore-charts` package (the `ui.charts` page share): shared chart palette and value formatting, a dependency-free SVG `Sparkline`, and lazy `BarChart`/`LineChart`/`AreaChart`/`PieChart`/`DonutChart` (recharts loads on demand; eager bodies at `@asteby/metacore-charts/recharts`). `@asteby/metacore-runtime-react` now builds its dashboard chart widgets on it, keeps re-exporting everything it exposed before (`BarWidget`…, `formatWidgetValue`, `paletteColor`, …) and also re-exports `Sparkline`.
