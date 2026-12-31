# @asteby/metacore-runtime-react

## 53.55.1

### Patch Changes

- 9797894: `PermissionsManager` and `SidebarLayoutManager` load on first use instead of travelling in the package index, so a federated host downloads less before sign-in. Same names, props and helpers.

## 53.55.0

### Minor Changes

- 09ae86d: View profiles: the host says, per surface (`table`, `card`, `form`, `detail`), what is main, what waits one tap away and what an organization does not use (`view_profile` and `view_levels` in the metadata). Without `view_profile` nothing changes.

  - Tables: secondary columns start hidden and stay in the column picker; `off` columns are not created, so no picker, header menu or filter offers them.
  - Phone cards have their own level: secondary values open with "Ver más", `off` ones never show. The kanban card follows the same level.
  - Record dialog, detail and `DynamicForm` (new `viewMeta` prop): the main fields first, in one plain list up to 12, then "Más campos (N)" (`viewProfile.moreFields`). Secondary relations fold into one line with their count. Fields that are not on screen are neither sent nor emptied; a server error on one of them opens and focuses it.
  - Data held in an `off` field is announced with one quiet line, "Hay N datos más" (`viewProfile.moreData`), that opens it for that record.
  - What each person shows or hides in a table is now remembered in their browser, per organization, user and model, and "Restablecer columnas" undoes it from the picker and the header menus.
  - The column picker stays open while choosing several columns and no longer cuts long names.
  - `DynamicForm` marks the fields a rejected `onSubmit` names (`errors`) instead of letting the error go unseen; child rows say why a save failed.
  - New exports: `viewLevel`, `hasViewProfile`, `sortByViewOrder`, `columnCardLevel`.

## 53.54.2

### Patch Changes

- a78a2e2: `EntitySelect` offers create and edit with the canonical capability of the model (`cashregister.create`), the one the host's permission feed and gate use. Models with two-word names showed neither to a limited role that holds it. The `cash_register.create` spelling still works.

## 53.54.1

### Patch Changes

- 858f30d: `DynamicKanban` loads on first use, with a skeleton of lanes meanwhile, so hosts that ship the package index in their shell download less at startup. Same name and props; its pure helpers (`deriveStages`, `groupByStage`…) are still exported from the index.

## 53.54.0

### Minor Changes

- 454da38: Conditional and compact record forms, readable phone cards.

  - One visibility rule drives what a form shows, validates and submits. A field hidden by its section's `visible_when` no longer blocks the save nor travels in the payload.
  - `org_unmet` fields (served by the host) hide unless the record holds data, code wrote a value into them, or the user presses "Mostrar N campos más" (`dynamic.show_more_fields`). `org_unmet` table columns start hidden and stay in the column picker.
  - `create_default` seeds new records only; editing a stored empty value never turns it into the default.
  - Record dialog and `DynamicForm`: every titled section folds, says how many fields hold data when closed (`dynamic.section_filled`) and opens itself on an error; a failed save moves the focus to the first marked field. A form with more than 12 fields and no sections folds the tail under "Más datos" (`dynamic.more_fields`).
  - Wizards (`mode: "steps"`): a failed save goes back to the step that holds the first error.
  - `DynamicForm`: a select option its sibling no longer allows is cleared even while its section is closed, and a required select with no option left (not shown) no longer blocks the save.
  - A child row that takes values from its parent (`default_from_parent`) also gets `create_default`.
  - Phones: the record dialog and the child-row form use the full screen, and child rows are cards instead of a wide table.
  - Phone list cards: a model with no `card_role` gets a title, status and up to 2 figures guessed from its columns; empty rows are skipped and at most 4 show before "Ver más" (`dynamic.card_show_more`, `dynamic.card_show_less`). Desktop tables do not change.
  - Phone list cards are shorter: the row menu sits in the head of the card (44px, no empty row at the bottom), a single figure takes one line (label, value), and a yes/no status always shows its label, on the subtitle line when there is one.

- 454da38: Documents and dashboard on phones.

  - Line items: quantity, price, discount and tax accept decimals as they are typed (`12.5` and `12,5`). An emptied field goes back to the value it had when the user entered it.
  - Line items render as cards below 640px, with the product search on top and 44px targets. Tapping a card opens the rest of its columns. The table stays from 640px up.
  - `DocumentFormDialog` fills the screen below 768px and asks for confirmation before closing with unsaved lines or header changes. `DocumentEditor` gains the optional `onDirtyChange`.
  - `DocumentEditor` on phones shows the total next to the primary action and starts "Cargar desde…" folded.
  - Reopening `DocumentFormDialog` always starts from the type's defaults, never from what was left in the previous opening.
  - Dashboard on phones: list widgets show 5 rows and a "Ver todo" control, KPI cards are shorter, and `spanClass` gives charts the full row even with `size: "sm"`.
  - Charts: in a narrow container on a phone, pie and donut stack their legend with the 4 largest slices plus the rest added up (`othersLabel`, default "Otros"), and the default height is 140px. Desktop output is unchanged.

- 454da38: Phones: less covered content.

  - theme: with `glass`, the card of an unstyled custom toast (`toast.custom` with `.bg-card`) is opaque too.
  - ui: on touch (`pointer: coarse`), `PopoverContent` no longer focuses the search box of a list when it opens, so the on-screen keyboard does not cover the options. A mouse keeps the focus on the box, popovers without a search box are unchanged, and a caller's `preventDefault()` in `onOpenAutoFocus` still wins.
  - runtime-react: `RecordPicker` and the icon picker follow the same rule, and `ProductPicker` ignores `autoFocus` on touch. Opening a `RecordPicker` with a hardware keyboard still focuses its box.
  - runtime-react: `DashboardFilters` takes one row on phones while folded: the period dates are inside the toggle and Refresh is icon only. The full period line shows when the filters are open. Desktop is unchanged.
  - runtime-react: infinite scroll works when the list mounts after its loading skeleton (`DynamicTable`, `DynamicRelation`, Kanban lanes). The observer was created only on the first render.
  - runtime-react: the empty-totals hint of `DocumentEditor` no longer mentions a table when lines are cards (new text key `documentEditor.totals_empty_phone`).
  - agent-workspace, ai-chat: the floating chat button stays above `--app-bottombar-h`, and hides below 768px while a `data-surface="cover"` layer or a `data-mobile-fullscreen` dialog is open. `fabStyle.bottom` of `useDraggableFab` is now a CSS string.

### Patch Changes

- Updated dependencies [454da38]
  - @asteby/metacore-charts@0.4.0

## 53.53.4

### Patch Changes

- 610eee8: Allow dashboard manifests to describe country and subdivision rankings using presentation variants.

## 53.53.3

### Patch Changes

- b03c9ac: Render addon-declared funnel and world map widgets from authorized grouped data, with translated series labels and lazy-loaded map geometry.

## 53.53.2

### Patch Changes

- 9437e41: Show totals and category shares on distribution charts, keep all labels accessible, and support optional country flags in geographic dashboard rankings.
- Updated dependencies [9437e41]
  - @asteby/metacore-charts@0.3.2

## 53.53.1

### Patch Changes

- 5412c1f: Keep long labels readable in dashboard rankings, render zero values without a filled bar, and shorten ISO date ticks without changing the tooltip labels.
- Updated dependencies [5412c1f]
  - @asteby/metacore-charts@0.3.1

## 53.53.0

### Minor Changes

- b574c85: Detalle de registro (modo vista): oculta los campos sin valor en lugar de mostrar un muro de «—». Aplica a cualquier industria (una venta de mostrador no muestra guía de rastreo ni dirección de envío; una orden de servicio no muestra SKU). Las secciones que quedan vacías desaparecen solas, `0` y `false` siguen siendo valores reales, y un campo puede forzar su visibilidad con `show_when_empty`. Edición y creación no cambian.

## 53.52.1

### Patch Changes

- 5d4d2bc: DocumentEditor, «Cargar desde…»: el renglón del origen entra con nombre aunque su FK no se llame como el campo (`map: { product_id: 'product_variant_id' }` en compras OC → recepción: el host sirve el nombre en el hermano `product_variant`, no en `product`) y un `description` vacío (`''`) ya no tapa el nombre del producto.

## 53.52.0

### Minor Changes

- d72f584: Add a metadata-driven language selector to DynamicRecordDialog. Preserve per-locale drafts and submit optimistic translation patches while retaining primary and shared fields; support regional panel locales, partial reads, validation, and asynchronous parent refreshes.
- d72f584: Support host-authorized, read-only row navigation to a related record, with safe selection of a preferred reference and no fallback when its destination is inaccessible.

## 53.51.0

### Minor Changes

- 3e91292: Add preorder and backorder availability and delivery support, improve date fields, and introduce the feeds SDK with typed clients, hooks, and UI components.

## 53.50.1

### Patch Changes

- 2b82432: fix(runtime-react): un campo anidado (`fiscal_data.mx_clave_prod_serv`) cuyo contenedor jsonb viene en el registro (`{}` o `null`) ya no se trata como «no legible»: se edita sin el aviso «No tienes permiso para ver este campo». La columna realmente oculta por permiso (clave de primer nivel ausente) conserva el aviso y no pisa el valor guardado.
- 4ade407: `<DashboardFilters>`: «Período» y «Comparar» dejan de ser `<select>` nativos del navegador y pasan al `Select` de shadcn/Radix de `@asteby/metacore-ui` (teclado completo con type-ahead, `aria-labelledby` por campo, claro/oscuro y móvil como el resto del panel). El selector de sucursales conserva la selección múltiple y añade un buscador desde 8 sucursales. Sin cambios de API: mismas props, misma forma de `DashboardFilter`, `onChange` y parámetros de URL. `@asteby/metacore-i18n`: claves es/en `dashboardFilters.branchesSearch` y `dashboardFilters.branchesEmpty`.

## 53.50.0

### Minor Changes

- e538d05: Filtros del tablero (aditivo, sin romper `DashboardGrid`): `<DashboardFilters>` (presets de período con calendario de rango, selector múltiple de sucursales que se oculta con ≤1, comparativo ninguno / período anterior / mismo período del año pasado, botón «Actualizar» con estado de carga, etiqueta del período resuelto y plegado en móvil), el hook `useDashboardFilter(initial, { url, storage })` con helpers `dashboardFilterToSearch`/`dashboardFilterFromSearch` (`?preset=&from=&to=&compare=&branches=`) y `resolveDashboardPeriod`. `LoadWidgetData` pasa a `(keys, filter?)` y `DashboardGrid` recibe `filter` (el lote recarga cuando cambia por valor; sin `filter` la llamada es la de siempre). Los tipos `DashboardFilter` y `DashboardWidget.params` (`period_override`, `compare`, `branch_scope`, `currency`) coinciden con el contrato del kernel. `WidgetData` suma `currency`, `by_currency`, `by_branch`, `unavailable`/`reason`, `series_by_currency` y `compare_period`: KPI con una línea por moneda sin mezclar (`MultiCurrencyStat`, `currencyLines`, `branchGroups` suben desde Ops con los mismos nombres), tarjeta informativa cuando no hay total honesto, delta con ▲/▼ + texto + «vs 01/10–31/10» y frase para lector de pantalla, insignia «Fijo» en widgets con `period_override: false`. `@asteby/metacore-charts`: `ChartBodyProps.groups` dibuja una serie por moneda con leyenda y patrón de trazo en barras/línea/área. `@asteby/metacore-i18n`: textos es/en `dashboardFilters.*` y `dashboardWidget.*`.

### Patch Changes

- Updated dependencies [e538d05]
  - @asteby/metacore-charts@0.3.0

## 53.49.0

### Minor Changes

