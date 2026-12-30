import type { OptionFilter } from './option-filter'
import type { ViewMarks, ViewProfileInfo } from './view-levels'
import type { ModelDetail, NavView } from '@asteby/metacore-sdk'
// Shared metadata shape consumed by every host. Some hosts add a `link`
// action type with a `linkUrl` template — represented here as part of the
// `type` union so the SDK can render it uniformly.
/** One spreadsheet column of a model's import template. Mirrors the kernel's
 *  `modelbase.ImportColumn`. */
export interface ImportColumnMeta {
    key: string
    header: string
    aliases?: string[]
    required?: boolean
    type?: string
    example?: string
    hint?: string
    generator?: string
}

/** A model's spreadsheet-import declaration. Mirrors `modelbase.ImportSpec`. */
export interface ImportSpecMeta {
    columns: ImportColumnMeta[]
    maxRows?: number
    sheetName?: string
    instructions?: string[]
}

/** Paso de renglones de un tipo de documento (usa el editor de renglones del SDK). */
export interface DocumentFormLines {
    /** Campo del payload que recibe los renglones. Default: `lines` (o `lines_field` del manifest). */
    field?: string
    /** Columnas opcionales del editor (`discount`, `tax`, `unit`…). */
    columns?: string[]
    /** `sale` (precio de lista) o `cost` (compras). Default `sale`. */
    price_source?: 'sale' | 'cost'
    /** Al menos un renglón para guardar. Default true. */
    required?: boolean
    /** Título del paso. Default «Renglones». */
    title?: string
    /**
     * Qué captura el grid (ver primitives/document-kinds LinesMode). Default `sale`.
     * `allocation` cambia el grid por PaymentAllocator (documentos abiertos de la
     * contraparte); `credit` limita cantidades a facturado − acreditado.
     */
    kind?: 'sale' | 'purchase' | 'credit' | 'allocation' | 'workorder'
    /** Solo `kind: allocation`: de dónde salen los documentos abiertos. */
    open_documents?: DocumentFormOpenDocuments
    /**
     * Cómo se captura el descuento: `percent` (default del grid), `amount`
     * (importe) o `both`. Debe coincidir con la fórmula del modelo de renglones:
     * si el backend calcula `quantity * unit_price - discount`, declara `amount`
     * (con `percent` un 10 % se restaría como $10).
     */
    discount_mode?: 'percent' | 'amount' | 'both'
}

/** Documentos con saldo de la contraparte para PaymentAllocator. */
export interface DocumentFormOpenDocuments {
    /** Modelo (p. ej. `customers.Invoice`, `purchases.SupplierInvoice`). */
    model: string
    /** Campo del documento que apunta a la contraparte (`customer_id`). */
    party_field: string
    balance_field: string
    number_field: string
    total_field?: string
    due_field?: string
    issued_field?: string
    /** Columna con el método (PUE/PPD…); el núcleo solo la muestra. */
    method_field?: string
    /** Campo del renglón de la acción donde va el id y el monto (`invoice_id`, `amount`). */
    line_document_field: string
    line_amount_field: string
    option_filter?: unknown
}

/** Un tipo de documento (Factura, Nota de crédito, REP, Global, Traslado…). */
export interface DocumentFormType {
    key: string
    label: string
    description?: string
    icon?: string
    /** Valor que se escribe en `type_field` (p. ej. `"E"`). Default: `key`. */
    value?: string
    /** Campos del tipo, en el mismo vocabulario que los campos de una acción. */
    fields: ActionFieldDef[]
    /** Valores fijos que viajan en el alta de este tipo. */
    defaults?: Record<string, unknown>
    /** Con esto el tipo tiene paso de renglones. */
    lines?: DocumentFormLines | boolean
    /** Endpoint de alta propio de este tipo. Default: el del modelo. */
    endpoint?: string
    /** Texto del botón final. Default «Crear». */
    submit_label?: string
    /**
     * `wizard` (default: Datos → Siguiente → Renglones) o `editor`: UNA pantalla
     * por secciones (contraparte, origen, renglones o reparto, totales, «Opciones
     * fiscales» plegadas, vista previa opcional). Ver DocumentEditor.
     */
    layout?: 'wizard' | 'editor'
    /** Contraparte del documento (cliente / proveedor). Solo `layout: editor`. */
    party?: DocumentFormParty
    /** «Cargar desde…»: documentos origen cuyos renglones se copian. */
    sources?: DocumentFormSource[]
    /** Vista previa / validación previa (acción del modelo con `analyze: true`). */
    preview?: DocumentFormPreview
    /**
     * Guardar llamando a una acción del modelo (placement `create`) en vez del
     * create genérico. P. ej. Payment → `collect_multi_payment_create`, que ya
     * reparte el pago en PaymentAllocation dentro de una transacción.
     */
    submit_action?: string
    /**
     * El alta de este tipo vive en OTRO modelo (`customers.Invoice`): «Crear»
     * no pinta formulario, el host abre la página de ese modelo con su alta
     * abierta (`onDelegateCreate`). P. ej. Documentos fiscales → Facturas: la
     * factura nace en customers y se timbra después. Sin campos ni renglones.
     */
    create_model?: string
}

/** Contraparte: qué campo del encabezado la elige y qué muestra su tarjeta. */
export interface DocumentFormParty {
    /** Campo del encabezado (dynamic_select) con el id. P. ej. `customer_id`. */
    field: string
    /** Modelo de la contraparte. P. ej. `customers.Customer`. */
    model: string
    /** Endpoint de lectura. Default `/data/<model>`. */
    endpoint?: string
    /** Columnas de la tarjeta; además se muestran las extensiones `fiscal_data.*`. */
    summary?: string[]
    /** Columnas de crédito/saldo (si existen en el modelo). */
    credit?: { limit?: string; balance?: string; overdue?: string; hold_reason?: string }
}

/** Un documento origen para «Cargar desde…». */
export interface DocumentFormSource {
    key: string
    label: string
    /** Modelo origen (p. ej. `quotes.Quote`). Si el addon no está, se oculta. */
    model: string
    /** Relación one_to_many con los renglones (p. ej. `items`). */
    lines: string
    /** Mapeo renglón origen → LineItem (`description: product_name`, `discount: discount_pct`…). */
    map?: Record<string, string>
    /** Campos del encabezado que se copian del origen (`customer_id: customer_id`). */
    header?: Record<string, string>
    /** Campo del documento que guarda el vínculo (p. ej. `sales_order_id`). */
    link_field?: string
    /** Filtro de opciones del selector del origen (mismo contrato que option_filter). */
    option_filter?: unknown
    /** Addon requerido (gating de UI; el servidor revalida). */
    requires_addon?: string
    /** Columna de cantidad del renglón origen (default `quantity`). */
    qty_field?: string
    /**
     * Columna del renglón de ESTE documento que guarda el id del renglón origen
     * (p. ej. `sales_order_item_id`). Con ella el host sirve lo pendiente por
     * renglón (`<endpoint>/source-lines`) y rechaza al guardar si se excede.
     */
    line_link_field?: string
    /** Columna del renglón origen que ya trae lo pendiente (la mantiene su addon). */
    remaining_qty_field?: string
    /** Endpoint del addon que sirve los renglones con `remaining_quantity` (`?id=`). */
    remaining_endpoint?: string
    /** Estados de este documento que no consumen el origen (cancelada…). */
    exclude_states?: string[]
}

/** Vista previa: acción de fila sobre el borrador, llamada con `analyze: true`. */
export interface DocumentFormPreview {
    /** Clave de la acción (p. ej. `preview_cfdi`, de fiscal_mexico). */
    action: string
    /** Addon que la aporta (si no está instalado, el panel muestra solo totales). */
    requires_addon?: string
    label?: string
}

export interface DocumentFormsManifest {
    /** Columna discriminadora del modelo (p. ej. `"type"`). Sin ella no se escribe el tipo. */
    type_field?: string
    /** Campo por defecto de los renglones. Default `lines`. */
    lines_field?: string
    types: DocumentFormType[]
}

/**
 * Audit columns of a model, served by the kernel (>= v0.188) on the table
 * metadata. Each value is the COLUMN NAME (the key in the row), not a value;
 * a key is omitted when the model lacks that column (append-only ledgers have
 * only `created_*`). Purely additive — older kernels omit `audit` entirely.
 */
export interface AuditMeta {
    created_at?: string
    created_by?: string
    updated_at?: string
    updated_by?: string
    deleted_at?: string
    deleted_by?: string
}

export interface TableMetadata {
    /** What the host resolved for this organization: see view-levels.ts. */
    view_profile?: ViewProfileInfo
    /**
     * Column holding each row's ISO-4217 currency (served by the kernel; the
     * rule lives only there). Money columns carry it stamped as
     * `styleConfig.currency_field`; the SDK never re-derives it. Omitted by an
     * older kernel → money renders in the scope currency, as before.
     */
    currency_field?: string
    /** i18n key for `title` (host resources win over the raw backend text). */
    titleKey?: string
    title_key?: string
    title: string
    /**
     * Backend-localized model nouns. `singular_label` ("cliente") feeds dialog
     * verbs ("Editar cliente") and the create label; `plural_label` the list
     * title; `new_label` ("Nuevo cliente") the create button; `gender` ("m"|"f"|"n")
     * picks Nuevo/Nueva when the label is derived. Host i18n `models.<model>.*` wins.
     */
    singular_label?: string
    plural_label?: string
    new_label?: string
    gender?: 'm' | 'f' | 'n'
    /** Column whose value heads a record (kernel `Model.title_field`), when the host serves it. */
    title_field?: string
    endpoint: string
    columns: ColumnDefinition[]
    actions: ActionDefinition[]
    /** Related-record links projected and authorized by the host. */
    relatedRecordActions?: RelatedRecordAction[]
    filters?: FilterDefinition[]
    perPageOptions: number[]
    defaultPerPage: number
    searchPlaceholder: string
    enableCRUDActions: boolean
    hasActions: boolean
    canExport?: boolean
    canImport?: boolean
    canCreate?: boolean
    /**
     * Audit columns (when/who) of the model. Feeds `<AuditInfo>`; absent on
     * older kernels or models without audit columns.
     */
    audit?: AuditMeta
    /**
     * Formularios de alta guiados por tipo de documento (FAC-12). Cuando trae
     * al menos un tipo, `DynamicCRUDPage` abre `DocumentFormDialog` en lugar del
     * formulario genérico del modelo. Lo sirve el kernel o el addon; el SDK no
     * conoce campos fiscales.
     */
    document_forms?: DocumentFormsManifest
    /**
     * Cómo se pinta el alta genérica. `generic` (o ausente) es el botón Crear.
     * `hidden` lo quita. `action` lo quita porque el módulo trae la suya
     * (`placement: create` o `replaces_create`). Lo sirve el kernel; un host
     * también puede fijarlo con `ModelExtension.createMode` sin cambio de kernel.
     */
    create_mode?: 'generic' | 'hidden' | 'action'
    /**
     * The model's spreadsheet-import declaration, served by the kernel: the
     * columns of the generated template and the headers accepted when parsing
     * a filled file back in. The kernel derives it from the model's form
     * fields when the model declares nothing, and omits the field entirely
     * when the model has no importable column — so its presence is the signal
     * that importing is meaningful for this model. Purely additive; older
     * kernels omit it.
     */
    import?: ImportSpecMeta
    /**
     * Child relations of this model, served by the kernel (>= v0.41.0). A
     * generic detail page renders one `DynamicRelation` panel per entry via
     * `<DynamicRelations>` to surface, e.g., a Customer's vehicles, addresses
     * and attachments. Absent on hosts/older kernels — purely additive.
     */
    relations?: RelationMeta[]
    /**
     * Which renderer the host should use for this view. `'table'` (default, or
     * absent) → `DynamicTable`; `'kanban'` → `DynamicKanban`. Served by the
     * kernel from the nav item's `view_type` (RFC §1.2). Purely additive — older
     * kernels omit it and the SDK falls back to the table renderer.
     */
    view_type?: 'table' | 'kanban' | (string & {})
    /**
     * Column key the board groups by when `view_type === 'kanban'` (the stage
     * column, e.g. `'stage'`). Each distinct value of this column becomes a board
     * lane. Mirrors the nav item's `group_by` (RFC §1.2).
     */
    group_by?: string
    /**
     * The model's stage column (`stage_field`), when the host serves it. Lets a
     * board grouped by ANOTHER column (`?group_by=`) tell it apart from the stage
     * board; absent on older hosts (the served `group_by` stands in).
     */
    stage_field?: string
    /**
     * Board lanes (the stage machine of the `group_by`/`stage_field` column).
     * When present the kanban renders one lane per stage in `order`. When absent
     * the SDK derives lanes from the `group_by` column's `options` (the kernel
     * already projects `stages[]` onto the status display — RFC §1.1). Snake_case
     * keys as the kernel serves them.
     */
    stages?: StageMeta[]
    /**
     * Virtual "smart" lanes (ops #704): read-only board columns defined by a set
     * of filters rather than a stored stage value. When present the kanban paints
     * one lane per entry (querying the list with the lane's filters) after the
     * real stages. Purely additive — absent on hosts without custom stages.
     */
    smart_lanes?: SmartLaneMeta[]
    /**
     * Allowed stage transitions (RFC §1.1). When present, the kanban only lets a
     * card drop into a lane reachable from its current stage; disallowed lanes
     * are dimmed and reject the drop. `from`/`to` accept `'*'` as a wildcard.
     * Absent → any move is allowed (the kernel still validates server-side).
     */
    transitions?: StageTransition[]
    /**
     * Configuration of a declarative `view_type` (map, timeline, calendar,
     * chart, split): the nav entry's `view` block (kernel `NavView`), served on
     * demand with the table metadata, never in the lite manifest. Rendered by
     * `<DeclarativeView>`; absent on hosts that do not serve it.
     */
    view?: NavView
    /**
     * The model's record detail panels (kernel `ModelDetail`), served with
     * the table metadata. Rendered by `<DetailPanels>` and the split view.
     */
    detail?: ModelDetail
}