- 2d3e0ed: Seguimiento de «moneda por fila» (#1701), con una sola regla para cada caso.

  - `rowCurrency`: la convención de la fila (`currency_code`, `currency`, `moneda`) solo aplica cuando la columna NO nombra ninguna fuente. Una columna que declara `currency_field` y cuya fila lo trae vacío ya no lee OTRA columna (p. ej. `change_amount` con `change_currency_code` vacío tomaba `currency_code` de la forma de pago, que puede ser otra moneda): cae a la moneda del alcance o, si no hay, a «sin moneda». El orden queda: fuente declarada > moneda fija de la columna > convención (solo sin fuente declarada) > moneda del alcance.
  - El marcador «sin moneda» ya no está fijo en español: sale en el idioma del host (es/en, clave `money.no_currency` en su i18next, que puede sobrescribirla por tenant) y `noCurrencyLabel` sigue sobrescribiéndolo. Nuevo `noCurrencyLabelFor(language?)` y la opción `language` de `formatMoney`.
  - Totales por moneda: el grupo sin moneda sale SIEMPRE aparte y al final («2.00 sin moneda»), en el pie de la lista y en la cabecera del carril del tablero; nunca se une a una moneda real, tampoco a la del alcance (`currencyTotalLines` ya no lo suma a la moneda del alcance). Un grupo vacío que viene solo es la cifra de toda la columna y se lee en la moneda de la columna/alcance.

  Cambio visible de comportamiento (compatibilidad): un host que no pase `currency` a `OrgRuntimeProvider` y cuyas filas no traigan moneda verá «sin moneda» en lugar de USD (ya ocurría desde 53.47.0; este cambio lo hace explícito y traducible), y una lista con filas sin moneda junto a filas con moneda muestra una línea extra «sin moneda» en el pie en lugar de sumarlas a la moneda del alcance. Se publica como `minor` porque es un cambio de salida; es aceptable porque Ops fija la versión exacta del paquete, así que ningún host lo recibe sin subirla a propósito.

## 53.48.0

### Minor Changes

- 10e4f2c: Un importe nunca se pinta con la moneda de la organización si su fila trae la suya. Resolutor único `rowCurrency` (money.ts): columna declarada en `styleConfig.currency_field` > moneda fija de la columna > convención de la fila (`currency_code`, `currency`, `moneda`, solo código ISO de 3 letras, en un solo sitio: `conventionRowCurrency`) > moneda del alcance que da el host. Si nada resuelve, `formatMoney` ya no inventa USD: imprime el número neutro con el marcador «sin moneda» (`noCurrencyLabel` lo sobreescribe) y el grupo '' del pie de totales sale como línea aparte, no se mezcla con la moneda del alcance. `TableMetadata.currency_field` (raíz) se aplica a las columnas money sin origen propio (`withRootCurrencyField`) en tabla y kanban. Compatibilidad: un host que no pase `currency` a `OrgRuntimeProvider` y cuyas filas no traigan moneda verá «sin moneda» en lugar de USD.

### Patch Changes

- 394d205: Edit payload no longer overwrites columns the user can write but not read. A column absent from the record (omitted by the kernel's column read permission) is not sent empty on PUT/PATCH unless the user explicitly edits it, and the edit modal shows an accessible "no permission to view this field" hint (es/en).

## 53.47.0

### Minor Changes

- ab1d521: Nuevo cellStyle `relation_summary`: la lista de un modelo muestra un resumen corto de las filas hijas de una relación (los productos de un pedido) como chips accesibles con «y N más», en la tabla y en la tarjeta móvil (la tarjeta reutiliza el renderer de celda). El kernel sirve el valor `{items, total, more, text}` en una sola consulta por página (`relations[].summary`, kernel con ese soporte); un valor que no cumple el contrato se pinta como «-». Se exportan `RelationSummaryCell` y `parseRelationSummary`. Texto «+N más» en `datatable.relation_summary_more` (es/en). Sin la columna en el metadata no cambia nada.

  Pendiente tras publicar el kernel con `relations[].summary`: un PR aparte regenera `manifest-v3.ts` (tygo).

## 53.46.0

### Minor Changes

- 1203891: DynamicTable honra `Column.card_role` (`title|subtitle|metric|status|hidden`): las columnas con rol abren la lista en ese orden (título y subtítulo primero, estado y cifras al final) y la tarjeta móvil se arma como título + estado, subtítulo y cifras en cuadrícula; `hidden` la deja fuera de la tarjeta. Sin roles no cambia nada. Nuevo cellStyle `address` que muestra un `jsonb` de dirección en una línea legible (`formatAddressLine`).

  Los roles se aplican también a hosts con su propio `getDynamicColumns` (DynamicTable copia el rol del metadata al `meta` de la columna), la casilla de selección no entra en el reordenamiento, `formatAddressLine` acepta `line1`/`line2`/`postal_code`, y la tarjeta usa `dl/dt/dd` para las cifras y `role="heading"` para el título. Se exportan `columnCardRole`, `orderColumnsByCardRole` y `formatAddressLine`. Documentado en `docs/dynamic-ui.md`.

## 53.45.0

### Minor Changes

- b303f33: Cache scope: the active branch is now a first-class part of `cacheScope()`. New `setCacheScopeBranchProvider(fn)` feeds it on both read paths; with no provider or an empty value the scope key is unchanged, and a provider that throws fails closed. `optionsScope()` reuses `readActiveBranchId()`.
- b940e99: Money renders in the currency of its ROW and totals are one figure per currency (never a conversion).

  - New `money` primitives (`formatMoneyIn`, `rowCurrency`, `currencyTotalLines`, ...): `formatMoney` never throws (an invalid or empty code renders `<code> 1,234.56`, empty falls back to the scope currency) and honours `minor_units`/`decimals`. The table cell, the footer total (`formatAggregateTotal`, which no longer throws on a bad code and now honours `minor_units`) and the record dialog (`ViewValue`, which used to ignore `currency_field`) all use it.
  - `DynamicTable` footer reads `meta.by_currency` from `/aggregate`: one line per currency (the scope's first, the `''` group joins it). With one currency, or an older server without `by_currency`, it reads as before; a `null` total shows a dash.
  - `DynamicKanban` lane headers show `a · b` per currency, with the optimistic deltas of in-flight moves applied per currency (`applyLaneCurrencyOnMove`, `laneDeltasFromOverrides` 5th argument).
  - `DynamicRelations` prints the child rows' money in the PARENT record's currency (the `currencyField` the server serves) instead of the organization's, through a new `RowCurrencyContext`.
  - `TableMetadata.currency_field` typed.

  Kanban cards and the activity diff now print money through the same primitive (`formatMoney` / `rowCurrency` / `columnMoneyOptions`): the currency of the card or snapshot, never throwing on an invalid code, honouring `minor_units`. `ActivityValueRenderer` takes an optional `row`. `DynamicRelations` no longer guesses `currency_code`: it uses only the `currencyField` the server serves.

## 53.44.0

### Minor Changes

- 3737d29: Allow hosts to expose the selected administrative catalog market separately from the operational branch and partition runtime caches by market and branch.

## 53.43.1

### Patch Changes

- 5551438: fix(dynamic-form): los campos JSON (columnas jsonb/json/objeto) se editan como JSON y se guardan intactos. Antes el campo «Atributos» de una variante se pintaba como un input de texto con «[object Object]» y fallaba con «Invalid input» (la validación esperaba un texto), así que había que vaciarlo para guardar y se perdía el icono del sabor. Ahora: widget `json` (Textarea monoespaciado con sangría; tipos `json`/`jsonb`/`object` o `widget: "json"`), validación «JSON inválido» sin perder lo escrito, vacío = null, y cualquier campo servido como texto/textarea cuyo valor sea un objeto o arreglo se edita igual y pasa la validación sin alterarse.

## 53.43.0

### Minor Changes

- 172c3a3: Los selectores de relación respetan la sucursal activa del lado del cliente. (1) Cambiar la sucursal con un formulario o modal de acción abierto vuelve a pedir las opciones (`useOptionsResolver` y `useResolveOptionIds` ponen la sucursal activa en sus dependencias; antes se quedaban con las filas de la sucursal anterior); un valor elegido que deja de ser visible bajo la sucursal nueva se verifica por id, se quita y se avisa. (2) Un campo relación requerido, vacío y sin tocar con exactamente una opción se preselecciona (nuevo `autoSelectSole`, por omisión activo; apagado con `autoSelectSole: false` en el manifest o la prop; no aplica a registros existentes ni a listas filtradas por búsqueda). Piezas nuevas exportadas desde `branch-scope`: `useActiveBranchSignature`, `useSoleOptionPreselect`, `soleOptionToPreselect`, `reconcileAutoSelection`. Pruebas y README.

## 53.42.0

### Minor Changes

- e07e655: Los widgets de relación pueden pintarse en «Ver» (solo lectura). El modal de detalle usaba siempre el panel genérico de relaciones, que solo lista renglones explícitos del modelo hijo (por eso «Precios por mercado» decía «No hay registros relacionados» para un producto cuyo precio sale del precio base). Ahora un widget que declare `supportsView = true` recibe `mode: 'view'`, `readOnly` y `recordId` (sin filas: lee lo suyo) y reemplaza al panel de esa relación; solo para relaciones de composición (`embed`). Es opt-in: un widget sin la marca sigue en el panel genérico. Nuevos: `relationWidgetSupportsView()`, `RelationWidgetProps.mode: 'view'` y `recordId`, y `DynamicRelations.renderRelation` (vista propia por relación). El mercado de la sucursal activa también llega al widget en «Ver».

## 53.41.1

### Patch Changes

- 2209d56: Tarjetas del tablero en móvil: el título y el subtítulo se parten hasta 2 líneas en vez de cortarse con «…», el valor del KPI escala con el ancho de la tarjeta (container query) para que cifras como `16.497,82` no se recorten, el chip de variación baja a su propia fila en tarjetas angostas y el relleno se compacta bajo 15rem. En tarjetas anchas el aspecto no cambia.

## 53.41.0

### Minor Changes

- 468f75d: `useBundledTranslation(bundles)`: primitivo de i18n para componentes que traen su diccionario (addons federados, widgets): el idioma es el del i18next del host (preferencia del usuario / idioma de la organización), nunca `navigator.language`; el host gana si tiene la clave (sobrescritura del tenant) y el diccionario empaquetado es el respaldo; interpolación `{var}` y `{{var}}`.

  Los widgets registrados de campo (`registerFieldWidget`) y de relación (`registerRelationWidget`) se pintan dentro de `HostWidgetBoundary`: un error del widget (p. ej. `NotFoundError: insertBefore/removeChild` con el traductor del navegador activo) queda contenido en un aviso local con «Reintentar» en lugar de tirar la página a la pantalla 500.

## 53.40.0

### Minor Changes

- 8727485: Widgets de relación: `setValues` para fusionar campos del padre (solo los capturables del modal; los de solo lectura se ignoran). Permite que un widget derive un campo del padre de sus filas, p. ej. el precio base desde el precio del mercado de la sucursal activa.

## 53.39.0

### Minor Changes

- 8c66435: Los widgets de relación (`registerRelationWidget`) también se pintan al EDITAR el padre, no solo al crear.

  - Al editar, el modal lee las filas ya guardadas de cada relación con widget (completas, paginando; cada fila trae su `id` en `DraftRow.id`) y las entrega en `rows`, con `mode: 'edit'`. El widget va en solo lectura mientras se leen.
  - Al guardar envía `_children[relación]` (con `id` en las filas existentes) SOLO si el usuario cambió las filas; el kernel actualiza las que traen `id`, crea las nuevas y borra las que el widget quitó del arreglo. Un widget que reemplaza filas debe conservar `row.id`.
  - Nunca borra a ciegas: si no se pudieron leer todas las filas (error, página vacía antes del total, más páginas de las que se leen), la relación no se envía.
  - Las relaciones sin widget siguen en su panel (`DynamicRelations`); las que pinta un widget salen del panel para no duplicarse. Sin widget registrado nada cambia.
  - Nuevos: `DraftRow.id`, `makeDraftRow(values, key, id)`, `serializeDraftRows(rows, cols, { includeId })`, prop `mode` del widget.

## 53.38.0

### Minor Changes

- aff43a2: Widgets de relación y mercado de la sucursal activa.

  - `registerRelationWidget(name, Component)`: una relación `create_inline` con `widget: "<name>"` (y `addon`) en la metadata se pinta con el componente del host en lugar de la tabla inline. Recibe `relation`, `fields`, `rows`, `onChange`, `values` (valores VIVOS del formulario del padre), `readOnly`, `errors`/`formError` (422 por fila ya localizados), `onCellEdited`/`onRowRemoved` y `context: { branchId, market }`. Sus filas viajan en `_children[relation.name]` igual que las de la tabla. Sin registro cae a la tabla: compatibilidad total.
  - `useActiveMarket()`: `branches.market_code` de la sucursal activa (`BranchProvider`), con caché por sucursal y sin petición si no hay sucursal o no hay widget que lo use.
  - `createWidgetRegistry()`: el patrón de registro observable, ahora una sola fábrica; `registerFieldWidget` y los widgets de relación la comparten (misma API pública).
  - `RelationMeta` suma `widget` y `addon`.

## 53.37.0

### Minor Changes

- 4222f44: Pickers honour the manifest column `option_fitment` (`{ subject_field, subject_model, target_model, mode }`): the options of a relation picker are checked against a subject chosen in another field of the same form (a document header, a sibling field) with the organization's fitment rules (`useFitment`), and flagged «Compatible» / «No compatible» (default) or hidden (`filter`). Wired into `useOptionsResolver` (new `fitment` / `fitmentSubjectId` args), `DynamicSelectField`, the flat form's `RefSelect` and the line-items cell, so any model declares it with no custom code. A column without it, a form without a chosen subject, or a subject with no rules for the target behaves exactly as before. New exports: `getOptionFitment`, `resolveFitmentSubjectId`, `applyOptionFitment`, `useOptionFitment`.

## 53.36.0

### Minor Changes

- c3afd1c: Peso del shell de hosts federados: `InspectionChecklist`, `ImportDialog` y `ExportDialog` del índice principal (y los que usan `DynamicTable` / `DynamicCRUDPage`) pasan a ser envoltorios perezosos con el mismo nombre y props: bajan al abrirse. Medido en OPS: 839.7 → 834.5 KB gzip. `DocumentEditor`/`DocumentLinesGrid` siguen estáticos (`DocumentFormDialog` pinta el editor en el primer frame).

## 53.35.0

### Minor Changes

- ceb305d: Loom: `DynamicRecordDialog` atiende por defecto las intenciones que nadie atiende (p. ej. el «Crear» de `DynamicCRUDPage`): `record.select` abre el registro existente (edición, o su ficha si el usuario no puede editar) y `record.edit` abre su edición con el parche como propuesta revisable (diff con el valor anterior). El diálogo se remonta: no arrastra valores ni propuestas del alta. Quien ya atiende las intenciones (`onIntent` que devuelve true, `CustomerPicker`) no cambia.

  Fix: la barra «Se aplicaron N campos» se retira cuando esos valores ya no están en el formulario (recarga del registro, cambio de modo), en lugar de quedar sobre campos vacíos.

## 53.34.0

### Minor Changes

- 2e0dd22: Add `useFitment` and pure fitment matching (`fitFor`, `targetsForSubject`, `rulesForSubject`, `matchesSpec`) over the org's `FitmentRule` rows (addon `catalog_fitment`): a subject (vehicle, device, machine) with attributes → the targets that fit (tire sizes, consumables, spare parts), with scalar / set / range attribute specs. No industry vocabulary: model names and attribute keys are data. Also adds `useOptionalApi()` (the ApiProvider client or `null`).

### Patch Changes

- 9769056: `usePrintDocument`: el aviso «Preparando impresión…» se reemplaza en su lugar (mismo id de sonner) por el de éxito o el de error, en vez de descartarlo y abrir otro al instante. Con un error del servidor se veían los dos avisos encimados durante la animación y el de progreso parecía roto.

## 53.33.0

### Minor Changes

- 8505b50: Loom: `needs.device` (RFC 0005). `PartDef.device` / `GraftDef.device` (`camera`, `microphone`, `geolocation`; servido desde `ui.exposes[].needs.device`) se publican en `GraftDeviceContext`; `useDeviceAllowed(device)` responde dentro de un injerto (fuera de Loom, todo permitido). `BarcodeScanner` no abre la cámara en un injerto que no declaró `camera` y muestra un aviso. Es una barrera de los primitivos del SDK; la garantía fuerte para terceros sigue siendo el iframe sandbox del nivel marketplace.

## 53.32.0

### Minor Changes

- 711987d: Loom: capacidad mediada `caps.records.find` (RFC 0005). Una Part sin red (p. ej. el lector de constancia) declara `recordsFind: ['customers.Customer']` (`PartDef`/`GraftDef`; servido desde `ui.exposes[].needs.records.find`) y pregunta por igualdad exacta de un campo; el anfitrión consulta con su cliente de datos y los permisos del usuario. Contrato: solo modelos declarados, permiso `<modelo>.index`, campo simple y valor de 1 a 128 caracteres, como mucho `RECORDS_FIND_MAX` (5) resultados copiados y congelados, errores del host sin el valor, y evento de auditoría `records_find` (modelo, campo, resultado, conteo; nunca el valor). `DynamicRecordDialog` lo implementa con el filtro estándar del listado (`f_<campo>=eq:<valor>`). `SeamProps.records`, `makeRecordsCap` y `RecordsFindError` en el subpath `/loom`.

## 53.31.0

### Minor Changes

- baf0bb1: Peso del shell de los hosts federados (medido en OPS: 861.8 → 837.3 KB gzip, −24.5 KB):

  - Nuevo subpath `@asteby/metacore-runtime-react/loom` con la implementación directa de Loom.
  - El índice principal sigue exportando todo Loom (mismos nombres), pero `Seam`, `ProposalReview` y `SeamInspector` son envoltorios perezosos: la UI de los seams y el diff solo bajan cuando un seam tiene injertos o hay propuestas. `DynamicRecordDialog` usa solo el núcleo ligero (registro, proveedor, cola y regla de `apply`). Nuevo `useHasGrafts`.
  - `SetupFlow`, `SetupFormStep`, `RecordsTable`, `HealthCard`, `StepStatusBadge`, `AddonConfigSurface` y `ConnectorBlocks` del índice principal pasan a ser envoltorios perezosos de `./setup` (≈85 KB minificado fuera del chunk compartido). Mismos nombres y props; el subpath `/setup` no cambia.

## 53.30.0

### Minor Changes

- 668cfa5: Loom: regla de `apply: 'auto'` (RFC 0005). Una propuesta solo se aplica directa (con «Deshacer») si la Part declara su propio paso de revisión (`PartDef.selfReview` / `GraftDef.selfReview`) y ningún campo del parche es de clase `secret` (`SeamContract.fieldClasses`; `DynamicRecordDialog` marca `type/widget: password` y `data_class: secret`). En cualquier otro caso se baja a diff revisable, también para el parche que viaja en la intención `record.edit`. `effectiveApply` exportado.

  `registerRecordPrefill` queda en desuso (aviso una vez por sesión): usar `registerGraft` en el seam `record.dialog.header`. Sigue funcionando dos versiones menores con el aviso y después queda como adaptador permanente.

## 53.29.1

### Patch Changes

- 6c1525f: Loom: `<ProposalReview>` deja aire con el formulario (la barra «Deshacer» ya no queda pegada a los campos de `DynamicRecordDialog`).

## 53.29.0

### Minor Changes

- adce8d1: Loom (RFC 0005 del kernel), sistema de contribuciones de UI, aditivo:

  - `<Seam>`, `useSeam`, `registerGraft`, `registerPart`, `LoomProvider` (injertos autorizados por el servidor, flags, ajustes, telemetría, inspector `inspect`).
  - `resolveSeam` puro: orden, condiciones `when` (permiso, flag, ajuste, modelo, modo), `requires` semver del contrato y lista del servidor; explica cada descarte.
  - Lentes con clase de datos: el injerto solo recibe las lentes de `reads`, copiadas y congeladas; los errores de injertos que leen `pii*`/`secret` salen redactados.
  - Propuestas: `propose` atenuado a `writes ∩ writable`, `useProposalQueue` y `<ProposalReview>` (diff antes/después, aplicar, descartar, deshacer).
  - `applyOverlays`: fusión pura y determinista de capas (preset < org < sucursal < rol < usuario) sobre un grafo de bloques, capas atómicas, versión de base y procedencia.
  - `DynamicRecordDialog` publica los seams `record.dialog.header` y `record.form.section`, y acepta `onIntent` e `initialProposal`; `CreateRecordDialog` los pasa. `useRecordPickerDialog` atiende `record.select` (`onSelectExisting`) y `record.edit`; `CustomerPicker` convierte `record.select` en selección.

### Patch Changes

- Updated dependencies [a779779]
  - @asteby/metacore-charts@0.2.0

## 53.28.0

### Minor Changes

- 425b270: Etiquetas de modelo declaradas por el backend. `TableMetadata` acepta `singular_label`, `plural_label`, `new_label` y `gender`; `DynamicRecordDialog` arma "Crear/Editar {x}" con `models.<model>.singular` (i18n del host) > `singular_label` > `titleKey` > `title` (ya no sale "Editar Client" cuando el backend manda un `title` tecnico), y los verbos son traducibles con `dynamic.create_title|edit_title|delete_title` (`{{name}}`). `DynamicCRUDPage`/`useModelLabels` usan `singular_label`/`new_label` y el genero (`common.new_f`/`common.new_m`: "Nueva"/"Nuevo") antes de `common.new`. Nuevos exports `resolveModelNoun` y `modelVerbTitle`. Botones, descripciones y placeholders genericos del dialogo pasan por i18n (`dynamic.*`, defaults en espanol). Sin `singular_label` el comportamiento es el anterior. Semver: minor.
- 8325800: `FieldWidgetProps.setValues(patch)`: un widget de campo registrado puede llenar varios campos hermanos del formulario a la vez (modal `DynamicRecordDialog` y `DynamicForm`). `CreateRecordDialog`, `useRecordPickerDialog` y `CustomerPicker` aceptan `ensureFields` (campos extra fusionados al esquema del modal, p. ej. un campo `widget` que precarga desde un documento). `RecordPicker` (trigger input) y `CustomerPicker` aceptan `openOnFocus`. Sin cambios por defecto.
- d90bf4e: ui: `ProductTile` acepta `imageAspect` (relacion del recuadro, default `4 / 3`), `code` (SKU en mono) y `footer`; `ProductTileSkeletonGrid` acepta `imageAspect` y `fill` (sobredibuja y recorta para llenar el area); nuevo `Pagination` independiente de TanStack (`page`, `pageCount`, `onPageChange`, tamano de pagina opcional) y `DataTablePagination` pasa a ser su adaptador. runtime-react: se exporta `useInfiniteScrollSentinel` (y `dedupeById`) con sus tipos. Sin cambios de comportamiento por defecto.

## 53.27.0

### Minor Changes

- a81346d: `timeout` por llamada y `defaultTimeout` en el cliente HTTP del host (validado, topado por `createHostApi({ maxTimeoutMs })`, 10 min por defecto), y `freshness: 'network'` para lecturas que no deben salir del caché offline (el host debe leer `metacoreFreshness`). `HostApiRequestOptions` y `HostRequestConfig` coherentes; `PROTECTED_HOST_HEADERS` sin cambios.
- 98d6b64: Searchable select: a static `select` field with more than 8 options (or `searchable: true`) renders a combobox with a search box instead of a flat dropdown, in `DynamicForm`, `DynamicRecordDialog`, the action modal and line-item cells.

  - `runtime-react`: new `SearchableSelectField` (thin configuration of `RecordPicker`), `isSearchableSelect`, `filterSearchableOptions`, `SEARCHABLE_SELECT_THRESHOLD`. Matching is case- and accent-insensitive over label, code (value) and option `description`; matches are highlighted; the list is windowed over 100 rows; optional fields get a clear button; full keyboard and ARIA combobox/listbox support. `ActionFieldDef` / `FieldDef` gain `searchable` (kernel `FieldDef.searchable`, `false` keeps the flat select) and `searchThreshold`; options gain `description`. `RecordPicker` gains `highlightQuery` and 44px touch rows. The multi-select picker now uses the same accent-insensitive filter.
  - `ui`: new `normalizeSearchText`, `matchesSearch`, `splitHighlight` (lib). The column-filter value combobox now also matches the visible label (it only matched the raw value), ignoring case and accents.

  Backward compatible: short lists keep the flat `Select`; hosts that do not send `searchable` get the combobox only above the threshold.

## 53.26.0

### Minor Changes

- 5dae350: `createHostApiClient(api, { defaultHeaders })`, `useHostApiClient({ defaultHeaders })` y `headers` por llamada (`X-Correlation-ID`...), aditivo. El host descarta las cabeceras que posee (Authorization, X-Organization-ID, X-Branch-ID, Accept-Language, Cookie...; `PROTECTED_HOST_HEADERS`). `HostApiRequestOptions.headers` en sdk. Ademas sdk, genui, ui y runtime-react reescriben en postbuild sus imports relativos de `dist/` con extension (`.js`) para que Node ESM los resuelva.

### Patch Changes

- Updated dependencies [5dae350]
  - @asteby/metacore-lib@0.12.1

## 53.25.0

### Minor Changes

- da6e937: Celdas `initial`/`initials` y `avatar` sin imagen: iniciales con color estable por texto (mismo hash que el resto de avatares) y sin peticion de red. `resolveAvatarSrc` ya no convierte una etiqueta (p. ej. el nombre enviado en `avatar`) en una URL, lo que provocaba un 404 por fila; nuevo helper `looksLikeImageRef`.
- f1a8458: Estados de carga que siempre resuelven: nuevo primitivo `<LoadState>` y hook `useLoadingGuard` (timeout configurable, error con boton de reintentar, `aria-busy`/`aria-live`, textos i18n `loadState.*` es/en). Usado en el esqueleto de `AppSidebar` (props `isError`/`onRetry`/`loadTimeoutMs`), `DashboardGrid` (`loadTimeoutMs`; un lote que falla ahora muestra error con reintento en vez de tarjetas vacias) y `DynamicTable` (`loadTimeoutMs`; metadata y lista).
- f8b50c0: `useModelLabels`/`resolveModelLabels`: el titulo de la pagina, el nombre singular y la etiqueta del boton Crear de `DynamicCRUDPage` se resuelven por i18n desde el modelo (`models.<model>.title|singular|new`, `titleKey` de metadata, prefijo `common.new`), overridables por el host; sin claves, el comportamiento anterior no cambia. `TableMetadata` gana `titleKey`/`title_key` opcionales.

### Patch Changes

- Updated dependencies [4b0ce51]
  - @asteby/metacore-lib@0.12.0
  - @asteby/metacore-charts@0.1.2

## 53.24.0

### Minor Changes

- 398fef6: ActionCondition: operadores `gt|gte|lt|lte` (comparacion numerica), `truthy|falsy` tipados y grupos `all|any` anidables, con los mismos nombres que el kernel. `field` y `value` pasan a opcionales y `value` acepta number/boolean. Los alias legacy (`equals`, `notEquals`, ...) siguen evaluandose.
- 8e2fbaa: Cliente HTTP único para addons federados: `createHostApiClient(hostApi)`, `useHostApiClient()` y `<HostApiProvider>`. Desenvuelve el envelope del kernel, unifica errores en `ApiError`, propaga abort y soporta blob y multipart; baseURL, token y headers (org/sucursal/idioma) los pone el host. `useHostApi()` también resuelve desde `HostApiProvider` (modales y pickers fuera de `AddonPageHost`) y falla con un error claro sin host.

## 53.23.2

### Patch Changes

- 2393365: Formateo unificado en `@asteby/metacore-lib`, sin defaults regionales.

  - lib (minor): `formatAmount` (moneda con decimales propios de la divisa via Intl: JPY 0, KWD 3; sin moneda -> numero plano sin simbolo), `formatLocalizedDate`, `relativeTime`, `formatBytes`, `compareVersions`. `formatCurrency` queda `@deprecated` con el mismo comportamiento. Solo presentacion: el calculo/redondeo va en `MoneyValue` y en moneykit del backend.
  - app-providers: nuevo `useFormatMoney()` (moneda y locale de `useOrgConfig`). `FALLBACK_ORG_CONFIG` ahora tiene `currency`/`locale` vacios (antes `USD`/`en-US`): una org sin configurar ya no inventa moneda.
  - genui, runtime-react (panels, card-spec), charts: se quitan los fallbacks `MXN`/`USD`; sin moneda se muestra el numero sin simbolo. `ConfigurableCard`/`resolveCard` aceptan `currency`.
  - dataload, inbox: `formatBytes` delega en lib (inbox: 10-100 KB ahora muestra un decimal).

- Updated dependencies [2393365]
  - @asteby/metacore-lib@0.11.0
  - @asteby/metacore-charts@0.1.1

## 53.23.1

### Patch Changes

- c2a6df8: La tabla de filas hijas del formulario de crear (`create_inline`) se carga bajo demanda (`React.lazy`) en vez de ir en el grafo inicial: solo la usa quien crea un registro cuyo modelo la declara. Sin esto, subir a 53.22 hacía crecer el shell de Ops a 857,6 KB gzip y rompía su techo de no-regresión de 856 KB.

## 53.23.0

### Minor Changes

- ae85841: Ajustes de addon: un solo cargador. `useAddonSettings` ahora también devuelve `stored` (valores sin defaults), `definitions`, `overrides` y `reload()` (GET fresco que resuelve con el payload), y la URL pasa a `/addons/:key/settings` relativa al `baseURL` del cliente (antes `/api/addons/...`, que con `baseURL: '/api'` duplicaba el prefijo). Nuevo `useAddonInstalledProbe(key)`: «¿está instalado?» por la API de instalación (404 → false; sin provider), y con `InstalledAddonsProvider` responde del provider sin red. `SettingsBlock` y `AddonConfigSurface` usan el hook (misma petición y mismo contrato GET/PUT que antes; ahora requieren el `QueryClientProvider` del host, ya peer). Nota: `useAddonInstalled` (provider) ya existía.

### Patch Changes

- 46da5c6: `@asteby/metacore-lib/envelope`: una sola implementación del envelope `{success,data,meta}` y de los mensajes de error. Nuevos `unwrapEnvelope(body)`, `unwrapResponse(res)`, `unwrapList(body)` / `unwrapListResponse(res)` (`items` + `meta.total`), `ApiError` / `isApiError`, `isEnvelope`, `getApiErrorMessage(err, fallback)` e `isAbortError`. Los `unwrap` locales de automations, dataload, org-ai, billing, runtime-react y agent-workspace usan ahora este módulo (agent-workspace sigue re-exportando `getApiErrorMessage`). CI rechaza `.data.data` nuevo (`scripts/check-no-data-data.mjs`, baseline ratcheteado).
- Updated dependencies [46da5c6]
  - @asteby/metacore-lib@0.10.0

## 53.22.0

### Minor Changes

- d44e844: Relaciones hijas `create_inline` al crear: el modal de registro (`DynamicRecordDialog`, modo crear) pinta una tabla editable de filas borrador por cada relación con `create_inline: true` y las envía con el padre en una sola llamada (`_children.<relación>`). `RelationMeta` gana `create_inline?` y `min?`; el 422 `_children.<relación>.<i>.<campo>` se pinta en la celda y `min` bloquea el envío. Sin relaciones inline el cuerpo no cambia. Núcleo común de filas borrador (`draft-rows`) compartido con el editor de partidas de documento.

## 53.21.1

### Patch Changes

- 3425cb1: Fix: `ConnectorCredentialFieldControl` (campos de credencial de `AddonConfigSurface`) ya no ejecuta su reset de estado al montar, solo cuando cambia el entorno (`resetKey`). Antes, un clic en «Rotar» o «Generar» que llegaba antes de que se vaciaran los efectos de montaje quedaba anulado por `setConfirmRotate(false)`/`setGenerated(false)`.

## 53.21.0

### Minor Changes

- 31b628a: AddonConfigSurface: secret credential fields gain Generar (crypto.getRandomValues, honours the `validation: "min_length:N"` hint), Copiar, Rotar with confirmation, a strength bar and live min-length validation that blocks Guardar. Long field help splits into a short lead plus a collapsible «Cómo se usa». The header shows the addon logo (new `logo` prop, `object-contain`), version and configured state. Closing with unsaved changes asks before discarding. No manifest/schema change: `validation` is an existing credential hint.
- 54a5658: Add the shared `AddonLogo` primitive (ui/primitives): addon/provider logos fill a padded white tile with `object-contain` (inset ring instead of a layout-eating border), so wide, tall, SVG and transparent-PNG logos are never cropped. `AddonConfigSurface` gains an optional `logo` slot for the "Configurar <addon>" header.
- 48f66ab: Notificaciones pro "saber a dónde ir": `NavBadge` (tono por severidad info/attention/urgent/critical, tope 99+, aria-label con el número exacto, pulso solo con motion-safe), `NavLinkItem.badge` acepta `NavBadgeValue` y `badgeId`, `AlertCard` (KPI con CTA), `useNavBadges` (un batch a `/nav/counts`, refresco por realtime, sin polling), `applyNavBadges` (carpetas suman deduplicando por id), `useDocumentAttention` (título "(99+) App" + punto en favicon) y el sistema de vistas: `ModelView`, `ViewSwitcher` (Tarjetas | Datos | Mapa opcional, etiqueta de tarjetas sobreescribible por manifest), `ViewToolbar` (búsqueda, chips rápidos, contador+orden, vistas guardables por usuario), estado de filtros compartido por URL entre modos y `ConfigurableCard` definida por `CardSpec`.

## 53.20.1

### Patch Changes

- 83236c3: Table identity polish: initials skip separator tokens ("local · c967abad" → "LC", not "L·"); rounded (logo) avatar cells use object-contain so wide logos are not cropped; the sticky Acciones column paints an opaque background so chips no longer bleed underneath on translucent themes.

## 53.20.0

### Minor Changes

- b2c6d77: Celdas de tabla ricas, declarativas y aditivas: `display: "chips"` (una lista JSON/CSV como badges de color, con `display_config.labels|colors|icons|max` y «+N»), `display: "meter"` (número con barra cuando `display_config.max` o `max_field` da el techo) y `display_config.also` en `color` (pinta también los colores de columnas hermanas, p. ej. principal + acento de una marca en una sola celda). También `currency` acepta `display_config.minor_units: true` para columnas en centavos (`est_cents`: 1038 → $10.38). Un host sin esta versión sigue mostrando la lista o el color de siempre. Se exportan `ChipsCell`, `MeterCell`, `SwatchCell` y `chipItems`.

## 53.19.0

### Minor Changes

- 305fcf1: AddonConfigSurface: la clave que muestra «Rotar» (credencial `auto`) ahora se presenta como valor copiable con botón Copiar y un aviso de «se muestra una sola vez», en lugar de texto plano.

## 53.18.0

### Minor Changes

- bfc9a99: AddonConfigSurface: un conector con `form_layout` en pasos ahora se dibuja como asistente aunque sus credenciales sean todas `auto` (generadas por el host) o el layout solo traiga bloques (URL a copiar, instrucciones). Las credenciales `auto` aparecen en el paso al que se enlazan con `section` (estado + Rotar). Antes caía al formulario plano y el asistente no se veía.

## 53.17.0

### Minor Changes

- 2aba15b: AddonSlot: consume `slots[].fallback` del manifest v3. `notice` pinta un aviso discreto (`SlotFailureNotice`) cuando la contribución falla; `hide` (o ausente) conserva el comportamiento anterior (el `fallback` del host, o nada).

## 53.16.0

### Minor Changes

- 97aaf79: AddonConfigSurface: una credencial de conector con `auto` (generada por el host) ya no se pide; la superficie muestra "Conectada automáticamente" / "Clave manual vigente" / "Requiere acción" y un botón Rotar que muestra la clave nueva una sola vez (`POST /integrations/:provider/auto/:key/rotate`). Sin `auto` nada cambia.

## 53.15.0

### Minor Changes

- e21acd8: Nuevo `<AddonSlot kind context>` (con `AddonSlotProvider`, `satisfiesSdkRange`): monta las contribuciones de slot de los manifests instalados (remoto federado) y las registradas en el slot store, ordenadas por `order` y luego `priority`. Cada contribución va aislada en ErrorBoundary + Suspense con timeout (`timeoutMs`, `slot.timeout_ms`); si falla emite `addon_slot_failed{addon,kind,reason}` por `onEvent` y pinta su fallback sin afectar a sus hermanos ni al shell. Comprueba `frontend.sdk` contra `sdkVersion` del host y admite `requireIntegrity`. Todo es opt-in: `<Slot>` y `slotRegistry` siguen funcionando.

## 53.14.0

### Minor Changes

- c30b3ce: Booleanos opcionales con NULL: el panel ya no convierte NULL en `false` ni lo pinta como «No».

  El kernel v0.248.4 (metacore-kernel #573, ops #2252) conserva NULL en los booleanos opcionales del CRUD dinámico y Get/List devuelven `null`. Ejemplo real: `mp_payments.sandbox` usa NULL para «modo desconocido»; si un operador editaba esa fila y el formulario mandaba `false`, un pago de prueba pasaba a parecer real.

  - **Formularios y modales de acción** (`DynamicRecordDialog`, `DynamicForm`, `GenericActionModal`/wizard, renglones de `DynamicLineItems`): un booleano opcional que llega en NULL se siembra `null` (no cae al default ni a `false`). Si el usuario no lo toca, la llave **no viaja** en el payload. Sí / No viajan como `true` / `false`; elegir «Sin definir» manda `null` JSON (nunca `""` ni el texto `"null"`). Con `editPayload: 'declared'` el null del booleano opcional se conserva (antes pasaba a `''`).
  - **Control de tres estados** `TriStateBooleanField` (Sí / No / Sin definir) sobre `SegmentedControl` de metacore-ui: `radiogroup` accesible con flechas, i18n es/en (`common.yes`, `common.no`, `common.unset`). Se carga diferido (`React.lazy`) para no sumar al shell. Se usa cuando el booleano no es `required` y el servidor lo declara `nullable: true` (el kernel lo sirve en los campos que deriva) o el registro lo trae en NULL; así un flag opcional de una acción sin `nullable` sigue con su switch. **En ops hoy el modal que arma desde las columnas (`backend/services/metadata.go`) no sirve `nullable` ni `defaultValue`, así que ahí el control de tres estados sólo aparece cuando el registro ya trae NULL**; los demás booleanos opcionales siguen con su switch. El radiogroup toma la etiqueta visible y traducida por `aria-labelledby` (`FieldLabel` acepta `id`). Los booleanos `required` siguen con switch/checkbox de dos estados y su comportamiento no cambia. Los defaults al crear no cambian; si al crear se elige «Sin definir», la fila toma el DEFAULT de la columna (ops `applyColumnDefaults`), no necesariamente NULL.
  - **Modales de acción**: un booleano NULL del registro que no se tocó ya no viaja al endpoint de la acción (antes iba `false` o el default).
  - **Celdas y vistas**: NULL se pinta «—» (nombre accesible «Sin definir»), igual que `formatDisplayValue`, en la celda de `DynamicTable`, la vista y el campo de solo lectura del registro, y la celda legacy de starter-core. `false` sigue siendo «No».
  - **Filtro booleano**: se agrega la opción «Sin definir», que viaja como `f_<col>=NULL` (`OpNull` del dialecto de filtros de ops del kernel, `IS NULL`). «No» sigue siendo `= false` y excluye NULL a propósito: el kernel no tiene OR entre operadores, así que en el filtro booleano (`ColumnFilterControl` de metacore-ui) Sí / No / Sin definir son excluyentes. El filtro por carril del kanban (`cardMatchesLaneFunnel`) también hace casar `NULL` con tarjetas cuyo valor es `null` explícito (no con columna ausente ni `''`). Los ids de etiqueta del control son únicos por instancia (`useId`).

## 53.13.1

### Patch Changes

- 4f21534: Carga masiva de imágenes: el asistente (vista previa, progreso, deshacer) se carga bajo demanda al pulsar «Cargar imágenes», fuera del JS inicial. En ops, subir a 53.12.0 llevó el shell a 1164 KB gzip y rompió el techo de no-regresión de 1160 KB. `BulkImageDialog` deja de exportarse del paquete (era nuevo en 53.12.0; el punto de entrada es `BulkImageImportButton`).

  Además, `bulk-image-import` (lógica del lote) ya no entra en el grafo inicial: solo el descubrimiento de la galería (`deriveBulkImageTarget`, ahora en `bulk-image-target`) lo usa el botón. Se retiran de `index.ts` los exports `buildBulkImagePreview`, `parseBulkImageName` y `deriveBulkImageTarget` (el valor; el tipo `BulkImageTarget` se conserva), también nuevos en 53.12.0 y sin consumidores.

## 53.13.0

### Minor Changes

- 68effb9: Galería: la imagen original del padre como «Principal» cuando la galería está vacía. Si la columna de imagen declara `display_config.main_from_parent: "<campo>"` (p. ej. `image` en el producto) y la galería no tiene ninguna foto, el panel muestra esa imagen como tarjeta «Principal» de solo lectura, con la leyenda «Imagen original del producto»: es la que la tienda sirve cuando no hay galería. Con una o más fotos la tienda sirve primero la galería, así que no hay tarjeta extra y la primera foto es la principal (la imagen original entra a la galería cuando el addon la siembra al crear la primera foto). Sin el hint no cambia nada.

## 53.12.0

### Minor Changes

- 56a5f71: Carga masiva de imágenes a nivel catálogo. Nuevo `BulkImageImportButton` (y `BulkImageDialog`), montado en `DynamicCRUDPage` para cualquier modelo con galería (relación 1:N cuya columna de imagen declara `display_config.gallery: true`) y una columna `sku`. Asistente en cuatro pasos:

  - Elegir un ZIP, una carpeta o imágenes sueltas con nombres `SKU.ext`, `SKU_2.ext`… (el ZIP se descomprime en el navegador).
  - Vista previa: qué foto va a qué producto y en qué posición, SKU no encontrados, duplicados, baja resolución (lado largo < 600 px, configurable), archivos que no son imagen; cada fila importable se puede excluir.
  - Importar con progreso por archivo (3 en paralelo); un error no detiene el resto. Una fila hija por foto, con posición a continuación de las existentes y ancho/alto medidos en el navegador.
  - «Deshacer lote»: borra solo las filas creadas por ese lote. Los ids se guardan en un registro (localStorage, últimos 10 lotes) que también se puede descargar como JSON.

  Solo usa contratos existentes (`GET /metadata/table`, `GET /data/<modelo>?f_<col>=in:`, `POST /upload`, `POST`/`DELETE /data/<hijo>`); no requiere cambios en el kernel. Nueva dependencia: `fflate`, cargada solo al elegir un ZIP.

### Patch Changes

- 89168aa: Galería de una relación 1:N:

  - Los botones de cada tarjeta ya no se recortan: la barra de acciones envuelve a otra línea cuando la tarjeta es angosta (140 px o móvil) y el botón de eliminar siempre es visible.
  - Posiciones sin repetir. Dos subidas seguidas ya no leen el mismo máximo de una lista que aún no se refrescó. Al terminar una subida y al eliminar una foto, el panel lee las filas del servidor y las renumera de forma contigua (0..n-1); las filas que un cliente anterior dejó con la misma posición se ordenan por antigüedad, así la original queda primero. Solo se escriben las filas cuya posición cambia.

## 53.11.0

### Minor Changes

- a61afd3: Relaciones 1:N (filas anidadas):

  - La columna de imagen o archivo de una fila hija usa el mismo widget de subida que el formulario del padre, con vista previa. Antes salía como texto con la ruta.
  - Las columnas de auditoría ya no aparecen como campos editables, incluidas las proyecciones como `created_by.avatar` («Creado por»).
  - Si el modelo hijo tiene `position`, la lista se ordena por esa columna.
  - Hints opt-in en el `display_config` de la columna (llegan como `styleConfig`, sin cambios en el kernel):
    - `form: "hidden"`: la columna no aparece en el formulario.
    - `derive: "image_width" | "image_height" | "next_position"`: la columna sale del formulario y la rellena el SDK (tamaño medido en el navegador al subir, siguiente posición al crear).
    - `default_from_parent: "<campo>"`: valor inicial editable tomado del registro padre.
    - `empty_label`: placeholder del selector opcional.
  - Con `gallery: true` en la columna de imagen, la relación se muestra como galería:
    - cuadrícula de miniaturas con la foto principal marcada;
    - subida múltiple por arrastre o selector, con progreso, error y reintento por foto;
    - reordenar arrastrando, con teclado o con botones, y «Hacer principal»;
    - eliminar con confirmación y «Deshacer».
  - `DynamicForm` acepta `onFieldMeta` y `UploadField` acepta `onFileMeta`, para recibir el tamaño de la imagen subida.
  - Los modelos sin estos hints se comportan como antes.

## 53.10.2

### Patch Changes

- 8836f74: `AddonConfigSurface`: un campo de credencial oculto por `visible_when` (propio o de su sección de `form_layout`) ya nunca es obligatorio, no se valida, no cuenta en el estado de error del paso y no se envía. Antes se validaban TODOS los campos declarados: un conector con proveedores condicionales (connector_email con Resend/SendGrid/Mailgun) pedía la API key de SendGrid al guardar con Resend. Las secciones con `visible_when` también desaparecen como pasos del asistente, y el mensaje de error nombra solo campos aplicables. Helpers puros nuevos: `applicableFields`, `visibleSections`, `predicateHolds`.

## 53.10.1

### Patch Changes

- 4139fa3: Diálogo de acciones con `fields`: un envío fallido ya no borra lo escrito (el formulario se siembra una vez por apertura, no cuando la lista vuelve a pintar con otro `record={{}}`/`action`), y el campo que nombra el servidor (`errors` o `error.field`) queda en rojo con `aria-invalid`, mensaje debajo, foco y scroll al primero. Contrato en `docs/action-errors.md`.

## 53.10.0

### Minor Changes

- fd3b129: `AddonConfigSurface`: Guardar siempre disponible y refresco en el sitio. El pie del modal (fuera del scroll) lleva «Guardar» en TODOS los pasos del asistente (antes solo en el último; «Siguiente» queda como acción secundaria) y un estado «Sin cambios / Cambios sin guardar / Guardando… / Guardado» (aria-live). Tras guardar ya no se cierra: recarga en el sitio las credenciales guardadas (secretos en blanco, campos marcados como guardados), los ajustes y vuelve a listar los selects dependientes (series, entorno, régimen), sin perder paso, scroll ni foco; «Cancelar» pasa a «Cerrar» cuando no hay cambios. «Probar conexión» también refresca los selects dependientes tras persistir.

## 53.9.0

### Minor Changes

- 83720b0: Foto del producto en el editor de renglones y en el buscador: `ProductResult.image` / `ProductVariant.image` (URL ya resuelta), `LineItem.image` (solo UI, no se serializa; la variante manda sobre el producto), miniatura `ProductThumb` junto al producto de cada renglón vinculado y en las filas del buscador `ProductHitRow` que no traen `option_display`.

## 53.8.2

### Patch Changes

- d140779: AddonConfigSurface: las etiquetas de los ajustes y de sus opciones (`select`) se resuelven con el bundle de idiomas del addon en vez de pintar la clave i18n cruda (`warehouse.settings.fulfillment_mode`). Una clave sin traducción muestra su último segmento legible.

## 53.8.1

### Patch Changes

- 3f85831: Seguimiento de las cachés por alcance `org:user:lang`.

  runtime-react: `DynamicTable` calcula la clave de arranque de las filas en caché con `peekCacheScope()` y una sola vez (antes llamaba a `cacheScope()` en cada render y, si el alcance había cambiado, disparaba oyentes que hacían `set` del store en pleno render: aviso «Cannot update a component while rendering»). La decodificación del JWT de `peekCacheScope` se memoiza por el texto del token (una entrada). La documentación de `setCacheScopeProvider` aclara que el proveedor debe cambiar con cada usuario y organización.

  starter-core (seguridad): el almacén `metadata-cache` (persistido) y su prefetch de la barra lateral guardaban permisos sin dueño, que la siguiente cuenta del navegador veía. Ahora lleva el campo `scope` (`org:user:lang`, reutilizando `cacheScope`/`peekCacheScope`/`onCacheScopeChange` de runtime-react, que ya es dependencia), lee solo dentro del alcance vigente, escribe con el alcance capturado al pedir (`setMetadata`/`setModalMetadata` aceptan `{ scope }` y descartan la respuesta si la identidad cambió), `prefetchAll` no pide sin identidad ni guarda una respuesta de otra cuenta, y se vacía (memoria y almacenamiento persistido) al cambiar de alcance. Nueva `clearMetadataCache()` para el logout. La versión del persist sube a 4 y la migración descarta lo anterior.

## 53.8.0

### Minor Changes

- bb03d31: New `@asteby/metacore-charts` package (the `ui.charts` page share): shared chart palette and value formatting, a dependency-free SVG `Sparkline`, and lazy `BarChart`/`LineChart`/`AreaChart`/`PieChart`/`DonutChart` (recharts loads on demand; eager bodies at `@asteby/metacore-charts/recharts`). `@asteby/metacore-runtime-react` now builds its dashboard chart widgets on it, keeps re-exporting everything it exposed before (`BarWidget`…, `formatWidgetValue`, `paletteColor`, …) and also re-exports `Sparkline`.
- e529899: Nueva lista ordenable de proveedores con estado (`ProviderSortableList`: insignias Listo / Sin credenciales / Sandbox / Con fallas / No atiende / Desactivado, arrastre con puntero y teclado, interruptor «Hereda de la organización», interruptor de activación y acciones por elemento) y el modelo puro de resolución de capacidades por mercado (`resolveCapability`, `groupByDomain`, `bundleSelections`, `changeImpact`, `providerStatus`…) portado desde ops, para que la pantalla Mercados y otras apps host lo reutilicen. Genérico, sin nociones de pagos y sin dependencias nuevas. `CapabilityProvider` del modelo se exporta como `CapabilityProviderBinding` para no chocar con `capability-gate`.

  Notas de contrato:
  - `ProviderStatus` incluye ya `unhealthy` y `disabled` (alineado con ready / not_configured / unhealthy / disabled del diseño de mercados del kernel; `missing_credentials` equivale a `not_configured`). `providerStatus` marca `unavailable` a un proveedor no instalado y acepta `{ enabled, healthy }`.
  - `resolveCapability` refleja `capability.Select` v1 (regla de hoy). Select v2 (prioridad y estado por mercado) sigue pendiente del release F2 del kernel; el orden que emite la lista no lo consume este modelo.
  - `onReorder` emite solo los elegibles: un host que guarda la lista completa debe conservar sus entradas no elegibles.
  - Las etiquetas por omisión pasan por i18n (`capability_providers.*`, con el español como `defaultValue`); `labels` sigue siendo el override.

- c9910c4: Seguridad: las cachés del cliente (almacén de metadata persistido y cachés del lote `/q`) ahora se llavean por el alcance `org:user:lang` (`cacheScope()`); si falta la organización, el usuario o el idioma no se sirve ni se guarda nada. Al cambiar de alcance (logout, otra organización, otro usuario u otro idioma) se vacían las cachés en memoria y la persistida. Nuevas funciones para el host en logout: `clearQueryBatchCaches()` y `clearMetadataCache()`; además `syncCacheScope()` y `setCacheScopeLanguageProvider()` (el idioma sale de `i18nextLng` o `<html lang>`). El almacén `metacore-metadata-cache` sube a v6 y descarta lo anterior. El lote tolera un `status` por parte (403 prohibido, 424 rechaza, 5xx/413 un reintento por GET directo); sin `status` conserva la heurística por mensaje.

  Revisión de seguridad: una respuesta del lote (filas o `not_modified`) que llega después de cambiar la identidad se rechaza antes de tocar cualquier caché. La identidad `auth_user` se contrasta con los claims del JWT guardado en `auth_token` (sin verificar la firma; si no coinciden el alcance es desconocido y no se cachea; un token que no es JWT conserva el comportamiento anterior) y el host puede alimentar el alcance con `setCacheScopeProvider(() => ({ org, user, lang }))`, que tiene precedencia. `setMetadata`/`setModalMetadata` aceptan `{ scope }` (el alcance capturado al pedir) y descartan la respuesta si la identidad cambió en el camino. El caché de opciones se llavea por `org:user:lang|sucursal`, se vacía al cambiar de alcance y no se usa sin identidad; un lote descartado por cambio de alcance cae al GET en vez de mostrar error. Las filas de primera página de `DynamicTable` en `sessionStorage` incluyen el alcance en la clave, se borran al cambiar de alcance y no se guardan sin alcance.

### Patch Changes

- Updated dependencies [bb03d31]
  - @asteby/metacore-charts@0.1.0

## 53.7.0

### Minor Changes

- b0fa35b: AddonConfigSurface: los campos de credencial ya guardados abren bloqueados (lápiz para editar, ojo para ver; el ojo de un secreto solo con `canRevealSecrets`, vía `GET /integrations/:provider/values/:key/reveal`) y el navegador ya no los rellena (solo lectura hasta enfocar, `name` estable, `autocomplete` por tipo). Al cambiar el selector de entorno (`environment`/`mode`/`env`) los campos por entorno se intercambian por los guardados para ese entorno (`GET …/values?environment=`) en vez de pedirlos de nuevo.

## 53.6.0

### Minor Changes

- bfed0e3: Asistente de conexión generativo en `AddonConfigSurface`: renderiza los bloques que el manifiesto declara por paso (`connectors[].form_layout.sections[].blocks`, kernel): `webhook_url` (URL del webhook de la organización que calcula el host, de solo lectura con Copiar y enlaces al panel del proveedor), `instructions` (texto expandible + enlaces https) y `action` (verificación que corre el host en `POST /integrations/:provider/blocks/:key/run`, con resultado estructurado `{ok,status,message,details[]}` en una región `aria-live`, reintento y estado por paso en el stepper). «Probar conexión» y «Sincronizar ahora» pasan del pie al cuerpo del paso como acciones con resultado visible; si hay credenciales sin guardar, se guardan antes de probar. Pie fijo con un solo primario (Siguiente/Guardar) a lo ancho en móvil y Atrás + Cancelar compartiendo fila; botones del stepper de 44px, título del paso que no se corta y recibe el foco, ayudas largas con «Ver más»; «Siguiente» valida los obligatorios del paso. Conectores OAuth muestran su estado y `onConnectOAuth`; un addon sin nada que configurar muestra un estado vacío con «Cerrar». Exporta `ConnectorBlocks`, `ActionBlock`, `WebhookUrlBlock`, `InstructionsBlock`, `HelpText`, `CopyValue` y el modelo puro (`normalizeBlockResult`, `buildWizardSteps`, `stepStatus`, `safeHttpsUrl`). Sin bloques, un manifiesto se comporta como antes (salvo que «Probar conexión» ya no es un toast sino un resultado en línea).

## 53.5.0

### Minor Changes

- a3f0a02: Componentes de UI declarativa de setup y salud de addons: `SetupFlow` (flujo reanudable de `contributions.setup` con pasos check/form/action/records/custom, estados por paso, `depends_on`, omitir opcionales, polling con backoff y `retry_after_s`, diagnósticos con botón de fix y autoguardado visible), `RecordsTable`, `HealthCard` y `StepStatusBadge`, con textos es/en. Además `AddonConfigSurface`, el diálogo unificado de configuración de addons movido desde ops (secretos write-only, probar conexión, dynamic_select, aviso de llave pegada en el campo equivocado, ajustes con `visible_when` y `write_only`). Nuevo subpath `@asteby/metacore-runtime-react/setup`.

## 53.4.1

### Patch Changes

- e27588d: Columnas de imagen (`display: "image_stack"` y `type: image`): si el host reescribe el `src` de la `<img>` al fallar (respaldo miniatura -> derivado principal de ops), el SDK ya no marca la imagen como rota ni cae a iniciales; solo lo hace cuando el fallo no tiene respaldo. En `image_stack` la URL ahora pasa por `resolveImageSrc` igual que `type: image` (`/storage/...` y http(s) intactos, `base_path` respetado).

## 53.4.0

### Minor Changes

- 875442f: Columnas declarativas: `display: "relative_date"` pinta «hace X» (date-fns, locale del usuario) con tooltip de la fecha absoluta en la zona de la organización y, si se declaran `display_config.fresh_within` / `stale_after` (`30s|15m|6h|7d`), un punto de tono verde / ámbar / rojo según la frescura; se refresca cada 60 s sin refetch. El avatar (`display: "avatar"`) acepta `image_field` (logo por fila), `color_field` (color de marca de la fila para el respaldo de iniciales, con tinta de contraste AA), `subtitle_field` y `shape` (`rounded` por omisión | `circle`). Sin esa configuración el comportamiento previo no cambia.

## 53.3.0

### Minor Changes

- 06df047: feat(license): estados de licencia claros y consistentes en `<LicenseGate>`, banner e insignia. Una sola derivación (`deriveLicenseView`) para vigente, por vencer, en gracia, vencida en solo lectura con exportación (`on_expiry: 'read_only'`), desactivada (`revoked`), hub caído (solo dueño), sin licencia y clonada (`notices: ['clone_suspected']`, solo dueño). Textos exactos en es/en (`LICENSE_MESSAGES`, `registerLicenseMessages`) con el contacto del vendedor cuando la licencia lo trae (`seller`), sin repetir instrucciones. El modal tiene encabezado y pie fijos y solo el cuerpo se desplaza. Compatible hacia atrás: sin los campos nuevos (`on_expiry`, `seller`, `notices`) el comportamiento y los textos de los estados existentes no cambian; `onExport`, `isOwner` y `acceptsActivationLink` son opcionales; `isOwner` es `false` por defecto, así que un host que no informa el rol nunca muestra a otros usuarios los avisos de hub caído y clonado.

## 53.2.0

### Minor Changes

- 5fcb647: Coherencia de cachés en el cliente. El backend mueve una época de caché cada vez que cambia algo de lo que se deriva la UI (addon instalado, actualizado, habilitado, deshabilitado o desinstalado; reinicio) y la anuncia en `X-Cache-Epoch` y en el mensaje WebSocket `CACHE_EPOCH_CHANGED`.

  - `sdk`: `cache-epoch` (`observeCacheEpoch`, `onCacheEpochChange`, `wireCacheEpochPush`, `attachCacheEpoch`, `isStaleStateError`, `withStaleRetry`); `MarketplaceClient` reporta la época, revalida los GET (`cache: "no-cache"`) y reintenta una vez ante un plan desfasado (SQLSTATE 0A000/26000); `MetacoreProvider` revalida manifests y navegación al cambiar la época; hook `useCacheEpochPush`.
  - `runtime-react`: `ApiProvider` reporta la época de cada respuesta y reintenta una vez ante estado desfasado; `useCacheEpochSync` vacía metadatos, lote de lecturas (incluidos metadatos/i18n) y opciones y marca react-query; `invalidateAddonQueries`.
  - `marketplace`: el fetcher reporta la época y reintenta una vez; instalar/actualizar/desinstalar invalidan todo lo del addon (`invalidateAddon`), no solo el slice `marketplace`.
  - `i18n`: `invalidateAddonI18n`; los bundles de addon se vuelven a pedir cuando cambia la época.

- 4c1e9ff: Origen de avisos y etiquetas de enum siempre traducidos. notifications: el chip/eyebrow usa el nombre registrado por el host (`registerModuleLabel`/`registerModuleLabels`), luego `metadata.addon_name` del servidor y, si falta, la clave humanizada («Channel Orders»), nunca la clave cruda. runtime-react: la columna de etapa (`stage_field`) sin `options` pinta la etiqueta traducida de `stages[]` («Listo», no «Ready») y una opción con `labelKey` sin resolver se traduce en el cliente.

## 53.1.0

### Minor Changes

- fa551df: HostApi: `responseType: "blob"` request option. Federated pages can fetch PDFs and other binary documents (print tickets, download exports) through `useHostApi()` and get a `Blob` back, without reading tokens from `localStorage`. Error bodies of failed blob requests are decoded so `HostApiError.code`/`message` still work. Default (`"json"`) behavior is unchanged.

## 53.0.0

### Minor Changes

- df0c760: Páginas federadas y vistas declarativas.

  - `AddonPageLoader` monta una entrada de `frontend.pages[]`: baja su `expose` por Module Federation, verifica `frontend.integrity` (SRI) antes de importar, aplica un timeout (10 s) y aísla la página en un contenedor con `contain: layout paint`. `AddonLoader` gana `integrity` y `onRenderError`, y envuelve sus `children` en `FederatedErrorBoundary`. `loadFederatedModule` queda exportado para hosts.
  - Hooks para el remote, servidos por `<AddonPageHost>`: `useHostContext`, `useHostApi`, `useAddonNavigate` (relativo a la base, sin `window.location`), `useAddonLocation`, `useAddonSearchParams`, `useBreadcrumbs` y `usePageChrome` (título, acciones del header y modo foco). El host lee el chrome con `createPageChromeStore`/`usePageChromeState`.
  - `createHostApi(client)`: el `HostApi` que el host entrega al remote. Devuelve solo cuerpos y errores `HostApiError` sin `config` ni cabeceras: el token nunca llega al remote.
  - `FederatedErrorBoundary`: error contenido con "Reintentar", `onError` para incidentes y `resetKeys`.
  - Vistas declarativas por tipo, cada una en su chunk perezoso: `DeclarativeView` (chart con los widgets del tablero, timeline, calendar, split con `DynamicTable` + paneles, y map como contrato + lista accesible hasta que un paquete de mapas registre el renderer real) y `DetailPanels` (map, timeline por relación o capacidad, chart, relation, stats; `custom` lo registra el host). Registro: `registerViewRenderer`, `registerPanelRenderer`, `preloadViewRenderer`. `DynamicView` enruta a ellas cuando la metadata trae el bloque `view` (`resolveViewKind`); sin él sigue la tabla. `TableMetadata` gana `view` y `detail`.
  - Subpaths nuevos: `./testing` (`renderWithHost`, `createMockHostApi`) y `./views/map` (helpers puros del contrato de mapas para `@asteby/metacore-maps`). El test de grafo estático exige que ningún renderer ni el helper de pruebas entren al índice.

### Patch Changes

- Updated dependencies [df0c760]
  - @asteby/metacore-sdk@3.15.0

## 52.1.0

### Minor Changes

- ecaa56c: recharts sale del grafo estático del índice de `runtime-react`. Los widgets `BarWidget`, `LineWidget`, `AreaWidget`, `PieWidget` y `DonutWidget` del índice (y `WidgetRenderer`/`DashboardGrid`) ahora son fachadas con `React.lazy` que descargan recharts solo cuando un tablero pinta una gráfica; antes el share de runtime-react lo arrastraba al primer pintado del shell. Los componentes con recharts viven en el nuevo subpath `@asteby/metacore-runtime-react/charts`, y `preloadWidgetCharts()` calienta el chunk. Los nombres exportados no cambian.

  Una sola versión de recharts en el ecosistema: `runtime-react` pasa de `^2.15.0` a `^3.8.1` (la que ya usan OPS y `agent-workspace`), y el peer de `agent-workspace` sube a `>=3`. Un test de grafo estático (`index-static-graph`) falla si recharts, maplibre-gl u otras librerías pesadas vuelven a entrar al índice.

## 52.0.0

### Minor Changes

- 420ff5b: Procedencia de registros: `ProvenanceBadge`, `AuthorshipCell`, `ProvenanceActorChip` y `NotificationProvenanceAvatar` muestran persona sola, agente solo (nombre/avatar de `OrgRuntimeProvider agentActor`), sistema/integración con su origen y «persona con agente» con avatar superpuesto y tooltip accesible (quién autorizó, qué propuso el agente y cuándo). La columna created_by de las tablas dinámicas, el detalle del registro, `AuditInfo`, `RecordHistory` y `ActivityTimeline` los usan por defecto cuando la fila trae `created_by.provenance` (kernel `provenance`). Nuevos `agentActor` y `provenanceOrigin` en `OrgRuntimeProvider`; claves i18n `provenance.*` en es/en.
- 47d97d9: Textos en español neutro (es-MX) en lugar de voseo: «Elige una fecha» en `DynamicDateField`, «Apunta al código de barras», «Usa un lector físico o escribe el código a mano» y «toca la linterna» en el escáner, y «Arrastra, renombra y agrupa» / «Crea una sección o recarga el menú actual» en el gestor del menú lateral.

### Patch Changes

- Updated dependencies [944dd83]
  - @asteby/metacore-ui@2.28.0

## 51.0.0

### Minor Changes

- bdc8a60: OrgRuntimeProvider: nuevas props opcionales `numberLocales` (p. ej. `{ es: 'es-MX' }`, formatea números y dinero de celdas, totales del pie, kanban y diálogo de registro con el locale de la org) y `systemActor` (`{ name, avatarUrl }` para el actor de sistema en celdas `creator`/`created_by.*`, AuditInfo, ActivityTimeline, RecordHistory y el diálogo). Nuevos `useNumberLocale`, `resolveNumberLocale`, `useSystemActor` e `isSystemActorColumn`. Sin las props no cambia nada. Corrige que un idioma `en-US` fechara en español en las columnas dinámicas.
- bdc8a60: `WidgetError` acepta `onRetry` y `retryLabel` para reintentar un widget fallido; ahora anuncia el error con `role="alert"`.

### Patch Changes

- Updated dependencies [019192d]
- Updated dependencies [bdc8a60]
  - @asteby/metacore-ui@2.27.0

## 50.2.0

### Minor Changes

- b285f48: RowActionsMenu: nueva prop `groupSecondary` (por defecto `true`, sin cambios). Con `false` todas las acciones de la fila salen en el primer nivel del menú, sin el submenú «Más…».

## 50.1.0

### Minor Changes

- 3ee45fd: `@module-federation/vite` (starter-config) y `@module-federation/runtime` (runtime-react) pasan de `dependencies` a `peerDependencies` opcionales. Las apps sin microfrontends ya no los instalan; `runtime-react` carga `@module-federation/runtime` de forma diferida sólo al cargar un addon federado. Migración para apps con federación: agregar explícitamente `@module-federation/vite` (devDependency) y `@module-federation/runtime` (dependency) a su `package.json`. La API no cambia.

## 50.0.0

### Minor Changes

- b1954cd: DynamicRecordDialog: tres mejoras opcionales y retrocompatibles (sin las opciones nuevas el comportamiento es idéntico).

  - `ModalMetadata.editPayload?: 'all' | 'declared'` (alias `edit_payload`). En `mode='edit'`, `'declared'` envía en el PUT solo las claves de los campos declarados en la metadata del modal (un campo declarado vacío va como `''`, para poder borrar valores; los ocultos por `visible_when` siguen fuera). El id solo viaja en la URL / como primer argumento de `onUpdate`. Default `'all'` = hoy. Nota: el formulario ya se siembra solo con los campos declarados, así que `'declared'` además excluye claves añadidas por `onApply` y garantiza el `''`; para NO enviar un campo de estado (p. ej. `approved`) el host debe no declararlo en el modal.
  - `FieldDef.maxSize` (bytes) y `FieldDef.accept` (MIME/extensiones) en campos `file` e `image`: un archivo que no cumple NO se sube a `/upload`; se muestra un error en el campo (`role="alert"`) y, en `image`, también toast. Ambos campos aceptan arrastrar y soltar sobre su zona (el botón/selector sigue operable por teclado). `UploadField` ahora también valida el tipo contra `accept` (antes solo el tamaño). Nuevas claves i18n `common.upload.invalid_type`. Exporta `fileMatchesAccept` y `validateUploadFile`.
  - `FieldDef.deriveFrom?: { field, transform: 'slug' }` (alias `derive_from`): mientras el usuario no edite el campo destino, se pre-rellena con el slug del origen (minúsculas, sin acentos, guiones); al editarlo a mano deja de derivarse (vaciarlo reactiva la derivación). Exporta `slugify`.

  Nota: `maxSize` y `accept` son validación de comodidad en el cliente (se saltan fácilmente); el backend debe seguir validando tipo y tamaño. En `mode='edit'`, `deriveFrom` no pisa un destino ya guardado (solo deriva si estaba vacío).

  NO cubierto: subir el archivo multipart directo al endpoint del modelo (como hace hoy el modal de categorías de TV de doctores.lat) — el contrato HTTP sigue siendo `POST /upload` + URL en el JSON; cambiarlo es una decisión de contrato del host.

- 95b55c2: DynamicRecordDialog / IconPickerField: `iconOnly` (también `icon_only`) por campo oculta la pestaña "Imagen" del selector de ícono y conserva un valor URL previo como valor actual con opción "Quitar"; y ModalMetadata acepta `createDescription`, `editDescription`, `viewDescription`, `createSubmitLabel`, `editSubmitLabel` (y snake_case) para sustituir la descripción y etiquetas de botón genéricas. Todo opcional: sin ellos el diálogo es idéntico.
- 479a351: `DynamicTable` y `DynamicKanban` aceptan `isRowActionVisible?: RowActionPredicate` (`(action, row) => boolean`, tipo exportado): un predicado del consumidor que oculta acciones por fila. Se evalúa con AND junto a `requiresState` y `condition` de la metadata (solo puede ocultar más), si lanza la acción se oculta (fail-closed, `console.error`) y sin predicado el comportamiento no cambia. `GetDynamicColumns` recibe un 8º parámetro opcional `rowActionPredicate`; los factories custom pueden ignorarlo. Memoiza el predicado para no reconstruir las columnas.

### Patch Changes

- Updated dependencies [b616c74]
- Updated dependencies [a8b3bce]
  - @asteby/metacore-ui@2.25.0

## 49.13.0

### Minor Changes

- 2982fea: DynamicTable: el borrado masivo ahora muestra el motivo de cada rechazo del servidor. El toast de error conserva el conteo y añade como `description` hasta 3 motivos distintos agrupados con su cuenta ("• motivo (×2)", truncados a 200 caracteres, más "y N más"), como string con saltos de línea entregado en `description`; cómo se muestran esos saltos depende del toast del host. Los mensajes técnicos genéricos de axios ("Request failed with status code 500", "Network Error", "timeout of Nms exceeded") no cuentan como motivo. Si no hay motivo, el toast queda igual que antes. Nueva prop opcional `onBulkDeleteResult({ succeeded, failed })` llamada una vez al terminar (si lanza, se registra con `console.error` y la tabla se refresca igual), con `message` y `status` por fila fallida. Clave i18n nueva `dynamic.bulk_delete_error_more`.

## 49.12.0

### Minor Changes

- 3136af6: Resolutor universal de íconos: `parseIconSpec` (Lucide en 4 formas, clases FontAwesome 5/6 vía tabla de alias propia, otras fuentes/Iconify, emoji, imágenes seguras), `registerIconResolver` para que el host enchufe FontAwesome/Iconify/sprites, componente `Icon` y columna `type: 'icon'` en tabla y detalle. `DynamicIcon` conserva su firma y ahora interpreta también esos formatos; los nombres Lucide resuelven igual que antes.

## 49.11.0

### Minor Changes

- 85042b0: `DynamicTable` ahora respeta `ColumnDefinition.filterField` (y `filter_field`) en el filtro de cabecera: una columna de display de relación (p. ej. `institution_type.name`) filtra por su campo persistido (`institution_type_id`) y adopta las opciones de ese campo cuando las tiene. Aditivo: sin `filterField`, o igual a la key, el comportamiento no cambia.

  Cambio de contrato a notar: en hosts cuya metadata declare `filterField`, el parámetro `f_*` enviado al backend pasa de la key de la columna a la FK (`f_institution_type_id`), que es lo buscado. Los hosts que lo parcheaban localmente (p. ej. `applyMetadataFilterFields`) pueden borrar el parche.

  Matiz: si la columna con `filterField` no tiene una config propia de opciones para ese campo, conserva sus opciones de display, que pueden ser nombres y no IDs (posible discrepancia valor/FK frente al `f_*` enviado). En ese caso la selección se lee de la clave del `filterField` en los filtros dinámicos, no de la del display. El `f_*` enviado siempre pasa a ser la FK.

- 2d51625: Registro de widgets de campo: `registerFieldWidget(name, component)` (devuelve disposer), `getFieldWidget`, `listFieldWidgets`, `clearFieldWidgets`, el hook `useFieldWidgetRegistryVersion` y los tipos `FieldWidgetProps` (`field`, `value`, `onChange`, `disabled`, `error`, `record`) y `FieldWidgetComponent`. `DynamicForm` y `DynamicRecordDialog` consultan el registro con el `widget` servido por el kernel (`FieldDef.Widget`) antes del render por `type`, de modo que un host enchufa mapas, horarios u otros editores propios. Un nombre sin registrar deja el comportamiento actual intacto.

  Atención: un widget registrado tiene prioridad sobre los widgets built-in del SDK con el mismo nombre (`upload`, `icon`, `dynamic_select`); registrar uno con ese nombre reemplaza el render del SDK para esos campos.

  `FieldWidgetProps.record` son los valores vivos del form en `DynamicForm` (también en modo crear) y el registro cargado/en edición en el diálogo.

- 28c5db8: DynamicRecordDialog: el renderer cubre los tipos `password` (nunca se prellena ni se muestra; vacío = no se envía), `phone`/`tel`, `checkbox`, `time`, `hidden` (no se renderiza, sí va en el payload con su default), `multiselect` (ref/searchEndpoint o `options` estáticas vía `staticOptions` en DynamicMultiSelectField) y `file` (UploadField). Los tipos existentes no cambian.

  Al editar, un `password` vacío ya no entra al gate de `required` (vacío = no cambiar), tanto al guardar como en "Siguiente" del wizard; al crear sigue siendo obligatorio. Comportamiento fijado con test: un campo `hidden` con `visible_when` siempre se omite del payload (no se evalúa el predicado), y un `hidden` sin `visible_when` viaja con su default. Deuda conocida: hay dos resolvers de campos (`EditField` del diálogo y `resolveWidget` de dynamic-form).

## 49.10.0

### Minor Changes

- 239ae9a: Filtro UX de acciones por rol: `allowedRoles` (también `allowed_roles`) en `ActionDefinition`, y `PermissionsProvider` acepta `roles`, `superRoles` y `rolesLoading`. `gateTableMetadata`/`resolveRowActions` (tabla y kanban) ocultan una acción con `allowedRoles` no vacío si el usuario no comparte ningún rol, salvo bypass por `superRoles` o `isAdmin`. Nuevos exports: `useRoleGate`, `isActionAllowedForRoles`, `RoleGate`.

  Decisión de seguridad/compat: el filtro es opt-in. Sin provider, o con provider sin `roles` (`undefined`), o con `rolesLoading`, no se oculta nada (comportamiento actual, sin parpadeo durante la hidratación). Con `roles` resuelto (incluso `[]`) es fail-closed. `superRoles` por defecto es `[]` (sin bypass; el host pasa p. ej. `['admin','super_admin']`). Solo UX: el backend sigue siendo la autoridad.

  Alcance: solo filtra las acciones de la tabla, del menú de fila y del kanban (`gateTableMetadata` / `resolveRowActions`); `ModelActionToolbar` y `DynamicCRUDPage` no usan este filtro todavía. `roles` y `superRoles` deben pasarse con referencia estable (`useMemo` o el valor del store).

- 239ae9a: `DynamicTable`: nueva prop `defaultSort` (`{ id, desc? }`) que siembra el orden inicial sin pisar el `?sortBy=` de la URL ni impedir que el usuario lo cambie o limpie. `DynamicTableBulkContext` suma `actions` (acciones de metadata visibles según permisos) y `can(actionKey)` para filtrar los botones masivos del host por rol/capability. Aditivo: sin ellas el comportamiento no cambia.
- 239ae9a: Las columnas `type: 'image'` respetan `col.basePath` (o `styleConfig.base_path`) con el mismo contrato que `resolveAvatarSrc`: URL absoluta y ruta con `/` intactas; un filename suelto se resuelve como `apiBaseUrl + basePath + filename`. Sin `basePath` el comportamiento no cambia. Nuevo helper opcional `normalizeImagePath(raw, col)` en `DynamicColumnsHelpers` (se aplica antes de resolver) y export de `resolveImageSrc`.
- 239ae9a: `DynamicTable` y `DynamicKanban` aceptan `isRowActionVisible?: RowActionPredicate` (`(action, row) => boolean`, tipo exportado): un predicado del consumidor que oculta acciones por fila. Se evalúa con AND junto a `requiresState` y `condition` de la metadata (solo puede ocultar más), si lanza la acción se oculta (fail-closed, `console.error`) y sin predicado el comportamiento no cambia. `GetDynamicColumns` recibe un 8º parámetro opcional `rowActionPredicate`; los factories custom pueden ignorarlo. Memoiza el predicado para no reconstruir las columnas.

## 49.9.1

### Patch Changes

- 6956adf: DocumentEditor: el buscador del renglón vacío ocupa SOLO la celda «Descripción», como cualquier renglón; ya no invade Cant., Precio ni Desc. Se quita el tooltip nativo del navegador del buscador: la ayuda larga sigue en el estado sin coincidencias.

## 49.9.0

### Minor Changes

- be68177: Selectores con presentación declarativa (`option_display` del kernel): el
  `DynamicSelectField` pinta la fila que resolvió el servidor — avatar 32px,
  título a 2 líneas, subtítulo atenuado, badges y métricas a la derecha con
  `tabular-nums` (precio con la moneda de la org, existencia como chip con tono:
  «Agotado» en danger atenuando la fila pero seleccionable, poco stock en
  warning) — y el disparador muestra un resumen compacto; una opción `blocked`
  no se puede elegir. Sin display, la fila de siempre. Nuevos
  `OptionDisplayRow`, `OptionDisplayValue`, `getOptionDisplay`,
  `formatTrailingValue`; `ResolvedOption.display`; contexto del selector
  (`useOptionsResolver({ context })` / `DynamicSelectField optionsContext` →
  `?ctx.<key>=`, también en el token del batch). El buscador de renglones del
  `DocumentEditor` completa sus resultados con una sola consulta `?ids=` al
  catálogo (`withOptionDisplays`, con el almacén del encabezado como contexto),
  así la celda de producto muestra precio + existencia con su tono.

## 49.8.0

### Minor Changes

- 13e4aaf: DocumentEditor: crear y editar el producto desde la celda del renglón. «Crear producto «texto»» y «+» abren el alta del modelo de catálogo (metacore:create-record) prellenada con lo buscado y el producto nuevo llena ESE renglón con el mismo mapeo que al elegirlo; el lápiz (hover/foco, accesible por teclado) abre la edición (metacore:edit-record) y al guardar el renglón se actualiza salvo los campos que el usuario sobrescribió (dirty por campo contra la foto del catálogo), con aviso «Precio de catálogo cambió a $X — aplicar». Los renglones de un documento origen no cambian cantidad, tope ni precios. Tarjeta de la contraparte con etiquetas de la metadata (clave corta si la larga no resuelve) y valores de catálogo «G03 · Gastos en general», sin vacíos. Placeholder corto «Buscar producto…» con la ayuda como tooltip y en el estado vacío; el buscador del renglón vacío usa el ancho de las columnas que aún no llena; la unidad bajo el SKU sale con su etiqueta (nunca la clave cruda). RecordPicker: la lista se acota al alto disponible (no se sale del viewport al abrirse hacia arriba), `maxListWidth` y nombres a 2 líneas. FieldLabel y el modal genérico usan sentence case por defecto.

## 49.7.0

### Minor Changes

- 468bd2b: RecordPicker: al editar un registro con una relación ya guardada, `DynamicSelectField` y `DynamicMultiSelectField` resuelven la etiqueta del valor con UNA petición `GET /options/<ref>?field=id&ids=…` sin abrir el popover (antes mostraban el UUID crudo si no había semilla). Nuevo `useResolveOptionIds`: react-query por id (usa el `QueryClient` del host o uno propio), agrupa en una sola petición los ids pedidos por todos los pickers de la misma ref en pantalla (trozos de 100), no dispara con semilla ni con el valor ya cargado, y se invalida con `invalidateOptionsCache`. Mientras carga muestra «Cargando…»; un id que ya no existe se ve como «(registro eliminado)». Compatible con hosts sin `ids`: si la respuesta trae otros registros se filtra por id y, si no está, se muestra el valor como antes. Las lecturas con `ids` no pasan por el batch `/q`. El `DynamicSelectField` de solo lectura ya no carga la primera página para resolver su etiqueta. Requiere metacore-kernel con `?ids=` (y en ops, el handler de lookup que lo reenvía) para el modo completo.

## 49.6.0

### Minor Changes

- 046d56f: `RecordPicker`: un solo selector de registro para todo el runtime. Búsqueda asíncrona (`search` con debounce/cancelación o `items` del resolver de opciones), estados cargando/vacío/error, selección simple y múltiple, crear (el «+» unido al trigger y «Crear …» al pie prellenado con el texto buscado) y editar el seleccionado (lápiz), opciones enriquecidas por props (avatar/iniciales, subtítulo, precio/stock), variantes `field`/`cell` y trigger `button`/`input` (texto libre), lista siempre en portal collision-aware por encima de los diálogos y teclado completo (↑/↓/Home/End/Enter/Esc/Tab) con ARIA combobox/listbox. `DynamicSelectField`, `EntitySelect`, `CustomerPicker`, `ProductPicker`, `VehiclePicker`, `LineProductCell`, `RelateDocuments`, `DynamicMultiSelectField` y el campo `search` legado del modal genérico pasan a ser configuraciones finas del primitivo (mismos props y exports; los wrappers quedan deprecados en JSDoc). Nuevos exports: `RecordPicker`, `useRecordSearch`, `useLatestSearch`, `useRecordPickerDialog`, `requestRecordCreate`/`requestRecordEdit`, `recordLabel`, `withSearchPrefill`, `OptionLead`/`OptionThumb`, `useProductSearch`/`ProductHitRow`. Las opciones son `role="option"` clicables sin `<button>` anidado (los tests que buscaban ese botón deben hacer click en la opción). Customer/Vehicle pickers suman el lápiz de edición del elegido (gateado por `<model>.update`).

## 49.5.0

### Minor Changes

- 2fca21f: `ApiProvider` acepta `batch={false}` para no agrupar lecturas en `POST /q`: un host cuyo backend no implementa `/q` ya no paga un POST fallido por cada lectura. Además, con el batch activo, si `/q` responde 404/405 el cliente deja de intentarlo tras el primer fallo y la lectura se resuelve por el GET normal. El comportamiento por defecto no cambia para hosts que sí tienen `/q`.
- 2575411: DynamicTable: nueva primitiva de acciones masivas. `extraBulkActions` (nodo o función `({ selectedRows, selectedIds, clearSelection, refresh }) => nodo`) pinta las acciones del host en la barra flotante de selección, junto al "Eliminar" integrado; `hideBulkDelete` oculta ese "Eliminar". La selección ahora se indexa por `id` del registro (antes por posición en la página) y, con paginación clásica, se vacía al cambiar de página, tamaño, orden, búsqueda o filtros de columna, de modo que una acción masiva nunca actúa sobre filas que el usuario ya no ve.
- e030a86: DynamicTable: un fallo del endpoint de lista que no es 403 (500, red o `success: false`) ya no se ve como "No se encontraron resultados": muestra "No se pudieron cargar los datos" con un botón "Reintentar" que vuelve a pedir la lista (claves `dynamic.load_error_title`, `dynamic.load_error_hint`, `dynamic.retry`). Nueva prop opcional `emptyState` para mostrar contenido de primer uso cuando la lista carga bien, está vacía y no hay búsqueda ni filtros activos; nunca tapa un error ni un 403.

## 49.4.0

### Minor Changes

- e95a6a4: DocumentEditor con selects «pro»: el buscador de producto vive en la celda «Descripción» de cada renglón (con un renglón vacío siempre al final, Enter elige y pasa a «Cant.»), los resultados salen en un portal collision-aware que nunca recorta la tabla ni el modal, y los dynamic_select con `ref` traen crear/editar unidos al trigger (`RecordPickerAction`, compartido con `EntitySelect`; el lápiz despacha `metacore:edit-record`). Pulido visual del editor: cabecera agrupada en tres columnas, etiquetas en sentence case, «Cargar desde» segmentado con estado vacío, tabla densa con totales alineados a «Importe», panel de totales con estado vacío y atajo ⌘/Ctrl+Enter para guardar.

## 49.3.1

### Patch Changes

- 6e6d443: `DocumentFormDialog` reinicia tipo y paso al abrirse durante el render, no en un efecto: el primer frame ya es el DocumentEditor del tipo pedido. Antes, si el host lo dejaba montado mientras cambiaban sus formularios (misma ruta para otra vista) o el `initialType`, al abrir se pintaba un instante el wizard «Nuevo documento» o el editor del tipo anterior (QA Pitsline r6, Nota de crédito).

## 49.3.0

### Minor Changes

- 12b6d10: DocumentEditor «Cargar desde…»: al precargar solo lo pendiente de un renglón, el descuento en importe (`discount_mode: amount`) se prorratea a esa cantidad (cotización de 6 piezas con $1,200 de descuento y 4 pendientes → $800), en vez de arrastrar el importe completo y chocar con «El descuento no puede superar el importe». Un descuento en porcentaje no cambia. Avisos de carga en español más claro («con lo que falta · ya completos (omitidos)», «Documento de origen»).

### Patch Changes

- 0a64839: DocumentEditor: los selects con opciones condicionadas (`options[].when`) solo ofrecen las que aplican y ajustan solos un valor que dejó de aplicar.

  Con método de pago PPD, la forma de pago pasa sola a «99 · Por definir» (la única que aplica) y el alta de la factura lleva los dos valores; al volver a PUE regresa al default del campo. Vale igual si el cambio viene de la contraparte o de «Cargar desde…».

- 0a64839: DocumentEditor: «Cargar desde» venta, OT o cotización deja el cliente elegido y los selectores muestran nombre o folio, no el UUID.

  - La cabecera del origen (`sources[].header`, p. ej. `customer_id`, y `link_field`) se carga antes que los renglones, así que el cliente y su tarjeta llegan aunque los renglones del origen fallen.
  - Los selectores que el editor llena por código (cliente, documento origen, «Factura a abonar» de la NC) se siembran con la etiqueta que ya conoce: el objeto hermano `{value,label}` que sirve el host, el nombre de la contraparte cargada o el folio del origen. El selector «Cargar desde…» también muestra el folio.
  - La vista previa local muestra esas etiquetas, y un campo con `options` en objeto ya no rompe el resumen.

## 49.2.2

### Patch Changes

- 4915386: `options[].when` también valida, no solo filtra el formulario genérico. El validador del cliente (`validateValues`) marca como `invalid_option` una opción que su `when` descarta con el valor actual del campo hermano (forma de pago «99» con método PUE, o PPD con una forma distinta de «99»), igual que el kernel al guardar. Las celdas de renglón se evalúan contra su renglón y el encabezado. `renderField` —el render compartido del DocumentEditor, del diálogo de document_forms y de los modales de acción— solo ofrece las opciones que aplican y marca en el acto un valor ya elegido que dejó de aplicar. `applyOptionWhen` y `getDependsOn` pasan a `option-when.ts` (se siguen exportando desde `dynamic-form-schema`).

## 49.2.1

### Patch Changes

- c4a7056: «Nota de crédito» / crear-desde: navega con /m/$model + search (abre el editor con la factura, no solo la lista).
- c4a7056: DocumentEditor: «Cargar desde» venta, OT o cotización deja el cliente elegido y los selectores muestran nombre o folio, no el UUID.

  - La cabecera del origen (`sources[].header`, p. ej. `customer_id`, y `link_field`) se carga antes que los renglones, así que el cliente y su tarjeta llegan aunque los renglones del origen fallen.
  - Los selectores que el editor llena por código (cliente, documento origen, «Factura a abonar» de la NC) se siembran con la etiqueta que ya conoce: el objeto hermano `{value,label}` que sirve el host, el nombre de la contraparte cargada o el folio del origen. El selector «Cargar desde…» también muestra el folio.
  - La vista previa local muestra esas etiquetas, y un campo con `options` en objeto ya no rompe el resumen.

## 49.2.0

### Minor Changes

- 4fca0af: DocumentEditor a pantalla completa para documentos con renglones (factura, cotización, pedido, OC).

  - **Pantalla completa:** DocumentFormDialog abre el editor de un tipo `layout: "editor"` con renglones de venta o compra en un diálogo que ocupa la pantalla (máx. 1440 px). En pantallas anchas va a dos columnas: captura a la izquierda; totales, revisión y vista previa a la derecha. NC y cobro/REP siguen en el diálogo de 960 px.
  - **Divulgación progresiva:** lo obligatorio que el tipo declara queda a la vista aunque sea de extensión (`fiscal_data.metodo_pago`, `fiscal_data.forma_pago` de la factura); las extensiones que llegan del metadata siguen plegadas en «Opciones fiscales».
  - **Tarjeta de la contraparte:** sus filas usan las etiquetas del formulario del modelo de la contraparte (`/metadata/modal/<party.model>`): «RFC», «Régimen fiscal», «Uso CFDI» en vez de `tax_id` o `regimen_receptor`.
  - **«Cargar desde…»:** con varias fuentes, botones por tipo de origen (venta, OT, cotización) en lugar de un `<select>`. Un origen sin dato de impuesto (p. ej. una OT de taller) toma la tasa de la org, como un renglón nuevo.
  - **Vista previa local:** un tipo con renglones y sin acción `preview` del servidor ofrece una vista previa plegada del documento (encabezado, renglones y totales) sin crear borrador.
  - i18n es/en: `documentEditor.source_kind`, `documentEditor.preview`, `documentEditor.advanced`.

- 4fca0af: Retest Pitsline r5 (nota de crédito y acciones):

  - «Crear desde»: un renglón de origen sin descripción propia (InvoiceItem solo
    lleva el producto) se nombra con la etiqueta del producto que resuelve el
    host, y un renglón con producto ya no exige texto para guardar. El fallo de
    `source-lines` (404, 400/500 de un host sin la ruta) cae a la relación.
  - `ActionModalDispatcher` anuncia la mutación ahora y otra vez cuando el
    servidor asienta lo derivado (`emitRecordMutationSettled`,
    `RECORD_MUTATION_SETTLE_DELAYS`): la lista y la pestaña REP se refrescan
    tras timbrar o registrar un pago.
  - Un selector sembrado con el id de la propia fila muestra su folio
    («Factura a abonar: FAC-00015») y no el UUID.

## 49.1.0

### Minor Changes

- eee67cb: Los campos fecha de un formulario declarativo (document_forms, acciones y asistentes) pueden declarar `default: "$today"` (o `"today"`) y nacen con el día de hoy en la zona horaria de la organización (`OrgRuntimeProvider`), no en la del navegador ni en UTC.

  - `buildFieldDefaults` lee el `default` del manifest además del `defaultValue` del host. Antes los defaults escalares de los campos de document_forms se ignoraban.
  - Un `$token` desconocido nunca se siembra en un campo fecha: el campo queda vacío y no se manda un literal que el backend rechaza.
  - Nuevos exports: `todayInZone`, `isTodayToken`, `resolveFieldDefault`.

  Retest r4 de Pitsline: FAC-00014 se guardó con fecha 26/27 sep. `invoice_date` era obligatoria y no tenía default, y el calendario abre en el mes actual con los últimos días del mes anterior en la primera fila.

- 40cf304: `document_forms.types[].create_model`: un tipo puede delegar su alta a otro modelo (p. ej. `customers.Invoice`). «Crear» no pinta un formulario: llama a `onDelegateCreate({ model, type })` del host, que abre la página de ese modelo con su alta abierta.

  - `DocumentFormDialog` y `DynamicCRUDPage` aceptan `onDelegateCreate`. Sin él, los tipos delegados no se ofrecen: una vista acotada a uno de ellos sigue sin «Crear», como hasta ahora.
  - Nuevos exports: `delegatedCreate(forms)`, `withoutDelegatedTypes(forms)` y el tipo `DelegatedCreate`.

  Retest r4 de Pitsline: Documentos fiscales → Facturas se había quedado sin «Crear» porque FiscalDocument no tiene formulario de factura. La factura nace en customers y se timbra después.

## 49.0.0

### Minor Changes

- 4d97e6b: «Crear desde» con renglones y cantidad pendiente en el DocumentEditor. Una fuente (`document_forms.types[].sources[]`) que declara `line_link_field`, `remaining_qty_field` o `remaining_endpoint` precarga sus renglones desde lo que sirve el host (`<endpoint>/source-lines`, kernel ≥ v0.191): la cantidad sugerida y el tope son lo pendiente (cantidad − lo ya facturado/devuelto, calculado en el servidor), los renglones ya cubiertos se omiten con un aviso breve y cada renglón guarda `source_line_id`, que se envía en la columna `line_link_field` para que el servidor valide al guardar (su rechazo en español se muestra tal cual). Sin `source-lines` (404) cae a la relación como antes. Un tipo con `sources` usa el editor salvo `layout: "wizard"`; `DocumentFormDialog` abre el editor cuando recibe `initialSource`, y `DynamicCRUDPage` acepta `initialCreate` para abrir el alta con tipo y origen (p. ej. desde la URL). Las acciones de fila `type: "link"` con query (`?create=…&from_id={id}`) navegan con `search` (antes la query quedaba en el path y la ruta no casaba); los valores interpolados van codificados. `serializeLineItems(lines, { sourceLineField })`, `sourceLoadSummary` y `sourceTracksRemaining` exportados del modelo del editor; cada renglón serializado lleva además `subtotal` y `tax_amount` calculados (modelos de renglón sin tasa no pierden el IVA) y `linesFromSource` respeta `discount_mode: "amount"`. i18n es/en de los avisos de carga.
- f9616d1: Un solo registro para modales, slots y acciones, y acciones secundarias fuera de la vista principal:

  - `@asteby/metacore-sdk` es la única fuente de verdad: `registerModalComponent` (modales por slug, con addon dueño y `load` perezoso), `registerRecordAction` (acciones secundarias sobre registros con su proveedor `requires: { addon | capability }`) y `slotStore`. `Registry.scope(addon).registerModal/registerAction/registerSlot` escriben ahí (antes `registerModal` no tenía lector) y `unbind` lo retira todo. `adaptActionProps` entrega a un remote ambos contratos de props (ActionModalProps y recordId/payload/close).
  - `registerFederatedModal` queda como alias deprecado y compatible de `registerModalComponent`; `slotRegistry` y `<Slot>` de runtime-react leen el `slotStore` del SDK y no pintan contribuciones de addons no instalados.
  - Acciones primarias/secundarias: `priority` del manifest v3 (o convención por clave: print, share, email, mail, whatsapp, chat, download, pdf, xml, acuse). `RowActionsMenu` (menú «…» por defecto de DynamicTable) muestra una primaria destacada y agrupa las secundarias y las aportadas por addons en «Más…»; las acciones por capacidad sin proveedor activo no se ofrecen. `DocumentPage` manda las secundarias de su layout a `DocumentSecondaryBar` (pie) y `resolveActions` devuelve el nuevo grupo `footer`.
  - i18n: `datatable.more_actions`, `datatable.open_menu`, `datatable.secondary_actions` (es/en).

### Patch Changes

- b8a2ba3: Acciones abiertas desde una fila y buscador del host en documentos (retest Pitsline 2026-10-05)

  - Un campo de acción que apunta al MISMO modelo de la fila y que la fila no tiene como columna se precarga con el id de esa fila: «Registrar pago» desde una factura abre con la factura elegida (`invoice_id` → Invoice). Una columna propia vacía (`parent_id` sin padre) no se siembra.
  - `DocumentFormDialog` aplica el IVA de la org (`OrgRuntimeProvider` `taxRate`) a los productos del buscador del host (`searchProducts`) que no traen su tasa; antes sólo el buscador por defecto lo hacía y el renglón entraba sin IVA.

- Updated dependencies [f9616d1]
  - @asteby/metacore-sdk@3.14.0

## 48.0.0

### Minor Changes

- 7532829: Primitivos de negocio para hosts y addons federados:

  - `InstalledAddonsProvider` + `useAddonInstalled` / `useCapabilityProvided` / `useInstalledAddons`: una sola respuesta a «¿qué hay instalado?» (sin provider devuelven `undefined`, nunca «ausente»).
  - `allocatePayment` / `validateAllocation` (PaymentAllocator) y `computeAging` / `bucketFor` (AgingTable) como funciones puras.
  - Bandeja de aprobaciones: `approvalsClient`, `registerApprovalCategory`, `groupApprovals` y el tipo `ApprovalRequestDTO`.
  - Contribuciones federadas por documento: `registerDocumentContribution` (con disposer y carga perezosa), `resolveContributions` (pura) y el hook `useDocumentContributions`.
  - Modales federados: `registerFederatedModal` / `resolveFederatedModal`. `ActionModalDispatcher` pinta el modal registrado sin esperar al host y, si el addon del `modal` no está instalado, abre el formulario genérico de la acción de inmediato en lugar de esperar 20 s.
  - Tipos de documento (`registerDocumentKind`, `CORE_DOCUMENT_KINDS`) y contratos de PartyCard / TotalsPanel / PreviewPanel / ValidationChecklist.
  - Manifest `document_forms`: `lines.kind`, `lines.open_documents`, `sources`, `preview` y `submit_action` en los tipos.
  - Ayudantes de captura por modelo: `registerRecordPrefill` (también en `registry.scope(addon)`, se retira en el `unbind`) y `RecordPrefillBar`, que `DynamicRecordDialog` monta arriba del formulario; solo aplica claves que el formulario declara.

- 830349b: `DocumentEditor`: alta de documentos en una sola pantalla por secciones cuando el tipo de `document_forms` declara `layout: "editor"` (factura, nota de crédito, cobro/REP, cotización, OC). A la vista solo lo esencial (contraparte con su tarjeta, «Cargar desde…», renglones o reparto del pago, totales); los campos fiscales (`fiscal_data.*`, catálogos con default, contribuciones `header.fields`) van en «Opciones fiscales», plegada por defecto, y la vista previa también es opcional y plegada. Una sola acción primaria. Prefill desde el documento origen (`sources`, `initialSource`, `default_from_record` vía la nueva prop `record`) y validación inline. `lines.kind: "allocation"` reparte el cobro con `PaymentAllocator` (del más vencido o manual, con parcialidad) y guarda por `submit_action`. Nuevos exports: `DocumentEditor`, `PaymentAllocator`, `PartyCard`, `TotalsPanel`, `ValidationChecklist`, `PreviewPanel`, `CollapsibleSection`, `EditorSection` y las reglas puras de `document-editor-model`. Sin `layout: "editor"` el wizard sigue igual.
- 7d1bdf9: Alta guiada acotada a la vista filtrada: `scopeDocumentFormsToFilter(forms, filter)` y la prop `filter` de `DynamicCRUDPage`. Si el filtro fijo de la vista (el `filter` del nav) va sobre el `type_field` de `document_forms`, «Crear» abre ese tipo directo; si no hay formulario para ese tipo, no se ofrece. Antes «Documentos fiscales → Facturas → Crear» abría el formulario del REP.
- 9c34b09: Crear factura (DocumentFormDialog): el paso de renglones busca en el catálogo de productos aunque el host no pase `searchProducts`. Antes solo ofrecía «Renglón libre» y la factura se guardaba en $0. Al elegir un producto, el renglón entra con precio de venta, unidad, SKU, claves de extensión (`fiscal_data`), cantidad 1 y la tasa de impuesto del producto o, si no trae, la de la organización (`OrgRuntimeProvider taxRate`, nuevo). Nuevos: `createCatalogProductSearch`, props `productModel`/`defaultTaxRate` y `lines.discount_mode` en `document_forms`. Una cantidad vacía al leer renglones ya no queda en 0.

### Patch Changes

- 3c6e8eb: Corrige que al editar un registro (p. ej. un renglón dentro de una relación) un campo select con valor se borrara al guardar sin tocarlo. `DynamicForm` siembra los valores del registro de forma síncrona, ignora el `onValueChange('')` espurio del Select cuando ya hay valor y `''` no es opción válida, y en edición no manda selects vacíos que el usuario no tocó. `deriveRelationFormFields` ahora copia `readonly` de la columna, y el modal de alta/edición de renglón limita su alto al viewport con cuerpo con scroll y botones fijos abajo.
- 153dff8: El formulario de alta/edición (`DynamicRecordDialog`) ya no muestra claves de catálogo crudas como etiqueta de campo (p. ej. `FISCAL_MEXICO.EXT.CUSTOMER.RFC_RECEPTOR` en los campos que un addon agrega por extensión a Clientes o Productos). Si la etiqueta llega del servidor sin resolver, se traduce con el catálogo del cliente y, si tampoco está ahí, se muestra legible (`Codigo Postal`). Las etiquetas que ya llegan en texto humano no se tocan. Nuevo helper exportado `localizeFieldLabel`.
- db934ed: Kanban: los carriles de etapas ya no se pintan sobre otra columna. El host sirve un solo `group_by` por modelo, el del ÚLTIMO tablero de la navegación (en Taller, `service_bay_id`). Un tablero abierto sin `?group_by=` (por ejemplo, con el cambio de vista desde la lista) agrupaba las etapas por la bahía: todas las OT caían en «Sin etapa», los conteos de cada carril pedían `f_service_bay_id=diagnosis` (422) y al soltar una tarjeta se enviaba `service_bay_id = 'diagnosis'` (422 «no es un UUID válido»). `withGroupBy` ahora agrupa por el `stage_field` cuando no hay `?group_by=`. El tablero de la columna servida conserva la máquina de etapas solo si esa columna es la de etapas.
- 4ed3225: Renglones de formularios de acción: cuando la columna `total` es el precio unitario (`price`, `unit_price`…) y el renglón tiene cantidad pero ninguna columna de importe, la fila de total suma cantidad × precio − descuento de cada renglón y ya no los precios sueltos. En la OT de taller, cantidad 2 × 750 mostraba 750 en el total, aunque al guardar quedaba bien (1500). Si hay columna de importe (`subtotal`, `line_total`…), el comportamiento no cambia.
- f2e31cf: Las acciones por fila con `requiresState` se filtran contra el `stage_field` del modelo cuando hay máquina de etapas, igual que el kernel. Antes se comparaban con `status`, y por eso la OT de taller no mostraba «Procesar», «Esperar refacciones» ni «Cancelar» en la tabla ni en el kanban. Nuevo export `lifecycleStageField(metadata)`.
- Updated dependencies [7532829]
  - @asteby/metacore-sdk@3.13.0

## 47.1.0

### Minor Changes

- 1614e02: `TableMetadata.audit` (columnas de auditoría que sirve el kernel >= v0.188) y nuevo `<AuditInfo>`: «Creado por X · fecha», «Modificado por Y · fecha» y «Eliminado por Z · fecha», colapsado al pie del detalle/edición de `DynamicRecordDialog`. El nombre sale del host (`resolveActor`), del hermano expandido del registro (`created_by`) o, si no, un id corto; el actor de sistema se muestra como «Sistema».
- 0ee83dd: Filtro de opciones en selectores de relación: el campo (columna o campo de acción) acepta `option_filter` / `optionFilter` (una regla o lista con `field` y `equals` / `not_equals` / `in` / `not_in`) para ocultar opciones, p. ej. facturas con status `cancelada` en el selector de abonos (PIT-059). Se aplica en cliente sobre las columnas extra que devuelve `/options`, nunca oculta la selección actual y es retrocompatible (sin la propiedad no cambia nada). Nuevos exports: `getOptionFilter`, `applyOptionFilter`, `optionPassesRule`, tipos `OptionFilter` y `OptionFilterRule`; `useOptionsResolver` acepta `optionFilter` y `keepValue`.

### Patch Changes

- ad1e1b0: Kanban: el menú «…» de la tarjeta ya no tira la app con «`MenuItem` must be used within `Menu`». El `DropdownMenu` de la tarjeta se importa ahora desde la entrada raíz de `@asteby/metacore-ui`, la misma de `RowActionMenuItem`. Así no se mezclan dos contextos de Radix cuando el host comparte la raíz por Module Federation y empaqueta `/primitives` aparte. Se agrega un test que lo vigila.
- Updated dependencies [66d82f5]
  - @asteby/metacore-ui@2.24.1

## 47.0.0

### Minor Changes

- 4371f2c: Diálogos de acción: resultado de timbrado y errores del servidor.

  - #1024 (FAC-3 / PIT-051): nuevo `CfdiStampPanel` / `CfdiStampResultDialog` / `extractStampResult`. Cuando la acción responde con `fiscal_uuid`, `pdf_url` y/o `xml_url`, el diálogo muestra el UUID como texto y enlaces «Descargar PDF» / «Descargar XML» en lugar del JSON. Sin esas claves no se inventa un resultado fiscal.
  - #1023 (PIT-046): los diálogos de acción (genérico, wizard y confirmación) pintan un `FormErrorBanner` dentro del diálogo con el 422 (`errors` por campo) o el mensaje y causa de un 500, y permanecen abiertos.

- 4371f2c: FAC-12 (#1022): alta guiada por tipo de documento. Nuevo `DocumentFormDialog` y `resolveDocumentForms`: cuando el metadata de la tabla (o la prop `documentForms` de `DynamicCRUDPage`) trae `document_forms`, «Crear» muestra tarjetas de tipo (Factura / Nota de crédito / REP / Global / Traslado…) y, al elegir, los campos de ese tipo y un paso de renglones con `DocumentLinesGrid`; un solo tipo se salta el selector. Escribe el valor del tipo en `type_field`, serializa los renglones con `serializeLineItems`, muestra los 422 (banner + campos) dentro del diálogo y emite el evento de mutación para refrescar la lista. Sin manifest, el alta genérica no cambia. El SDK no embebe catálogos SAT: campos y valores los sirve el kernel o el addon. Nuevos tipos: `DocumentFormsManifest`, `DocumentFormType`, `DocumentFormLines`, `TableMetadata.document_forms`.
- 4371f2c: PIT-044: el menú lateral se filtra por los permisos efectivos del rol. `@asteby/metacore-ui` agrega `filterNavGroups`, `NavLinkItem.requires` y la prop `isItemVisible` de `AppSidebar`; `@asteby/metacore-runtime-react` agrega `useNavItemVisible`, `isNavItemAllowed`, `capabilityForNavItem` (una entrada `/m/<modelo>` exige `<modelo>.index`; las demás rutas no se bloquean) y `useNavigation` respeta `NavItem.requires`; el `AppSidebar` de starter-core lo aplica. Sin `PermissionsProvider` (o con `isAdmin`) no se oculta nada.
- 4371f2c: Las listas se refrescan tras crear, editar o borrar (#1020). `DynamicRecordDialog` y `ActionModalDispatcher` (componente federado, wizard, formulario genérico y confirmación) emiten el evento `metacore:record-mutated` con el modelo; `DynamicTable` y `DynamicKanban` vuelven a pedir los datos cuando el modelo coincide (sin distinguir mayúsculas). Nuevos exports: `emitRecordMutation`, `subscribeRecordMutations`, `useRecordMutationTick`.
- 4371f2c: Tres componentes de negocio compartidos:

  - `VehiclePicker` (#1025): selector controlado de vehículo con búsqueda por placa o VIN y alta rápida (`CreateRecordDialog`), mismo estilo que `CustomerPicker`; sin `PermissionsProvider` no bloquea la UI.
  - `RelateDocuments` (#1026): relaciona uno o más documentos origen con un tipo de relación (`related_document_id`, `relation_type`), muestra UUID/folio; los tipos llegan por prop (sin catálogos fiscales embebidos).
  - `PrintSendDialog` (#1027): imprimir (URL de PDF del host) o enviar por `onSend(canal, destino, documento)`; sin integración de mensajería.

### Patch Changes

- 4371f2c: Roles y permisos (#1021): «Permisos generales» deja de ser una columna de tarjetas junto al rol y pasa a ser un grupo sintético del combobox de módulos; al elegirlo se editan en la misma grilla de dos columnas que las acciones de un módulo, y el conteo de concedidos los incluye. Nuevo `generalPermissionsModule`.
- 4371f2c: Auditoría Ronda D: «Descargar Factura CFDI» no daba ninguna señal. `usePrintDocument` ahora muestra un toast de progreso, uno de éxito y, si falla, el motivo que responde el servidor (también cuando el cuerpo llega como Blob); la promesa sigue rechazando. `feedback: false` lo silencia y `PrintDocumentButton` deja el toast de error al llamador cuando pasa `onError`.
- Updated dependencies [4371f2c]
  - @asteby/metacore-ui@2.24.0

## 46.4.0

### Minor Changes

- e47bca8: Una sola acción primaria de alta por pantalla. `resolveListPrimaryAction` oculta el Crear genérico cuando hay `placement: create`, `replaces_create`, `create_mode: hidden|action`, `canCreate: false` o `ModelExtension.primaryActionKey`. Si dos acciones reclaman el alta, solo una lleva `data-primary`.

## 46.3.0

### Minor Changes

- 8754c3c: DocumentLinesGrid: editor de renglones en línea (el mismo componente que LineItemsEditor). Buscador en la fila, cantidad con stepper, precio de lista o costo de catálogo, descuento en porcentaje o importe y totales al centavo. `serializeLineItems` solo agrega `unit`, `catalog_price` y `discount_kind` cuando el renglón los trae.

## 46.2.3

### Patch Changes

- ab15b46: El campo de fecha de un diálogo de acción marca aria-invalid cuando el servidor rechaza ese campo.

## 46.2.2

### Patch Changes

- 97f77eb: Una relación muchos-a-muchos distingue «sin permiso» y un error de carga de una lista vacía, igual que la subtabla de uno-a-muchos.

## 46.2.1

### Patch Changes

- 712f605: fix(runtime-react): una columna con `display: date` que guarda un INSTANTE (timestamptz, p. ej. `invoice_date`) se pinta en la zona horaria de la organización y no en UTC (PIT-025). Con zona de la org, `formatDateCell` fijaba a UTC toda celda de día, así que una factura de la tarde del 29-sep en México (30-sep 00:41Z) aparecía como «30 de septiembre». Solo `YYYY-MM-DD` o medianoche UTC exacta (`isCalendarDayValue`) se siguen tratando como día de calendario.

## 46.2.0

### Minor Changes

- e61ec17: `InspectionChecklist` compartido (benchmark §7, TAL-4/TAL-5): plantilla de puntos con semáforo, profundidad de dibujo por llanta, fotos y video por punto (subida por el host vía `onUpload`), recomendación → renglón del presupuesto y encabezado de recepción (kilometraje, combustible, daños). Incluye la lógica pura (`treadStatus`, `summarizeInspection`, `validateInspection`, `serializeInspectionPoints`, `parseInspectionPoints`, `recommendationsToLines`) y la entrada en `BUSINESS_COMPONENTS`.

## 46.1.0

### Minor Changes

- 5fab173: `DocumentPage`: los contadores de los botones inteligentes y de las pestañas «records» usan el total del servidor (`meta.total`) en lugar del número de filas traídas. Una ficha de cliente con 312 ventas mostraba «50» (el tamaño de la página); ahora muestra 312. `useDocumentSources` devuelve `totals` y `DocumentContext` lo expone (opcional; sin `meta.total` el contador sigue siendo el largo de las filas). Sin cambios para los specs existentes.

## 46.0.0

### Minor Changes

- e0ad13c: Acciones con `supervisor_policy` (POS-2 / PER-2): `ActionMetadata.supervisorPolicy` (servido por el host) hace que los modales de acción (confirmación, formulario y wizard) pidan el PIN del supervisor con `useSupervisor().authorize()` antes de despachar y manden la autorización como `approval_id` (`withApproval`). Quien tiene `general.approve_<política>` no ve el diálogo. Los modales federados usan el mismo hook.

### Patch Changes

- Updated dependencies [e0ad13c]
  - @asteby/metacore-sdk@3.12.0

## 45.4.0

### Minor Changes

- 6c9c85f: DynamicKanban: tableros por referencia y tarjeta configurable desde el manifest.

  - `group_by` sobre una columna referencia (técnico, rampa, responsable...) sin `stages` ni `options` ahora arma un carril por registro referenciado (mismo endpoint de opciones que los selects del formulario), sin transiciones: arrastrar una tarjeta a otro carril la reasigna. Antes el tablero salía sin carriles.
  - Nueva prop `groupBy` (el `?group_by=` de la entrada de navegación): un modelo puede ofrecer varios tableros (por etapa, por técnico, por rampa) aunque el host proyecte un solo `group_by` por modelo. Agrupar por la columna de etapa (`stage_field`, nuevo campo opcional del metadata) conserva la máquina de etapas; por otra columna la descarta y deshabilita las personalizaciones por-org de etapa (carriles propios, overrides, orden, automatizaciones).
  - La tarjeta se diseña con el `display_config` de las columnas: `card_title: true` elige el título y `card: true` cada campo, en orden de columna; con eso la tarjeta muestra todos los campos marcados (sin el tope de 3). Sin marcas, el comportamiento anterior no cambia.
  - `display_config.overdue: true` (con `overdue_unless: { campo: [valores] }` opcional) pinta en rojo una fecha vencida en la tarjeta, p. ej. la hora prometida de una orden que aún no se entrega.
  - Nuevos helpers puros exportados: `isCardOverdue`, `refLaneSource`, `withRefLanes`, `withGroupBy`; `selectCardColumns` devuelve además `explicit`.

## 45.3.0

### Minor Changes

- ce3dd3b: Action modal: `PrefillSpec.fromField` — a line-items grid can be seeded from the document picked in a sibling ref field. A `create`-placed action (no record) such as «Recibir OC» now fills its rows as soon as the user selects the purchase order: `$prefillFromRecord` names a one_to_many relation of the referenced model, `map`/`remaining`/`lock` work as in row actions, and clearing the selection empties the grid. Exports `prefillFromFieldRequests` and `prefillFromFieldRelationRequest`.
- 6ffdaa9: Motivo obligatorio al eliminar/cancelar (PER-4). Un modelo que declara `reason_required` en su manifest responde 422 `errors.reason` a un DELETE o acción sin motivo; `useReasonPrompt().run({ request })` prueba la petición, y si el servidor lo exige pregunta una vez (`ReasonPromptDialog`) y reintenta con `reason`. Ya cableado en la eliminación de fila, la eliminación masiva (un motivo para el lote) y los modales de acción (confirmación y formulario). `ActivityEvent.reason` se pinta en `ActivityDiff` («Motivo: …»). `useAddonSettings`/`useUpdateAddonSettings` aceptan `branchId` para leer/escribir los ajustes por sucursal (`settings[].scope: branch`, POS-1); `addonSettingsKey`/`addonSettingsUrl` lo respetan.
- cfafe4e: `ReturnWizard` («Devolver mercancía», benchmark DEV-2): un solo asistente para POS, Pedido, Factura, RMA y OT. Renglones con tope vendido − devuelto, condición vendible/defectuoso → stock/merma/garantía, paso «Recibir» dentro del asistente cuando no hay almacén (PIT-021), reembolso con `RefundDestination` (nuevo destino `transfer`), estados de RMA con motivo obligatorio al rechazar/cancelar (`canTransitionRma`) y NC CFDI con relación 01/03 automática (`creditNoteRelation`). Helpers puros: `computeReturnTotals`, `validateReturnChoices`, `serializeReturn`, `returnSteps`.

### Patch Changes

- 0eb49fb: DynamicRelation: una sub-tabla cuya carga falla (403/500) ya no se muestra como «No hay registros relacionados»; muestra «Sin permiso…» o un aviso de error (strings opcionales `forbiddenState` / `errorState`). La columna `tags` con objetos usa su `label`/`name`/`key` en lugar de «[object Object]» (PIT-045, PIT-049).

## 45.2.0

### Minor Changes

- 19870d6: Patrón «página de documento» (benchmark Pitsline §5/§6/§7, FAC-1/FAC-5/FAC-6). Un `DocumentSpec` de datos puros declara, por modelo, badges de varias máquinas de estado independientes (`StatusMachine`, catálogo semántico neutral/info/success/caution/warning/critical con ícono y texto: el color nunca es la única señal), la distribución de acciones por estado (1 primaria + hasta 3 secundarias + «Más…» + zona destructiva separada, con bloqueo explicado `blockedWhen`), botones inteligentes con contador, pestañas (`fields` / `records` / `slot`) y fuentes relacionadas (con relación de dos saltos `via`). Componentes: `DocumentPage`, `DocumentHeader`, `ActionBar`, `SmartButtons`, `StatusBadge`, `DocumentTimeline`, `CancelWithReason` (cancelación guiada de 2 pasos con catálogo de motivos, documento sustituto y consecuencias). Registro por modelo con `registerDocumentPage` / `getDocumentPage`; `pruneUnavailableActions` quita las acciones que el backend no declara.

## 45.1.0

### Minor Changes

- 610500d: Aprobación de supervisor con PIN: `ApprovalPinDialog` (motivo + PIN, error inline), `ApprovalGateProvider` / `useApprovalGate` (`requestApproval({policy, label, context})`: quien tiene `general.approve_<policy>` pasa sin prompt; los demás piden PIN a `/approvals/pin-grant`) y `approvalCapability`. `toastServerError` ya no pinta como error una escritura parada con `approval_required`: avisa "Enviado a aprobación" y, con el gate montado, ofrece "Aprobar con PIN" (`/approvals/:id/approve-pin`). Cierra el pendiente de docs/APPROVALS.md (los dispatchers del SDK apilaban el toast de error).
- 2c4c75e: Componentes de negocio compartidos con contrato estable (benchmark Pitsline §7, §6.4-6.7) en `@asteby/metacore-runtime-react`.

  - Componentes: `CustomerPicker`, `ProductPicker` (medida de llanta, código de barras, SKU/clave de proveedor, variantes, existencia por almacén), `LineItemsEditor` (secciones/notas, política de sobreventa, `serializeLineItems` como única salida hacia el backend — corrige el guardado de renglones PIT-018), `PaymentCapture` (cobro mixto, cambio solo en efectivo, referencia y cuenta) y `RefundDestination` (efectivo, tarjeta, monedero, saldo a favor, NC CFDI).
  - Utilidades: formateador único `formatMoney` / `formatDate` / `formatDateTime` / `createFormatter` / `useFormatter` (es-MX, moneda y zona de la org, sin mezclar locale — PIT-023/025); `mapApiError` (409/422 → mensaje por campo + banner, PIT-002/003/013/021/029); `notify`, `SystemNoticeBanner`, `FormErrorBanner`, `ACTION_SAFE_TOASTER_PROPS` (avisos que no tapan acciones, PIT-005) y `EmptyState` accionable.
  - `BUSINESS_COMPONENTS`: catálogo legible por máquina (props, eventos, permisos, dónde se usa). Guía en `docs/business-components.md`.

## 45.0.0

### Minor Changes

- 42c0e43: Acciones que requieren un addon opcional (`requiresAddon`). Cuando el host marca una acción con `requires_addon` / `requiresAddon` (`{ key, name?, reason? }`), la acción sigue visible pero bloqueada en el menú de fila (tabla y kanban) y en `ModelActionToolbar`: candado + tooltip "Requiere «name»". Al hacer clic no abre el dispatcher, el modal federado ni llama al backend; abre un diálogo "Esta acción requiere «name»" con "Instalar" y "Cancelar". "Instalar" invoca el handler registrado con `setAddonInstallHandler(fn)` o, si no hay, navega con el router a `/marketplace/<key>`. Nuevas exportaciones: `resolveRequiresAddon`, `setAddonInstallHandler`, `getAddonInstallHandler`, `requiresAddonName`, `useRequiresAddonLabel`, `RequiresAddonLock`, `RequiresAddonDialog`, tipo `RequiresAddon`.

### Patch Changes

- Updated dependencies [42c0e43]
  - @asteby/metacore-sdk@3.11.0

## 44.0.0

### Minor Changes

- 35f19fd: Los modals federados de acciones abren siempre el componente del addon, nunca un confirmatorio genérico.

  - sdk: `subscribeActionComponents(listener)` en el registry de acciones; registrar o quitar un componente notifica a los suscriptores.
  - runtime-react: `ActionModalDispatcher` lee el registry de forma reactiva (`useSyncExternalStore`). Una acción con `modal` muestra "Cargando…" mientras el remote carga, pinta el componente en cuanto se registra y, si no llega en 20 s (`FEDERATED_ACTION_MODAL_TIMEOUT_MS`) muestra el error explícito y lo registra con `console.error`. Un slug sin prefijo `addon.nombre` también se pide al host y espera el timeout. `modal` se respeta venga del manifest del addon o de un override inyectado por el host.
  - runtime-react: `setFederatedActionLoader(fn)` / `FederatedActionLoader` para que el host cargue el remote; el dispatcher lo invoca con `{ model, actionKey, modal }` al abrir y cada 2 s mientras espera.
  - runtime-react: `useDynamicRowActions` y `ModelActionToolbar` pasan la definición completa de la acción (antes se perdía `modal`; en la barra, las acciones `placement: "create"` con `modal` abrían el confirmatorio y ejecutaban sin registro) y el menú de fila abre el dispatcher también para acciones que solo declaran `modal`.

### Patch Changes

- Updated dependencies [35f19fd]
  - @asteby/metacore-sdk@3.10.0

## 43.0.0

### Minor Changes

- afce99b: Kanban de pipelines a nivel pro.

  - **La tarjeta arrastrada queda bajo el cursor.** El `DragOverlay` de dnd-kit se pinta en `<body>` (`PortalDragOverlay`, exportado). Con el tema glass, el panel de la página tiene `backdrop-filter` y se volvía el bloque contenedor del overlay `fixed`, que aparecía desplazado a la derecha y abajo. Lo mismo para la barra de acciones masivas de las tablas, el modal de instalación del marketplace y el veil de licencia.
  - **Las columnas no permitidas se marcan al levantar la tarjeta y no aceptan el drop.** `isTransitionAllowed` sigue la misma regla que `StageMachine.Allows` del kernel: sin `transitions` en la metadata no hay restricción; una lista vacía no permite movimientos entre etapas; una tarjeta sin etapa (o con una ajena a la máquina) puede ir a cualquier etapa. Soltar en una columna no permitida devuelve la tarjeta a su lugar, sin petición ni toast.
  - **Movimiento optimista con rollback animado.** El movimiento corre sobre `useOptimisticMutation`; si el servidor lo rechaza, la tarjeta vuelve a su columna con `useFlipAnimation` (nueva opción `shouldAnimate`) y un toast con el motivo. El drop anima la tarjeta hasta su nuevo lugar.
  - **Totales por columna.** El encabezado muestra el conteo real del servidor y la suma de cada columna que declara `display_config.aggregate`, en la moneda de la org, y se recalculan en vivo mientras un movimiento está en curso.
  - **Tarjetas sin filas vacías.** Un campo sin valor (o con un uuid sin resolver) no se pinta como "Canal: —"; la tarjeta muestra los siguientes campos que sí tienen valor. La búsqueda por columna encuentra una relación por su nombre.
  - **Auto-scroll horizontal y teclado.** Cerca del borde el tablero se desplaza solo; con teclado, Espacio/Enter levanta la tarjeta, ←/→ cambian de columna y Escape cancela, con anuncios para lector de pantalla.
  - `DynamicKanban` y `DynamicTable` toman la moneda y la zona horaria del `OrgRuntimeProvider` cuando no llegan por prop (antes el dinero caía a USD).
  - `useApi()` reenvía al cliente del host exactamente los argumentos recibidos, sin un `config` `undefined` al final.

### Patch Changes

- 80ff0ba: Recargar ya no parpadea ni mueve nada por el tema o los íconos.

  - theme: `@asteby/metacore-theme/boot` con `themeBootScript()`, un script inline para el inicio de `<head>` que vuelve a pintar, antes del primer frame, el tema que el usuario vio la última vez (claro/oscuro, `data-ui-*`, clases `font-*`, variables de marca y la hoja de superficies). En la primera visita sigue `prefers-color-scheme`. `ThemeProvider` guarda ese estado (`persistBoot`, activo por defecto) y reactiva las transiciones cuando monta; no toca `<html>` si la clase ya es la correcta.
  - ui: registro de glifos compartido en `@asteby/metacore-ui/icons` (`Glyph`, `getGlyph`, `loadGlyph`, `preloadGlyphs`, `registerGlyphs`). Un glifo visto antes se dibuja en el primer render desde localStorage, cada nombre conserva un solo componente y, mientras uno nuevo carga, `<Glyph>` ocupa su tamaño con un `<svg>` vacío. `resolveIconName` usa el mismo registro.
  - runtime-react: `DynamicIcon` dibuja con `Glyph`, así que las acciones de tabla y los menús ya no aparecen sin ícono para después empujar el texto, tampoco al volver a abrir un menú. Los nombres con dígito (`Trash2`, `Building2`) resuelven su glifo. `DynamicTable` precarga los íconos de las acciones al recibir la metadata.
  - app-providers: mientras `/org/branding` responde, `PlatformConfigProvider` usa la marca cacheada, no los defaults, y solo vuelve a pintar los tokens cuando cambia claro/oscuro; aplicar la marca o la fuente no escribe en `<html>` si el valor no cambió.

- Updated dependencies [afce99b]
- Updated dependencies [80ff0ba]
  - @asteby/metacore-ui@2.23.0

## 42.0.0

### Minor Changes

- 7128a39: Primer pintado estable del shell al recargar.

  - runtime-react: `usePersistedQuery` y `createPersistedSnapshot`. Una query sembrada desde localStorage (versionada y con scope por org/usuario): el primer render ya tiene el último valor, se revalida una vez por carga en segundo plano y cada valor nuevo (refetch o `setQueryData`) se vuelve a guardar.
  - ui: `resolveIconName` guarda los datos de cada glifo Lucide cargado y en la siguiente carga lo dibuja sin Suspense, sin pasar por el ícono de reserva. Los nombres con dígito (`Undo2`) resuelven a su glifo (`undo-2`). Las carpetas del sidebar que el usuario dejó abiertas siguen abiertas al recargar.
  - sdk: `MetacoreProvider` acepta `cacheScope` y exporta `catalogCacheKey(scope)`, para que el catálogo persistido no se comparta entre orgs o usuarios del mismo origen.

### Patch Changes

- Updated dependencies [7128a39]
- Updated dependencies [9292ef9]
  - @asteby/metacore-ui@2.22.0
  - @asteby/metacore-sdk@3.9.0

## 41.0.0

### Minor Changes

- bd81d54: Superficies semánticas y registro de resultados del agente.

  - `@asteby/metacore-theme`: tokens de estado `--success`, `--warning`, `--info` (claro y oscuro) y tokens `--surface-panel`, `--surface-raised`, `--surface-field`, `--border-rim`, `--elevation-raised|panel|float`, `--backdrop-panel`, `--radius-panel` y `--radius-field` con defaults en `tokens.css`; `glass.css` los redefine con la receta de vidrio. Una pantalla que pinta con ellos hereda cualquier theme pack sin saber cuál está activo.
  - `@asteby/metacore-runtime-react`: `registerAgentResultRenderer(kind, Component, { model? })` y `<AgentResultView result />`. Cada resultado de herramienta que muestra un agente (registro, vista, conteo, plan, acción…) se pinta con el renderer registrado para su `kind` (o `kind` + modelo); un addon puede registrar el suyo y un `kind` sin renderer no muestra nada, nunca el payload crudo.

### Patch Changes

- Updated dependencies [bd81d54]
  - @asteby/metacore-ui@2.21.0

## 40.0.0

### Minor Changes

- 38537d4: `useOptimisticMutation` (runtime-react): escritura optimista sobre una entrada de caché de TanStack Query con rollback al último valor confirmado, escrituras serializadas por `queryKey` (el último clic es la última escritura), descarte de dobles clics, `debounceMs` para ráfagas (arrastrar y soltar) con flush al desmontar, `reconcile` para escribir la respuesta del servidor sin refetch y `retry()` para el toast "Reintentar".

  `useFlipAnimation` (runtime-react): animación FLIP de reordenamiento de cualquier lista (Web Animations API sobre `transform`), con snapshots en reposo fuera del render y respeto a `prefers-reduced-motion`.

  Tokens de motion (theme): `motionTokens` y variables `--motion-duration-{instant,fast,moderate,slow}` / `--motion-ease-{standard,emphasized,exit}` en `tokens.css` (duraciones en 0 con `prefers-reduced-motion: reduce`). runtime-react los lee con `motionDuration()` / `motionEasing()` y cae a los mismos valores si el host no los define.

### Patch Changes

- 17684fb: `visible_when.class`: un registro guardado que ya tiene datos en los campos de una clase los sigue mostrando aunque su categoría no tenga la clase (p. ej. una llanta con ficha pero sin categoría). Ocultar por clase nunca oculta datos existentes.
- Updated dependencies [d78aacf]
  - @asteby/metacore-ui@2.20.0

## 39.3.0

### Minor Changes

- 95ccd55: `visible_when.class` (kernel v3 attribute classes): el formulario muestra un campo de extensión solo cuando la categoría del registro (o una de sus categorías padre) lleva la clase. `useAttributeClasses` resuelve las clases desde `attribute_classes` de la categoría; `filterVisibleFields` y `stripHiddenFieldValues` aceptan las clases, así que un campo oculto no se valida ni se envía.

## 39.2.10

### Patch Changes

- aaad307: Un toast guardado en la campana (`POST /notifications/me`) ya no borra las cachés del lote ni de options: no cambia ningún registro que se liste.

## 39.2.9

### Patch Changes

- 834829a: Un campo `date` servido como UTC medianoche (`2026-09-27T00:00:00Z`) ya no se muestra como el día anterior al oeste de UTC. Pasaba en el selector de fecha del modal de registro y en la celda de fecha sin zona de la org. Se lee el día `YYYY-MM-DD` como día local, igual que `DynamicDateField` (QA Pitsline PIT-025).
- f658538: PermissionsManager: el selector de módulo elige la entrada, no la key. Dos entradas del menú sobre el mismo modelo (p. ej. "Ventas POS" y "Por cobrar" sobre sales_orders) ya no caen siempre en la primera. Si el servidor rechaza crear o editar un rol (422 nombre duplicado), el motivo aparece dentro del diálogo y el diálogo sigue abierto. El catálogo de validación traduce `protected_field`, que antes caía en "valor inválido".
- a98aa8e: El lote /api/q ya no sirve filas viejas: las listas, registros y options siempre consultan al servidor (reutilizan solo con etag de contenido `qh-`), toda mutación de useApi olvida lo recordado, y el recorte por `in:` guarda todas las filas de cada id, lee `f_<campo>` por su columna y no toca listas paginadas.
- 6f046fe: Los selectores ya no muestran opciones viejas después de guardar. La caché de 30 s de options por columna se borra con cada escritura: las de `useApi()` y también las que el host hace con su propio axios (diálogos nativos, configuración). Además, el POST de lectura `/q` ya no cuenta como escritura, así que ya no borra lo que el lote recordó en cada lectura de options.

## 39.2.8

### Patch Changes

- 871800c: useApi().get agrupa lista, metadata y options en un POST /api/q, guarda cada id de un in: durante 30 s y DynamicTable pide include= solo de las columnas visibles.

## 39.2.7

### Patch Changes

- 6006eff: Los pickers de una misma pantalla salen en un solo POST /api/q.

## 39.2.6

### Patch Changes

- 8629139: Los iconos de Lucide se cargan por glifo, las celdas de una columna de referencia comparten una sola petición de options, y la tile del POS pinta solo lo que entra en pantalla.
- Updated dependencies [8629139]
  - @asteby/metacore-ui@2.18.2

## 39.2.5

### Patch Changes

- 92f150c: Al editar un registro, un valor que ya estaba guardado y no se modificó deja de re-validarse contra `validation` (regex, min, max, custom). Así un dato viejo que no cumple una regla agregada después (un RFC con guiones, un precio negativo) no bloquea el guardado de otros campos. Es el mismo criterio que aplica el kernel en `update`. Nuevo helper `exemptUnchangedRuleIssues` (LIVE-19).

## 39.2.4

### Patch Changes

- c759e48: Los modales de acción que precargan renglones desde el registro (`$prefillFromRecord`, p. ej. "Recibir" de una orden de compra) ahora cargan las líneas desde la relación declarada del modelo cuando la fila de la lista no las trae. Antes el modal abría con "Sin renglones".

## 39.2.3

### Patch Changes

- caf2015: Always revalidate `/metadata/table` on DynamicCRUDPage cache hit and replace the catalog on `prefetchAll`, so addon toolbar actions cannot stick after HotRegister while zustand localStorage still holds the pre-upgrade snapshot.

## 39.2.2

### Patch Changes

- 4556375: Add data-aby-target model.{Model}.create on ModelActionToolbar create button for Aby UI tours.

## 39.2.1

### Patch Changes

- dcc37b2: Discord-style SidebarLayoutManager (drag, rename, resolveLabel).

## 39.2.0

### Minor Changes

- c935a91: Sidebar layout primitives: `applySidebarLayout` + `<SidebarLayoutManager>` for org-wide folder/reorder overlays (`folder.<key>.access`).

## 39.1.1

### Patch Changes

- a05f1bb: DynamicTable: un 403 en el endpoint de lista ya no se enmascara como "No se encontraron resultados"; muestra "Sin permiso para ver este módulo" (i18n `dynamic.forbidden_title` / `dynamic.forbidden_hint`) sin disparar refetch.

## 39.1.0

### Minor Changes

- 6549688: DynamicTable virtualizes desktop rows and mobile cards once the visible row model reaches 40+ rows (override with `virtualizeRows`). Cuts DOM cost for infinite scroll and large page sizes.

## 39.0.0

### Patch Changes

- Updated dependencies [5b64c23]
  - @asteby/metacore-sdk@3.8.0

## 38.1.0

### Minor Changes

- 086e2b3: Paso asistido por IA en los wizards declarativos (`form_layout.sections[].assist`, kernel ≥ 0.141.0): `AssistInterview` renderiza dentro del paso una entrevista conversacional guiada por el proveedor del host (`/assist/:provider/sessions`): una pregunta a la vez con efecto de escritura, progreso en vivo (leyendo el sitio, buscando logo, detectando colores, IA…), tarjetas de vista previa (logo en claro/oscuro, paleta) y respuestas rápidas; al terminar rellena los campos `output` del formulario. Disponible en `DynamicRecordDialog` y `DynamicForm`.

## 38.0.0

### Minor Changes

- 5f872f0: `ProcessStepper` llega a `@asteby/metacore-ui/wizard`: el indicador de pasos de los modales de proceso (círculos con icono o número, check al completar, etiqueta debajo y conectores flexibles), una sola implementación para toda la plataforma.

  `runtime-react`: los wizards declarativos (`form_layout.mode = "steps"`) en `DynamicForm` y `DynamicRecordDialog` ahora usan ese stepper en lugar de la barra de progreso plana, con navegación hacia atrás al pulsar un paso completado.

### Patch Changes

- Updated dependencies [5f872f0]
  - @asteby/metacore-ui@2.18.0

## 37.6.0

### Minor Changes

- 8231b21: Fix `ensureHref` mangling every root-relative asset URL (the platform's own
  convention for locally-served files — uploads, hub-generated images,
  printable documents) into a broken `https:///storage/…` link (scheme + empty
  host). Root-relative paths (`/storage/…`), protocol-relative (`//…`) and
  fully-qualified URLs now pass through unchanged; only a bare host like
  `github.com/x` still gets `https://` prefixed.

  Also: clicking an image thumbnail (table cell, detail dialog, linkified free
  text — anywhere `ImageThumbnail`/`MediaValue` renders) now opens a full-size
  **preview dialog** instead of navigating to the raw file in a new tab. This
  is the platform-wide click-to-zoom behavior; no caller builds its own
  lightbox.

## 37.5.1

### Patch Changes

- 2582a3a: El multi-select declarativo (`field.multiple: true`, ver #881/#883) no se veía en el modal REAL de editar/crear registro (`dialogs/dynamic-record.tsx`, usado por la tabla genérica del host) — nunca se había cableado ahí, solo en `DynamicForm` (dynamic-form.tsx, usado por acciones). Además, `isLineItemsField` trataba CUALQUIER valor array (incluido el `[]` default de un campo `multiple` recién creado) como un documento de line-items y lo renderizaba "Solo lectura". Se agrega el branch de `DynamicMultiSelectField` antes del picker single-value y se excluye `field.multiple` de la heurística de line-items.

## 37.5.0

### Minor Changes

- 453b82b: Contraparte de lectura de `DynamicMultiSelectField`: una columna `ref` cuyo valor es un array jsonb de ids (campo declarado con `multiple: true` al escribir) ahora se renderiza como una lista de badges resueltos por id (`RelationIdListCell`) en vez de intentar leer el sibling `{value,label}` de una FK simple — antes ese caso caía sin manejar en `RelationCell` y mostraba vacío/roto.

## 37.4.0

### Minor Changes

- 55dc342: Agrega `DynamicMultiSelectField` (widget `dynamic_multi_select`): un campo declarativo `ref`/`source`/`relation` con `field.multiple: true` ahora renderiza un picker multi-select (chips + búsqueda) en vez del `dynamic_select` de valor único, y guarda el valor como array plano de ids. Pensado para relaciones legítimamente many-to-many desde un solo formulario (p. ej. una lista de precios que aplica a varios segmentos de cliente a la vez) — la columna que lo respalda debe ser un tipo jsonb del kernel (dynamic/coltypes.go), sin requerir ningún cambio en el kernel.

## 37.3.0

### Minor Changes

- 677580a: Add `useEdgeDevice`/`resolveEdgeDevice`/`sendEdgeDeviceCommand` generic primitives for resolving a paired edge device (printer, scale, payment terminal…) by capability, replacing per-addon lookups like `pos-edge-print`'s local `findEdgePrinter`.

## 37.2.0

### Minor Changes

- 362ffda: Add `useResource`/`useMutation` — a tanstack-free polling GET/mutation hook for federated addons, with a `stuck` field on `useResource` that flips true once `isLoading` stays on past a configurable threshold (default 8s) without landing. Lets addon UIs offer a retry instead of an indefinite skeleton when a fetch run gets lost to a remount/abort race. Extracted from the pattern independently reimplemented in the `pos` addon (PRs #1455, #1460).

### Patch Changes

- 1e35269: Preserve `?action=` in DynamicTable URL sync so notification deep-links can open ActionModalDispatcher on list routes.

## 37.1.2

### Patch Changes

- 2d4e1d8: Fail closed when an action declares `modal` but no federated component is registered — never fall back to the generic confirm dialog.

## 37.1.1

### Patch Changes

- ae2004d: Coerce blank line-item discount to 0 so create payloads never POST discount:"" (avoids server "discount is required").

## 37.1.0

### Minor Changes

- 3edee3a: Branch create gate (confirm+pick when no active branch), live line-item importe formula (qty×price−discount), and drop sticky f_branch_id when leaving a locked branch defaultFilter.

## 37.0.5

### Patch Changes

- 5f2a732: Action modal + line-items: preserve numeric zero (valueAsNumber), paint cell errors (`lines.0.*`), and toast a Label: message description for every field failure.

## 37.0.4

### Patch Changes

- 0396b95: DynamicRecordDialog: unique form ids (nested create), Laravel-style validateValues on submit, destructive borders on invalid fields, toast descriptions for errors on non-rendered fields, and `ensureFields` to inject host scope keys into the modal schema.

## 37.0.3

### Patch Changes

- 46a9505: List/board honor Column.visible_when against locked defaultFilters / URL scope (CxC hides Proveedor); AddonLoader retries transient remoteEntry 502s.

## 37.0.2

### Patch Changes

- 653afe4: Never flash raw dotted i18n keys in ModelActionToolbar: humanizeActionLabel fallback + onActionIntent for Module Federation prefetch.

## 37.0.1

### Patch Changes

- 53c3b8a: Fix `isActionConditionMet` (row/table action `condition` gate): `truthy`/`falsy` (and the `present`/`set`/`blank`/`empty` aliases, matching the host's document print gate) were unrecognized operators falling through to the permissive `default: return true` — a `condition: {field, operator: "truthy"}` silently gated nothing, rendering the action on every row regardless of the field's value. Confirmed live: an addon's `condition: {field: "amount_due", operator: "truthy"}` row action rendered on every row, including ones with a zero balance.
- 0d06571: Translate manifest-contributed dynamic table column and row-action labels at render time, with a humanized fallback for missing addon locale keys. Export `translateMetadataLabel` so host-owned dynamic surfaces can apply the same contract to titles and forms.

## 37.0.0

### Minor Changes

- a0616e1: `DynamicTable` acepta la prop opcional `allowedActionKeys?: string[]`: un allowlist de acciones de fila (por `key` del manifest v3) a renderizar para ESA instancia de la tabla, en vez de todas las acciones que el modelo declara. Permite que dos vistas del mismo modelo (una tabla genérica y una pantalla de propósito específico, ej. una cola de aprobación de crédito) muestren distintas acciones sin tocar el manifest ni duplicar el modelo. `undefined` conserva el comportamiento actual (todas las acciones).
- d1ffa4f: Realtime en React: `RealtimeProvider`, `useRealtime`, `useRealtimeInvalidate` (invalida las queries del QueryClient del host cuya key menciona el modelo/tabla), `useRealtimeStatus`, `useRealtimeTick` y `queryKeyMatchesEvent`. `DynamicTable` y `DynamicKanban` aceptan la prop opt-in `realtime` (apagada por default; `<RealtimeProvider defaultRealtime>` cambia el default) para refetch en vivo ante `DATA_EVENT` del modelo.

### Patch Changes

- Updated dependencies [d1ffa4f]
  - @asteby/metacore-sdk@3.7.0

## 36.1.0

### Minor Changes

- 4698928: DynamicSelectField gains generic `createDefaults` / `createLockedFields`
  props: the inline "+" forwards them on the `metacore:create-record`
  event so the host's create modal seeds those values and locks those
  fields. Any model, any fields — e.g. a mechanic picker creating a team
  user with `{ role: 'mecanico' }` pre-set and locked, no HR dependency.

## 36.0.1

### Patch Changes

- 501e604: DynamicRecordDialog exposes nestedInlineCreateSelf and threads it to the
  ui Dialog, so the host's inline-create bridge can mark the sibling
  "Crear" dialog as the nested-create self (data-nested-inline-create for
  the surgical focus release; the body guard lets it close via Esc/X
  while the depth lock is held).

## 36.0.0

### Patch Changes

- Updated dependencies [6fb08b7]
  - @asteby/metacore-ui@2.17.0

## 35.1.0

### Minor Changes

- 431f813: Role chips: Lucide icon + modern HSL color picker (popover SV plane / hue / hex) in PermissionsManager; ColorPickerField also used for DynamicForm color fields.

## 35.0.0

### Minor Changes

- Addon fiber hot-swap without a page reload: Registry.scope/unbind, Plugin.register
  may return a Disposable, AddonLoader re-registers federation remotes when `?v=`
  changes, and purgeAddonFrontendCache drops only that addon's SW cache (L1).
  Hosts call acknowledgeRunningVersion after a successful swap instead of
  location.reload / unregistering the service worker.

### Patch Changes

- 7Leguas wave: registry action bridge, dynamic record/columns display, addon-loader error UX, notifications dropdown polish.
- Updated dependencies
- Updated dependencies
  - @asteby/metacore-sdk@3.5.0

## 31.1.0

### Minor Changes

- 50c832f: Plantillas: hooks y editor para el overlay HTML por organización de documents[] del addon.

## 31.0.0

### Patch Changes

- Updated dependencies [d122ae0]
  - @asteby/metacore-ui@2.15.0

## 30.0.6

### Patch Changes

- c8b6269: DynamicSelect: no anidar "Crear X" en self-FK (p. ej. empresa matriz) y vacío del picker más claro al abrir.

## 30.0.5

### Patch Changes

- 9604dc4: fix(runtime): OptionThumb cae a iniciales si el avatar 404 (no caja invisible)
- Updated dependencies [a0c3e39]
  - @asteby/metacore-ui@2.14.3

## 30.0.4

### Patch Changes

- 1cd72ee: fix(types): ActionDefinition.steps para que el build de release compile
- 11d12ae: DynamicSelectField: `staticOptions`, `descriptionAsBadge` y `hideCreate` para reutilizar el mismo picker en modales federados (despacho / taller) con listas filtradas en cliente.

## 30.0.3

### Patch Changes

- 05d1cef: Permisos: labels de acciones sin truncate (wrap) y grid a 2 columnas; soporta description en PermissionActionDef.

## 30.0.2

### Patch Changes

- a5ca1a8: Permisos: agrupar acciones en secciones desplegables (action.group)

## 30.0.1

### Patch Changes

- 0016511: PermissionActionDef.capability: atajos cross-módulo en el grid de permisos

## 30.0.0

### Patch Changes

- Updated dependencies [30fe202]
  - @asteby/metacore-ui@2.14.0

## 29.2.16

### Patch Changes

- f46d82e: Fix `ImportDialog` swallowing the real per-row error report when the backend answers a validate/import failure with a non-2xx status (e.g. 422). Previously any non-2xx response fell into a generic "Error al importar los datos" / "Error al validar el archivo" toast, discarding the `data.failures`/`data.errors` detail the backend had already computed. Now the dialog renders that report when present, and only falls back to the generic toast when the response carries no usable payload.

## 29.2.15

### Patch Changes

- 1fe4440: chore(runtime-react): quitar ingest de debug del renderer creator

## 29.2.14

### Patch Changes

- bbc53fb: fix(runtime-react): no más [object Object] en celdas Creado por / Registrado por

  Cuando el namePath apunta al sibling `created_by` (objeto), se usa objectLabel
  (name) en lugar de String(object).

## 29.2.13

### Patch Changes

- 5ecfa51: fix(runtime-react): "Creado por" vacío muestra Sistema también con type avatar

  La columna autoinyectada del host usa `key: created_by.avatar` + `type: avatar`;
  el fallback Sistema solo corría para `cellStyle: creator` y la celda quedaba en N/A.

## 29.2.12

### Patch Changes

- 0150e2f: ExportDialog localizes labels (core text + manifest i18n keys) and sends column_labels so CSV headers match the UI.

## 29.2.11

### Patch Changes

- 9e07da0: Gate `requiresState` on row `status` or `state` so actions like purchases receive_goods hide on draft orders.

## 29.2.10

### Patch Changes

- fd81213: BarcodeScanner: prop `feedback` para mostrar un chip de confirmación (producto agregado / sin coincidencia) **sobre** la cámara — los toasts de Sonner no se ven encima del overlay opaco.

## 29.2.9

### Patch Changes

- 5621412: Modal de detalle: siempre muestra skeleton mientras carga `/metadata/modal`, aunque la fila de la tabla ya venga como seed — evita el diálogo vacío con solo la descripción.

## 29.2.8

### Patch Changes

- b705996: Fix row-action `condition` evaluation for nested fields and `equals`/`notEquals` operators. Hosts declaring `{ field: "user.verified", operator: "equals", value: false }` no longer show every action at once.

## 29.2.7

### Patch Changes

- 89e79b0: fix(barcode-scanner): cerrar al escanear en formularios (modal crear/editar)

  `continuous={false}` en dynamic-form y dynamic-record: al llenar SKU/código el
  overlay se cierra. El POS sigue con continuous (default) para varios productos.

## 29.2.6

### Patch Changes

- b1a9703: feat(barcode-scanner): botón de linterna (torch) cuando el dispositivo lo soporta

  En ambientes oscuros se puede encender/apagar el flash de la cámara trasera
  desde la barra del overlay. Si el hardware no expone `torch`, el botón no
  aparece. Aplica a POS y formularios (mismo primitivo).

## 29.2.5

### Patch Changes

- 428f5b0: fix(dashboard): skeleton vacío = 3 cards estáticas a ancho completo

  Sin animación de reflow. El stack ya no usa `mc-demock-tile` (absolute), así
  que no se colapsa en una franja chica en móvil / con sidebar.

- 48cf4e4: El botón de escaneo también aparece siempre (sin `isCameraScanSupported()`) en
  los campos `dynamic_select` (`dynamic-select-field`) y en el modal de
  crear/editar registro (`dialogs/dynamic-record`), no sólo en el input de texto.
  El renglón de una orden de compra usa `dynamic_select`, así que ahí el icono de
  cámara no aparecía en escritorio pese a declarar `scan`. Ahora los tres
  renderers son consistentes con el POS.

## 29.2.4

### Patch Changes

- 99c22b4: El botón de escaneo por cámara en el form declarativo (auto-CRUD) ahora aparece
  siempre que el campo declara `scan`, igual que el POS, en vez de esconderse
  cuando el navegador no expone `BarcodeDetector`. En escritorio el usuario veía
  el icono en el POS pero no al crear un producto (CÓDIGO/SKU) ni en el renglón de
  compra; ahora es consistente. El BarcodeScanner ya degrada con un mensaje cuando
  no hay soporte de cámara.

## 29.2.3

### Patch Changes

- 53f6efa: Line-items declarativos (`DynamicLineItems`) responsive en móvil: la tabla de N columnas no cabía en un teléfono (obligaba a scroll horizontal renglón por renglón). En móvil cada renglón se vuelve una **card apilada** con sus columnas como campos etiquetados —mismo widget de celda, editable con el pulgar—, el botón "Agregar renglón" ocupa el ancho completo y los totales se muestran como resumen. De `sm` en adelante se conserva la tabla. Beneficia a todo modal con renglones (crear orden de compra, recepción de mercancía, asientos contables).

## 29.2.2

### Patch Changes

- b07391e: El escaneo por cámara (`scan` opt-in) ahora también funciona en el modal de **crear/editar registro** (auto-CRUD), no solo en los modales de acción. Su renderer de campos es SEPARADO del de dynamic-form, así que el botón de escaneo en el input de texto (ej. el CÓDIGO/SKU al crear producto o variante) se cableó también ahí — antes nunca aparecía en ese modal.

## 29.2.1

### Patch Changes

- 3358745: Modales de crear/editar y de acciones (incluida crear orden de compra con line-items) usan `90dvh` en vez de `90vh`: en móvil el `vh` contaba el alto detrás de la barra del navegador y empujaba el footer con **Guardar/Crear** fuera de lo visible. Con `dvh` el botón queda siempre alcanzable.

## 29.2.0

### Minor Changes

- fd10c7d: Los inputs de texto/número de formularios declarativos aceptan el opt-in `scan`: cuando el campo lo declara y el navegador soporta cámara, aparece un botón que escanea un código de barras y **llena el input** (ej. el SKU al crear producto). El escáner queda abierto (continuo) para corregir/reintentar; se cierra con la X. Complementa el `scan` ya soportado en `dynamic_select`.

## 29.1.0

### Minor Changes

- fb4d354: Nuevo primitivo reusable **BarcodeScanner** (+ `useScanBeep`, `isCameraScanSupported`, `RETAIL_BARCODE_FORMATS`) para escaneo por cámara en todo el ecosistema — API nativa `BarcodeDetector`, cero dependencias/assets, CSP-safe, con beep de confirmación y overlay `absolute`/`fixed`. Los campos `dynamic_select` aceptan un flag opt-in `scan` (alias `scannable`): cuando el navegador lo soporta, el picker muestra un botón de cámara que alimenta la búsqueda para "llenar rápido" una referencia (variante de producto, renglón de orden de compra) sin tipear el UUID/SKU. País/negocio-agnóstico.

### Patch Changes

- 1f9ec92: Empty/skeleton del Tablero en móvil: los tiles apilados ahora tienen altura intrínseca (`min-h`) para no colapsar en una franja chaparra cuando el contenedor no propaga una altura definida.

## 29.0.3

### Patch Changes

- 14dcf25: Dashboard: el skeleton/empty del tablero (`DashboardEmptyMockup`) se veía
  apretado y raro en móvil (3 columnas absolutas angostas en un teléfono). En
  `<sm` ahora renderiza un stack vertical de cards a ancho completo; el reflow
  animado de 3 columnas se conserva de `sm` hacia arriba. Toggle por CSS, sin JS.

## 29.0.2

### Patch Changes

- c0c8cb2: fix(hotswap): al recibir `ADDON_MANIFEST_CHANGED`, si la invalidación scopeada
  no elimina ninguna entrada (el caso real: la metadata se cachea por nombre de
  TABLA — `purchase_order_items`, `suppliers` — que no lleva el prefijo del
  addon), se limpia TODO el cache de metadata como fallback. Antes, actualizar un
  addon dejaba el label/ref viejo en el store persistido y el usuario tenía que
  borrar datos del sitio a mano para ver la metadata fresca. Un cambio de manifest
  es infrecuente (install/upgrade), así que el refetch perezoso en el próximo
  montaje es barato y correcto.

## 29.0.1

### Patch Changes

- be357ff: fix(runtime-react): las sub-tablas de relación resuelven las columnas `ref` al
  nombre del registro en vez del uuid crudo.

  `OneToManyRelation` construía sus columnas sin precargar las opciones de las
  columnas `ref` (a diferencia de `<DynamicTable>`, que las mete en `OptionsContext`),
  así que una celda `ref` (p.ej. el Producto de un renglón de orden de compra)
  mostraba el uuid. Ahora la sub-tabla precarga `/api/options/<Model>` de sus
  columnas `useOptions && searchEndpoint` y las provee vía `OptionsContext.Provider`,
  igual que la tabla principal — el chip muestra "Nombre / SKU".

## 29.0.0

### Minor Changes

- 13ef5ed: Subtablas de relación: embebido opt-in (`embed`) + paginación y búsqueda

  El modal de registro embebía TODAS las relaciones `one_to_many` del modelo, y cada subtabla pedía el modelo hijo completo (`/data/<hijo>?f_<fk>=eq:<id>`, sin `page`/`per_page`). Abrir "Editar Almacén" cargaba miles de existencias y traspasos dentro de un formulario.

  - `DynamicRelations` acepta `embedOnly`: filtra por `RelationMeta.embed` (nuevo, servido por el kernel). Lo pasan los dos modales — el de registro y el de acción. La página de detalle autónoma sigue mostrando todas las relaciones.
  - `RelationMeta.embed?: boolean` en los tipos; ausente = no embebe (tolera kernels que aún no lo sirven).
  - `OneToManyRelation` pagina server-side (`page`/`per_page`, 25 por página) con scroll infinito, buscador server-side (`search`, con debounce), contador "cargadas de total" y scroll propio acotado en alto.

### Patch Changes

- Updated dependencies [e801041]
  - @asteby/metacore-ui@2.13.0

## 28.8.0

### Minor Changes

- 3db2705: Nuevo primitivo `EntitySelect`: combobox async de un modelo relacionado con las dos affordances del modal dinámico — "+" para CREAR (sin selección) que auto-selecciona el creado, y lápiz para EDITAR el seleccionado. Ambas gateadas por permisos del kernel (useCan: `<model>.create`/`.update`) y 100% dinámicas (el form sale de `/metadata/modal/:model` vía CreateRecordDialog). Reemplaza los pickers bespoke duplicados en POS/purchases por una sola implementación reusable.
- 8346d8d: PrintDocumentButton: botón reusable de impresión de documentos

  Componente drop-in sobre usePrintDocument: renderiza un <button> (estilable con
  className) que imprime/descarga/abre un documento del servidor, se deshabilita
  mientras baja el PDF (aria-busy) y reporta errores por onError. Evita recablear
  el hook + estado de carga en cada addon.

- 05bc470: usePrintDocument: primitivo reusable para imprimir documentos del servidor

  Nuevo hook que cualquier addon federado usa para imprimir/descargar/abrir un
  documento renderizado por el motor de docs de ops (ticket, comprobante, orden):
  GET /api/data/:model/:id/documents/:key.pdf. Fetch con auth vía el ApiClient
  inyectado (el endpoint es Bearer-gated, no se puede window.open directo), blob →
  iframe print (modo default, ideal para ticket térmico), download u open. Era el
  primitivo de impresión que faltaba en el SDK (había 0). Habilita el auto-print del
  POS al cerrar venta.

### Patch Changes

- 233d63b: DynamicTable: una celda `creator` sin actor resuelto (registro creado por el sistema, `created_by` null) muestra "Sistema" en vez de "N/A", consistente con el fallback del historial de actividad. `user`/`avatar`/`search` mantienen "N/A" (vacío = sin asignar).

## 28.7.0

### Minor Changes

- 1c8c4fe: Unifica el flujo de importación alrededor de la `ImportSpec` que sirve el kernel. `starter-core` traía una copia byte a byte del `ImportDialog` de `runtime-react` (414 líneas) que nadie importaba y cuyos endpoints ya habían divergido (`/data/` vs `/dynamic/`): se elimina y el de `runtime-react` queda canónico. El diálogo acepta `.xlsx` además de CSV/JSON, y normaliza los errores por fila del backend nuevo (`{row, column, message}` en validate, `{row, column, error}` en import) sin romper el formato anterior (`{row, field, message}`), que antes renderizaba celdas vacías. `TableMetadata.import` queda tipado (`ImportSpecMeta`/`ImportColumnMeta`): cuando el kernel sirve la spec, la acción de importar aparece sin que el host encienda ninguna bandera, porque el modelo declaró sus columnas o el kernel las derivó de su formulario. Se agregan `hideImport` y `hideExport` por vista, para las tablas con alcance por rol que no quieren el punto de entrada masivo aunque el modelo lo soporte.

## 28.6.0

### Minor Changes

- 21c5268: Soporta `visible_when` a nivel de SECCIÓN en `form_layout` (kernel v0.84.0). Cuando una sección declara un predicado `visible_when` que evalúa falso contra los valores actuales del formulario, la sección se oculta por completo junto con sus campos; en modo wizard (steps) ese paso desaparece de la secuencia de navegación sin romper Anterior/Siguiente ni el submit del último paso. Reutiliza el mismo evaluador (`getVisibleWhen`/`evaluateVisibleWhen`) que ya usan los campos, tolerando snake_case y camelCase. El `visible_when` de cada campo se sigue respetando dentro de una sección visible, y sin `visible_when` de sección el comportamiento es idéntico al actual.

## 28.5.0

### Minor Changes

- 47f6543: Los renderers de formulario (`DynamicForm` y `DynamicRecordDialog`) ahora consumen el primitivo `form_layout` del modelo (kernel PR #230): agrupan los campos por su `section` respetando el orden de `sections`. En `mode: "sections"` cada grupo se dibuja como una sección con `title`/`description` y soporte de `collapsed` (colapsable); en `mode: "steps"` se dibuja un wizard multi-paso con navegación Anterior/Siguiente y submit en el último paso. Los campos sin `section` (o con sección desconocida) caen en un grupo por defecto al inicio, y una sección sin campos visibles se oculta. Sin `form_layout` el comportamiento (lista plana) queda idéntico; `visible_when`, el gate de required y el strip de ocultos en el submit se respetan.

### Patch Changes

- b05aded: DynamicRecordDialog ya no envía en el submit los campos ocultos por `visible_when`, en paridad con DynamicForm.

## 28.4.1

### Patch Changes

- 0075ae0: Pulido: (1) el mockup animado del tablero vacío ya no lleva borde punteado ni
  padding — las skeleton cards flotan como las reales; (2) las secciones de
  relaciones apiladas en el modal de vista (ej. "Líneas del pedido" y "Facturas")
  tienen separación (space-y-6) en vez de ir pegadas.

## 28.4.0

### Minor Changes

- f1f66cb: feat: `visible_when` conditional field visibility in both form renderers

  Add support for the kernel's new `visible_when` primitive: a create/edit form
  field is rendered — and validated — only while a sibling field's current value
  matches the declared predicate (`{ field, equals | in }`). A hidden field never
  gates submit (its required-check is dropped along with it).

  Wired into BOTH form renderers off a shared helper `evaluateVisibleWhen`
  (exported alongside `getVisibleWhen`):

  - `DynamicForm` (`dynamic-form.tsx`) — drives the zod schema, the balance gate
    and the render off a `visibleFields` list filtered on the live values.
  - `DynamicRecordDialog` (`dialogs/dynamic-record.tsx`) — `filterVisibleFields`
    gains an optional `formValues` arg applying the predicate; the render and the
    required-gate loop both use it.

  `ActionFieldDef` and `ColumnDefinition` gain `visible_when` / `visibleWhen`
  (snake + camel aliases). Fields without `visible_when` are always visible
  (retro-compatible). Requires a kernel/ops bump that serves the field.

### Patch Changes

- 9bc8bd1: runtime-react: scope audit-column hiding in `DynamicRelation` to the view-modal line-subtable context

  PR #659 started dropping audit/system columns (`created_by`, timestamps,
  `organization_id`) and `visibility: "table"` columns in every one-to-many
  `DynamicRelation` panel — including standalone detail pages
  (`/m/<model>/<id>`, `m/invoices/<id>`), where those columns are useful. Add an
  explicit `lineSubtable` prop (default `false`) that gates
  `isColumnVisibleInLineSubtable`; outside that context the panel keeps the
  previous behaviour and only hides the FK, scope and `hidden` columns. The view
  modal (`DynamicRecordDialog`, action-modal dispatcher) opts in via
  `<DynamicRelations lineSubtable>`.

## 28.3.7

### Patch Changes

- ba40a57: Las columnas de auditoría resueltas como relación (created_by servido como
  `created_by.avatar`) ahora también se ocultan en las sub-tablas del modal: el
  filtro matchea la clave base y sus proyecciones `<key>.<subcampo>`, no solo el
  match exacto.

## 28.3.6

### Patch Changes

- c3f781e: Ocultar columnas de auditoría/redundantes en las sub-tablas de líneas del modal de vista.

  Las sub-tablas de relaciones (`DynamicRelation` one_to_many — "Líneas del pedido", etc.) ahora respetan la `visibility` de cada columna con criterio de modal: una columna declarada `visibility: "table"` (o `"list"`) NO aparece en la sub-tabla del modal, aunque siga visible en la tabla principal `/m/<model>`. Además, las columnas de auditoría (`created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at`, `organization_id`) se ocultan por defecto en ese contexto por ser ruido bajo el registro padre; un manifest puede volver a mostrarlas declarando una `visibility` explícita (`"all"`/`"modal"`) en la columna.

  Nuevos helpers exportados: `isColumnVisibleInModal`, `isColumnVisibleInLineSubtable` y `AUDIT_SUBTABLE_COLUMN_KEYS`.

## 28.3.5

### Patch Changes

- ca3b27f: Subida de imágenes arreglada: el UploadField posteaba a `/uploads` (el host
  sirve `/upload`) → 404. Además el subfolder declarado por campo
  (`storage_path` en el manifest) ahora se manda también como `folder`, que es
  el parámetro que lee el host — antes toda subida caía en la carpeta por
  defecto.

## 28.3.4

### Patch Changes

- 85ba41b: El popover del selector de íconos ya no se corta dentro de modales altos: su
  alto se limita al espacio disponible que mide Radix (min 24rem / available
  height) con layout flex (buscador fijo + lista que scrollea), abriendo hacia
  abajo.

## 28.3.3

### Patch Changes

- 99c476a: El selector de íconos es ahora un combobox: un botón que muestra el ícono y
  nombre elegido y abre un popover al click (no la grilla siempre abierta), con
  buscador, cada opción con su glifo y su nombre, y carga incremental al hacer
  scroll (el catálogo lucide son ~1500 íconos).

## 28.3.2

### Patch Changes

- 0fad478: El modal de crear/editar registro (DynamicRecordDialog) ahora renderiza el
  selector de íconos para campos con tipo/widget "icon". Antes solo dynamic-form
  lo manejaba, así que en el modal el campo caía a un input de texto vacío.

## 28.3.1

### Patch Changes

- f1ab155: El campo con tipo "icon" (así lo sirve el kernel cuando el manifest declara
  widget:"icon") ahora resuelve al selector de íconos en vez de degradar a un
  input de texto.

## 28.3.0

### Minor Changes

- cb0065f: DynamicTable/useDynamicRowActions: nuevo prop `mutationEndpoint` — base de endpoint para escrituras (delete individual y masivo) cuando difiere del endpoint de listado. Hosts que listan desde una ruta role-scoped (`/dynamic/:model/me`) borraban contra `<lista>/<id>` inexistente (404); ahora pueden listar desde `/me` y mutar contra la base real. Fallback: `endpoint` (sin cambio para hosts existentes).

## 28.2.0

### Minor Changes

- c9206cf: Nuevo widget de formulario `icon` (IconPickerField): buscador de íconos lucide con grid y preview, más un modo Imagen que delega en UploadField. El valor almacenado sigue siendo un string retrocompatible (nombre lucide o url/path). Las celdas `image` y los thumbnails de opciones ahora reconocen nombres lucide (PascalCase o kebab, ej. "credit-card") y renderizan el glifo en vez de un `<img>` roto.

## 28.1.0

### Minor Changes

- 833cffb: DynamicTable: nuevo prop `pagination?: 'pages' | 'infinite'` con default `'pages'` (paginación clásica). El modo por defecto renderiza el footer `DataTablePagination` (selector de filas por página, "página X de Y", botones primera/anterior/siguiente/última) y cada cambio de página hace un fetch que REEMPLAZA las filas visibles (page/per_page contra el servidor, pageCount derivado de `meta.total`). Cambiar filtros/búsqueda/orden resetea a la página 1, y el tamaño de página elegido se persiste por tabla en localStorage (clave por `model`). El scroll infinito pasa a ser opt-in explícito con `pagination="infinite"`; el prop booleano `infiniteScroll` queda deprecado pero sigue funcionando cuando no se pasa `pagination`, así que los hosts existentes no cambian de comportamiento.

## 28.0.3

### Patch Changes

- 6c99099: DynamicTable: columnas currency con moneda POR FILA — `display_config.currency_field`
  nombra la columna hermana que trae el código ISO del monto de esa fila (tablas
  multi-moneda: un pago en Bs ya no se renderiza como USD de la org). Código no-ISO
  se prefija verbatim en vez de reventar el Intl.NumberFormat.

## 28.0.2

### Patch Changes

- ab08084: DynamicTable: las cards móviles ya no desbordan el viewport cuando una celda contiene badges largos — el valor de cada fila se contiene con `overflow-hidden` y los badges internos pueden envolver a multilínea (`max-w-full` + `whitespace-normal`) en vez de empujar el ancho de toda la página.

## 28.0.1

### Patch Changes

- a723f0f: DynamicTable: los avatares con key anidada (`user.avatar`) ahora aplican el `basePath` declarado en la columna también en la rama del sibling — antes los filenames pelados (`"2.png"`) se devolvían crudos y la imagen nunca cargaba. Contrato unificado y exportado como `resolveAvatarSrc`: URL absoluta y ruta rooted pasan intactas; filename pelado se prefija con `apiBaseUrl + basePath`.

## 28.0.0

### Patch Changes

- Updated dependencies [c676dd0]
  - @asteby/metacore-sdk@3.4.0

## 27.3.3

### Patch Changes

- 31ba021: DynamicTable: clamp genérico de texto largo en celdas (max-width 350px + tooltip con el valor completo) y las cards móviles muestran el label traducido de la columna en vez de la key cruda.

## 27.3.2

### Patch Changes

- c58b455: Empty state del Tablero: el mockup animado ahora reorganiza toda la grilla en
  loop, pasando por cuatro composiciones de dashboard (A→B→C→D→A) — las skeleton
  cards crecen, se achican y se redistribuyen como widgets reales probando
  acomodos mientras carga. ~2s de reposo por layout y ~1.2s de transición fluida
  sincronizada (todas las cards transicionan a la vez, mismo easing).

  Cero solapes garantizado por construcción: la grilla son 3 columnas en orden
  fijo × top/bottom, y cada layout solo cambia anchos de columna y el split
  top/bottom, así que todo par de tiles conserva un eje de separación consistente
  con un `gap` constante — bajo interpolación lineal eso jamás se cruza. Se agrega
  un test que interpola los rects (t=0..1, paso 0.05) en cada transición y asserta
  0 solapes (estático + en tránsito). Se mantiene tokens de tema, skeleton interno
  tipo widget card, `prefers-reduced-motion: reduce` → grilla estática (layout A) y
  `aria-hidden`.

## 27.3.1

### Patch Changes

- ccfb7b0: Empty state del Tablero: el mockup animado ahora es full-bleed, se mueve más y
  va sin texto. Antes se percibía como una ilustración centrada casi estática con
  un caption en inglés. Ahora los tiles skeleton llenan todo el área del
  dashboard en una grilla 4×4 y se reacomodan de forma visible —pares que se
  intercambian de lugar (horizontal, vertical y diagonal) con translate suave,
  escalonados para que siempre haya 2-3 piezas en movimiento— como si el tablero
  se estuviera armando solo. Se eliminó el caption ("Your dashboard is taking
  shape"): la animación habla sola y así no se envía copy sin localizar. Se
  mantiene el loop lento (~13s), tokens de tema y `prefers-reduced-motion: reduce`
  (congela todo). El mock sigue decorativo (`aria-hidden`).

## 27.3.0

### Minor Changes

- 8b46e55: El empty state del Tablero ahora muestra un mockup animado en vez de un ícono
  estático. Cuando no hay widgets (o ninguno visible tras el gating de permisos),
  `DashboardGrid` pinta una silueta del propio dashboard —tiles skeleton (un
  gráfico grande, un par de stat cards, una barra de progreso y una lista)— que
  se desplazan y reacomodan suavemente entre sí, como piezas encajando en su
  lugar. El mensaje pasa de "no hay nada" a "acá va a vivir tu tablero".

  Detalles: animación CSS pura (un loop lento de ~11s, translate+scale sutil, sin
  dependencias nuevas), tokens de tema (`bg-muted`) para light/dark automáticos,
  `prefers-reduced-motion: reduce` congela todo, y el mock es decorativo
  (`aria-hidden`). Se exporta el componente `DashboardEmptyMockup` por si un host
  quiere reutilizarlo. Copy por defecto del empty ajustado al nuevo framing
  (override vía `strings`).

## 27.2.0

### Minor Changes

- 27edd94: Las opciones del picker de referencias SIEMPRE llevan lead visual. El gate
  `optionsHaveVisual` suprimía el avatar de toda la lista cuando ninguna opción
  traía imagen/icono/color — un select de almacenes quedaba como texto pelado
  mientras el de productos (una opción con foto) mostraba avatares. Ahora cada
  opción renderiza su `OptionLead`, que cae a la inicial neutra cuando no hay
  imagen, en el dropdown y en el trigger.

## 27.1.1

### Patch Changes

- 33e0e3b: Avatares de referencia con esquina visible: `rounded-sm` (2px) a 24px se percibe
  como círculo; pasa a `rounded-md` en la inicial (`InitialsAvatar`) y en el thumb
  de imagen (`RelationThumbnail`), para que imagen e inicial lean como cuadrado
  redondeado. `rounded='full'` queda para avatares de persona/marca.
- Updated dependencies [33e0e3b]
  - @asteby/metacore-ui@2.12.1

## 27.1.0

### Minor Changes

- 056e231: La celda de relación en tablas dinámicas queda PLANA: se elimina la cápsula
  redondeada con tinte por label alrededor de [avatar + nombre + subtítulo]. Una
  referencia es dato, no estado — la pastilla hacía que un listado de productos o
  almacenes se lea como una pared de badges. Identifica al registro el thumb
  cuadrado-redondeado (imagen del registro, o inicial neutra como fallback) junto
  a texto plano. Los badges de enum/estado conservan su pastilla de color.

## 27.0.0

### Minor Changes

- 9bd4d4e: Relation avatars render monochrome instead of one color per row.

  `InitialsAvatar` gains a `tone` prop. `auto` (the default, unchanged) keeps the
  per-name palette hash, which is meaningful for a small stable value set such as
  a category or a status. The three relation surfaces — the dynamic-table relation
  cell, the select options and the read-only detail dialog — now pass `neutral`,
  which paints every imageless avatar the same muted surface. For open-ended
  references like products or warehouses the derived color carried no meaning and
  a listing rendered as a rainbow. Records that have an image are unaffected.

### Patch Changes

- Updated dependencies [9bd4d4e]
  - @asteby/metacore-ui@2.12.0

## 26.0.0

### Minor Changes

- ee5f7e8: feat(ui): InitialsAvatar — deterministic initials fallback for imageless references

  New shared `InitialsAvatar` primitive: when a reference/option has no image it now
  shows 1–2 uppercase initials on a background color derived deterministically from
  the name (stable per name via the existing `optionColor` hash → curated palette),
  instead of an empty placeholder box.

  Wired into the three surfaces through ONE component so they never diverge: the
  relation picker (`OptionThumb`/`OptionLead`), the dynamic-table relation cell
  (`RelationCell`), and the read-only detail dialog. Existing image, icon, and color
  rendering is unchanged; the avatar is purely the imageless fallback. Respects the
  existing sizes (24px table, 22px detail, the picker's).

### Patch Changes

- a8f94ba: fix(runtime-react): render `dynamic_select` por `type`, no solo por `ref`/`widget`

  El renderer editable del `DynamicRecordDialog` solo pintaba el picker cuando
  `getFieldRef(field)` o `field.widget === 'dynamic_select'`. Un campo con
  `type: 'dynamic_select'` cuya fuente vive en `optionsConfig.source` (sin `ref`
  FK — p. ej. `currency_code` → `currencies` / `POSOrgCurrency`) degradaba a un
  input de texto libre. Se agrega `field.type === 'dynamic_select'` a la
  condición; `DynamicSelectField` ya resuelve la fuente vía `resolveOptionsSource`
  (ref o `optionsConfig.source`).

- Updated dependencies [ee5f7e8]
  - @asteby/metacore-ui@2.11.0

## 25.2.0

### Minor Changes

- 62f273a: DynamicRelation/DynamicRelations: honor a `readonly` flag on the kernel relation metadata (`RelationMeta.readonly`, camelCase alias `readOnly`). When a relation is read-only the panel forces canCreate/canEdit/canDelete = false regardless of the perms the host passes, hiding the "Agregar" (Plus) button and the per-row edit (Pencil) / delete (Trash2) controls. Backwards compatible: when the flag is absent/false the panel keeps deriving its controls from the host props.

### Patch Changes

- 62f273a: normalize-submit: prefer the explicit `nullable` field flag served by the kernel (v0.77.1+) when deciding to null an empty reference, falling back to the type-based heuristic for older hosts that don't serve the flag.

## 25.1.5

### Patch Changes

- 6f20bf5: normalize-submit: prefer the explicit `nullable` field flag served by the kernel (v0.77.1+) when deciding to null an empty reference, falling back to the type-based heuristic for older hosts that don't serve the flag.

## 25.1.4

### Patch Changes

- bdbc542: Per-field validation error rendering + Spanish localization. On a 422 with a
  `{ errors: { <field>: [{ code, params }] } }` map, create/edit dialogs and action
  modals now show each field's first error inline (in red under the input) plus a
  summary toast, instead of one flattened toast. Errors localize to Spanish from
  locale-agnostic codes (`required`, `invalid_option`, `not_found`, `duplicate`,
  `invalid_type`, generic fallback) using the field label via i18next `{{label}}`
  interpolation, so hosts can override the copy under `validation.<code>`.
  Pre-localized string entries pass through verbatim. Adds exported helpers
  `extractFieldErrors` and `localizeFieldIssue` (with the `FieldIssue` type) in
  `server-error`. The client-side required check now marks all missing fields
  inline rather than toasting only the first.

## 25.1.3

### Patch Changes

- 2f117ad: Fix FK violation (SQLSTATE 23503) when creating/updating a record with an empty optional relation. DynamicRecordDialog now normalizes the submit payload so empty reference pickers (and any nil-UUID value) are sent as `null` instead of `""`/"00000000-…", which a nullable FK column (e.g. products.category_id) would otherwise reject. Generic across all addons — keyed off field metadata (ref / dynamic_select / search). Exposed as `normalizeRefFieldsForSubmit`.
- 579ab21: DynamicRecordDialog now surfaces the server's real error cause (`details`) in the create/update/delete error toast via `toastServerError`, instead of showing only the generic headline ("Error creating record"). This is the modal the generic model CRUD page uses, so a failed create now shows the underlying Postgres/validation reason as the toast description.

## 25.1.2

### Patch Changes

- 7c19de1: fix(table): stop infinite reload loop when applying a column filter

  The URL-resync effect read the location's search string from a render-time
  snapshot, which lagged one commit behind the sibling write effect's imperative
  `history.replaceState` (that write does not re-render). Applying any column
  filter (e.g. the "Almacén" facet on /m/stock) made the resync misread its own
  write as an external change, reset the filters, and ping-pong `{k:[v]} <-> {}`
  every render — spinning the infinite-scroll fetch forever. The resync now reads
  `window.location.search` fresh inside the effect, so a self-write is recognized
  and skipped; only genuine external rewrites (sidebar deep-links, back/forward)
  are adopted. Also lifts the pagination reset out of the `setDynamicFilters`
  updater.

## 25.1.1

### Patch Changes

- dea9d02: fix(table): las listas en infinite-scroll recargan al bumpear refreshTrigger

  El efecto de recarga de la tabla en modo infinite-scroll omitía `refreshTrigger` de sus deps (aunque el comentario decía que lo respetaba), así que tras crear/editar/eliminar en la página la lista infinita no se recargaba ("a veces no recarga la tabla"). Se añade `refreshTrigger` a las deps para igualar el path clásico.

## 25.1.0

### Minor Changes

- a7da67d: feat(errors): los toasts de mutación/acción muestran la causa real del servidor

  Nuevo helper compartido `toastServerError` / `extractServerError` (`server-error.ts`): en vez de tragarse el `details` y mostrar solo el `message` genérico ("Error creating record"), el toast muestra el `message` como título y el `details`/`errors` de validación como descripción. Cableado en `action-modal-dispatcher` (create/edit/acciones declarativas). Cualquier consumidor puede reusarlo. Así un 500 del kernel (p. ej. un error de Postgres o un guard declarativo) llega legible al usuario/operador.

## 25.0.0

### Minor Changes

- 711bdfc: Nuevo flag declarativo `lock_rows` en campos de line-items (`type: "array"`): cuando está activo, el renderer fija las filas — oculta el botón "Agregar renglón" y los botones de borrar por fila, dejando solo editables las celdas de las filas ya presentes. Primitivo genérico del framework (se lee snake_case `lock_rows` con alias camelCase `lockRows`).

### Patch Changes

- Updated dependencies [711bdfc]
  - @asteby/metacore-sdk@3.3.0

## 24.0.2

### Patch Changes

- a27d1a2: feat(relations): secondary identifier (SKU/email) under a reference chip

  Reference chips (resolved FK cells, endpoint-option badges, jsonb line-item refs,
  confirm-modal items) now render a muted secondary line under the label — a
  product's SKU, a user's email — so a resolved record reads "Name / SKU" instead
  of a bare name. Declarative: the SDK reads the backend-projected `subtitle` /
  `description` on the option or resolved sibling (never a hardcoded column). Absent
  → single-line as before. The select picker already surfaced `description`; this
  brings the resolved-chip surfaces in line.

## 24.0.1

### Patch Changes

- 4a62c3c: Preview automático del registro en el modal de confirmación de acciones de fila.

  Al confirmar una row-action con `confirm` (p. ej. aceptar/rechazar un traspaso), el
  `ConfirmActionDialog` ahora muestra un resumen compacto y de solo lectura del registro
  que va a afectar, para no confirmar a ciegas. Es 100% del SDK y genérico: se apoya en la
  metadata de tabla del modelo (labels + display hints, leída del cache o con un único fetch
  a `/metadata/table/<model>`) y en los siblings de relación que la tabla ya resolvió sobre
  la fila. La heurística surface relaciones resueltas a su label, campos line-items (jsonb,
  como `Transfer.items`, renderizados producto × cantidad) y un puñado de escalares de
  identidad; omite `id`, `organization_id`, timestamps y los `*_id` crudos sin label. Se
  degrada solo: si no hay nada útil que mostrar, no renderiza la sección.

## 24.0.0

### Patch Changes

- 165f25c: feat(dynamic-table): cache first-page rows for instant reload paint

  The table fetched rows into local state, so a full reload showed a full-table
  skeleton until `/data/:model` resolved — even for the view just seen. Stash the
  last first-page result in sessionStorage (org/user-scoped → must not outlive the
  tab session) keyed by model+endpoint+branch+URL params, and seed the initial
  rows from it so a reload paints instantly and revalidates in the background
  (stale-while-revalidate).

- Updated dependencies [0704d54]
  - @asteby/metacore-ui@2.10.0

## 23.12.3

### Patch Changes

- 5e46e61: fix(dynamic-table): don't strip a deep-linked filter on first mount (URL race)

  The URL-write effect ran on the very first commit — when `initializedFromUrl`
  (a ref) is already true but the init effect's `setDynamicFilters` hasn't
  re-rendered yet — so it wrote a URL WITHOUT `f_status`, stripping a
  deep-linked/reloaded filter and flickering the address bar until it settled
  without the filter. Gate the write on a STATE flag (`urlSynced`) set once the
  URL has been adopted, so the first write only happens on the render where
  `dynamicFilters`/`pagination` already mirror the URL (a true no-op).

## 23.12.2

### Patch Changes

- 5333315: fix(dynamic-table): don't rewrite a clean filtered deep-link (no URL flicker)

  Normalise the `eq:` operator when fingerprinting the query string and stop
  stamping `per_page` for the plain server default, so opening/clicking a
  sidebar deep-link (`f_status=eq:in_progress&view=list`) is a true no-op: the
  table adopts the filter without rewriting the URL to its own spelling
  (`f_status=in_progress&per_page=15`). This removes the visible URL flicker and
  keeps the sidebar active-state exact-href match working.

## 23.12.1

### Patch Changes

- 8788161: fix(dynamic-table): stop infinite URL replaceState loop on filtered deep-links

  The host router re-serializes the query string in its own canonical form
  (different key order, percent-encoded operator colons) than the table writes,
  so the raw-string comparison never matched and the table's write effect fought
  the router's re-serialize forever ("Throttling navigation…" + React #185),
  hanging any filtered sidebar view (e.g. `f_status=eq:reception`). Both URL-sync
  effects now compare an order/encoding-independent fingerprint and the write is
  skipped when semantically a no-op.

## 23.12.0

### Minor Changes

- 9376722: Add `useAddonSettings` / `useUpdateAddonSettings` — the standard primitive for reading an addon's per-organization configuration from a federated addon, backed by react-query and the host-injected api client. Merges caller-provided defaults (mirroring the manifest's `settings[].default`) under the saved org values, so a never-saved setting falls back to its default. Also exports the pure `mergeAddonSettings` helper and the stable `addonSettingsKey` query key.

## 23.11.2

### Patch Changes

- 990bb63: DynamicForm oculta los campos readonly (estado de conexión, valores escritos por sync): el servidor los posee, el form no los captura ni los envía en el submit.

## 23.11.1

### Patch Changes

- 6e3cf4f: DynamicTable: el sentinel de infinite scroll se detiene cuando el backend devuelve una página corta/vacía, aunque meta.total reporte más filas de las que la lista entrega (drift count vs list). Elimina el skeleton accent parpadeando bajo las filas.

## 23.11.0

### Minor Changes

- 023dc28: feat(license-gate): gateo por rol del formulario de activación.

  `<LicenseGate>` acepta dos props nuevas (backward-compatible):
  - `canActivate?: boolean` (default `true`): cuando es `false`, el modal bloqueante se muestra SIN el formulario de activación.
  - `readOnlyMessage?: string`: mensaje mostrado en ese caso (default: "Contacta al administrador de la plataforma para activar la licencia.").

  Aplica a todas las variantes del modal (missing/invalid/expired, incluido el copy de trial vencido). Permite que solo el Platform Root/superadmin active la licencia mientras el resto de usuarios ve el bloqueo con la indicación de a quién contactar.

## 23.10.0

### Minor Changes

- c94ec63: feat(license-gate): gate de licencia reutilizable — el negocio blindado en el SDK.

  Nuevo primitivo `<LicenseGate>` (más `<LicenseExpiryBanner>`, `<LicenseStatusBadge>` y los helpers `isLicenseOperable`/`isLicenseBlocking`/`isPresetEntitled`/`isTrialExpired`) que ops y todos los verticales montan en una línea para blindar la app tras la licencia de instancia:
  - Sin enforcement o estado operable (`valid`/`stale`/`grace`) → renderiza children; `stale`/`grace` montan un banner degradado (`expired` no descartable, el resto descartable con TTL en localStorage).
  - Enforcement && `missing`/`invalid`/`expired` → modal bloqueante full-screen no descartable con formulario de activación (clave `lic_…` o token pegado); `plan === 'trial'` + `expired` muestra "Tu prueba gratuita terminó". La activación exitosa desbloquea sin recargar.
  - Branding-aware (logo/nombre) con fallback neutro; i18n es-first con `t(key, { defaultValue })`.

  Independiente del kernel: el host resuelve el `LicenseState` con su propio transporte y pasa `onActivate`. No requiere release del kernel.

## 23.9.3

### Patch Changes

- e67e403: fix(kanban): las etiquetas de lane dejan de mostrar la clave i18n cruda cuando el bundle del addon llega tarde. Un hook (useI18nResourceVersion) re-resuelve las etiquetas al mergearse el bundle async (addResourceBundle), sin depender del bindI18nStore del host.

## 23.9.2

### Patch Changes

- 38856fc: fix(data-table/kanban): filtros con un solo indicador y scroll infinito sin atascos
  - La tabla ya no renderiza la fila de chips de filtros activos: el indicador del header de columna es la única señal (los chips seguían duplicando la info).
  - La tabla re-sincroniza sus filtros cuando el router del host reescribe la query string sin remontar (p. ej. entradas hermanas del sidebar que deep-linkean distintos `f_` sobre la misma ruta); antes quedaba mostrando el filtro anterior.
  - El sentinel de scroll infinito encadena la siguiente página cuando una carga termina y el sentinel sigue visible (pantallas pequeñas / páginas cortas); antes se atascaba hasta que el usuario movía el scroll.

## 23.9.1

### Patch Changes

- 3db80ab: fix(data-table/kanban): indicadores de filtro sin duplicados y tarjetas kanban con relaciones resueltas
  - El botón "Limpiar filtros" del toolbar ya no muestra badge de conteo y solo aparece para el estado propio de la tabla (column filters / búsqueda); los filtros dinámicos ya tienen su fila de chips con "Limpiar todo".
  - El icono de filtro del header de columna ya no superpone un badge de conteo: el icono en color primary es el único indicador activo.
  - `f_<col>=eq:<valor>` en la URL se desenvuelve al valor plano, por lo que el chip muestra la etiqueta de la opción ("Estado: Recepción") en vez de `eq:reception`.
  - Las tarjetas del kanban resuelven columnas FK (`<rel>_id`) al objeto hermano resuelto por el backend (nombre/label) en vez del UUID crudo, y un FK UUID-cero se muestra como vacío (—).

- Updated dependencies [3db80ab]
  - @asteby/metacore-ui@2.9.2

## 23.9.0

### Minor Changes

- 0c41860: DynamicKanban: per-lane configuration gear (⚙). Every board lane — declared
  stages (Backlog, Done…) included, not just custom ones — now carries a subtle
  gear next to the search/filter/⚡ header icons that opens a "Configurar etapa"
  dialog to rename the lane, recolor it, and attach extra CONDITIONS (a
  field/operator/value builder reusing the same eq/neq/contains/in component as
  custom stages).
  - Declared lanes persist through a new `/stage-overrides` endpoint
    (`useStageOverrides`), with a "Restablecer etapa" action that drops the
    override; custom real stages persist through their existing `/custom-stages`
    CRUD (which now also accepts `filters`). The gear unifies both behind one UI.
  - A lane that carries conditions queries its data — and counts its header —
    with the stage scope PLUS those conditions (serialized like smart-lane
    filters), and shows a filter indicator + tooltip listing them. Cards can still
    be dragged into the lane (the drop only sets the stage value).
  - The dialog pre-populates the whole form from the lane's live metadata (label,
    color and every condition, editable) and opens with a "Condiciones actuales"
    chip row summarizing the effective query: a locked base "Etapa = <label>" chip,
    an "Etapa final" chip (with tooltip) for terminal stages, and one
    editable/removable chip per extra condition. An overridden lane shows a
    "Personalizada" badge and a two-step "Restablecer al original" that spells out
    exactly what reverts (from `metadata.stages[].original` when the host serves it).
  - Non-intrusive: when `/stage-overrides` is absent the gear simply doesn't
    render on declared lanes. All copy goes through `t('dynamic.stage_config.*')`
    with Spanish defaults.

  New exports: `useStageOverrides`, `StageConfigDialog`, `StageConditionBuilder`,
  `cardMatchesStageFilters`, and their types. `StageMeta` gains optional
  `overridden` and `filters`.

## 23.8.0

### Minor Changes

- a3d3fdf: DynamicKanban: reordenar las columnas del tablero arrastrándolas por su encabezado (estilo Trello/Bitrix). Aplica a todas las lanes —etapas declaradas, etapas custom y smart lanes— con reorden optimista y persistencia por organización vía el endpoint `/stage-layout` del host (`GET`/`PUT` orden completo/`DELETE` restablece). Si el host no expone el endpoint, el drag de columnas queda deshabilitado en silencio y el tablero funciona igual. Se agrega el hook `useStageLayout` y un affordance "Restablecer orden" cuando existe un orden custom.

## 23.7.1

### Patch Changes

- a3538da: fix(runtime-react): translate addon action labels at render (toolbar + modal)

  `ModelActionToolbar` and `ActionModalDispatcher` rendered an action's `label`
  (and each field's `label`) verbatim. For an addon's custom action these are i18n
  keys (e.g. `integration_github.action.create_issue.label`) whose locale bundle
  loads asynchronously, so the create button, the modal title/submit, and the
  field labels showed the raw key — and never re-derived once the bundle landed.
  They now translate at render with `t(label, { defaultValue: label })`, so the
  label resolves the moment the addon i18n arrives (via the i18next store `added`
  event) and an already-localized string passes through unchanged.

## 23.7.0

### Minor Changes

- 7611284: DynamicKanban: etapas personalizadas estilo Bitrix. Columna fantasma "+ Agregar etapa", diálogo de nombre/color/tipo y constructor de condiciones para etapas inteligentes (lanes virtuales por filtros, solo lectura), menú Editar/Eliminar en lanes custom, e integración con las automatizaciones de etapa. No intrusivo: sin el endpoint `/custom-stages` la UI no se renderiza y el tablero queda intacto.

  Alineado al contrato del backend (ops #704): las lanes se pintan desde la metadata (`stages[]` con `custom: true` y `smart_lanes[]`), con el CRUD `/custom-stages` como fuente del diálogo de gestión. Los filtros de las etapas inteligentes se serializan como `f_<field>=OP:valor` (`EQ`, `NEQ`, `HAS` para membresía en arrays jsonb, `IN` para listas). En edición, `model`/`type`/`key` son inmutables. El borrado de una etapa real con tarjetas responde 409 con `meta.cards`; el diálogo muestra el conteo y ofrece reasignar las tarjetas a otra columna vía `?reassign_to=<key>`.

- 20cb58f: Pule el layout de los modales de create/acción: grid responsivo de dos columnas compartido (`FieldGrid`/`FieldCell`/`FieldLabel`) para el modal de `placement:create` (p. ej. "Crear Issue" del addon github) y el create/edit automático (CRUD). Los campos escalares fluyen en dos columnas (una sola en móvil), textareas/line-items ocupan el ancho completo, y cada celda lleva `min-w-0` para que un valor largo de select/input no reviente las columnas ni genere scroll horizontal. Ancho del dialog de acción a `sm:max-w-xl`, labels con estilo consistente y asterisco de requerido unificado.

## 23.6.0

### Minor Changes

- 88214d1: DynamicKanban: automatizaciones de etapa (estilo Bitrix). Cada lane suma un botón ⚡ que abre un diálogo para configurar reglas "al entrar a esta etapa → agregar tag / quitar tag / setear campo = valor", genéricas para cualquier modelo. Las reglas viven en el backend vía el cliente HTTP existente (`/stage-automations`), con toggle de activación, eliminación e indicador de conteo activo en el header del lane. La feature es no-intrusiva: si el endpoint no existe (404/error) el afford ⚡ simplemente no se muestra y el tablero sigue funcionando. Todo el texto pasa por `t('dynamic.automations.*')` con `defaultValue` en español.

## 23.5.1

### Patch Changes

- 36e7cb8: DynamicKanban: las lanes ahora aprovechan el ancho del viewport. Crecen (flex-1) para llenar el contenedor cuando todas caben, con un ancho mínimo legible (280px) y un máximo razonable (420px); el scroll horizontal solo aparece cuando ya no caben. Elimina el espacio muerto a la derecha y las columnas angostas al reducir la ventana.

## 23.5.0

### Minor Changes

- beb7af1: DynamicKanban: los contadores de cada columna muestran el total real de la etapa desde el primer render, sin necesidad de scrollear. Tras la carga inicial del tablero se dispara en paralelo una consulta liviana (`per_page=1`) por etapa, respetando la búsqueda y los filtros activos, para leer su total. El header ahora se lee `N` cuando ya están cargadas todas las tarjetas (antes `N/N`) y `N/M` cuando la etapa está parcialmente cargada. Los totales se refrescan al cambiar filtros/búsqueda y mantienen el ajuste optimista tras arrastrar una tarjeta.

## 23.4.0

### Minor Changes

- edfa5a9: Render "pro" de URLs, imágenes y archivos: una URL nunca se muestra cruda. Nuevas primitivas compartidas en `rich-url.tsx` (`MediaValue`, `UrlChip`, `FileChip`, `ImageThumbnail`, `RichText`, `linkifyText`, `classifyUrl`, …) que consumen por igual la CELDA de la tabla/kanban (`dynamic-columns.tsx`) y el DETAIL DIALOG (`dynamic-record.tsx`) — cero copy-paste.
  - URL de página (ej. `github_url` con la issue completa) → chip compacto con icono `ExternalLink` + label corto (hostname, ej. "github.com", o el nombre de archivo si aplica); URL completa en el tooltip; abre en pestaña nueva. Ya no se ve la URL de 120 caracteres.
  - URL de imagen (jpg/png/gif/webp/avif/svg y rutas `…/storage/media/…` sin extensión) → THUMBNAIL inline redondeado y clickeable que abre la imagen completa; `onError` degrada a link chip (nunca un icono de imagen rota). En la celda el thumbnail es chico (~h-8) para no romper la altura de fila; en el dialog es más grande.
  - URL de archivo (pdf/zip/docx/mp4/…) → chip con icono `FileText` + nombre del archivo.
  - URLs embebidas en texto largo (body, textarea, long-text) → se linkifican con el mismo estilo (bare o markdown `[label](url)`), recortando puntuación final y respetando paréntesis balanceados; imágenes y archivos embebidos también se renderizan inline.

  Sin llamadas de red para renderizar (nada de servicio de favicons — CSP/privacidad): el icono es un glyph lucide local.

## 23.3.0

### Minor Changes

- 40a1e8e: Soporte de campos `readonly` (kernel v0.64.0) en el diálogo de registro dinámico. Un campo generado por el servidor/sistema (p. ej. `number`/`github_url` que el addon de GitHub rellena tras el create outbound) ahora se OCULTA en el formulario de creación y se muestra DESHABILITADO (input muted, valor visible) en edición. Las vistas de lectura (tabla/kanban/detalle) no cambian.
- d0eb423: El modal de detalle de registro (`ViewRecordDialog` / `DynamicRecordDialog`) ahora renderiza los valores con los MISMOS display types "pro" que la tabla, en vez de texto plano genérico. Las primitivas de render de la tabla (`OptionBadge`, `RelationThumbnail`, `statusColorFor`, `useIsDarkTheme`) se extrajeron a un módulo compartido `display-value.tsx` que tabla y dialog consumen (cero copy-paste).

  El dialog ahora resuelve cada valor por el display type declarado (`cellStyle ?? type`), igual que la tabla:
  - opciones/select → Badge con color resuelto y label localizado
  - `cellStyle:'status'`/`'badge'` (ej. stage de kanban) → pill con color semántico y label traducido vía i18n del manifest, en vez de "backlog" crudo
  - `cellStyle:'url'`/`'link'` en columna de texto (ej. `github_url`) → enlace clickeable en pestaña nueva, truncado
  - `cellStyle:'datetime'` en columna numérica/epoch (ej. `synced_at`) → fecha formateada con timezone de la org, no dígitos crudos
  - arrays de labels/tags → fila de badges (con color cuando el label trae `color`)
  - creator/avatar → nombre + avatar

## 23.2.1

### Patch Changes

- d578fe0: Localiza los toasts de CRUD estándar (eliminar, crear, actualizar, borrado masivo, subida de imagen) al español vía i18n con `defaultValue`, en lugar de mostrar el `message` en inglés que devuelve el backend. Los mensajes de acciones declarativas de addons ahora pasan por `t()` por si son claves i18n.

## 23.2.0

### Minor Changes

- 68a6844: Scroll infinito con carga incremental en DynamicKanban y DynamicTable,
  respetando la búsqueda y los filtros activos. Cero cambios de backend: se apoya
  en el `page`/`per_page` que ya expone `/data/:model`.
  - **Primitivos compartidos (`use-infinite-scroll`):** `dedupeById` (append puro
    que descarta ids ya presentes, estable en identidad cuando no hay altas) y
    `useInfiniteScrollSentinel` (IntersectionObserver sobre un sentinel; lee
    `onLoadMore`/`disabled` por ref para no recrear el observer en cada render;
    degrada a no-op donde no hay IntersectionObserver). Los usan ambas vistas.
  - **Kanban incremental por lane:** una página global inicial (`pageSize`, 50 por
    defecto) pinta el tablero agrupado —y captura naturalmente la lane
    "sin asignar"— y luego cada lane rellena SU propia etapa al acercarse el
    scroll al fondo (`f_<group_by>=<stage>&page=n&per_page=lanePageSize`, 25 por
    defecto, sobre los filtros activos), con dedup por id y un skeleton chico al
    fondo. El contador del header muestra el total real de la etapa cuando la
    respuesta trae `meta.total` (`count/total`), si no el cargado. Cambiar
    filtros/búsqueda resetea la paginación de todas las lanes. El drag&drop
    optimista ajusta los totales de origen y destino (`applyLaneTotalsOnMove`)
    para que las lanes parciales sigan mostrando un `count/total` veraz, y los
    revierte si el PUT falla.
  - **Tabla opt-in (`infiniteScroll?: boolean`, default `false`):** la paginación
    clásica queda intacta salvo que se active. Con el flag, un sentinel al fondo
    del contenedor de scroll pide la siguiente página y APPENDEA filas (dedup por
    id); el pager clásico se reemplaza por un indicador "N de total". Cambiar
    filtros/orden/búsqueda resetea a la página 1 y limpia el acumulado. El footer
    de totales (`/aggregate`) no cambia.

### Patch Changes

- Updated dependencies [68a6844]
  - @asteby/metacore-ui@2.9.1

## 23.1.0

### Minor Changes

- 08e18bf: Paridad de la experiencia pro de filtros en DynamicTable (vista tabla de los
  módulos dinámicos), igualando al kanban.
  - **Prefetch de facetas en la tabla:** al resolver la metadata se precargan en
    paralelo (dedup por firma, `allSettled`) las facetas de todos los campos facet,
    sembrando sus `options`. Abrir el filtro de una columna de texto en el header
    ya muestra el combobox con valores + counts al instante, sin "Cargando…"; el
    spinner queda solo para el refetch con búsqueda.
  - **i18n de opciones en la tabla:** las opciones (stages y cualquier key i18n del
    manifest) se traducen con `t(label, {defaultValue})` en runtime-react antes de
    pasarlas al ui package, tanto en los filtros de header como en los chips y
    resúmenes de valor.
  - **Fila de chips de filtros activos sobre la tabla:** debajo de la toolbar,
    removibles ("Campo: valor(es) ×" + "Limpiar todo"), con el color del valor
    cuando aplica (p.ej. la etapa). Extraído a un componente compartido
    `FilterChipsRow` (con `summarizeFilterValues`/`chipValueColor`/
    `translateOptionLabels`) reusado por el kanban y la tabla — sin duplicar.
  - **Stage-select en la tabla:** la columna `group_by`/stage sin opciones propias
    ofrece el select con las etapas del pipeline (traducidas, con color), no un
    cuadro de texto — sale del motor compartido; confirmado con test.
  - **Header de lane del kanban:** los botones de búsqueda y embudo se ven SIEMPRE
    (se quitó el hover-reveal, que nadie descubría) en muted con hover a foreground.
    El embudo muestra un badge numérico con la cantidad de valores/filtros
    aplicados en esa lane (como el badge del botón Filtros de la toolbar); la lupa
    tiñe a primary + dot cuando hay búsqueda activa.

## 23.0.0

### Patch Changes

- 25a78e7: Fixes del embudo por columna del kanban (LaneFilterButton).
  - **Precarga de opciones dinámicas:** el value-picker del embudo ahora usa el
    MISMO combobox pro que el Sheet — si el campo elegido tiene options estáticas
    o `loadOptions` (facet), renderiza el combobox multi-select con carga lazy
    (counts, buscador "Buscar valores...", estados de carga). Antes un campo facet
    (p.ej. "Repo") caía al input crudo "Valor..." porque sus options aún no
    estaban cargadas. Solo cae a input de texto cuando el campo es texto libre sin
    facets. Nuevo componente compartible `FilterValueCombobox` en
    `@asteby/metacore-ui`. El filtrado del lane sigue client-side: igualdad/IN
    para valores de select/facet, substring para texto libre.
  - **Traducción de opciones:** las opciones de Stage (y cualquier option con key
    i18n del manifest) se traducen con `t(label, {defaultValue})` en runtime-react
    ANTES de pasarlas al control (ColumnFilterControl vive en ui, sin i18n). Aplica
    al embudo, al Sheet, a los chips y a los resúmenes de valor; el valor activo de
    stage se muestra traducido y con su color.
  - **Diseño del popover del embudo:** select de campo y control de valor a ancho
    completo, popover más ancho (`w-72`), combobox con borde redondeado, botones
    Limpiar/Aplicar full-width en fila — al nivel del resto del rediseño.
  - **Prefetch de facetas:** al resolver la metadata se precargan en paralelo las
    facetas de TODOS los campos facet (un `api.get` por campo, dedupeado por firma,
    `allSettled` para que un campo con error no rompa el resto), sembrando el cache
    del loader y poblando las `options` del `ColumnFilterConfig`. Así el popover
    del Sheet y el value-picker del lane abren instantáneos con valores + counts,
    sin "Cargando…"; el spinner queda solo para el refetch con búsqueda (`q`).
    `useFacetLoaders` ahora expone `prefetchFacets` y `facetOptions`.

- Updated dependencies [25a78e7]
  - @asteby/metacore-ui@2.9.0

## 22.0.0

### Minor Changes

- bd30e57: Filtros pro para tabla y kanban dinámicos.
  - **Etapa como select (kanban/tabla):** una columna `group_by` sin opciones
    propias hereda las etapas del pipeline (`metadata.stages`, con su color) como
    un select real en lugar de caer a un cuadro de texto "Contiene...".
  - **Filtros por facetas:** las columnas de texto filtrables se convierten en un
    selector de valores (`filterType: 'facet'`) que carga de forma perezosa los
    valores distintos + su conteo desde `GET /data/:model/facets` al abrir el
    popover, con búsqueda server-side. Degrada con gracia al input "Contiene..."
    (ILIKE) si el endpoint falla, devuelve vacío o no está disponible, y mantiene
    ese affordance de texto libre incluso cuando hay opciones. Las columnas de
    texto largo (`body`/`description`, `cellStyle: truncate-text`, tipos
    json/long_text) se quedan como texto plano. Nuevo `ColumnFilterControl`
    `loadOptions` y `FilterOption.count` en `@asteby/metacore-ui`; hook compartido
    `useFacetLoaders` y `filterType: 'facet'` en `@asteby/metacore-runtime-react`.
  - **Búsqueda por columna del kanban:** cada lane tiene un icono de búsqueda que
    expande un input inline (autofocus, colapsa con Escape) filtrando client-side
    las tarjetas de esa columna por título y valores de campo visibles. Convive y
    se combina (AND) con el embudo por campo, que ahora ofrece un select de
    valores cuando el campo tiene opciones conocidas.
  - **Panel de filtros rediseñado (nivel Linear/Notion):** el Sheet deja de ser
    una lista de botones grises idénticos: cada campo es una fila tipo settings
    con icono por tipo de dato (Hash número, Calendar fecha, CircleDot etapa, Tag
    select/facet, ToggleLeft boolean, Type texto), label y resumen del valor
    activo a la derecha ("Cualquiera" en muted si no hay). Nueva variante
    `ColumnFilterControl` `variant='row'` con props `icon` y `valueSummary`.
    Popovers con `rounded-xl`, sombra, header del campo (el input "Contiene..."
    nunca es contenido crudo sin jerarquía), opciones con checkbox + dot de color
    - count a la derecha. Filtros con selección agrupados arriba, resto
      alfabético, footer sticky con conteo. Fila de chips activos removibles bajo la
      toolbar (con dot de color del valor, p.ej. color de la etapa) y "Limpiar
      todo". Header de lane del kanban con acciones (buscar/embudo) en hover-reveal
      para un board limpio. Pensado dark-mode-first (muted/accent del theme).

  La URL del endpoint de facetas se deriva como el endpoint de agregados de
  DynamicTable: `<endpoint>/facets` (o `/data/<model>/facets` como fallback), así
  funciona tanto con `endpoint="/data/:model/me"` como sin él.

### Patch Changes

- Updated dependencies [bd30e57]
  - @asteby/metacore-ui@2.8.0

## 21.1.0

### Minor Changes

- 2f21e1e: feat(kanban): agrupar filtros globales en un sheet lateral + filtro por columna
  - **Filtros globales** dejan de spillear como chips inline: ahora un botón "Filtros"
    (con contador de activos) abre un **sheet lateral** con todos los controles apilados
    (mismo motor server-side `useDynamicFilters`). La búsqueda global queda inline.
  - **Filtro por lane (stage):** cada columna tiene un icono de embudo → elige un campo
    - un valor y **filtra solo las cards de ese stage** (client-side, instantáneo, sin
      refetch). Un indicador bajo el header muestra el filtro activo (campo: valor) con
      un botón para limpiarlo; el header muestra `filtradas/total`.

## 21.0.0

### Minor Changes

- 84aeaf2: feat(kanban): dynamic column filters on DynamicKanban

  The board now filters like its DynamicTable sibling. A filter bar above the
  lanes exposes a global search box plus one chip per filterable field (from
  `metadata.filters[]` and every `filterable` column), driving the SAME
  server-side `f_<key>=<op>:<value>` / `search` params — so a model's table and
  kanban views filter identically.
  - **ui**: extracted the per-column filter popover into a new, TanStack-agnostic
    `ColumnFilterControl` (select/boolean/dynamic_select/text/number_range/
    date_range). `FilterableColumnHeader` now delegates its filter UI to it
    (behavior unchanged); it also powers the kanban's labeled filter chips.
  - **runtime-react**: new `useDynamicFilters(metadata)` hook owning the filter
    state, option prefetch, config derivation and param serialization (factored
    out of DynamicTable's inline logic). `DynamicKanban` consumes it and gains a
    `defaultFilters` prop for parity with DynamicTable.

### Patch Changes

- Updated dependencies [84aeaf2]
  - @asteby/metacore-ui@2.7.0

## 20.1.7

### Patch Changes

- 649de1b: fix(kanban): card "…" actions (Ver / Editar / Eliminar / custom) now work and are permission-gated

  The per-card kebab menu on the kanban board forwarded the raw action object to a
  no-op, so clicking Ver/Editar/Eliminar did nothing, and the menu was not filtered
  by permission. The dispatch logic was extracted from `DynamicTable` into a shared
  `useDynamicRowActions` hook (delete-confirm dialog, view/edit → host `onAction`
  string contract or the built-in record dialog, link → navigate, custom →
  ActionModal) that both renderers now use, so a kanban card behaves identically to a
  table row. The card actions are resolved through the new `resolveRowActions` helper
  — the same capability gate (`useCan`/`gateTableMetadata`) and implicit View/Edit/
  Delete trio materialization the table's action column uses — so an action the user
  lacks permission for no longer appears. `DynamicKanban` gains an optional
  `onAction(action: string, row)` prop mirroring `DynamicTable`.

## 20.1.6

### Patch Changes

- 0ff3d4e: fix(kanban): fixed-width lanes (horizontal scroll, no squish) + drag preview matches card

  Lanes were `flex-1 min-w-[220px] max-w-[320px]`, so with many stages they compressed
  to a cramped width. They're now a fixed `w-[300px] shrink-0` so columns keep a
  comfortable width and the board scrolls horizontally instead of squishing. The drag
  overlay was a fixed `w-72` that no longer matched the in-lane card; it's now
  `w-[284px]` (lane width minus the column padding) so a dragged card is the same size
  as it sits in the column.

## 20.1.5

### Patch Changes

- 5b7fd84: fix(kanban): constrain cards to the lane width so they stop spilling out of the stage

  The lane used a Radix ScrollArea whose viewport wraps content in a `display:table`
  element that shrink-to-fits the widest card. Once card text wrapped freely (no
  line-clamp) the cards grew to their natural content width and overflowed the
  column. Replaced the ScrollArea with a plain `overflow-y-auto` block and gave the
  card `w-full min-w-0`, so every card fits the lane and its text wraps inside it.

## 20.1.4

### Patch Changes

- 9e50db5: fix(kanban): cards stretch to fit their content instead of clamping

  The card title and field values were `line-clamp-2` (cut to two lines + ellipsis).
  Per product feedback the cards should grow DOWNWARD to show their full content and
  never cut text. Removed the clamps so title and fields wrap fully (`break-words`
  keeps long tokens from overflowing horizontally) and the card grows as tall as it
  needs; the column's ScrollArea already scrolls when a lane gets long.

## 20.1.3

### Patch Changes

- 8c6635c: fix(dynamic-table): preserve `view`/`group_by` in the URL when the table syncs its state

  The table's url-sync rebuilt the query string from scratch (only its own
  page/sort/filter keys) and `replaceState`d it, wiping the route-owned
  `view`/`group_by` params. On a same-model board↔list pair (e.g. github's Board
  `?view=kanban` vs Issues `?view=table`) this stripped `?view` on mount, so the
  URL went bare and the sidebar active-state fell back to the model default —
  highlighting the wrong sibling until you clicked again. The sync now carries
  `view`/`group_by` through so the open entry stays highlighted on a single click
  and `?view` deep-links survive table interaction.

## 20.1.2

### Patch Changes

- 3d0a624: fix(kanban): wrap long card field values to 2 lines + ellipsis instead of a 1-line hard cut

  Kanban card fields rendered each value on a single `truncate` line, so a long
  text field — e.g. a github Issue whose title lands in a _field_ because the first
  text column (`repo`) is picked as the card title — was hard-cut mid-line and lost
  most of its content. Field values now `line-clamp-2 break-words`, so they grow to
  two lines and then ellipsis cleanly, matching the title's treatment.

## 20.1.1

### Patch Changes

- eb6c65f: Kanban responsive board + cards truncate; sidebar nav lights the default view on a view-less landing

  Two frontend UX fixes reported against the ops board.

  **Kanban now adapts instead of overflowing (`@asteby/metacore-runtime-react`).**
  `DynamicKanban` lanes were fixed-width (`w-72 shrink-0`), so with 4+ stages the
  last lane was clipped off-viewport and long card text was cut by the card edge
  with no ellipsis. Lanes are now responsive — `flex-1 min-w-[220px] max-w-[320px]`
  — so they shrink to fit the available width and only scroll horizontally when
  they genuinely can't fit. Card titles now `line-clamp-2 break-words` and the
  secondary field rows carry `min-w-0` so long values ellipsize _inside_ the card
  rather than being clipped by the border. The optimistic drag-to-move (PUT
  `<base>/<id>`) is untouched.

  **Sidebar nav active-state on the default/view-less landing (`@asteby/metacore-ui`,
  `@asteby/metacore-starter-core`).** Landing on a model's bare list surface
  (e.g. `/m/github_issues?per_page=15` — a transient param, no `view`) lit
  _neither_ the "Tablero" (`?view=kanban`) nor the "Issues" (`?view=list`) nav
  item, because the empty view bucket matched neither sibling's explicit view.
  `checkIsActive` now treats the empty/`view=list`/`view=table` buckets as
  "default-equivalent": a view-less current URL lights the list/default item while
  the board (`?view=kanban`, never a default bucket) stays mutually exclusive. The
  prior Board-vs-Issues exclusivity, `f_` filter and transient (page/sort/search)
  behaviour are all preserved (18 matcher tests, +4 new). Ported to the
  `starter-core` scaffold's embedded copy for parity.

- Updated dependencies [eb6c65f]
  - @asteby/metacore-ui@2.6.1

## 20.1.0

### Minor Changes

- 8de09a9: DynamicKanban: traduce el label de cada etapa via i18n (`t(stage.label)` con fallback al valor crudo) — antes mostraba la key cruda (ej. `integration_github.stage.backlog`) en vez de "Backlog". Y da min-height a las lanes para que el scroll horizontal del board quede abajo en vez de flotar cuando las columnas están vacías.

### Patch Changes

- 8de09a9: fix(kanban): el drag-to-move ya no duplica `/me` en el PUT (causaba 404 "No se pudo mover la tarjeta"); el board respeta el ancho del padre (`min-w-0`) y deja de desbordarse horizontalmente.

## 20.0.0

### Minor Changes

- dcd95c3: DynamicKanban: traduce el label de cada etapa via i18n (`t(stage.label)` con fallback al valor crudo) — antes mostraba la key cruda (ej. `integration_github.stage.backlog`) en vez de "Backlog". Y da min-height a las lanes para que el scroll horizontal del board quede abajo en vez de flotar cuando las columnas están vacías.
- 3f41073: Sidebar nav: exact, view-aware active-state so sibling navs over the same model light up one at a time

  The `NavGroup` active-state matcher (`checkIsActive`) now treats `view`/`group_by`
  query params as the _identity_ of a view-style nav item. Two navs over the same
  model that differ only by their view — e.g. a "Board" (`?view=kanban&group_by=stage`)
  and an "Issues" (`?view=list`, or a query-less default list) — are mutually
  exclusive: only the item whose view identity equals `currentHref` stays active,
  fixing the bug where both lit up at once.
  - `@asteby/metacore-ui`: the matcher is extracted into a pure, React-free
    `layout/nav-active` module (`checkIsActive`, `splitHref`, `declaredFiltersMatch`,
    `VIEW_PARAMS`) and re-exported from `@asteby/metacore-ui/layout` for hosts and
    unit tests. `f_` filter and transient (page/sort/search) highlight behaviour is
    unchanged — a query-less link still highlights under filters/pagination, and
    per-status entries still light up one at a time.
  - `@asteby/metacore-starter-core`: the scaffold's `nav-group` matcher gains the
    same view/query/filter-aware logic.
  - `@asteby/metacore-runtime-react`: `DynamicView` now reads the active view from
    the per-nav signal — an explicit `view` prop (host router) or the `?view=`
    query — and prefers it over the model-level `metadata.view_type`, so the same
    model can route `?view=kanban` to `DynamicKanban` and `?view=list` to
    `DynamicTable` with no per-model metadata change. New pure helpers
    `readViewFromSearch` / `resolveActiveView` are exported.

### Patch Changes

- Updated dependencies [3f41073]
  - @asteby/metacore-ui@2.6.0

## 19.0.0

### Major Changes

- feat(kanban): new `DynamicKanban` view-type renderer, a sibling of `DynamicTable` sharing the same contract (`model` + `endpoint` + injected `ApiProvider`). Reads `view_type`/`group_by` from the table metadata (RFC §1.2) and derives board lanes from the model-level `stages[]` (or, as a fallback, the `group_by` column's status `options`). Records are fetched through the same `/data/:model` path and bucketed by `row[group_by]`; cards render through the existing `ActivityValueRenderer` (title + 2-3 fields) and reuse the `ActionModalDispatcher`/`useModelActions('row')` plumbing for the per-card action menu.

  Drag-to-move (via `@dnd-kit/core`) is **optimistic**: dropping a card into another lane mutates local state immediately and fires `PUT /data/:model/me/:id { <group_by>: <dest> }`; on failure the move reverts and a toast surfaces — sidestepping the "refetch loses scroll/selection" gap. When the metadata declares `transitions[]`, a card may only drop into a stage reachable from its current one (disallowed lanes dim and reject the drop; the kernel still validates server-side).

  Also adds `DynamicView`, a metadata-driven dispatcher that routes `view_type === 'kanban'` → `DynamicKanban`, else → `DynamicTable`, plus the pure helpers `deriveStages`, `groupByStage`, `isTransitionAllowed`, `applyOptimisticMove`, `selectCardColumns`, `resolveViewRenderer`. New `TableMetadata` fields (`view_type`, `group_by`, `stages`, `transitions`) and `StageMeta`/`StageTransition` types are purely additive. New deps: `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`.

## 18.28.3

### Patch Changes

- e5e9fca: feat(action-modal): a field-action modal now renders the acted-on record's related-lists (model metadata.relations) below the form, as read-only context — e.g. the reception history of a transfer shown right inside the "Recibir" modal. Create actions (no record) render nothing; reuses the same DynamicRelations the detail view uses.

## 18.28.2

### Patch Changes

- 1896101: fix(line-items): non-select cells (number/text/date/switch/select/textarea) now honor a per-field `readonly` flag (set via PrefillSpec.lock), rendering disabled. Lets a receive-goods modal show read-only progress columns (ordered / already-received) alongside the editable qty.

## 18.28.1

### Patch Changes

- f346352: fix(line-items): a locked dynamic_select no longer flashes the raw id while its label is resolving — it shows a loading hint, then the name + thumbnail, instead of String(value).

## 18.28.0

### Minor Changes

- d3b7060: feat(line-items): a PrefillSpec can `lock` item-field columns — locked dynamic_select cells render as a resolved, read-only NAME (eager option fetch, never the raw id) instead of an editable picker. Used for receive-goods/partial-reception lines whose product is dictated by the source document; the create flow (no prefill) stays fully editable.

## 18.27.0

### Minor Changes

- b71dcc0: feat(action-modal): line-items fields can prefill their rows from the acted-on record. A field whose `default` is a `PrefillSpec` (`{$prefillFromRecord, map, remaining}`) seeds one row per record array entry, copying mapped keys and computing a remaining quantity (`of - minus`), dropping fully-satisfied rows. Enables receive-goods/partial-reception modals (e.g. inventory transfers) to open pre-loaded with the pending lines instead of empty. Decoupled: the SDK only projects a record array into the field's item_fields.

## 18.26.0

### Minor Changes

- d0056f1: Activity log (record history) renders jsonb line items as a table and localizes
  relation field labels.
  - **Line-items render as the shared `CollectionCell` mini-table** instead of raw
    `JSON.stringify`. A jsonb array-of-objects value (e.g. a transfer's `items`,
    directly or JSON-string-encoded) now shows a localized mini-table with
    resolved relation chips (when the backend injects the `{value,label,image}`
    siblings into the snapshot) — matching the detail view. Uses the column's
    declared `item_fields` when present.
  - **Relation field labels localize.** `resolveColumn` now matches the `*_id`
    twin of a resolved relation key (`destination_warehouse` →
    `destination_warehouse_id`), so the diff "Campo" uses the localized column
    label ("Almacén destino") instead of humanizing the key in English
    ("Destination Warehouse").

## 18.25.0

### Minor Changes

- adb1c52: `CollectionCell` renders resolved relation references as "pro" chips in EVERY
  path — including the schema-less generic one.

  Previously only the declared-`item_fields` path resolved a jsonb line-item ref
  (e.g. `product_id`) to a relation chip. The generic path (used by the full-page
  record detail and any jsonb without a declared schema) dumped the
  backend-injected resolved sibling object as raw `"{…}"` AND showed the raw uuid
  in a duplicate column. Now the generic path:
  - detects the backend-injected `{ value, label, image }` ref siblings,
  - renders them as the same relation chip (subtle tint + thumbnail or entity icon
    - name) the FK table columns use, and
  - hides the raw `<key>_id` twin column,

  so an unconfigured jsonb line-items blob reads as first-class relations
  (foto/nombre) instead of uuid soup. The shared chip is extracted as `RefChip`
  and reused by the schema (`ItemFieldCell`) and generic paths.

## 18.24.0

### Minor Changes

- 39c43ea: jsonb line-item `ref` cells render as relation chips (icon/photo + name).

  In `CollectionCell` (table popover, inline detail view, and the read-only edit
  field), a resolved ref sub-field — e.g. `product_id` inside a transfer's `items`
  — now renders with the same "pro" relation look the FK table columns use: a
  subtle deterministic tint, the resolved record's thumbnail (product photo / logo
  / avatar, resolved via the threaded `getImageUrl`) or a generic entity icon
  fallback, and the resolved name — instead of a truncated uuid.

  `CollectionCell` gains an optional `getImageUrl` prop, threaded from the columns
  factory and from the record dialog's `ImageUrlContext`. Backend-agnostic: it
  drives off the backend-injected `{ value, label, image }` sibling; an unresolved
  ref still falls back to the scalar value.

## 18.23.0

### Minor Changes

- dc5e552: Polish the generic record EDIT dialog (`DynamicRecordDialog` mode='edit'),
  fixing two prod issues that affected every module using it (transfers, orders,
  customers):
  - **jsonb line-items render read-only instead of "[object Object]".** A field
    that is a jsonb line-items column (declares `item_fields`, or its value is an
    array/plain object) is no longer rendered as a broken text input. The edit
    form now renders it read-only with the same inline `CollectionCell` table the
    detail view uses — localized headers + resolved ref labels — plus a
    translatable "Solo lectura" hint (`datatable.readOnly`). These are
    action-built documents; field-by-field array editing stays out of scope.
  - **FK selects show the related record's name, not the raw uuid.** A
    `dynamic_select` / `ref` field in edit mode now seeds its trigger from the
    backend-injected relation sibling (`source_warehouse_id` →
    `source_warehouse: { value, label }`, the key without `_id`) via the existing
    `DynamicSelectField` `seedOption` prop, so an existing selection displays the
    label immediately without waiting for a lookup. Falls back to the raw value
    (today's behaviour) when no sibling is present; creating/changing the
    selection is unchanged.

  `EditField`, `isLineItemsField`, and `fkSeedOption` are exported from the
  dialogs module.

## 18.22.0

### Minor Changes

- 24cced0: The read-only record detail view now renders jsonb line-items with the same pro
  rendering as the table instead of raw `JSON.stringify`. `CollectionCell` gains a
  `variant?: 'badge' | 'inline'` prop (default `'badge'` = unchanged behaviour);
  `'inline'` renders the mini-table / pair-list / scalar-list directly, with no
  badge or popover, for the full-width detail dialog. The detail view's
  `StructuredViewValue` delegates to `<CollectionCell variant="inline" …>`,
  threading the field's `item_fields` schema plus locale + translator: an
  `item_fields` schema drives localized headers + resolved ref labels (the
  injected `{ value, label }` sibling — product name instead of the raw uuid),
  and without a schema it falls back to a localized mini-table / pair list. The
  "—" empty marker is preserved.

## 18.21.0

### Minor Changes

- 53950ed: CollectionCell renders jsonb line-items from a declared sub-field schema when
  the column carries one (`col.itemFields` / snake `col.item_fields`, kernel v3
  `item_fields`). Headers use the schema's already-localized `label` verbatim (in
  the declared order, no prettify/translate); `ref` columns resolve to the
  backend-injected sibling label — the FK key without `_id` (`product_id` →
  `product`), else `<key>_label` — showing the resolved name instead of the raw
  uuid (`{ value, label }` → `label`, bare string → itself, missing → truncated
  uuid fallback). The badge count noun stays locale-aware. When no schema is
  present the generic dict/prettify behaviour is unchanged. `itemFields` is
  threaded from the dynamic columns factory callsite.

## 18.20.0

### Minor Changes

- 6ec7baf: CollectionCell is now locale-aware: jsonb/array popover headers and the item
  count noun render in the org's language. Resolution per key: host `t(rawKey)`
  override → built-in es/en dictionary of common data/commerce keys (product_id,
  quantity, price, total, name, sku, …) → snake→Title prettify fallback. Count
  noun localizes (es: ítem/ítems). Locale + translator are threaded from the
  dynamic columns factory; defaults to English when absent.

## 18.19.0

### Minor Changes

- de0b4bb: Add a generic `CollectionCell` renderer for jsonb / array / object table-cell values.

  Previously the `default:` branch of `defaultGetDynamicColumns` rendered such
  values as raw `JSON.stringify(value)`, which was unreadable. Every jsonb column
  now renders a compact, brand-neutral, dark-mode-friendly cell with no per-addon
  config:
  - **Array of objects** (e.g. line items): a count Badge (`2 ítems`) that opens a
    Popover mini-table — columns are the prettified union of row keys, cells go
    through a shared `formatScalar` (uuid/long strings truncated, booleans as
    ✓/✗, nested shapes summarized).
  - **Array of scalars**: first few joined inline with a `+N` overflow, full list
    in the popover.
  - **Plain object**: first few `key: value` pairs inline, all pairs in the popover.
  - **null / empty**: muted `-`.
  - JSON-string values are defensively parsed; unparseable strings are truncated.

  Exports `CollectionCell`, `formatScalar`, `prettifyKey`, and `CollectionCellProps`.

## 18.18.0

### Minor Changes

- be0d2b8: Dependent (cascading) options for declarative pickers. A field/item_field may
  declare `dependsOn` (camelCase) / `depends_on` (snake_case) naming another field
  in the same action form — a header field (e.g. `source_warehouse_id`) or a
  sibling row cell — whose current value scopes this picker's options. The value
  is forwarded to the options endpoint as `filter_value` (`useOptionsResolver`
  gains a `filterValue` arg) and the picker re-fetches when it changes, clearing
  the stale selection. While the depended-on field is empty the picker is disabled
  with an overridable hint. Header form context flows down through
  `DynamicLineItems` → `CellRenderer`/`RefCell` so a line-items cell can depend on
  a header field, not just same-row values. Option `description` (e.g. available
  qty) is now shown in the line-items `RefCell` select as well as
  `DynamicSelectField`.

  A field/item_field may also carry an `optionsConfig` (camelCase) /
  `options_config` (snake_case) object — the kernel's enriched options routing,
  shaped `{ type, source, filter_by, value, label_ref, description }`. When it
  declares a `source`, the picker queries that SOURCE model instead of the field's
  `ref`: URL `/options/<source>` with query field `<value ?? field.key>` and the
  cascade `filter_value`. Without `optionsConfig.source` the picker keeps its
  `ref`-based behaviour (retrocompat). New `getOptionsConfig` / `resolveOptionsSource`
  helpers (and `FieldOptionsConfig` type) are exported. Fully generic — no domain
  knowledge in the SDK.

## 18.17.3

### Patch Changes

- d2c92e1: Fix React #310: move flatten/order useMemo before the empty-state early return (conditional hook crashed on empty→populated)

## 18.17.2

### Patch Changes

- 714cc34: Dashboard: masonry (balanced CSS columns) layout — no blank cells; charts fixed-height, compact stat cards

## 18.17.1

### Patch Changes

- 211484b: Dashboard grid: compact KPI stat cards, dense fixed-row packing (charts span 2 rows), charts fill card height

## 18.17.0

### Minor Changes

- a6f5b98: Add the modular dashboard surface: `DashboardGrid` plus built-in widget
  renderers (stat, bar, line, area, pie, donut, list, progress) and a federated
  `kind:"custom"` path that renders through the `dashboard.widgets` slot inside the
  same card chrome.

  `DashboardGrid` renders the union of declarative + federated widgets in a
  responsive 4-column grid, honouring per-widget `size`, grouping/ordering, batch
  data loading with per-widget skeletons, isolated per-widget errors, a pro global
  empty state, and permission gating via `useCan` (no provider / `isAdmin` ⇒
  everything visible). Charts use recharts with theme CSS-var colors (dark-mode
  safe); numbers reuse the org currency + locale formatting.

  New exports: `DashboardGrid`, `normalizeGroups`, the widget renderers, the
  `WidgetRenderer`/`WidgetSkeleton`/`WidgetCard`/`DeltaChip` primitives, the
  `formatWidgetValue`/`accentClasses` helpers, and the types `WidgetKind`,
  `WidgetSize`, `WidgetFormat`, `WidgetAccent`, `DashboardWidgetSpec`,
  `DashboardWidgetQuery`, `WidgetData`, `WidgetSeriesPoint`,
  `DashboardWidgetGroup`, `DashboardGridProps`, `DashboardGridStrings`,
  `LoadWidgetData`. Adds `recharts` as a dependency.

## 18.16.1

### Patch Changes

- c53d68f: PermissionsManager: the module picker is now a grouped combobox (same Popover + Command pattern as the role selector) instead of an always-visible flat list. The long list felt heavy in the left column; the combobox is compact, opens to the grouped+searchable modules (GENERAL, CLIENTES, PUNTO DE VENTA…), and shows the selected module with its icon. Selecting an option reveals its action grid on the right. Granted-count badges appear per option.

## 18.16.0

### Minor Changes

- cc4851a: PermissionsManager: la elección de módulo pasa de un **árbol con acordeones/folders** a una **lista plana idéntica al sidebar**.
  - Cada grupo se dibuja como un **header gris no colapsable** (uppercase tracking, estilo "Módulos"/"Sistema" del sidebar) seguido de sus módulos como **filas clickeables** (ícono + label + badge contador N/M). El click directo en una fila selecciona el módulo y muestra su grid de acciones a la derecha. CERO Collapsible/acordeón/folder. La búsqueda filtra las filas (accent/case-insensitive por label de módulo o título de grupo) y oculta los grupos sin coincidencias.
  - **Nuevo shape de entrada (desacoplado)**: `loadModules()` ahora puede devolver `{ groups: ModuleGroup[]; general: GeneralPermissionDef[] }` donde `ModuleGroup = { title: string; modules: ModuleDef[] }` (`title: ''` → sin header) y cada módulo es `{ key, label, icon?, kind: 'model' | 'screen', actions: ActionDef[] }`. La capability final es `${module.key}.${action.key}`; para pantallas no-modelo el host manda `key: 'screen.<navKey>'` + una acción `{ key: 'access', label: 'Acceder', icon: 'Eye', kind: 'screen' }` → capability `screen.<navKey>.access`.
  - **Retrocompat**: si `loadModules` devuelve el shape viejo `{ modules, general }` (flat, sin `kind`), se envuelve en grupos (agrupados por `addon_label`/`addon_key`, fallback "Sistema") y cada módulo se trata como `kind: 'model'`. Los hosts que aún mandan el shape viejo siguen funcionando.
  - Tipos exportados nuevos: `ModuleGroup`, `GroupedPermissionsCatalog`, `FlatPermissionsCatalog` y `kind` en `PermissionModuleDef`/`PermissionActionDef`. Helpers exportados: `normalizeCatalogGroups`, `flattenGroups`, `filterModuleGroups` (firma actualizada a `ModuleGroup`). Se eliminó `groupModules` (reemplazado por `normalizeCatalogGroups`).
  - Intacto: selector de rol limpio (edit/delete inline), permisos generales, dirty tracking + guardar (sync = set completo), guard de cambios sin guardar, i18n español, `createRole`/`updateRole`/`deleteRole` opcionales.

## 18.15.0

### Minor Changes

- cbcedd9: PermissionsManager: rediseño de UX para que la elección de módulo refleje el sidebar.
  - El selector de módulo plano se reemplaza por un **árbol jerárquico** agrupado por `addon_label` (acordeón colapsable, ícono por módulo, badge de acciones otorgadas N/M, búsqueda que filtra el árbol). Los módulos sin addon caen en el grupo "Sistema".
  - El selector de **rol** queda limpio: combobox con acciones de **editar** y **eliminar** inline (íconos lápiz/basurero a la derecha), sin el chip removible separado.
  - Estados claros del panel de acciones: "elige un rol" / "elige un módulo" / skeleton de carga; el grid se habilita en cuanto hay rol + módulo. El panel titula con el módulo activo y su addon.
  - Nuevo campo opcional `icon` en `PermissionModuleDef` (lucide) para mostrar el ícono del módulo en el árbol y el panel.
  - Helpers exportados nuevos: `groupModules`, `filterModuleGroups` (+ tipo `ModuleGroup`).

  Sin cambios en la firma de props de `PermissionsManager` (solo render interno; `PermissionModuleDef.icon` es aditivo/opcional).

## 18.14.0

### Minor Changes

- 184afb8: Permisos dinámicos rol × módulo × acción (Pieza C del contrato de permisos dinámicos).

  **Primitivas de runtime (`permissions-context`)**
  - `<PermissionsProvider permissions={string[]} isAdmin={boolean}>` — el host carga `/permissions/me` y monta el provider una vez en el root.
  - `useCan(): (capability: string) => boolean` — `isAdmin` ⇒ todo permitido; la lista permite la capability exacta o el wildcard `*`. **Sin provider montado devuelve siempre `true`**, así que los hosts existentes no cambian de comportamiento hasta que opten por el gating.
  - `usePermissionsActive()`, `makeCan()`, `modelCapability()`, `capabilityForActionKey()` (mapea `view→index`, `edit→update`) y `gateTableMetadata()` exportados para hosts con tablas propias.

  **`<PermissionsManager>` — vista pro "Permisos y Roles"**

  Transport-agnostic (loaders/mutators por props: `loadModules`, `loadRoles`, `loadRolePermissions`, `syncRolePermissions`, `createRole?/updateRole?/deleteRole?`). Panel de rol con selector buscable + chip removible y CRUD de rol (oculto si faltan los mutators), sección "Permisos Generales" (`general.*` del mismo rol), selector de módulo agrupado por addon y buscable, grid "Acciones permitidas" con ícono + label por acción, contador N/M, marcar-todo/limpiar, estado dirty visible y guardado que sincroniza el set completo del rol activo. Textos en español, estética shadcn del SDK.

  **Gating en las superficies dinámicas (solo con provider activo)**
  - `DynamicTable`: Exportar/Importar requieren `model.export|import`; las row actions (custom y el trío implícito Ver/Editar/Eliminar) se filtran por `can(lowercase(model).<action>)`.
  - `DynamicCRUDPage`: botón Crear/Exportar/Importar gated por `model.create|export|import`.
  - `ModelActionToolbar`: actions `table`/`create` filtradas por capability.

  Sin `<PermissionsProvider>` todo queda visible exactamente como hoy.

## 18.13.3

### Patch Changes

- b45b5b1: ActivityDiff: created/deleted events render as a true two-column grid (Campo + Valor) — the old layout emitted a placeholder cell plus a col-span-2 value into a 3-column grid, overflowing the row so the value wrapped below its label. RecordHistory gains `moduleLabel` so the event-header badge can show the localized model title (e.g. "Clientes") instead of the raw addon_key.

## 18.13.2

### Patch Changes

- b37e1d7: RecordHistory: event headers show the actor's photo, not just initials — `ActivityEvent` gains `actor_avatar` and the component renders it via the new `resolveAvatarUrl` prop (host resolves the storage path, e.g. ops' `getStorageUrl(path, 'avatars')`; identity fallback for absolute paths).

## 18.13.1

### Patch Changes

- 6b8f7b2: ActivityDiff: drop noise rows from history diffs — raw FK keys (`created_by_id`) are hidden when their resolved sibling (`created_by: {name,…}`) is present in the same snapshot (covers before/after and the changes {from,to} shape), and `deleted_at` joins the meta-key filter alongside id/created_at/updated_at/organization_id.

## 18.13.0

### Minor Changes

- bd619da: Activity/history polish + lucide icon cells:
  - `ActivityValueRenderer`: backend-resolved entity objects ({name,avatar,email} users, {value,label} relations) render as an avatar/name chip instead of raw JSON — covers the "Created By" row in a record's history diff. Relation chips also unwrap resolved objects.
  - `ActivityDiff`: a diff key now matches dotted display columns by base segment (`created_by` → `created_by.avatar`), inheriting the served label and rich renderer.
  - `RecordHistory`: new optional `onOpenEvent(event)` prop — shows an "open in activity log" button per event so hosts can deep-link to `/activity/:id`.
  - Image cells (`dynamic-columns` + record detail `ViewValue`): a value that is a lucide icon name (an addon's `icon` column, e.g. "Banknote") renders the glyph via `DynamicIcon` instead of a broken `<img>` (empty grey box). New `isLucideIconName` export.

## 18.12.1

### Patch Changes

- e568344: ViewValue: render structured jsonb values (objects/arrays without a label/name/title) as readable key→value pairs instead of "[object Object]" — e.g. a `fiscal_data` jsonb column on the record detail page. Plain objects become a humanized key/value list, primitive arrays a comma-joined line, nested structures a pretty-printed JSON block; empty structures render the "—" empty marker.

## 18.12.0

### Minor Changes

- e661c1f: Add `onRowClick` prop to `DynamicTable` — when provided, each data row becomes clickable (cursor-pointer) and calls `onRowClick(row)` on click. Clicks on the checkbox (select column) and action buttons are stopped from propagating so they do not trigger the row handler. Behaviour is unchanged when the prop is not supplied.

## 18.11.0

### Minor Changes

- 2cdb047: Add Activity / Time Machine components: `ActivityDiff`, `RecordHistory`, and
  `ActivityTimeline`.
  - `ActivityDiff` — renders the field-level diff of a single `ActivityEvent`
    (created/updated/deleted states, before→after per field, toggle all/changed).
  - `RecordHistory` — chronological timeline of all events for a single record,
    collapsible cards, embeddable in a record dialog "Historial" tab.
  - `ActivityTimeline` — global feed grouped by `correlation_id`, with client-side
    filters (model, actor, action, date range) and injectable `resolveColumns(model)`
    resolver so hosts supply metadata without any internal fetch.

  All three components are transport-agnostic (no fetch, no API calls) and reuse
  the existing display-type renderers (currency, status, date, boolean, relation
  chips, tags, color, url) via the new `ActivityValueRenderer` helper, keeping
  table cells and diff cells visually consistent.

  Also exports `ActivityValueRenderer` as a standalone pure renderer for use
  outside the activity components.

## 18.10.2

### Patch Changes

- 530ad31: The totals footer is now pinned to the bottom of the table box even with few
  rows (the table fills its container height and a spacer row absorbs the slack),
  instead of floating right under the last row.

## 18.10.1

### Patch Changes

- ea5e587: The dynamic table totals footer is now sticky (pinned to the bottom of the
  scroll area) so the column totals stay visible while scrolling the rows.

## 18.10.0

### Minor Changes

- 35289f7: feat(dynamic-table): table footer totals — a declarative per-column SUM over the FILTERED set

  A column opts into a footer total via its manifest `display_config.aggregate: "sum"` (mapped by the kernel to `styleConfig.aggregate` at runtime). `DynamicTable` now fetches those totals from a separate `${endpoint}/aggregate` endpoint that reuses the SAME filter/search params as the list (no sort, no pagination) — so the footer reflects the whole filtered set, not the visible page — and refetches whenever filters/search change.

  `<TableFooter>` renders one cell per visible column: aggregate-flagged columns show the total formatted with the SAME helpers the body cells use (currency columns → org currency via `resolveCurrency` + `formatNumber`, number columns honour `styleConfig.decimals`), every other column gets an empty cell, and the first column carries a "Total" label. The footer only renders when at least one column opts in and totals are present.

  New exports from `dynamic-columns`: `aggregateOf(col)` and `formatAggregateTotal(col, value, currency, locale)`.

## 18.9.0

### Minor Changes

- 5becc8e: Add a `reference` display type for SAP-style polymorphic source-document columns.

  A column declared `display: "reference"` (e.g. `inventory_movements.source_id`,
  whose target document varies by a `source_kind` discriminator) now renders a
  navigable chip resolved by the backend. The new `ReferenceCell` reads the
  resolved sibling `row[<key w/o _id>] = { value, label, kind, table }`: it shows
  the `label` when present, else a short id (first 8 chars of the value), and —
  when the sibling carries a target `table` and `value` — wraps the chip in a
  plain `<a href="/m/<table>/<value>">` so the host router navigates to the source
  document. Mirrors `RelationCell`'s chip look (subtle tint, dark-mode aware) and
  is domain-agnostic: any polymorphic FK carrying the `reference` renderer works
  without per-addon code.

## 18.8.0

### Minor Changes

- 266e3da: Add `OrgRuntimeProvider` (+ export `CurrencyContext`/`TimeZoneContext`/`useCurrency`/`useTimeZone`) so host apps can feed the org's display config (timezone, currency, image-url resolver) to EVERY nested renderer from one place. Standalone surfaces like the full-page detail view — which mount `DynamicRelations`/`DynamicTable` outside the record dialog — previously had no provider, so money fell back to USD and datetimes to the browser zone. Wrap the authenticated app root once for app-wide org consistency.

## 18.7.0

### Minor Changes

- 3b16664: `DynamicRecordDialog` now refetches its own parent record after a child relation
  row (line item, etc.) is created/updated/deleted, so server-recomputed
  declarative rollups (sub_total, tax_amount, total) appear in place without a
  manual page reload. Also exposes an optional `onChange` callback so hosts can
  invalidate their own list/detail query underneath the dialog.

## 18.6.0

### Minor Changes

- ed63683: Record dialog date fields use the real shadcn Calendar (react-day-picker) from
  `@asteby/metacore-ui` instead of the dependency-free native `<input type="date">`
  shim, and match datetime/timestamp(tz) types too. Empty/Go-zero dates
  (0001-01-01) now show the "Seleccionar fecha" placeholder instead of
  "31 de diciembre de 1".

## 18.5.0

### Minor Changes

- d7c792d: Render one_to_many relations as a rich table (headers + currency/image/date/badge cells)

  `OneToManyRelation` now renders the child list as a real metadata-driven table
  using the same metacore-ui `<Table>` primitives and the exact
  `makeDefaultGetDynamicColumns` cell factory as `<DynamicTable>`, instead of a
  bare flex grid of unlabeled values. Line items now get column headers, money in
  the org currency right-aligned (e.g. `100,00 MXN`), FK thumbnails + labels,
  dates in the org timezone, status/option badges and creator names — matching
  the main dynamic table. The inline edit (DynamicForm dialog) and delete
  (AlertDialog) actions are preserved as a trailing actions column.

  The org `timeZone`/`currency` contexts were extracted from
  `dialogs/dynamic-record` into a shared `org-runtime-context` module so the
  relation table can consume them without a circular import. `ManyToManyRelation`
  is unchanged.

## 18.4.0

### Minor Changes

- c7fb1ad: Org-currency-aware money formatting in dynamic tables + the record dialog.

  `<DynamicTable>` and `<DynamicRecordDialog>` now accept an optional `currency`
  prop (the org's ISO-4217 code, e.g. `MXN`, threaded from org config like
  `timeZone`). Money columns (`type:'number'` + `cellStyle:'currency'`) without an
  explicit per-column currency now fall back to the org currency instead of
  hardcoded `USD` — `resolveCurrency(col, orgCurrency)`. The record dialog, which
  previously showed raw numbers, now formats money fields as a currency string in
  the view renderer: a field is treated as money when the backend stamps
  `cellStyle:'currency'`, or — as a robustness fallback mirroring the backend's
  `inferDisplayCellStyle` — when it's numeric and its key matches the money
  heuristic (`price`/`amount`/`total`/`cost`/`subtotal`/`balance`/`paid`, as the
  whole key or a `_<m>`/`<m>_` affix). Editable inputs stay numeric.

## 18.3.0

### Minor Changes

- fc14b4f: Relation (one_to_many) cells now show the FK product image: when an FK column's backend-resolved sibling carries an `image`, the relation row renders a thumbnail + label instead of plain text. The nested line-item edit form drops server-managed/audit columns (`id`, `created_at`, `updated_at`, `deleted_at`, `created_by(_id)`, `updated_by(_id)`) so they no longer render as `[object Object]` inputs, and the nested `dynamic_select` is seeded with the existing value's label/image from the initial record so the trigger shows the name + thumbnail instead of a raw UUID. The image-url resolver context moved to its own `image-url-context` module to avoid a circular import.

## 18.2.0

### Minor Changes

- 3cd35a1: Consolidate the record dialog into the SDK: tz-aware dates + FK image/label in
  view & edit; ops consumes.

  `DynamicRecordDialog` (the single, SDK-owned declarative record modal) absorbs
  the improvements that had diverged into the ops fork and adds parity-plus:
  - **tz-aware dates** — date/datetime/timestamp fields render via the SDK's
    `formatDateCell(value, renderAs, locale, timeZone?)`; a new optional
    `timeZone` prop pins instants to the org IANA zone (pure `date` to UTC) instead
    of hand-rolled `toLocaleDateString`.
  - **FK image/label** — relation fields (`ref`/`searchEndpoint`/`dynamic_select`
    or any `*_id`) render a read-only `OptionLead` (thumbnail / icon / color dot) +
    resolved label in **view** mode, and the searchable `DynamicSelectField` picker
    in **edit** mode. Resolution prefers the table-served sibling object, falling
    back to the canonical options endpoint.
  - **resolved objects, nil-UUID, created_by avatar** — `{value,label}` / `{name}`
    relation & user objects render their label (never raw JSON); the nil UUID
    elides to an em-dash; `created_by`/avatar resolvers show name + avatar.
  - **pro option badges** — enum/option fields render the served color/icon.
  - **one_to_many child panels** — `DynamicRelations` (line items, etc.) below the
    scalar fields in view (read-only) and edit (add/edit/delete), skipped on create.
  - **instant render** via `initialRecord` seeding, `onOpenFullPage` footer link,
    localized titles/messages, and `onSaved(record)` handing back the persisted row.

  New optional props: `getImageUrl`, `timeZone`, `onOpenFullPage`, `initialRecord`.
  `onSaved` now receives the persisted record. `ViewValue` and the `FieldDef` /
  `FieldOption` / `GetImageUrl` types are exported so hosts can reuse the view
  renderer (e.g. a full detail page). Fully backward compatible.

## 18.1.0

### Minor Changes

- 4e601ec: Org-timezone-aware date display in dynamic tables.

  `formatDateCell` and the column factory (`defaultGetDynamicColumns` /
  `makeDefaultGetDynamicColumns`) now accept an optional IANA `timeZone`, and
  `DynamicTable` exposes a matching `timeZone` prop. When provided, datetime /
  timestamp(tz) cells are rendered in that zone via the native
  `Intl.DateTimeFormat` (instead of the viewer's browser zone), so instants no
  longer day-shift; pure `date` columns are pinned to UTC so they never roll to
  the previous/next day. Omitting `timeZone` preserves the exact legacy date-fns
  formatting (fully backward-compatible).

## 18.0.0

### Patch Changes

- ce9dd72: `DynamicSelectField` (the searchable FK / option picker) now renders each
  option's leading visual: a photo thumbnail (FK relations with an image), else a
  declared icon, else a colored dot for enum/status options that carry a `color`.
  Previously only image thumbnails showed, so enum selects (state, origin, …) read
  as plain text. Plain options with no image/color/icon stay plain.
- Updated dependencies [8439e9e]
  - @asteby/metacore-ui@2.5.0

## 17.0.4

### Patch Changes

- a745f5c: Relation/option thumbnails: resolved FK relation chips and option badges now
  render a small thumbnail when the backend stamps an `image` on the sibling
  `{ value, label }` object or the option (brand logo, product photo, customer
  avatar), with a graceful initials fallback when the image is missing or fails to
  load. Applies to the table `relation`/`select`/`status`/`badge` cells; the
  searchable picker (`DynamicSelectField`) and the detail-view picker already
  rendered option images. Adds a pure `resolveRelationImage` helper (+ tests).

## 17.0.3

### Patch Changes

- b5c8f5f: Pro datetime columns: `datetime`/`timestamp`/`timestamptz` columns now use the
  date cell renderer instead of falling through to the raw-ISO fallback. Datetime
  variants show day + time with a full-precision tooltip on hover (the 7Leguas
  pattern); plain `date` columns stay day-only. Null and the Go zero-time render
  an em-dash. Date-typed columns (including the timestamp variants) now infer the
  `date_range` filter. Adds a pure `formatDateCell` helper (+ tests).
- Updated dependencies [b5c8f5f]
  - @asteby/metacore-ui@2.4.2

## 17.0.2

### Patch Changes

- 3e45754: Humanize unmatched enum/status/option tokens as a scalable fallback. When a
  column value has no matching declared `option`, dynamic cells (table, record
  detail, relation rows) now render a humanized label (`in_progress` → "In
  Progress", `pos` → "POS") instead of the raw token. A matched `option.label`
  (the addon-localized source of truth) still wins; this only affects the
  previously-raw fallback.

## 17.0.1

### Patch Changes

- 957b024: Resolve pro siblings in `DynamicRelation` line-item cells. The relation
  sub-tables on a detail view (e.g. a sales order's lines) rendered raw values
  where the parent table already renders nicely: a `*_id` FK showed the raw uuid,
  a resolved relation/user object (`{ value, label }` / `created_by = { name }`)
  was `JSON.stringify`'d, and the unset nil/zero UUID leaked as a string of zeros.

  `formatCell` is replaced by the pure, tested `formatRelationCell(row, col)` (in
  `dynamic-relation-helpers`) which: prefers the backend-resolved FK sibling keyed
  by the column key with the trailing `_id` stripped (`product_id` → `row.product`),
  shows a value-object's `label`/`name`/`title` instead of raw JSON, and maps the
  nil UUID (via the shared `isNilUuid`) to the empty marker "—". Domain-agnostic —
  benefits every addon that renders relation panels.

## 17.0.0

### Patch Changes

- c834e67: Render the nil UUID (`00000000-0000-0000-0000-000000000000`) as empty in
  dynamic tables and the detail view.

  A nullable FK that a backend serializes as the all-zeros UUID instead of `null`
  used to leak into cells and read-only fields as a long string of zeros. The
  table cell renderer (`defaultGetDynamicColumns`) and the record detail view
  (`DynamicRecordDialog`/`ViewRecordDialog`) now treat the nil UUID as "no value",
  falling through to their existing empty markers (`-` / `—`). This covers
  relation/ref chips, `creator`/`url`/`status`/`dynamic_select` and any generic
  UUID-bearing column. A new shared guard (`NIL_UUID`, `isNilUuid`,
  `normalizeNilUuid`) is exported for hosts that render values themselves.

- Updated dependencies [8a4a315]
  - @asteby/metacore-sdk@3.2.0

## 16.0.1

### Patch Changes

- cde025c: Fix intermittent `#RUNTIME-009` ("Please call createInstance first") addon load
  errors.

  When an addon mounts before `@module-federation/vite`'s asynchronous runtime
  init lands at host boot, `registerRemotes`/`loadRemote` throw RUNTIME-009. The
  runtime is on its way — it's a boot race — so `AddonLoader` now treats that
  specific error as transient and retries with a short backoff (~10 × 60ms) until
  the host's federation runtime is ready, instead of surfacing a dead "Addon load
  error" to the user. Genuine failures (bad URL, missing export, 404) still
  rethrow immediately.

## 16.0.0

### Minor Changes

- 5f864d9: Make declarative dynamic-table option badges and relation chips feel alive.

  Options/select/status badges that ship without an explicit `color` from the
  backend now get a deterministic, cohesive color derived from the option value
  (fallback label) instead of rendering as dead gray text. Same value always maps
  to the same hue, and equal words share a color.
  - `@asteby/metacore-ui/lib` adds `optionColor(key)` (curated 16-hue Tailwind-500
    palette, FNV-1a hash, light/dark safe), plus `optionColorBadgeStyles`,
    `relationChipStyles`, and the exported `OPTION_PALETTE`.
  - `OptionBadge` uses the explicit `color` when present, otherwise derives one via
    `optionColor`, and renders the option's lucide `icon` before the label.
  - `RelationCell` (resolved FK chips for category/brand/supplier/…) now gets a
    subtle deterministic color keyed on the related label — kept lighter than enum
    badges (soft tint, no heavy fill) so the two remain distinguishable.

  All colors come from hex-derived inline styles, so they render correctly
  regardless of the host's tailwind safelist.

### Patch Changes

- Updated dependencies [5f864d9]
  - @asteby/metacore-ui@2.4.0

## 15.0.0

### Minor Changes

- ab41d75: Make declarative dynamic-table option badges and relation chips feel alive.

  Options/select/status badges that ship without an explicit `color` from the
  backend now get a deterministic, cohesive color derived from the option value
  (fallback label) instead of rendering as dead gray text. Same value always maps
  to the same hue, and equal words share a color.
  - `@asteby/metacore-ui/lib` adds `optionColor(key)` (curated 16-hue Tailwind-500
    palette, FNV-1a hash, light/dark safe), plus `optionColorBadgeStyles`,
    `relationChipStyles`, and the exported `OPTION_PALETTE`.
  - `OptionBadge` uses the explicit `color` when present, otherwise derives one via
    `optionColor`, and renders the option's lucide `icon` before the label.
  - `RelationCell` (resolved FK chips for category/brand/supplier/…) now gets a
    subtle deterministic color keyed on the related label — kept lighter than enum
    badges (soft tint, no heavy fill) so the two remain distinguishable.

  All colors come from hex-derived inline styles, so they render correctly
  regardless of the host's tailwind safelist.

### Patch Changes

- Updated dependencies [ab41d75]
  - @asteby/metacore-ui@2.3.0

## 14.0.0

### Minor Changes

- 6299af7: Pro dynamic-table cells + relation/option multi-select filters

  `DynamicTable` now renders resolved FK relations and option/type columns, and
  filters them server-side — generically, for every declarative addon.

  **Cells (`dynamic-columns.tsx`)**
  - `relation` renderer: a column carrying a `ref` (belongs_to FK) or
    `cellStyle: 'relation'` renders the backend-resolved sibling
    `row[<key without _id>] = { value, label }` as a clean truncated chip
    (e.g. `category_id` → `row.category.label`). Falls back to the raw id, then
    to an empty marker. Mirrors how `created_by` ships as a `{ name, avatar }`
    sibling for the `creator` renderer.
  - option/type badge: a `select`-style column shipping inline localized
    `options: [{ value, label, color, icon }]` renders the matched option's label
    as a colored `OptionBadge` (e.g. `product_type: "storable"` → the
    "Almacenable" badge), reusing the same badge path as `badge`/`status`.

  **Filters (`dynamic-table.tsx` + `FilterableColumnHeader`)**
  - New `dynamic_select` filter type: a `filterable` `ref` column loads its
    options from `searchEndpoint = /options/<ref>` (prefetched + cached into
    `filterOptionsMap`) and renders the same multi-value checkbox combobox as
    `select`. The backend's explicit `column.filterType` wins; otherwise it is
    inferred from the column shape.
  - `select` and `dynamic_select` filters support MULTIPLE selected values
    (already Set-based in the header; the gate/active-count/loading states were
    generalized to cover `dynamic_select`).

### Patch Changes

- Updated dependencies [6299af7]
  - @asteby/metacore-ui@2.2.0

## 13.10.2

### Patch Changes

- 2813c61: fix(native-form): render rich widgets from column metadata (ref→searchable picker, image/upload→dropzone)

  The native create/edit modal (`DynamicRecordDialog`, the one `CreateRecordDialog`
  wraps and fetches `/metadata/modal/:model` for) only routed FK columns to its
  searchable picker when they shipped a legacy `searchEndpoint` / `type: "search"`.
  Now that the kernel serves a belongs_to column's `ref` (and an explicit
  `widget`) on modal fields, a plain `ref` column degraded to a raw uuid text input.

  `EditField` now honors:
  - `field.ref` (or the snake_case `source`/`relation` aliases, or
    `widget: "dynamic_select"`) → renders `DynamicSelectField`: an async typeahead
    against `/api/options/<ref>?field=id` with option thumbnails when the remote
    rows carry an `image` (e.g. a brand logo). Static inline `options` still take
    the enum `<Select>` path — a `ref` column ships no inline options, so the FK
    branch never shadows a static enum.
  - `widget: "upload"` (alongside the existing `type: "image"`) → the themed file
    dropzone, same control as the Brand logo.

  Also fixes `deriveRelationFormFields` (the column→field mapper for
  `DynamicRelation` inline child forms): it now carries `col.ref` through to the
  field so a belongs_to column resolves to `dynamic_select`, and maps
  `image`/`media-gallery` columns to media field types so they resolve to the
  `upload` widget instead of a text input.

## 13.10.1

### Patch Changes

- 9107b10: Fix create-placement action submit hitting `/me/undefined/action/...` (400 Invalid record ID). `buildActionUrl` now omits the record segment when there is no record, posting to the collection route `/data/:model/me/action/:action`, so create modals declared as `placement:create` actions work.

## 13.10.0

### Minor Changes

- da8139d: feat(dynamic-form,nav): FK→searchable picker, image thumbnails, media→upload, query-aware nav
  - **resolveWidget**: a field that declares an FK target (`ref`, or the
    snake_case `source`/`relation` the kernel may serve) now resolves to
    `dynamic_select` BEFORE the type switch, so any declared relation renders a
    searchable picker instead of a raw text input — regardless of the column's
    SQL type. `image`/`media`/`file` types resolve to the `upload` widget.
  - **DynamicSelectField**: renders the option's `image` as a small thumbnail in
    the trigger (selected option) and in each dropdown row, with a neutral
    placeholder fallback. Thumbnails only appear when the resolved options carry
    images, so image-less relations keep their plain text list. Also tolerates
    the `source`/`relation` ref aliases for option resolution and inline-create.
  - **NavGroup.checkIsActive**: now query-aware. Order-status style items that
    share a path but differ only by a query param (`?status=reception` vs
    `?status=delivery`) light up one at a time instead of all together; an item
    that declares query params must match the current href's query exactly
    (after normalization, with transient `f_` filter params stripped), while
    query-less links keep matching on path alone.

### Patch Changes

- Updated dependencies [da8139d]
  - @asteby/metacore-ui@2.1.2

## 13.9.0

### Minor Changes

- 27b37f3: feat(dynamic-columns): declarative pro cell renderers for dynamic tables

  Adds a library of declarative cell renderers so columns are rendered
  beautifully out of the box instead of raw text. Driven by `col.cellStyle`
  (or `col.type`), resolved via the existing `renderAs = col.cellStyle ?? col.type`.
  Config is read from `col.styleConfig`, tolerating both snake_case (kernel) and
  camelCase (compiled models).

  New cellStyles:
  - `url` / `link` — clickable link with an `ExternalLink` icon. `styleConfig`:
    `{ label_field?, url_field?, icon?, new_tab? }`. Shows `label_field` text or
    the URL hostname; opens in a new tab for external URLs (or `new_tab`);
    prefixes `https://` when the scheme is missing.
  - `email` — `mailto:` link with a `Mail` icon.
  - `currency` — `Intl.NumberFormat` currency formatting, right-aligned.
    Currency from `styleConfig.currency` (default `USD`), decimals from
    `styleConfig.decimals` (default 2). No hardcoded MXN.
  - `number` — thousands-separated number, right-aligned.
  - `percent` / `progress` — progress bar (shadcn `Progress`) + `NN%` label.
  - `badge` (generic) — pills a plain value even without `options`/`searchEndpoint`.
  - `status` — badge with semantic color by value (active/paid→green,
    pending/draft→amber, cancelled/failed→red, else grey); explicit
    `options` colors win.
  - `tags` — array / comma-separated string → row of small badges.
  - `color` — color swatch + hex code.
  - `code` / `truncate-text` — monospaced, truncated (`styleConfig.max_length`)
    with a hover copy button.
  - `creator` / `user` — avatar + name + subtitle, generalising the existing
    `avatar`/`search` renderer (name from `styleConfig.name_field`, photo from a
    sibling `.avatar`/`.photo` or `base_path + value`, initials fallback).

  Also improves the existing `boolean` cell (green `Check` / muted `Minus` icon)
  without breaking the `avatar`/`search`, `date`, `phone`, `image`,
  `media-gallery`, `badge+options` and `relation-badge-list` renderers.

## 13.8.5

### Patch Changes

- acb5dcc: fix: every basic `select` field fills its column (`w-full`). shadcn's SelectTrigger defaults to `w-fit`, so enum/option selects shrank to their content instead of aligning with text inputs and FK comboboxes. Covers the declarative action modal (`ActionModalDispatcher`), the record dialog, and line-item rows — the actual renderers behind a model's `placement:create` modal.

## 13.8.4

### Patch Changes

- 7465943: fix(dynamic-form): basic `select` fields fill their column (`w-full`). shadcn's SelectTrigger defaults to `w-fit`, so enum/option selects shrank to their content instead of lining up with text inputs and FK comboboxes. Applies to both the plain `select` renderer and `RefSelect`.

## 13.8.3

### Patch Changes

- dc3d079: fix(dynamic-select): constrain the combobox+"+" row to its grid cell. The wrapper lacked `w-full min-w-0`, so in a 2-column form the row sized to its content (the long empty-state placeholder) and overflowed the column, pushing the inline-create "+" off-screen — it only fit once a short value was selected. Add `w-full min-w-0`.
- 177415d: fix(dynamic-select): repair JSX syntax broken in #332 — the wrapper-row comment was a sibling of the root element inside `return (`, which is invalid and failed the release build (TS1005). Moved it to a `//` comment above `return`. The `w-full min-w-0` grid-cell constraint (the actual `+`-overlap fix) is unchanged.

## 13.8.2

### Patch Changes

- 9bc3870: fix(dynamic-select): truncate the placeholder/value so it never overlaps the inline-create "+". The label span lacked `min-w-0`, so a long empty-state placeholder ("Buscar categoría (opcional)…") grew past the trigger and overlapped the "+". Add `min-w-0 flex-1 truncate`.

## 13.8.1

### Patch Changes

- efac939: fix(dynamic-select): the inline-create "+" no longer overlaps the combobox. The trigger used `w-full` which, in the flex row beside the "+", forced 100% width and overlapped the button in narrow (2-column) modal grids. Use `flex-1 min-w-0` so it grows to fill the space left for the "+".

## 13.8.0

### Minor Changes

- ab80937: feat(dynamic-select): inline "+" to create the referenced record. A dynamic_select with a `ref` now shows a "+" button that opens the referenced model's OWN create modal (via a decoupled `metacore:create-record` window event the host handles) and auto-selects the newly created record. Lets users add a missing Category/Brand/etc. without leaving the form.

## 13.7.0

### Minor Changes

- 33165d2: feat(dynamic-table): card-per-row layout on mobile. On phones the multi-column data table forced a wide horizontal scroll; below the `sm` breakpoint the table is now replaced by a stacked card list (one card per row, columns shown as label : value pairs, row actions pinned at the bottom). Desktop keeps the classic table.

## 13.6.0

### Minor Changes

- ee91499: feat(runtime-react): metadata-driven DynamicRelations, DynamicRelation scope filters, and an upload field widget

  Three additive primitives for generic detail pages and file-bearing actions
  (kernel >= v0.41.0):
  - **`DynamicRelations`** — a metadata-driven panel list. Given a parent record
    and `TableMetadata.relations[]` (the new `RelationMeta[]` the kernel serves),
    it renders one `DynamicRelation` panel per relation, merging each relation's
    static `scope` (polymorphic discriminators like `{ owner_model: "Customer" }`)
    plus `{ <foreign_key>: parentId }` into the panel's `filters`. This is what a
    generic detail page renders to show "a Customer's vehicles, addresses,
    attachments".
  - **`DynamicRelation.filters`** — new optional `filters?: Record<string,string>`
    prop so a relation can be scoped by MORE than one column (the polymorphic
    case: `foreign_key=owner_id` AND `owner_model=Customer`). Each entry threads
    into the child list query as an additional `f_<col>=eq:<val>` param alongside
    the foreign-key filter, is hidden from the rendered child columns, and is
    folded into create/attach payloads so new children carry the scope.
  - **`upload` field widget** — `type:"upload"` / `widget:"upload"` action fields
    now render a themed file picker (semantic tokens) that POSTs the file to the
    host upload endpoint as multipart and stores the returned file url/path as the
    field value. Honors `accept` and `maxSize` (tolerates kernel snake_case
    `max_size`/`storage_path`). Wired into BOTH the standalone `DynamicForm`
    renderer and the `ActionModalDispatcher` renderer so they stay in sync.

  All purely additive — zero behavioural change for existing relations, forms, and
  action modals.

## 13.5.2

### Patch Changes

- bc99aec: Gate per-row table actions by the row's `status` against the action's `requiresState`.

  Row actions that declare a non-empty `requiresState` (camelCase or the snake_case
  `requires_state` served by the backend) are now hidden in the row-action dropdown
  unless the row's `status` value is one of the declared states. For example, an
  "Iniciar trabajo" action with `requiresState: ['reception']` no longer appears on an
  order already in `in_progress`.

  Additive and null-safe: actions without `requiresState` (or an empty array) are always
  shown, and rows without a `status` field surface every action, so there is no
  regression for existing models.

## 13.5.1

### Patch Changes

- 2778004: fix(action-modal): sticky header + footer, scrollable body

  A tall declarative form (a journal entry with many line-items rows) used to push
  the Cancel/Submit footer below the viewport. The action modal now caps at 90vh
  and scrolls ONLY the field area — the title and the action buttons stay pinned
  and always reachable.

## 13.5.0

### Minor Changes

- 0e427f1: feat(forms): modern date picker, roomy line-items modal, 2-column layout

  Three declarative-form polish items, all driven by field shape — zero per-app code:
  - **DynamicDateField**: `type: "date"` fields now render a shadcn Calendar inside
    a Popover instead of the native `<input type="date">`. The Popover portals to
    the body so the calendar is never clipped by the modal (fixes the cut-off), and
    it looks modern. The field value stays an ISO `YYYY-MM-DD` string, so payloads
    are unchanged. No future-date restriction (entries can be post-dated).
  - **Roomy modal for line-items**: GenericActionModal auto-widens to ~820px when
    the action has a line-items (`type:"array"`) field so the debit/credit grid has
    room; plain forms stay compact. An optional `action.modalWidth` overrides.
    Applied as an inline style so it always takes effect.
  - **2-column field layout**: scalar fields (journal, date, reference) flow
    side-by-side instead of one tall vertical stack; line-items grids and textareas
    span full width. Mirrors DynamicForm so the action modal and standalone form
    render identically.

## 13.4.1

### Patch Changes

- f03fe86: fix(action-modal): render `dynamic_select` action fields as the searchable async picker instead of a plain text input

  ActionModalDispatcher's GenericActionModal had its own field renderer that keyed
  off `field.type` and had no `dynamic_select` case, so a declarative action field
  with `type: "dynamic_select"` (e.g. the Diario/Cuenta pickers of a journal entry)
  fell through to a plain text `<Input>`. It now resolves the widget the same way
  DynamicForm does (`resolveWidget`) and routes `dynamic_select` to
  `DynamicSelectField`, keeping action modals and the standalone form in lockstep.

## 13.4.0

### Minor Changes

- 23d737f: feat(runtime-react): rich declarative line-items — column totals, balance rule, pro layout

  Makes the declarative form/modal renderer rich enough to replace a custom
  federated modal for line-items entry (e.g. a journal entry's debit/credit grid),
  driven entirely from the manifest:
  - **Totals footer** — any `item_fields` column flagged `total: true` is summed
    across rows and shown in a footer row (`computeLineItemTotals`). Numeric
    columns render right-aligned with `tabular-nums`.
  - **Balance rule** — a `type: "array"` field can declare
    `balance: { debit_column, credit_column, message?, require_nonzero? }`. The
    grid shows a live "Cuadrado" / "Descuadre: N" badge and the form blocks submit
    until `Σ(debit_column) === Σ(credit_column)` (and, by default, > 0). Fully
    generic — debit/credit are just the two column keys to reconcile. Typing a
    value into one reconciled column clears its sibling on the same row.
  - **Pro layout** — `DynamicForm` flows scalar header fields through a responsive
    2-column grid while line-items grids and textareas span full width, matching
    the look of the hand-written federated journal modal without any custom React.

  New pure helpers (`computeLineItemTotals`, `evaluateBalance`, `getBalanceRule`,
  `toNumber`) are exported and unit-tested so hosts can reuse the math. Mirrors the
  kernel v3 `ActionField.total` / `ActionField.balance` contract additions.

## 13.3.0

### Minor Changes

- 99477d6: feat(runtime-react): add `dynamic_select` field widget — async searchable FK picker

  Declarative answer to "I don't want to type a raw FK UUID". A field with
  `type: "dynamic_select"` (or `widget: "dynamic_select"`) + `ref` renders a
  typeahead combobox that queries the canonical options endpoint as the user
  types (`GET /api/options/<ref>?field=id&q=<text>&limit=<n>`), reusing
  `useOptionsResolver` (debounced, abortable). Works both as a flat form field
  and as a line-items column cell (e.g. the account_id per debit/credit row of a
  journal entry). The metacore equivalent of 7leguas' `type: search`, driven
  entirely from the manifest — addons get a searchable picker with zero custom
  React, keeping custom federated frontends for genuinely page-level UIs (POS).

## 13.2.0

### Minor Changes

- fb45ad4: Migrate federation tooling from the broken `@originjs/vite-plugin-federation` to the official `@module-federation/vite` + `@module-federation/runtime`.

  **BREAKING (federation runtime swap — hosts and addons must rebuild):**
  - `metacoreFederationShared()` (starter-config) now returns a `@module-federation/vite` `federation()` config instead of an `@originjs` config. Same signature/call-sites: `metacoreFederationShared({ host })` → host config (name + shared, empty remotes — remotes register dynamically at runtime); `metacoreFederationShared({ host, exposes })` → remote config (name + filename + exposes + shared). Hosts MUST switch their `vite.config.ts` to `import { federation } from '@module-federation/vite'`.
  - The shared singleton list is now `{ singleton: true }` (no `requiredVersion: false`) and matches the addon + ops host contract exactly: `react`, `react-dom`, `react/jsx-runtime`, `react-i18next`, `i18next`, `@asteby/metacore-ui`, `@asteby/metacore-runtime-react`, `@asteby/metacore-sdk`, `@asteby/metacore-app-providers`, `@asteby/metacore-theme`, `@asteby/metacore-auth`. **Build-time gotcha:** `@module-federation/vite` resolves every shared bare specifier at build time, so each must be an installed (dev)dependency of the building package.
  - `AddonLoader` (runtime-react) now uses `@module-federation/runtime` (`registerRemotes` + `loadRemote`) instead of the manual `init`/`get`/`window[scope]` machinery. The host's `@module-federation/vite` build auto-initialises the shared scope, so the remote consumes the HOST's React/SDK singletons — fixing the `useState`-null crash.
  - `clearFederationContainer()` is now a deprecated no-op under the MF runtime (container replacement on hot-swap is handled by `registerRemotes(..., { force: true })`).

## 13.1.0

### Minor Changes

- 8d9c602: AddonLoader carga remotes de federación ESM vía `import()` dinámico (fix "Cannot use import statement outside a module").

  Los remotes built con Vite/@originjs `format:"esm"` (el estándar de `metacoreFederationShared`) son módulos ES que hacen `import` top-level y exportan `{ init, get }` — DEBEN cargarse como módulo. El `AddonLoader` los inyectaba como `<script>` clásico → el browser tiraba `Cannot use import statement outside a module` y la UI federada nunca cargaba. Ahora hace `import()` dinámico (vía `new Function` para que ningún bundler reescriba el import del URL externo) y usa el namespace del módulo como container; los remotes legacy "var"/window siguen soportados con fallback a `<script>` + `window[scope]`.

## 13.0.0

### Minor Changes

- 7ea7caa: Acciones con `placement` (`row` | `table` | `create`) y nuevo primitivo `<ModelActionToolbar>`.

  `ActionMetadata`/`ActionDefinition` ganan `placement`, espejando `manifest/v3` Action.placement del kernel (v0.30.0):
  - `row` (default) — acción por fila dentro de `<DynamicTable>` (comportamiento actual).
  - `table` — botón en la toolbar de la página, sin contexto de record.
  - `create` — botón en la toolbar que **reemplaza** el botón "crear" genérico, para addons que traen una experiencia de creación custom (p.ej. un asiento contable con líneas débito/crédito).

  `<ModelActionToolbar>` (+ hook `useModelActions`) es el primitivo genérico que renderiza esos triggers de nivel página y monta el `ActionModalDispatcher` (record vacío para `create`). Resuelve tanto modales federados custom (vía el action registry) como el form declarativo genérico. `DynamicCRUDPage` lo consume internamente y suprime su botón crear cuando existe una acción `create`; `DynamicTable` excluye los placements `table`/`create` de la columna de acciones por fila. Los hosts ya no reimplementan el plumbing de botones de acción — montan `<ModelActionToolbar>` y listo.

### Patch Changes

- Updated dependencies [7ea7caa]
- Updated dependencies [3b40ed5]
  - @asteby/metacore-sdk@3.1.0
  - @asteby/metacore-ui@2.1.0

## 12.0.0

### Minor Changes

- 5e17059: Add declarative line-items (repeatable group) support to the action
  form renderer, pairing with the kernel v3 `ActionField.item_fields`
  addition. Multi-line action modals (e.g. a "Recibir mercancía" modal
  with N item rows, or a journal entry with N debit/credit lines) can now
  be declared in the manifest instead of needing a custom federated modal.
  - `ActionFieldDef` gains `itemFields?: ActionFieldDef[]` (mirrors the v3
    `item_fields`). A field carrying item columns is a repeatable group;
    its value is an array of row objects keyed by the item field keys.
  - `buildZodSchema` now builds `z.array(z.object(...))` for line-items
    fields, applying each column's per-cell rules per row; a required
    group requires at least one row. New `isLineItemsField` / `getItemFields`
    helpers tolerate both camelCase `itemFields` and raw snake_case
    `item_fields` served by the kernel.
  - New `DynamicLineItems` component renders a row grid (header from the
    item field labels, add/remove row controls, each cell a widget via
    `resolveWidget`, including `ref`-driven selects). It is wired into both
    `DynamicForm` and `ActionModalDispatcher`'s declarative-fields path.

  Additive only: existing flat-field rendering is unchanged.

- 212c6ab: Add `CreateRecordDialog` and `ViewRecordDialog` to
  `@asteby/metacore-runtime-react` (Wave 2.5 cleanup).

  Both components are thin, intent-specific wrappers over the existing
  `DynamicRecordDialog`. They surface a narrower, callback-driven API so
  addons can mount create/edit/view dialogs without having to pre-select
  a `mode` and without coupling to product-specific affordances:
  - `CreateRecordDialog` — opens in create mode by default; passing
    `recordId` flips it to edit. Optional `onCreate` / `onUpdate`
    callbacks override the default `useApi()` POST/PUT calls, and
    `defaults` seeds the form on create.
  - `ViewRecordDialog` — read-only viewer with optional `onEdit` /
    `onDelete` affordances (footer buttons are hidden when the callback
    is not provided).
  - New shared types: `ModelKey`, `ModelSchema`, `RecordDialogProps`,
    `CreateRecordDialogProps`, `ViewRecordDialogProps`, `CreateResult`.

  `DynamicRecordDialog` itself gains the same optional props
  (`onCreate`, `onUpdate`, `defaults`, `schema`, `onEdit`, `onDelete`)
  so existing consumers keep working unchanged. The product-specific
  dialogs that used to live in `ops/frontend` (with pricing rules, media
  galleries, category-driven custom attributes) are intentionally NOT
  promoted to the SDK — those stay in the host as they are product
  domain concerns. Generic record CRUD lives here.

### Patch Changes

- Updated dependencies [26063a4]
  - @asteby/metacore-sdk@3.0.0

## 11.0.0

### Patch Changes

- 3a3ea4b: fix: unify slot priority ordering across SDK and runtime-react (was
  inconsistent — DESC is now canonical, see `docs/slot-priority.md`).

  `Registry.registerSlot` in `@asteby/metacore-sdk` sorted ascending
  ("lower renders first") while `slotRegistry` in
  `@asteby/metacore-runtime-react` sorted descending ("higher renders
  first"). The runtime-react behaviour matches `docs/dynamic-ui.md`,
  `mergeNavigation` and every other priority sort in the codebase, so the
  SDK has been flipped to match. Addons that register a single
  contribution per slot — i.e. every in-tree consumer we audited — are
  unaffected. Addons relying on the inverted SDK order will need to swap
  their priority values.

- Updated dependencies [dee623a]
- Updated dependencies [56d2013]
- Updated dependencies [1c4a108]
- Updated dependencies [3a3ea4b]
  - @asteby/metacore-sdk@2.6.0

## 10.0.0

### Minor Changes

- 9ce8269: feat: hot-swap reload policy (RFC-0001 D4 close)

  Closes the gap between `useManifestHotSwapSubscriber` (already invalidates
  the metadata cache) and the federation container of an already-mounted
  addon, which keeps the old code in memory until something forces a
  re-evaluation.

  **runtime-react:**
  - New `hotswap-reload-policy` module ships three policies and a single
    hook that wires the chosen policy to the manifest hot-swap stream:
    - `useHotSwapReload(client, { strategy })` returns `{ addonVersionMap }`
      — a reactive map `addonKey → hashShort` that hosts wire into
      `<AddonRoute version={addonVersionMap[addonKey]} ... />`. Default
      strategy is `"rekey"`: React unmounts and remounts the addon subtree
      on every swap, which forces the federation loader to re-fetch
      `remoteEntry.js?v=<hash8>` and re-evaluate the exposed module.
    - `strategy: "page-reload"` is an opt-in `window.location.reload()`
      escape hatch for immersive addons with critical in-progress state
      (POS, kitchen-display). Pair with `onBeforeReload` to surface an
      "unsaved changes" prompt — returning `false` cancels the reload.
    - `strategy: "manual"` only invokes `onSwap` with the message;
      the host decides what to do.
  - `clearFederationContainer(scope)` helper for hosts that hit
    `Container already registered` after a re-key; call it from the
    `onSwap` callback before the addon route re-mounts.
  - `applyHotSwapReload` exported for non-React shells that want to
    drive the policy from a vanilla container.

  **sdk:**
  - `loadFederatedAddon(spec, addonKey, version?)` accepts an optional
    `version` so the loader cache-busts `remoteEntry.js` via
    `?v=<hash8>` when the manifest hash bumps. Cache key includes the
    version so a fresh hash triggers a fresh load instead of returning
    the memoized old container.
  - New `withVersionParam(url, hash)` helper (idempotent, fragment-safe,
    replaces prior `v=` entries) exported for symmetry — the
    runtime-react module re-uses the same algorithm.

  **starter-core:**
  - `<AddonRoute>` accepts a new optional `version?: string` prop. When
    it changes, the route's children are wrapped in a `Fragment` with a
    new `key`, forcing the federation loader to re-evaluate.

  ### Host wire-up (4-5 lines)

  ```tsx
  const ws = useWebSocket()
  useManifestHotSwapSubscriber(ws)                         // metadata cache
  const { addonVersionMap } = useHotSwapReload(ws, { strategy: 'rekey' })
  // …in your router:
  <AddonRoute version={addonVersionMap[addonKey]} shell={renderShell}>
    <AddonLoader scope={addonKey} url={remoteEntryUrl} api={api} />
  </AddonRoute>
  ```

  Re-keying is intentionally destructive: any state inside the addon is
  lost because the code version changed. Hosts that need a confirmation
  gate should pass `onBeforeReload` and prompt the user before the swap
  applies.

- 04362f2: feat: immersive layout, federation shared-deps helper polish, wasm client

  **sdk:**
  - `FrontendSpec` now carries `layout?: "shell" | "immersive"`. Mirrors the
    upcoming kernel-side `manifest.FrontendSpec.Layout` field. `undefined` is
    treated as `"shell"` (legacy behaviour) so the change is purely additive.
    Exposed as the `AddonLayout` type alias for explicit consumers.
  - New `wasm-client` module — frontend twin of `kernel/runtime/wasm`. Ships
    `loadAddonWasm({ url, integrity, imports })` (SRI verification + instantiate
    pipeline) and `callAddonExport(instance, fn, payload)` honouring the same
    `ptr<<32 | len` packed ABI the Go example backends use (`alloc`, `free`,
    `memory`). Lets POS / kitchen-display / signage addons run their compiled
    module locally for sub-50ms latency without a webhook round trip. Typed
    errors (`WasmIntegrityError`, `WasmAbiError`) surface failure cause cleanly.

  **runtime-react:**
  - New `<AddonLayoutProvider>`, `useAddonLayout()`, `useAddonLayoutControl()`
    and `useDeclareAddonLayout()` API in `addon-layout-context`. The host shell
    reads the active layout and hides Sidebar / Topbar / breadcrumbs when an
    addon declares `layout: "immersive"`. Cleanup restores chrome on unmount,
    so navigating away from an immersive addon brings the shell back.
  - `<AddonLoader>` accepts an optional `layout` prop and propagates it through
    the context, so hosts get the chrome switch wired without per-route plumbing.

  **starter-config:**
  - `metacoreFederationShared()` now accepts `extra: Record<string, ShareConfig>`
    for the typical "I just want to add a package with explicit config" case
    (`extra: { lodash: { singleton: true } }`). The existing `extras: string[]`
    and `overrides` knobs are retained for backwards compatibility.
  - `METACORE_FEDERATION_SINGLETONS` adds `@asteby/metacore-app-providers` so
    the SDK's transport-agnostic platform provider keeps a single instance
    between host and addons.

- ba60c8f: feat: immersive route wrapper + manifest hot-swap subscriber (RFC-0001 D1 + D4)

  **runtime-react:**
  - `metadata-cache` gains `invalidateAddon(addonKey, matcher?)` and `clearAll()`
    so consumers can flush scoped cache entries when an addon's manifest hash
    changes. The default matcher recognises `addonKey`, `${addonKey}.`,
    `${addonKey}:` and `${addonKey}/` prefixes; hosts that namespace their
    `model` keys differently can pass a custom matcher.
  - New `manifest-hotswap-subscriber` module ships:
    - `ADDON_MANIFEST_CHANGED_TYPE` — the `ws.MessageType` constant the kernel
      emits via `bridge.WSManifestBroadcaster`.
    - `wireHotSwapInvalidation(client, options?)` — imperative helper hosts call
      once at boot. Accepts any object exposing `subscribe(type, handler)`
      (structurally compatible with `useWebSocket().subscribe`), invalidates
      the metadata cache for the bumped addon, and optionally invokes an
      `onSwap` side-effect callback (handy for forcing a `window.location.reload()`
      when the running addon's bundle hash changes, since metadata invalidation
      alone does not swap the federation container already in memory).
    - `useManifestHotSwapSubscriber(client)` — React hook variant for hosts
      that prefer mounting the wire-up next to their WebSocket provider.

  **starter-core:**
  - New `AddonRoute` component closes the host side of RFC-0001 D1 (immersive
    end-to-end). It reads `useAddonLayout()` from runtime-react and either
    renders the addon inside a caller-provided shell renderer (default
    `"shell"` layout) or strips chrome and pins the addon to the viewport
    (`fixed inset-0 z-50`) when the active layout is `"immersive"`. Supports
    both prop-driven layout (no shell flash for always-immersive routes like
    POS / kitchen-display) and context-driven layout (addon calls
    `useDeclareAddonLayout("immersive")` after mount). Cleanup restores
    `"shell"` so navigating away brings the chrome back.

  Together these closures unblock zero-polling hot-swap reloads in the
  metadata layer and let immersive addons own the viewport without each app
  re-implementing the shell branch.

### Patch Changes

- Updated dependencies [9ce8269]
- Updated dependencies [04362f2]
  - @asteby/metacore-sdk@2.5.0

## 9.2.0

### Minor Changes

- 150a907: feat: useOptionsResolver hook + locale-aware Validation via OrgConfigProvider

  **runtime-react:**
  - New `useOptionsResolver(args)` hook that consumes the v0.9.0 kernel
    envelope `{ success, data, meta: { type, count } }` from
    `GET /api/options/:model?field=…`. Replaces the ad-hoc `/data/<model>`
    reads `<DynamicRelation>` used to do.
  - `<DynamicForm>` now renders a Ref-driven `<RefSelect>` whenever an
    `ActionFieldDef.ref` is present — apps stop hardcoding option lists for
    belongs_to FKs.
  - `<DynamicRelation>` (kind="many_to_many") prefers the canonical options
    endpoint via `useOptionsResolver`. The legacy `referencesEndpoint` prop
    remains a working escape hatch for apps wired against custom routes.
  - `ColumnDefinition.ref` and `ColumnDefinition.validation` are now part of
    the metadata contract the SDK reads. `ActionFieldDef.ref` joins the
    field-level type so addons can declare ref-aware modal fields.
  - New `setOrgConfigBridge` / `resolveValidatorToken` surface lets apps
    feed a `useOrgConfig`-backed resolver into the SDK's validator
    pipeline. Validators with `custom: '$org.<key>'` are resolved at form
    build time; unresolved tokens degrade to no-op so missing config does
    not crash forms.
  - New `registerValidator(slug, fn)` lets apps install their own
    region-specific validators (e.g. `mx.rfc`, `co.nit`) without leaking
    fiscal vocabulary into the SDK.

  **app-providers:**
  - New `OrgConfigProvider` + `useOrgConfig()` companion to
    `PlatformConfigProvider`. Apps wire a per-org config fetcher and the
    provider exposes typed `currency`, `locale`, `validators` plus a
    `resolveValidator(refOrKey)` helper for the `$org.<key>` reference
    contract the kernel ≥ v0.9.0 emits.

## 9.1.0

### Minor Changes

- 2e50839: feat(runtime-react): leer `visibility` y `searchable` en metadata de columnas.
  - `ColumnDefinition` tipa los nuevos campos `visibility?` (`"all" | "table" | "modal" | "list"`) y `searchable?` que el kernel ya emite (`manifest.ColumnDef`). Backwards compat: zero-value preserva el comportamiento previo.
  - `<DynamicTable>` ahora oculta del listado las columnas con `visibility === "modal"` (y `"list"`) además del legacy `hidden`. Las columnas sin `visibility` o con `"all" | "table"` siguen visibles.
  - Cuando al menos una columna declara `searchable` el SDK acota el global search a esas columnas vía el nuevo query param `search_columns=<keys>`. Si todas las columnas se opt-out (`searchable: false`), el SDK deja de mandar `search` al backend. Si ninguna columna trae el flag (kernel anterior a v0.8.x), no se cambia nada.
  - Nuevos helpers públicos `isColumnVisibleInTable(col)` y `getSearchableColumnKeys(metadata)` exportados desde el barrel; tests con metadata mock cubren los pasos legacy + opt-in + opt-out total.

## 9.0.0

### Minor Changes

- d51ef45: feat(runtime-react): `DynamicForm` aplica `Validation` (regex/min/max) al schema zod generado y soporta widgets `textarea`/`richtext`/`color`.
  - `ActionFieldDef` extendido con `validation?: FieldValidation` (regex/min/max/custom — espejo del `ValidationRule` del manifest del kernel) y `widget?: FieldWidget | string`.
  - `DynamicForm` ahora deriva un schema zod por field y valida en el submit, mostrando errores inline en lugar del `alert()` previo. Min/max aplica como longitud para strings y como bound para numéricos (mismo dual semantics que el kernel). Regex malformada del manifest se ignora silenciosamente para no tirar el render.
  - Nuevo export `buildZodSchema(fields)` para que callers reutilicen el mismo schema fuera del form.
  - Renderer mapea widgets explícitos a primitivos de `@asteby/metacore-ui`:
    - `textarea` → `Textarea`
    - `richtext` → `Textarea` con `data-widget="richtext"` (puente hasta que aterrice un primitivo MDX/rich; mantiene el contrato sin romper consumers).
    - `color` → `Input type="color"`.
  - Backwards compat: zero-value (sin `validation`/`widget`) preserva el comportamiento previo (widget inferido por `type`, sin reglas de validación más allá de `required`).

- 88b176c: feat(runtime-react): `<DynamicRelation kind="many_to_many">` — multi-select sobre la tabla destino, sync transparente contra la tabla pivote (`through`).

  API mínima:

  ```tsx
  <DynamicRelation
    kind="many_to_many"
    through="org_members" // tabla pivote
    references="users" // tabla destino sobre la que se hace multi-select
    foreignKey="organization_id" // FK del pivot al padre
    parentId={org.id}
  />
  ```

  - `referencesKey` por default es `${references}_id` (override opcional). Endpoints `/data/${through}` y `/data/${references}` con override por prop si la app expone rutas custom.
  - Lectura: lista pivot rows filtradas por `f_<foreignKey>=eq:<parentId>` (mismo envelope kernel `{success, data, meta}` que `<DynamicTable>`); lista target rows del modelo `references`.
  - Escritura: el `<MultiSelect>` dispara un diff entre la selección previa y la nueva. Cada nuevo target → `POST /data/${through}` con `{[foreignKey]: parentId, [referencesKey]: targetId}`. Cada target removido → `DELETE /data/${through}/<pivotRowId>`.
  - Permisos por prop (`canCreate` controla attach, `canDelete` controla detach — default `true`).
  - Label de cada opción: `displayKey` prop si está; si no se infiere de la metadata (primer column no-id no-hidden); fallback al `id`.
  - Nuevos helpers puros exportados: `buildPivotAttachPayload`, `extractSelectedTargetIds`, `buildPivotRowIndex`, `diffSelection`, `pickOptionLabel`.

  `kind="one_to_many"` no cambia.

- 88b176c: feat(runtime-react): nuevo `<DynamicRelation kind="one_to_many">` — lista inline editable que cuelga del registro padre.

  API mínima:

  ```tsx
  <DynamicRelation
    kind="one_to_many"
    model="line_items"
    foreignKey="invoice_id"
    parentId={id}
  />
  ```

  - Lista filas del modelo hijo filtradas por `f_<foreignKey>=eq:<parentId>` (envelope kernel `{success, data, meta}`).
  - Crear/Editar via `<DynamicForm>` derivado del `TableMetadata.columns` del modelo; la FK queda fija al `parentId` y se oculta automáticamente del form y de la lista.
  - Quitar via `DELETE /data/<model>/<id>` con confirm dialog.
  - Permisos por prop (`canCreate` / `canEdit` / `canDelete` — default `true`) y strings traducibles via prop `strings`.
  - Helpers puros exportados (`buildRelationFilterParams`, `buildCreatePayload`, `deriveRelationFormFields`, `relationRowKey`) para que callers reutilicen las convenciones fuera del componente.
  - `kind="many_to_many"` queda stubbed (renderiza `not-implemented`) — sigue como follow-up; la RFC completa vive en `packages/runtime-react/docs/relations.md`.
  - Ejemplo end-to-end en `examples/dynamic-relation-one-to-many/`.

### Patch Changes

- Updated dependencies [ec9ad56]
  - @asteby/metacore-sdk@2.4.0

## 8.0.0

### Patch Changes

- Updated dependencies [c91d778]
- Updated dependencies [64de425]
  - @asteby/metacore-sdk@2.3.0
  - @asteby/metacore-ui@2.0.0

## 7.1.5

### Patch Changes

- 922d63b: Add `<MetacoreAppShell>` — single-line provider wiring for metacore apps.

  Today every app reproduces the same eight-deep wedding cake of providers (QueryClient + ApiProvider + PWAProvider + Toaster + install/update/offline prompts + metadata cache invalidation). The new shell collapses it into:

  ```tsx
  import { MetacoreAppShell } from "@asteby/metacore-app-providers";

  <MetacoreAppShell api={api} queryClient={queryClient}>
    <RouterProvider router={router} />
  </MetacoreAppShell>;
  ```

  What it bundles:
  - `QueryClientProvider` (when `queryClient` is supplied)
  - `ApiProvider` from `runtime-react`
  - `PWAProvider` + `PWAInstallPrompt` + `PWAUpdatePrompt` + `OfflineIndicator`
  - `Toaster` from `metacore-ui`
  - A `MetadataInvalidator` that clears `useMetadataCache` the moment the PWA layer reports a new service worker — so the next mount of `<DynamicTable>` fetches fresh column / filter / actions definitions instead of replaying yesterday's metadata. Resolves the stale-cache bug where adding `filterable: true` to a column on the backend was invisible until users cleared localStorage.

  Apps that want a subset can pass `hidePWAInstall` / `hidePWAUpdate` / `hideOfflineIndicator` / `hideToaster` / `disableMetadataInvalidate` to opt out per layer.

  `runtime-react` patch: also switches `<DynamicTable>` to stale-while-revalidate metadata fetch (paint with cache, always re-fetch in background) so the shell isn't the only path that picks up backend changes.

- 922d63b: Auto-derive `date_range` filter for `type: 'date'` columns.

  The zero-config filter chip in 7.1.0 picked the right variant for text/number/boolean/select but mapped `type: 'date'` to a generic text filter. `FilterableColumnHeader` already supports `date_range` — pointing the auto-derive at it makes any column flagged `filterable: true` with `type: 'date'` light up the calendar range picker without app-side glue.

## 7.1.4

### Patch Changes

- c985453: Auto-derive `date_range` filter for `type: 'date'` columns.

  The zero-config filter chip in 7.1.0 picked the right variant for text/number/boolean/select but mapped `type: 'date'` to a generic text filter. `FilterableColumnHeader` already supports `date_range` — pointing the auto-derive at it makes any column flagged `filterable: true` with `type: 'date'` light up the calendar range picker without app-side glue.

## 7.1.3

### Patch Changes

- db1a224: Fix raw i18n keys leaking into the auto-generated CRUD actions dropdown.

  The auto-Actions column shipped in 7.1.0 looked up `datatable.view_record`, `datatable.edit` and `datatable.delete` — keys that didn't exist in `@asteby/metacore-i18n/locales`, so i18next fell back to the key string and the dropdown rendered "datatable.view_record" instead of "Ver".

  Two fixes:
  - `@asteby/metacore-i18n`: add `datatable.edit` and `datatable.delete` to the base ES/EN bundles (alongside the pre-existing `datatable.view`).
  - `@asteby/metacore-runtime-react`: lookup `datatable.view` (the real key) and pass `{ defaultValue }` to every action label so a missing bundle never leaks the key into the UI.

## 7.1.2

### Patch Changes

- c00d7f9: Fix DynamicTable horizontal scrollbar appearing mid-card.

  `<Table>` from `@asteby/metacore-ui` ships its own `overflow-x-auto` wrapper sized to content height. Combined with DynamicTable's outer `flex-1 min-h-0 overflow-auto` card, the inner scrollbar drew at the bottom of the rendered rows (mid-card) instead of pinned to the card's bottom edge — wide tables felt visually broken when there were few rows.

  Pass `noWrapper` to opt out of shadcn's inner wrapper. The outer SDK wrapper now owns the scroll; horizontal scrollbar pins to the bottom of the card as expected.

## 7.1.1

### Patch Changes

- 76d4b58: Align SDK dialogs to the kernel's `/dynamic/:model` path namespace.

  `<DynamicRecordDialog>`, `<ExportDialog>` and `<ImportDialog>` were posting to `/data/:model[/...]`, which had no kernel handler — apps that didn't ship their own `handlers/export.go` got 404s the moment a user clicked Export, Import or "Descargar plantilla".

  Switches every hardcoded path from `/data/${model}` to `/dynamic/${model}`. Pairs with `metacore-kernel v0.5.0`, which exposes the canonical `/dynamic/:model/export`, `/dynamic/:model/export/template`, `/dynamic/:model/import`, `/dynamic/:model/import/validate` endpoints — so the SDK toolbar now wires straight to the kernel out of the box, no app glue.

## 7.1.0

### Minor Changes

- 0cd085c: Zero-config CRUD UX from a single column flag.

  Three changes that move polish from each app's metadata into the SDK default behaviour, so a model only needs `enableCRUDActions: true` plus `filterable: true` on the columns it wants searchable to get the same UX link / ops / hub render today:
  1. **Auto-derive filter chip type from column type.** A column flagged `filterable: true` without options or a `searchEndpoint` no longer falls back to "no filter" — it picks the FilterableColumnHeader variant that matches the column type: `text` for text/email/phone/tags, `number_range` for numeric columns, `boolean` for booleans, `select` when options/endpoint are present.
  2. **Auto-render the row Actions column when `enableCRUDActions` is on.** If the host metadata already declares its own `actions[]`, those win. When it doesn't, the SDK falls back to the canonical View / Edit / Delete trio wired to DynamicTable's existing `view` / `edit` / `delete` handlers — no host-side glue.
  3. **`<DynamicCRUDPage>` defaults `hideRefresh` to `true`.** The page-level Refresh button duplicated the one DynamicTable's internal toolbar already ships next to "View"; the page chrome now defers to it. Apps that want both back can pass `hideRefresh={false}`.

## 7.0.0

### Patch Changes

- 3450876: Add `getInitials(name)` helper to `@asteby/metacore-ui/lib`.

  Pulls a duplicated 6-line snippet (`name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()`) out of every avatar across the platform — chat headers, profile dropdowns, dynamic-table avatar cells, sidebar nav. Trims whitespace, caps token count, and falls back to a single character when the input is empty.

  `runtime-react`'s avatar cell renderer now uses it; visually identical, one less inline lambda.

- Updated dependencies [3450876]
  - @asteby/metacore-ui@0.7.0

## 6.4.0

### Minor Changes

- d7f1e55: Per-model extension registry, badge cell normalization, and auto-derived filter chips.
  - `registerModelExtension(model, ext)` lets apps layer per-model UI on top of `<DynamicCRUDPage>` (header KPI strip, custom toolbar buttons, hidden create flow, title overrides) without forking the page or copy-pasting it.
  - `defaultGetDynamicColumns` now accepts `type === 'badge'` (what the kernel emits) in addition to `cellStyle === 'badge'`. Columns marked `type: badge` previously rendered as plain text.
  - `<DynamicTable>` derives a filter chip from every column flagged `filterable: true` plus either static options, a `searchEndpoint`, or boolean type, so apps no longer need to mirror the same options into a separate `filters` array on the metadata. Explicit `metadata.filters` still wins when present.
  - Fixes the default `getDynamicColumns` fallback that previously read `col.name` instead of `col.key`, leaving cells blank for hosts that did not pass a custom factory.

## 6.0.0

### Patch Changes

- Updated dependencies [1c93e68]
  - @asteby/metacore-ui@0.6.0

## 5.0.0

### Patch Changes

- Updated dependencies [317b021]
  - @asteby/metacore-ui@0.5.0

## 4.0.0

### Minor Changes

- e23eede: Publicación inicial a npm del ecosistema metacore.

  Propaga los 13 paquetes del SDK al registry público para que las host applications consumidoras migren de `file:` a semver y Renovate pueda propagar updates.

### Patch Changes

- Updated dependencies [e23eede]
  - @asteby/metacore-sdk@2.2.0
  - @asteby/metacore-ui@0.3.0

## 3.0.0

### Minor Changes

- 6d243b0: Initial release of the metacore frontend ecosystem.

  11 packages extracted from host application frontends into a publishable monorepo with auto-propagation via Changesets + Renovate.

### Patch Changes

- Updated dependencies
- Updated dependencies
- Updated dependencies [6d243b0]
  - @asteby/metacore-sdk@2.1.0
  - @asteby/metacore-ui@0.2.0