/**
 * One board lane / pipeline stage. Mirrors the kernel v3 `Stage` (RFC §1.1).
 * `color` is a semantic palette name (`'slate'`, `'blue'`, `'amber'`, `'green'`)
 * or a hex literal — resolved through the same `generateBadgeStyles` helper as
 * option badges. `is_final` flags a terminal stage (e.g. "Done").
 */
export interface StageMeta {
    key: string
    label: string
    color?: string
    order?: number
    is_final?: boolean
    /**
     * True when the kernel merged a user-defined custom stage into `stages[]`
     * (ops #704). Behaves as a normal droppable lane; the SDK just grows an
     * Editar/Eliminar menu on it.
     */
    custom?: boolean
    /**
     * True when a per-org stage override (label/color/conditions) has been
     * applied to this DECLARED lane (ops stage-overrides). The kernel serves the
     * lane already carrying the overridden label/color; this flag only drives the
     * "Restablecer etapa" affordance in the config dialog. Absent on hosts without
     * stage overrides — purely additive.
     */
    overridden?: boolean
    /**
     * Extra per-lane conditions layered on top of the stage's own `group_by`
     * scope (ops stage-overrides). When present the lane queries its data — and
     * counts its header — with the stage filter PLUS these conditions (serialized
     * the same way as smart-lane filters). The lane stays a normal drop target;
     * dropping a card only sets the stage value. Absent → the lane behaves as a
     * plain declared stage. Snake_case ops as the kernel serves them.
     */
    filters?: { field: string; op: string; value: string }[]
    /**
     * The manifest ORIGINAL (pre-override) label/color/conditions, served
     * alongside an overridden declared lane so the "Restablecer al original"
     * confirm can spell out exactly what reverts. Optional — hosts that don't
     * snapshot the original simply omit it and the SDK shows a generic confirm.
     */
    original?: {
        label?: string
        color?: string
        filters?: { field: string; op: string; value: string }[]
    }
}

/**
 * A virtual "smart" lane (ops #704) served in `TableMetadata.smart_lanes`. It's
 * defined by `filters` (never a stored stage value), so the board paints it by
 * querying the list with those conditions. Read-only — not a drop target.
 */
export interface SmartLaneMeta {
    key: string
    label: string
    color?: string
    order?: number
    filters: { field: string; op: string; value: string }[]
}

/** Allowed `from → to` stage transition (RFC §1.1). `'*'` is a wildcard. */
export interface StageTransition {
    from: string
    to: string
}

/**
 * Describes one child relation of a parent model, mirroring the kernel
 * `RelationMeta` shape (>= v0.41.0). Drives the metadata-driven
 * `<DynamicRelations>` panel list. All keys are snake_case as served by the
 * kernel; the SDK reads them as-is.
 */
export interface RelationMeta extends ViewMarks {
    /** Stable identifier for the relation (used as a React key / data attr). */
    name: string
    /** Cardinality. The SDK maps this onto `DynamicRelation.kind`. */
    kind: 'one_to_many' | 'many_to_many'
    /**
     * Child model key (the `through` model). For one_to_many this is the model
     * whose rows are listed; for many_to_many it is the pivot table.
     */
    through: string
    /** Child column holding the FK back to the parent. */
    foreign_key: string
    /**
     * Static equality filters applied on top of the foreign-key scope. Used for
     * polymorphic children (e.g. `{ "owner_model": "Customer" }`) so a shared
     * attachments/addresses table is narrowed to this parent's rows. Each entry
     * becomes a `f_<col>=eq:<val>` query param.
     */
    scope?: Record<string, string>
    /** Human-readable panel header. */
    label?: string
    /**
     * Read-only relation: when true the SDK forces canCreate/canEdit/canDelete
     * = false on the rendered `<DynamicRelation>` panel, hiding the "Agregar"
     * button and the per-row edit (Pencil) / delete (Trash2) controls — no
     * matter what perms the host passes. Generic & domain-agnostic. Read from
     * the kernel relation metadata. Tolerates the camelCase alias.
     */
    readonly?: boolean
    /** camelCase alias for `readonly`. */
    readOnly?: boolean
    /**
     * Composition relation: its children are PART of the parent record (a
     * document's lines), so the record MODAL embeds them as a sub-table.
     * Opt-in — a modal renders only the relations carrying this flag, which is
     * what keeps opening a warehouse from loading every stock movement it has.
     * Served by the kernel from the manifest relation's `embed`. Absent (older
     * kernels) = not embedded.
     */
    embed?: boolean
    /**
     * Capturable al CREAR el padre: el modal de registro en modo crear pinta
     * esta relación como una tabla editable de filas borrador y las envía con
     * el padre en `_children.<name>`. Aditivo; ausente = no se captura al crear.
     */
    create_inline?: boolean
    /**
     * Mínimo de filas hijas que el servidor exige al crear (422 `min` en
     * `_children.<name>`). El cliente lo muestra y bloquea el envío por debajo.
     */
    min?: number
    /**
     * Nombre de un widget registrado (`registerRelationWidget`) que pinta esta
     * relación en el modal de crear EN LUGAR de la tabla inline. Servido por el
     * kernel; un nombre sin registro cae a la tabla. Aditivo.
     */
    widget?: string
    /** Addon que aporta el widget (diagnóstico; el SDK resuelve solo por `widget`). */
    addon?: string
}

export interface FilterDefinition {
    key: string
    label: string
    /**
     * `dynamic_select` resolves its options server-side from a relation
     * (`searchEndpoint = /options/<ref>`) and renders the same multi-value
     * combobox as `select`. The host loads + caches the options before they
     * surface in the dropdown.
     */
    type: 'select' | 'dynamic_select' | 'boolean' | 'date_range' | 'number_range' | 'text'
    column: string
    options?: { value: string | boolean; label: string; icon?: string; color?: string }[]
    searchEndpoint?: string
}

/**
 * Where a column is rendered. Mirrors `manifest.ColumnDef.Visibility` in the
 * kernel:
 *   - `''` / `'all'` — visible everywhere (default).
 *   - `'table'`     — only the list/index page.
 *   - `'modal'`     — only the create/edit modal.
 *   - `'list'`      — only API list payloads (omitted from UI).
 * Hosts may extend the union with their own scopes; the SDK only acts on the
 * canonical values above.
 */
export type ColumnVisibility = 'all' | 'table' | 'modal' | 'list' | (string & {})

export interface ColumnDefinition extends ViewMarks {
    key: string
    label: string
    type:
        | 'text'
        | 'number'
        | 'date'
        // Timestamp variants. They share the `date` cell renderer but append
        // the time + a full-precision tooltip (see formatDateCell).
        | 'datetime'
        | 'timestamp'
        | 'timestamptz'
        | 'select'
        | 'search'
        | 'relation-badge-list'
        | 'relation_summary'
        | 'avatar'
        | 'boolean'
        | 'phone'
        | 'media-gallery'
        | 'image'
        // Any icon value (Lucide, FontAwesome classes, emoji, image URL, host
        // resolvers): rendered through the universal icon resolver.
        | 'icon'
        // Landscape stack: wide image on top, label underneath (logos/photos).
        | 'image_stack'
        // Declarative pro cell renderers (resolved via `cellStyle ?? type`).
        | 'url'
        | 'link'
        // "hace X" with optional freshness tone (display_config.fresh_within/stale_after).
        | 'relative_date'
        | 'email'
        | 'currency'
        | 'percent'
        | 'progress'
        | 'badge'
        | 'status'
        | 'tags'
        // A list (JSON array / CSV) as colored badges; display_config: labels, colors, icons, max (see rich-cells.tsx).
        | 'chips'
        // A number with a bar when display_config.max / max_field gives a ceiling (see rich-cells.tsx).
        | 'meter'
        | 'color'
        | 'code'
        | 'truncate-text'
        | 'creator'
        | 'user'
        // Resolved FK relation chip. The data row carries a sibling
        // `{ value, label }` object keyed by the column key with the trailing
        // `_id` stripped (e.g. `category_id` → `row.category`). Also triggered
        // implicitly whenever the column carries a `ref` (belongs_to FK).
        | 'relation'
    sortable: boolean
    filterable: boolean
    /**
     * Explicit filter UI the backend wants for this column when `filterable`.
     * When absent the SDK infers it from the column shape (options/endpoint →
     * `select`, boolean/number/date → their range pickers, else `text`). A
     * `ref` (belongs_to FK) column is served as `dynamic_select` so its options
     * stream from `searchEndpoint = /options/<ref>` into a multi-value combobox.
     */
    filterType?: 'select' | 'dynamic_select' | 'boolean' | 'date_range' | 'number_range' | 'text'
    hidden?: boolean
    /**
     * Scopes where this column is rendered. When `'modal'` (or `'list'`) the
     * column is hidden from the table even if `hidden` is unset. Empty/`'all'`/
     * `'table'` keep the column visible. See `column-visibility.ts`.
     */
    visibility?: ColumnVisibility
    /**
     * Opts the column into the model's full-text/contains search. Independent
     * of `filterable` (which drives column-level filter chips). When at least
     * one column declares `searchable`, the SDK narrows the global search to
     * those columns; otherwise legacy "search every column" behaviour applies.
     */
    searchable?: boolean
    styleConfig?: Record<string, any>
    tooltip?: string
    description?: string
    cellStyle?: string
    searchEndpoint?: string
    filterField?: string
    basePath?: string
    displayField?: string
    iconField?: string
    relationPath?: string
    useOptions?: boolean
    options?: { value: string; label: string; icon?: string; color?: string }[]
    /**
     * FK target model. When the kernel auto-derives this from a
     * belongs_to relation (or an author sets it explicitly), the SDK
     * resolves the column's options against `/api/options/<ref>?field=id`
     * via `useOptionsResolver`. Wins over `searchEndpoint` for select
     * widgets — `searchEndpoint` stays as the legacy escape hatch.
     */
    ref?: string
    /**
     * Hides options of this relation/dynamic picker (e.g. cancelled invoices in
     * the payments selector). One rule or a list (AND), tested client-side
     * against the option's extra columns (`meta`): `{ field: 'status', not_in:
     * ['cancelada'] }`. The options endpoint must return that column. Absent →
     * the picker lists everything (retrocompat). See `option-filter.ts`.
     */
    optionFilter?: OptionFilter
    /** snake_case alias served by the kernel manifest for `optionFilter`. */
    option_filter?: OptionFilter
    /**
     * `option_fitment` (manifest v3 Column): flag / hide the options that do not fit the subject
     * chosen in another field. See `fitment/option-fitment.ts`.
     */
    option_fitment?: import('./fitment/option-fitment').OptionFitmentSpec
    /**
     * Write-time rules the SDK also pre-flights. Object form `{regex,min,max,custom}`
     * or a Laravel / go-playground string (`required|min:2|email`).
     */
    validation?: FieldValidation | string
    /**
     * Declared schema for a jsonb line-items column (kernel v3 `item_fields`).
     * Each entry describes one sub-field of the array's row objects: a `key`
     * (the jsonb key), an already-LOCALIZED `label` (backend-translated), an
     * optional `type` hint and an optional `ref` (FK target). When present the
     * `CollectionCell` renders the popover mini-table with these headers in
     * order and resolves `ref` columns to the backend-injected sibling label
     * (the FK key without `_id`, else `<key>_label`) instead of the raw uuid.
     * Tolerates the snake_case `item_fields` the kernel serves.
     */
    itemFields?: ColumnItemField[]
    /** snake_case alias served by the kernel for `itemFields`. */
    item_fields?: ColumnItemField[]
    /**
     * Conditional visibility (kernel v3 `Column.visible_when`):
     *   - create/edit modal → `evaluateVisibleWhen` against live form values
     *   - list/board → `evaluateVisibleWhenForListScope` against known filter
     *     scope (`defaultFilters` / single-eq chips), so a locked nav scope
     *     like `party_type=customer` hides `supplier_id` without each nav
     *     item re-declaring a full column allowlist.
     * Tolerates the camelCase alias. Absent = always visible.
     */
    visible_when?: VisibleWhen
    /** camelCase alias for `visible_when`. */
    visibleWhen?: VisibleWhen
    /**
     * The host marks what does not apply to this organization (kernel
     * `visible_for`, resolved server-side). The column
     * starts hidden and stays available in the column picker. Absent = applies.
     */
    org_unmet?: boolean
    /** camelCase alias for `org_unmet`. */
    orgUnmet?: boolean
    /**
     * Manifest default, served by the host ONLY to seed a new record. Never used
     * to fill the empty value of a stored one (that is what `defaultValue` does).
     */
    create_default?: string | boolean
    /** camelCase alias for `create_default`. */
    createDefault?: string | boolean
    /**
     * Role of the column in the compact record card (mobile list) and a hint for
     * the order of the list columns: title and subtitle lead, status and metrics
     * (figures) close. Absent keeps declared order and plain label/value rows.
     * Kernel `Column.card_role`; see `card-roles.ts`.
     */
    card_role?: 'title' | 'subtitle' | 'metric' | 'status' | 'hidden' | (string & {})
    /** camelCase alias for `card_role`. */
    cardRole?: 'title' | 'subtitle' | 'metric' | 'status' | 'hidden' | (string & {})
    /**
     * Form-layout membership: the key of the `form_layout` section this column's
     * modal field belongs to (kernel PR #230). Absent → the default group. See
     * `groupFieldsBySection`.
     */
    section?: string
}

/**
 * One declared sub-field of a jsonb line-items column (see
 * `ColumnDefinition.itemFields`). `label` is already localized by the backend
 * and consumed verbatim; a non-empty `ref` flags the column for resolved-label
 * rendering against the injected sibling. Structurally compatible with the
 * `ItemField` consumed by `collection-cell`.
 */
export interface ColumnItemField {
    key: string
    label: string
    type?: string
    ref?: string
}

/**
 * Canonical operator names (same vocabulary as the kernel's declarative
 * conditions): `eq` `neq` `in` `not_in` `gt` `gte` `lt` `lte` `truthy` `falsy`,
 * plus the `all` / `any` groups. Legacy aliases (`equals`, `notEquals`, `notin`,
 * `==`, `!=`, `present`, `set`, `blank`, `empty`) are still evaluated but are not
 * part of the typed contract.
 */
export type ActionConditionOperator =
    | 'eq' | 'neq' | 'in' | 'not_in'
    | 'gt' | 'gte' | 'lt' | 'lte'
    | 'truthy' | 'falsy'
    | 'all' | 'any'

export interface ActionCondition {
    /** Row field (dotted paths allowed). Unused by `all`/`any` groups. */
    field?: string
    /**
     * `gt|gte|lt|lte` compare numerically (a non-numeric side never matches);
     * `truthy|falsy` test presence and take no `value`; `all|any` combine
     * `conditions` (AND / OR, nestable; an empty list passes).
     */
    operator: ActionConditionOperator
    /** Comparison operand; a list for `in` / `not_in`. Omitted for `truthy|falsy` and groups. */
    value?: string | number | boolean | Array<string | number | boolean>
    /** Members of an `all` / `any` group. */
    conditions?: ActionCondition[]
}

/**
 * Conditional-visibility predicate for a create/edit form field. Mirrors the
 * kernel v3 `visible_when` block (json `visible_when`): the owning field is
 * rendered only when the SIBLING field named by `field` holds a value that
 * matches — either equal to `equals` (exact string) OR a member of `in`
 * (any-of). When both are set `in` wins. Absent = the field is always visible
 * (retrocompat). Evaluated by `evaluateVisibleWhen` against the live form
 * values; a hidden field never gates submit (its required-check is skipped).
 */
export interface VisibleWhen {
    field?: string
    equals?: string
    in?: string[]
    /**
     * Attribute class (kernel v3 `visible_when.class`, CONTRACT-item-master):
     * the field shows when the record's category carries this class. Used
     * alone, without `field`. Evaluated against the classes the dialog
     * resolves for the record (see `useAttributeClasses`).
     */
    class?: string
}

// Write-time + client-side constraints. The kernel enforces these on
// create/update and action payloads (locale-agnostic codes); the SDK
// pre-flights the same rules and localizes `validation.<code>` to the
// operator's language. `custom` is a slug (`email`, `rfc.tax_id`) or a
// `$org.<key>` reference resolved through OrgConfigProvider.
export interface FieldValidation {
    regex?: string
    min?: number
    max?: number
    /** Optional ISO date lower bound (`YYYY-MM-DD`) for date fields. */
    minDate?: string
    /** Optional ISO date upper bound (`YYYY-MM-DD`) for date fields. */
    maxDate?: string
    /** snake_case alias for `minDate`. */
    min_date?: string
    /** snake_case alias for `maxDate`. */
    max_date?: string
    custom?: string
}

// Widget hints for the form renderer. Subset that DynamicForm knows how to
// render today; unknown values fall back to the `type`-based default.
export type FieldWidget =
    | 'text'
    | 'textarea'
    | 'richtext'
    | 'color'
    | 'number'
    | 'date'
    | 'select'
    | 'dynamic_select'
    | 'switch'
    | 'upload'
    | 'icon'

/**
 * Per-option visibility gate for a STATIC enum (`options[]`). The option is only
 * offered when the value of a sibling field (`field`, defaulting to the
 * containing field's `dependsOn`) passes: value ∈ `in` and value ∉ `notIn`.
 * Comparison is by string. Mirrors the kernel v3 `option.when` block; the SDK
 * tolerates both the snake_case (`not_in`) the kernel serves and camelCase.
 * An option WITHOUT a `when` always applies (retrocompat).
 */
export interface OptionWhen {
    /** Sibling field whose value gates this option. Falls back to `dependsOn`. */
    field?: string
    /** The option applies when the gating field's value is in this list. */
    in?: string[]
    /** The option applies when the gating field's value is NOT in this list. */
    notIn?: string[]
    /** snake_case alias served by the kernel manifest for `notIn`. */
    not_in?: string[]
}

/**
 * A single static enum option. `value`/`label` are the core pair; `icon`,
 * `color` and `image` drive the option's leading visual where the renderer
 * supports it. `when` gates the option's visibility by a sibling field's value
 * (see {@link OptionWhen}) — used for dependent/cascading STATIC enums.
 */
export interface OptionDef {
    value: string
    label: string
    icon?: string
    color?: string
    image?: string
    /** Secondary text; matched by the searchable select search box and shown under the label. */
    description?: string
    when?: OptionWhen
}

export interface ActionFieldDef extends ViewMarks {
    key: string
    label: string
    type: string
    /**
     * `icon` widget only: restrict to lucide icon names (hides the "Imagen"
     * tab). snake_case alias `icon_only` accepted from metadata JSON.
     */
    iconOnly?: boolean
    icon_only?: boolean
    required?: boolean
    /**
     * Campo de solo lectura (escrito por el servidor/sistema): `DynamicForm` lo
     * oculta y lo excluye de defaults y submit. Acepta el alias `readOnly`.
     */
    readonly?: boolean
    readOnly?: boolean
    /**
     * Explicit nullability flag served by the kernel (v0.77.1+) from
     * `modelbase.FieldDef.Nullable` (populated as `!Required`). An optional `ref`
     * arrives as `nullable: true`. When present it authoritatively decides whether
     * an empty value should be submitted as `null`; when absent (older hosts) the
     * SDK falls back to type-based heuristics. Additive / optional.
     */
    nullable?: boolean
    options?: OptionDef[]
    /**
     * Searchable select: `true` always renders the combobox with a search box
     * (filters while typing, accent/case-insensitive, by label, code and option
     * `description`), `false` always the flat select, unset = combobox when the
     * field has more than 8 options (`SEARCHABLE_SELECT_THRESHOLD`). The kernel
     * serves it as `searchable` (FieldDef.Searchable). Static selects only.
     */
    searchable?: boolean
    /** Per-field override of the option count above which the select becomes searchable. */
    searchThreshold?: number
    defaultValue?: any
    placeholder?: string
    searchEndpoint?: string
    validation?: FieldValidation | string
    widget?: FieldWidget | string
    /**
     * FK target model — same semantics as ColumnDefinition.ref. When
     * present, DynamicForm resolves the field's options through
     * `useOptionsResolver` against `/api/options/<ref>?field=id`.
     */
    ref?: string
    /**
     * Hides options of this relation/dynamic picker (e.g. cancelled invoices in
     * the payments selector). One rule or a list (AND), tested client-side
     * against the option's extra columns (`meta`): `{ field: 'status', not_in:
     * ['cancelada'] }`. The options endpoint must return that column. Absent →
     * the picker lists everything (retrocompat). See `option-filter.ts`.
     */
    optionFilter?: OptionFilter
    /** snake_case alias served by the kernel manifest for `optionFilter`. */
    option_filter?: OptionFilter
    /**
     * `option_fitment` (manifest v3 Column): flag / hide the options that do not fit the subject
     * chosen in another field. See `fitment/option-fitment.ts`.
     */
    option_fitment?: import('./fitment/option-fitment').OptionFitmentSpec
    /**
     * snake_case aliases the kernel manifest may serve for a belongs_to FK
     * target instead of `ref`. Treated as equivalent to `ref` by the SDK so a
     * declared relation renders a searchable picker regardless of which key the
     * backend emits.
     */
    source?: string
    relation?: string
    /**
     * A field with a declared `ref` (or `source`/`relation`) normally renders
     * as a single-value searchable picker (`dynamic_select`). Set `multiple:
     * true` to render `DynamicMultiSelectField` instead, storing the value as
     * a plain array of target ids — the backing column must be array-shaped
     * (a jsonb column, the kernel's canonical choice). E.g. a price list that
     * applies to several customer segments at once rather than exactly one.
     */
    multiple?: boolean
    /**
     * Cascade dependency: the key of ANOTHER field in the same action form
     * (a header field or a sibling item-field) whose current value supplies
     * this picker's `filter_value`. While the depended-on field is empty the
     * picker is disabled with a hint; once it has a value the picker fetches
     * options scoped by it and re-fetches whenever it changes (clearing the
     * current selection). Without `dependsOn` the picker lists everything
     * (retrocompat). Tolerates the snake_case `depends_on` the kernel serves.
     */
    dependsOn?: string
    /** snake_case alias served by the kernel manifest for `dependsOn`. */
    depends_on?: string
    /**
     * Enriched options routing the kernel serves for a dependent/scoped picker.
     * When it carries a `source`, the picker queries that source MODEL (not the
     * field's `ref`): URL `/options/<source>`, query field = `value` (falling
     * back to the field's own key), and the cascade `filter_value` is the value
     * of the `dependsOn` field. `description` is projected into the option
     * subtitle. Tolerates the snake_case `options_config` the kernel emits.
     * Absent → the picker keeps its `ref`-based behaviour (retrocompat).
     */
    optionsConfig?: FieldOptionsConfig
    /** snake_case alias served by the kernel manifest for `optionsConfig`. */
    options_config?: FieldOptionsConfig
    /**
     * Opt-in: ofrecer escaneo por cámara para LLENAR RÁPIDO este campo. Cuando
     * es `true` y el navegador soporta `BarcodeDetector`, el picker searchable
     * muestra un botón de cámara: el código escaneado alimenta la búsqueda para
     * elegir la referencia sin tipear el UUID/SKU (ideal para renglones de
     * orden de compra, variantes de producto, etc.). País/negocio-agnóstico.
     * Additive / opcional; los hosts viejos lo ignoran. Tolera `scannable`.
     */
    scan?: boolean
    /** Alias tolerado para `scan`. */
    scannable?: boolean
    /**
     * Columns of a repeatable line-items group. Mirrors the kernel v3
     * `ActionField.item_fields` (json `item_fields`). Present on a field
     * with `type: "array"` — the multi-row container (e.g. the item rows
     * of a "Recibir mercancía" modal, or the debit/credit lines of a
     * journal entry). Each entry is itself an ActionFieldDef describing
     * one column's cell widget. The field value is an array of objects
     * keyed by these item field keys. Rendered by `DynamicLineItems`.
     */
    itemFields?: ActionFieldDef[]
    /**
     * On an `itemFields` column: flags the column for summation in the
     * line-items footer. The SDK renders a totals row summing every numeric
     * column marked `total` (e.g. the debit and credit columns of a journal
     * entry). Ignored on flat fields. Mirrors kernel v3 `ActionField.total`.
     */
    total?: boolean
    /**
     * On a line-items (`type: "array"`) field: declares an optional, generic
     * balance constraint between two summed columns. The SDK shows a balanced /
     * out-of-balance indicator and blocks submit until the two sides match.
     * Domain-agnostic — "debit"/"credit" are just the two column keys to
     * reconcile. Mirrors kernel v3 `ActionField.balance`.
     */
    balance?: FieldBalanceRule
    /**
     * On a line-items (`type: "array"`) field: fixes the set of rows. When true
     * the SDK hides the "Agregar renglón" button and the per-row delete control,
     * so the rows served (e.g. a prefilled set of allocations) can only have
     * their cells edited — never added to or removed. Generic & domain-agnostic.
     * Mirrors kernel v3 `ActionField.lock_rows`. Tolerates the camelCase alias.
     */
    lock_rows?: boolean
    /** camelCase alias for `lock_rows`. */
    lockRows?: boolean
    /**
     * `upload` widget: comma-separated accept list forwarded to the file input
     * `accept` attribute (e.g. `"image/*,.pdf"`). Tolerates the snake_case the
     * kernel may serve. Optional — when absent any file type is allowed.
     */
    accept?: string
    /**
     * `upload` widget: maximum file size in bytes. The renderer rejects larger
     * files client-side before POSTing. Tolerates kernel snake_case `max_size`.
     */
    maxSize?: number
    /** snake_case alias served by the kernel manifest for `maxSize`. */
    max_size?: number
    /**
     * `upload` widget: server-side storage bucket/prefix the host writes the
     * file under, forwarded to the upload endpoint as `storage_path`. Tolerates
     * kernel snake_case `storage_path`.
     */
    storagePath?: string
    /** snake_case alias served by the kernel manifest for `storagePath`. */
    storage_path?: string
    /**
     * Conditional visibility: render this field only when a sibling field's
     * current value matches the predicate. Mirrors the kernel v3
     * `ActionField.visible_when`. Tolerates the camelCase alias. Absent = always
     * visible; a hidden field is skipped by the required-gate so it never blocks
     * submit. See `evaluateVisibleWhen`.
     */
    visible_when?: VisibleWhen
    /** camelCase alias for `visible_when`. */
    visibleWhen?: VisibleWhen
    /**
     * The host marks what does not apply to this organization (kernel
     * `visible_for`, resolved server-side). The field
     * hides unless it already holds data; see `form-field-visibility.ts`. Absent = applies.
     */
    org_unmet?: boolean
    /** camelCase alias for `org_unmet`. */
    orgUnmet?: boolean
    /**
     * Manifest default, served by the host ONLY to seed a new record. Never used
     * to fill the empty value of a stored one (that is what `defaultValue` does).
     */
    create_default?: string | boolean
    /** camelCase alias for `create_default`. */
    createDefault?: string | boolean
    /**
     * Form-layout membership: the key of the `form_layout` section this field
     * belongs to (kernel PR #230). Absent → the field lands in the default
     * group. See `groupFieldsBySection`.
     */
    section?: string
}

/**
 * Declarative reconciliation constraint on a line-items field: the summed value
 * of `debitColumn` across all rows must equal the summed value of
 * `creditColumn`. Tolerates the snake_case shape the kernel serves
 * (`debit_column` / `credit_column` / `require_nonzero`). Generic by design.
 */
export interface FieldBalanceRule {
    debitColumn?: string
    creditColumn?: string
    /** snake_case alias served by the kernel manifest. */
    debit_column?: string
    /** snake_case alias served by the kernel manifest. */
    credit_column?: string
    message?: string
    /** When true (default) an all-zero entry is treated as out of balance. */
    requireNonzero?: boolean
    require_nonzero?: boolean
}

/**
 * Enriched options-resolution config the kernel attaches to a dependent/scoped
 * picker field (json `options_config`). When `source` is present the SDK queries
 * the source model instead of the field's `ref`. All keys are snake_case as the
 * kernel serves them; the SDK reads them as-is via `getOptionsConfig`.
 */
export interface FieldOptionsConfig {
    /** Discriminator the kernel sets (e.g. `'dynamic'`). Informational. */
    type?: string
    /** Source MODEL the candidates come from → URL `/options/<source>`. */
    source?: string
    /** Column of `source` compared against the cascade `filter_value`. */
    filter_by?: string
    /** Column of `source` used as the option value → query `?field=<value>`. */
    value?: string
    /** Related model used to resolve the option label by id (host-side enrich). */
    label_ref?: string
    /** Column of `source` projected into `option.description` (e.g. qty). */
    description?: string
    /** Optional ordering column. */
    order_by?: string
    /** Optional column projected into `option.image`. */
    image?: string
}

/** An optional addon an action needs before it can run. */
export interface RequiresAddon {
    /** Addon key, e.g. "connector_whatsapp". */
    key: string
    /** Localized display name, e.g. "Conector WhatsApp". Falls back to `key`. */
    name?: string
    /** Why the action needs it (literal or i18n key). */
    reason?: string
}

/** Read-only navigation; the host must authorize each target before serving it. */
export interface RelatedRecordAction {
    key: string
    label: string
    icon?: string
    type: 'related_record'
    targets: Array<{ field: string; model: string; canRead: boolean }>
}

export interface ActionDefinition {
    key: string
    name: string
    label: string
    icon: string
    class: string
    color?: string
    type: 'view' | 'edit' | 'delete' | 'custom' | 'link' | 'related_record'
    linkUrl?: string
    targets?: RelatedRecordAction['targets']
    condition?: ActionCondition
    confirm?: boolean
    confirmMessage?: string
    fields?: ActionFieldDef[]
    /** Multi-step wizard form; when present the dispatcher renders a wizard. */
    steps?: ActionStep[]
    requiresState?: string[]
    /**
     * Roles allowed to see/run this action. Empty/absent = unrestricted. Only
     * filters the UI when the host mounts <PermissionsProvider roles={...}>
     * (see `isActionAllowedForRoles`); the backend remains the authority.
     */
    allowedRoles?: string[]
    /** snake_case wire form of `allowedRoles`, read as a fallback. */
    allowed_roles?: string[]
    /**
     * Manifest `supervisor_policy`: the action needs the on-the-spot
     * authorization of a supervisor for that policy (`general.approve_<policy>`).
     * The action modals ask for the PIN and send the grant as `approval_id`.
     */
    supervisorPolicy?: string
    executable?: boolean
    /** Federated modal slug "<addon_key>.<action_key>" (manifest `modal`). */
    modal?: string
    /**
     * Where the host surfaces the trigger. Mirrors manifest/v3 Action.placement.
     *   "row" (default) — per-row table action.
     *   "table"         — page toolbar button (no record context).
     *   "create"        — toolbar button that replaces the generic create button.
     */
    placement?: 'row' | 'table' | 'create'
    /**
     * Esta acción de toolbar sustituye al Crear genérico aunque su `placement`
     * sea `table`. El kernel tiene que reenviar el campo; si lo recorta, el
     * host usa `ModelExtension.primaryActionKey` o `createMode`.
     */
    replaces_create?: boolean
    replacesCreate?: boolean
    /**
     * Manifest v3 `priority`. "primary": la única acción destacada del menú de
     * fila / cabecera. "secondary": compartir, imprimir, correo, chat → pie del
     * documento y «Más…» del menú de fila. Sin valor: convención por clave
     * (ver classifyActionPriority).
     */
    priority?: 'primary' | 'secondary'
    /**
     * Cómo despacha (served `trigger`). `type: "capability"` necesita un addon
     * que provea `capability`; sin proveedor activo la acción no se ofrece.
     */
    trigger?: { type: string; capability?: string; connector?: string }
    /**
     * Optional addon this action depends on, stamped by the host only while it
     * is NOT installed (served as `requires_addon`; read through
     * resolveRequiresAddon). The action stays visible but locked: a click opens
     * the "requires addon" dialog instead of executing.
     */
    requiresAddon?: RequiresAddon
}

export interface ApiResponse<T> {
    success: boolean
    data: T
    meta?: PaginationMeta
    filters?: Record<string, any>
    message?: string
}

export interface PaginationMeta {
    current_page: number
    from: number
    last_page: number
    per_page: number
    to: number
    total: number
}

// ActionMetadata re-exported from the sdk's action-registry. We mirror the
// subset needed for the dispatcher so consumers of runtime-react don't have to
// import the sdk directly for prop typings.
/** One page of a multi-step (wizard) action. Mirrors the sdk's ActionStep. */
export interface ActionStep {
    title: string
    description?: string
    fields: ActionFieldDef[]
}

export interface ActionMetadata {
    key: string
    label: string
    icon: string
    color?: string
    confirm?: boolean
    confirmMessage?: string
    fields?: ActionFieldDef[]
    /** Multi-step wizard form; when present the dispatcher renders a wizard. */
    steps?: ActionStep[]
    requiresState?: string[]
    executable?: boolean
    /** Federated modal slug "<addon_key>.<action_key>"; see ActionModalDispatcher. */
    modal?: string
    placement?: 'row' | 'table' | 'create'
    /** Manifest v3 `priority`; ver ActionDefinition.priority. */
    priority?: 'primary' | 'secondary'
    /**
     * Optional addon this action depends on, stamped by the host only while it
     * is NOT installed (served as `requires_addon`; read through
     * resolveRequiresAddon). The action stays visible but locked: a click opens
     * the "requires addon" dialog instead of executing.
     */
    requiresAddon?: RequiresAddon
}
