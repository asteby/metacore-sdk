// DynamicRelation — primitivo metadata-driven que renderiza el lado N de una
// relación 1:N o N:N entre modelos. Cubre dos kinds:
//   - "one_to_many": lista inline editable que cuelga del registro padre.
//   - "many_to_many": multi-select sobre la tabla destino con sync a la pivot.
// La RFC completa vive en `packages/runtime-react/docs/relations.md`.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
    type ColumnDef,
    type Row,
    type Cell,
    type HeaderGroup,
    type Header,
    flexRender,
    getCoreRowModel,
    useReactTable,
} from '@tanstack/react-table'
import { cn } from '@asteby/metacore-ui/lib'
import {
    Button,
    Skeleton,
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    Input,
    MultiSelect,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@asteby/metacore-ui/primitives'
import { Plus, Trash2, Pencil, Search } from 'lucide-react'
import { useApi } from './api-context'
import { useMetadataCache } from './metadata-cache'
import { cacheScope } from './cache-scope'
import { OptionsContext } from './options-context'
import { MobileRecordCardBody, cardCells, useMobileCardLayout } from './mobile-record-card'
import { LINE_CARDS_QUERY, useMediaQuery } from './business/use-media-query'
import { getCreateDefault, holdsViewData, isOrgUnmet } from './form-field-visibility'
import { hasViewProfile, sortByViewOrder, viewLevel } from './view-levels'
import { MoreFieldsToggle } from './form-layout-ui'
import { extractFieldErrors, toastServerError } from './server-error'
import { DynamicForm } from './dynamic-form'
import { useImageUrl } from './image-url-context'
import { useTimeZone, useCurrency, useRowCurrency } from './org-runtime-context'
import { makeDefaultGetDynamicColumns } from './dynamic-columns'
import { isColumnVisibleInLineSubtable } from './column-visibility'
import { getNestedValue } from './dynamic-columns-helpers'
import { useOptionsResolver } from './use-options-resolver'
import { dedupeById, useInfiniteScrollSentinel } from './use-infinite-scroll'
import { toast } from 'sonner'
import { RelationGallery } from './relation-gallery'
import { extractUploadedValue, readImageSize } from './upload-field'
import type { ApiResponse, ColumnDefinition, TableMetadata } from './types'
import {
    buildCreatePayload,
    buildPivotAttachPayload,
    buildPivotRowIndex,
    buildRelationFilterParams,
    deriveRelationFormFields,
    diffSelection,
    extractSelectedTargetIds,
    pickOptionLabel,
    relationColumnUi,
    relationDerivedValues,
    galleryLeadImage,
    contiguousPositionUpdates,
    relationGalleryColumn,
    relationInitialValues,
    relationPositionKey,
    relationPositionSortable,
    relationRowKey,
    sortRelationRows,
    type DynamicRelationKind,
    type ImageMeta,
} from './dynamic-relation-helpers'

export type { DynamicRelationKind } from './dynamic-relation-helpers'
export {
    buildCreatePayload,
    buildPivotAttachPayload,
    buildPivotRowIndex,
    buildRelationFilterParams,
    deriveRelationFormFields,
    diffSelection,
    extractSelectedTargetIds,
    formatRelationCell,
    objectLabel,
    pickOptionLabel,
    relationRowKey,
} from './dynamic-relation-helpers'

export interface DynamicRelationStrings {
    title: string
    emptyState: string
    /** Sub-tabla sin permiso de lectura (HTTP 403). Default: "Sin permiso para ver estos registros." */
    forbiddenState?: string
    /** Falla al cargar la sub-tabla (no 403). Default: "No se pudieron cargar los registros relacionados." */
    errorState?: string
    addLabel: string
    editLabel: string
    removeLabel: string
    confirmRemoveTitle: string
    confirmRemoveDescription: string
    cancelLabel: string
    saveLabel: string
    selectPlaceholder: string
    selectSearchPlaceholder: string
    selectEmpty: string
    /** Placeholder del buscador de la sub-tabla 1:N. */
    searchPlaceholder: string
    /** Pie de la sub-tabla: "{{loaded}} de {{total}}". */
    countLabel: string
    /** Galería: toast tras eliminar una foto. Default "Foto eliminada". */
    deletedToast?: string
    /** Galería: acción del toast. Default "Deshacer". */
    undoLabel?: string
    /** Galería: falla al guardar el orden. */
    reorderError?: string
    /** Galería: falla al eliminar. */
    deleteError?: string
    /** Galería: confirmación al eliminar una foto. Default "Esta foto deja de verse en la tienda. Puedes deshacerlo unos segundos." */
    confirmRemovePhotoDescription?: string
}

const DEFAULT_STRINGS: DynamicRelationStrings = {
    title: '',
    emptyState: 'No hay registros relacionados.',
    addLabel: 'Agregar',
    editLabel: 'Editar',
    removeLabel: 'Quitar',
    confirmRemoveTitle: '¿Quitar el registro?',
    confirmRemoveDescription: 'Esta acción no se puede deshacer.',
    cancelLabel: 'Cancelar',
    saveLabel: 'Guardar',
    selectPlaceholder: 'Seleccionar…',
    selectSearchPlaceholder: 'Buscar…',
    selectEmpty: 'Sin resultados.',
    searchPlaceholder: 'Buscar…',
    countLabel: '{{loaded}} de {{total}}',
}

// Tamaño de página de la sub-tabla 1:N. Antes la lista pedía el hijo COMPLETO
// (sin page/per_page), así que abrir un almacén traía todas sus existencias y
// traspasos. Se pagina de a 25 y el resto entra por scroll infinito.
const GALLERY_PAGE_SIZE = 200
const REL_PAGE_SIZE = 25

/** `success: false`: an error that keeps the server's answer, field errors included. */
const refused = (message: string, res: unknown) => Object.assign(new Error(message), { response: { data: (res as { data?: unknown })?.data } })

interface CommonProps {
    /** id del registro padre. */
    parentId: string | number
    /**
     * Filtros estáticos extra (igualdad) aplicados ADEMÁS del foreign-key.
     * Caso polimórfico: una tabla de hijos compartida (attachments,
     * addresses) scopeada por `foreign_key=owner_id` Y `owner_model=Customer`.
     * Cada entrada se thread-ea como `f_<col>=eq:<val>` junto al FK en la query
     * de la lista hija. Aditivo: sin filters el comportamiento es idéntico.
     */
    filters?: Record<string, string>
    /** Hidden columns; el FK siempre se oculta automáticamente. */
    hiddenColumns?: string[]
    /**
     * Contexto de sub-tabla de líneas dentro del MODAL de vista de un registro
     * padre. Cuando es true se aplican las reglas de {@link isColumnVisibleInLineSubtable}
     * — se ocultan por defecto las columnas de auditoría/sistema (created_by,
     * timestamps, organization_id) y las scopeadas a `visibility: "table"`, que
     * son ruido redundante bajo el registro padre.
     *
     * Default false: en una página de detalle autónoma (`/m/<model>/<id>`) el
     * panel de relación conserva el comportamiento previo (solo oculta FK, scope
     * y columnas `hidden`), donde esas columnas SÍ son útiles.
     */
    lineSubtable?: boolean
    /** Permisos visibles. Default true. */
    canCreate?: boolean
    canDelete?: boolean
    canEdit?: boolean
    /**
     * Relación de solo lectura. Cuando es true fuerza canCreate/canEdit/canDelete
     * = false (AND con lo que pase el host: readonly siempre gana), escondiendo el
     * botón "Agregar", el ícono editar (Pencil) y el de eliminar (Trash2). Tolera
     * el alias camelCase `readOnly`.
     */
    readonly?: boolean
    /** Alias camelCase de `readonly`. */
    readOnly?: boolean
    /** Strings traducibles. */
    strings?: Partial<DynamicRelationStrings>
    /** Wrapper className. */
    className?: string
    /** Callback opcional cuando la selección o la lista cambia. */
    onChange?: () => void
}

export interface DynamicRelationOneToManyProps extends CommonProps {
    kind: 'one_to_many'
    /** Modelo hijo (lado N) cuyas filas se listan filtradas por `foreignKey == parentId`. */
    model: string
    /** Foreign key del lado N que apunta al padre. */
    foreignKey: string
    /** Endpoint override; default `/data/${model}`. */
    endpoint?: string
    /**
     * El registro padre. Solo lo leen los campos que declaran
     * `display_config.default_from_parent` (p. ej. el nombre del producto como
     * texto alternativo sugerido de una foto). Opcional.
     */
    parentRecord?: Record<string, unknown> | null
}

export interface DynamicRelationManyToManyProps extends CommonProps {
    kind: 'many_to_many'
    /** Tabla pivote (`through`). FK al padre vive acá como `foreignKey`. */
    through: string
    /** Tabla destino (`references`) sobre la que se hace multi-select. */
    references: string
    /** FK del pivot al padre. */
    foreignKey: string
    /** FK del pivot a la tabla destino (default `${references}_id`). */
    referencesKey?: string
    /** Override del endpoint del pivot; default `/data/${through}`. */
    pivotEndpoint?: string
    /** Override del endpoint del target; default `/data/${references}`. */
    referencesEndpoint?: string
    /**
     * Columna del target que se usa como label en el multi-select. Si no se
     * pasa, se infiere de la metadata (primer columna no-id, no-hidden).
     */
    displayKey?: string
}

export type DynamicRelationProps =
    | DynamicRelationOneToManyProps
    | DynamicRelationManyToManyProps

export function DynamicRelation(props: DynamicRelationProps) {
    if (props.kind === 'many_to_many') {
        return <ManyToManyRelation {...props} />
    }
    return <OneToManyRelation {...props} />
}

function OneToManyRelation({
    kind,
    model,
    foreignKey,
    parentId,
    filters,
    endpoint,
    hiddenColumns = [],
    lineSubtable = false,
    canCreate = true,
    canDelete = true,
    canEdit = true,
    readonly,
    readOnly,
    strings,
    className,
    onChange,
    parentRecord,
}: DynamicRelationOneToManyProps) {
    // Read-only relation always wins over host-passed perms (AND). Tolerates the
    // camelCase alias the same way lock_rows/lockRows does.
    const isReadonly = readonly === true || readOnly === true
    if (isReadonly) {
        canCreate = false
        canDelete = false
        canEdit = false
    }
    const api = useApi()
    const getImageUrl = useImageUrl()
    const timeZone = useTimeZone()
    // The parent record's currency (an order's lines) beats the scope currency;
    // a row that carries its own `currency_field` still wins per cell.
    const scopeCurrency = useCurrency()
    const parentCurrency = useRowCurrency()
    const currency = parentCurrency || scopeCurrency
    const { t, i18n } = useTranslation()
    const { getMetadata, setMetadata: cacheMetadata } = useMetadataCache()
    const cachedMeta = getMetadata(model)
    const labels = { ...DEFAULT_STRINGS, ...(strings || {}) }

    const [metadata, setMetadata] = useState<TableMetadata | null>(cachedMeta || null)
    // Options for the ref/relation columns so their cells render the record's
    // NAME (+ SKU subtitle) instead of the raw uuid. The main <DynamicTable>
    // preloads these into OptionsContext; a sub-table skipped it, so a `ref`
    // column (e.g. a purchase order line's Product) showed the bare uuid.
    const [optionsMap, setOptionsMap] = useState<Map<string, any[]>>(new Map())
    const [rows, setRows] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    // HTTP status of the last failed fetch (null = ok). Without it a 403/500
    // rendered the empty state and read as "no related rows" (PIT-045).
    const [fetchErrorStatus, setFetchErrorStatus] = useState<number | null>(null)
    // Paginación server-side + scroll infinito, igual que <DynamicTable>.
    const [total, setTotal] = useState(0)
    const [page, setPage] = useState(1)
    const [loadingMore, setLoadingMore] = useState(false)
    // El backend devolvió una página corta: no hay más filas aunque meta.total
    // diga otra cosa (drift count/list dispararía el sentinel para siempre).
    const [exhausted, setExhausted] = useState(false)
    const [search, setSearch] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [formOpen, setFormOpen] = useState(false)
    const [editingRow, setEditingRow] = useState<any | null>(null)
    const [rowToDelete, setRowToDelete] = useState<any | null>(null)
    const [submitting, setSubmitting] = useState(false)

    const dataEndpoint = endpoint || `/data/${model}`
    // Stable dependency key for the filters object (callers usually pass a fresh
    // literal each render). Keeps fetchAll from re-firing on identity churn while
    // still reacting to real scope changes.
    const filtersKey = useMemo(() => (filters ? JSON.stringify(filters) : ''), [filters])

    // La metadata se lee por ref dentro del fetch: si entrara como dependencia,
    // resolverla dispararía un segundo fetch de datos por cada montaje.
    const metadataRef = useRef<TableMetadata | null>(metadata)
    metadataRef.current = metadata
    const fetchPageRef = useRef<((p: number, append: boolean, silent?: boolean) => Promise<void>) | null>(null)

    // Debounce del buscador: cada tecla no puede pegarle al servidor.
    useEffect(() => {
        const id = setTimeout(() => setDebouncedSearch(search.trim()), 300)
        return () => clearTimeout(id)
    }, [search])

    // Preload the options of the ref/relation columns (same shape <DynamicTable>
    // uses: `useOptions && searchEndpoint`) so their cells resolve the referenced
    // record's name via OptionsContext instead of printing the raw uuid.
    const refEndpointsKey = useMemo(() => {
        const eps = (metadata?.columns || [])
            .filter((c) => (c as any).useOptions && (c as any).searchEndpoint)
            .map((c) => (c as any).searchEndpoint as string)
        return Array.from(new Set(eps)).sort().join('|')
    }, [metadata])

    useEffect(() => {
        if (!refEndpointsKey) {
            setOptionsMap((prev) => (prev.size ? new Map() : prev))
            return
        }
        const endpoints = refEndpointsKey.split('|')
        let cancelled = false
        void Promise.all(
            endpoints.map(async (ep) => {
                try {
                    const res = (await api.get(ep)) as { data: ApiResponse<any[]> }
                    return [ep, res.data?.success ? res.data.data || [] : []] as const
                } catch {
                    return [ep, [] as any[]] as const
                }
            }),
        ).then((entries) => {
            if (!cancelled) setOptionsMap(new Map(entries))
        })
        return () => {
            cancelled = true
        }
    }, [api, refEndpointsKey])

    const optionsCtx = useMemo(() => ({ optionsMap }), [optionsMap])

    // fetchPage REEMPLAZA (página 1) o ANEXA (scroll infinito). Antes esta lista
    // pedía el modelo hijo entero sin page/per_page.
    // silent: refresh page 1 without the skeleton (the gallery keeps its
    // per-file upload list mounted while the new rows arrive).
    const fetchPage = useCallback(async (nextPage: number, append: boolean, silent = false) => {
        if (append) setLoadingMore(true)
        else if (!silent) setLoading(true)
        try {
            const params: Record<string, any> = {
                ...buildRelationFilterParams(foreignKey, parentId, filters),
                page: nextPage,
                per_page: REL_PAGE_SIZE,
            }
            // A child model with an ordering column (`position`) lists in that
            // order — the gallery's first image is the main one.
            // Only when the column is declared sortable: a backend that cannot
            // sort by it must not fail the whole list.
            if (relationPositionSortable(metadataRef.current)) {
                params.sortBy = 'position'
                params.order = 'asc'
            }
            // A gallery shows every photo at once (no infinite scroll in the
            // grid) and numbers new ones past the highest loaded position.
            if (relationGalleryColumn(metadataRef.current)) params.per_page = GALLERY_PAGE_SIZE
            if (debouncedSearch) params.search = debouncedSearch
            const askedScope = cacheScope()
            const [metaRes, dataRes] = await Promise.all([
                metadataRef.current ? Promise.resolve(null) : api.get(`/metadata/table/${model}`),
                api.get(dataEndpoint, { params }),
            ])
            let refetchOrdered = false
            if (metaRes && (metaRes as any).data?.success) {
                const fresh = (metaRes as { data: ApiResponse<TableMetadata> }).data.data
                setMetadata(fresh)
                metadataRef.current = fresh
                cacheMetadata(model, fresh, { scope: askedScope })
                // Cold cache: this page went out before we knew the child has a
                // gallery / sortable position — ask again in that order and size.
                refetchOrdered = !append && (!!relationGalleryColumn(fresh) || relationPositionSortable(fresh))
            }
            const list = (dataRes as { data: ApiResponse<any[]> }).data
            setFetchErrorStatus(null)
            if (list.success) {
                const fetched = list.data || []
                setRows((prev) => (append ? dedupeById(prev, fetched) : fetched))
                setPage(nextPage)
                if (list.meta?.total !== undefined) setTotal(list.meta.total)
                else if (!append) setTotal(fetched.length)
                setExhausted(fetched.length < REL_PAGE_SIZE)
            }
            if (refetchOrdered) {
                void fetchPageRef.current?.(1, false, true)
            }
        } catch (err) {
            console.error('DynamicRelation fetch error', err)
            setFetchErrorStatus((err as { response?: { status?: number } })?.response?.status ?? 0)
        } finally {
            if (append) setLoadingMore(false)
            else if (!silent) setLoading(false)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, dataEndpoint, foreignKey, parentId, filtersKey, model, cacheMetadata, debouncedSearch])

    fetchPageRef.current = fetchPage

    // Recarga desde la primera página. Es lo que corren create/edit/delete.
    const fetchAll = useCallback(async () => {
        await fetchPage(1, false)
    }, [fetchPage])
    const refreshSilently = useCallback(async () => {
        await fetchPage(1, false, true)
    }, [fetchPage])

    // Un cambio de padre/scope/búsqueda vuelve a la página 1.
    useEffect(() => { fetchPage(1, false) }, [fetchPage])

    const canLoadMore = !loading && !loadingMore && !exhausted && rows.length < total
    const { rootRef, sentinelRef } = useInfiniteScrollSentinel<HTMLDivElement, HTMLDivElement>({
        onLoadMore: () => { if (canLoadMore) fetchPage(page + 1, true) },
        disabled: !canLoadMore,
    })

    // El buscador solo aparece cuando hay algo que buscar: una sub-tabla de 3
    // líneas no necesita chrome extra. Se queda visible mientras haya término
    // activo para no dejar al usuario sin forma de limpiarlo.
    const isGallery = !!relationGalleryColumn(metadata)
    const showSearch = !isGallery && (debouncedSearch !== '' || search !== '' || total > REL_PAGE_SIZE)

    const profiled = hasViewProfile(metadata)
    const formFields = useMemo(() => {
        const columns = new Map((metadata?.columns ?? []).map((c) => [c.key, c]))
        // What the host resolved for the organization travels to the child form too.
        return deriveRelationFormFields(metadata, foreignKey).map((f) => {
            const col = columns.get(f.key)
            const seed = col && getCreateDefault(col)
            const marks = profiled ? { view_levels: col?.view_levels, view_default: col?.view_default } : undefined
            if (!marks && !isOrgUnmet(col) && seed === undefined) return f
            return { ...f, ...marks, ...(isOrgUnmet(col) ? { org_unmet: true } : {}), ...(seed !== undefined ? { create_default: seed } : {}) }
        })
    }, [metadata, foreignKey, profiled])

    // Ordered view of the loaded rows (also covers the first page, fetched
    // before the metadata told us there is a position column).
    const positionKey = useMemo(() => relationPositionKey(metadata), [metadata])
    const orderedRows = useMemo(() => sortRelationRows(rows, positionKey), [rows, positionKey])
    const galleryColumn = useMemo(() => relationGalleryColumn(metadata), [metadata])
    const galleryLead = useMemo(
        () => galleryLeadImage(galleryColumn, parentRecord, rows),
        [galleryColumn, parentRecord, rows],
    )
    const captionKey = useMemo(
        () => metadata?.columns?.find((c) => relationColumnUi(c).defaultFromParent)?.key,
        [metadata],
    )
    const createInitialValues = useMemo(
        () => relationInitialValues(metadata, parentRecord),
        [metadata, parentRecord],
    )
    // Values taken from the parent make the form treat the new row as a record,
    // and `create_default` never fills a record: seed both together.
    const createSeed = useMemo(() => {
        if (Object.keys(createInitialValues).length === 0) return undefined
        const declared = formFields.flatMap((f) => {
            const seed = f.defaultValue ?? getCreateDefault(f)
            return seed === undefined ? [] : [[f.key, seed] as const]
        })
        return { ...Object.fromEntries(declared), ...createInitialValues }
    }, [createInitialValues, formFields])
    // Size of the image uploaded in the open form (fills derived width/height).
    const uploadedImageRef = useRef<ImageMeta | null>(null)
    // Rows deleted from the gallery but still undoable.
    const [pendingDelete, setPendingDelete] = useState<Set<string>>(new Set())

    const listColumns = useMemo(() => {
        if (!metadata?.columns) return []
        // Hide the FK and every scope column — they're fixed for this parent and
        // would just render the same value on every row.
        const hidden = new Set([foreignKey, ...Object.keys(filters || {}), ...hiddenColumns])
        // In the view-modal line-subtable context, isColumnVisibleInLineSubtable
        // additionally drops `hidden`/table-scoped columns AND the audit/system
        // noise (created_by, timestamps, org_id) that's redundant under a parent
        // record — see column-visibility.ts. Outside that context (standalone
        // detail page) we keep the previous behaviour and only drop `hidden`
        // columns, so those columns still show where they're useful.
        const keep = lineSubtable
            ? (c: ColumnDefinition) => !hidden.has(c.key) && isColumnVisibleInLineSubtable(c)
            : (c: ColumnDefinition) => !hidden.has(c.key) && !c.hidden
        return metadata.columns.filter(keep)
    }, [metadata, foreignKey, filtersKey, hiddenColumns, lineSubtable])
    // View profile of the child model. This table has no column chooser: the
    // secondary columns that hold something are offered under it.
    const [moreColumns, setMoreColumns] = useState(false)
    const secondaryColumns = useMemo(
        () =>
            profiled
                ? listColumns.filter((c) => viewLevel(c, 'table', metadata) === 'secondary' &&
                      rows.some((r) => holdsViewData(c, getNestedValue(r, c.key))))
                : [],
        [profiled, listColumns, metadata, rows],
    )
    const tableColumns = useMemo(() => {
        if (!profiled) return listColumns
        const kept = listColumns.filter((c) => viewLevel(c, 'table', metadata) === 'main' || (moreColumns && secondaryColumns.includes(c)))
        return sortByViewOrder(kept.length > 0 ? kept : listColumns, 'table', metadata)
    }, [profiled, listColumns, metadata, moreColumns, secondaryColumns])

    // Reuse the EXACT column factory the main `<DynamicTable>` uses so each cell
    // renders identically — money in the org currency right-aligned, FK chips
    // with thumbnails, dates in the org timezone, status/option badges, creator
    // names — instead of a hand-rolled parallel formatting stack. Stable per
    // image-url resolver.
    const buildColumns = useMemo(
        () => makeDefaultGetDynamicColumns({ getImageUrl }),
        [getImageUrl],
    )

    const showActions = canEdit || canDelete

    // Phones: one card per row instead of a wide table with its own scroll.
    const asCards = useMediaQuery(LINE_CARDS_QUERY)
    // The card picks its own columns with a view profile, so it gets all of them.
    const visibleColumns = asCards ? listColumns : tableColumns

    const columns = useMemo<ColumnDef<any>[]>(() => {
        if (!metadata) return []
        // Feed the factory a metadata view scoped to the visible columns only,
        // with model-level actions stripped — the relation list owns its own
        // inline edit/delete column (appended below), and the factory's
        // select/actions columns don't belong in an embedded child list.
        const scopedMeta = {
            ...metadata,
            columns: visibleColumns,
            actions: [],
            hasActions: false,
            enableCRUDActions: false,
        } as TableMetadata
        const base = buildColumns(
            scopedMeta,
            () => {},
            (key: string, opts?: any) => opts?.defaultValue ?? key,
            i18n?.language || 'es',
            new Map(),
            timeZone,
            currency,
        ).filter((c) => c.id !== 'select' && c.id !== 'actions')

        if (!showActions) return base

        const actionsCol: ColumnDef<any> = {
            id: 'actions',
            header: () => <span className="sr-only">{labels.editLabel}</span>,
            size: 80,
            cell: ({ row }: { row: Row<any> }) => (
                <div className="flex items-center justify-end gap-1">
                    {canEdit && (
                        <Button
                            size="sm"
                            variant="ghost"
                            className="max-sm:size-11"
                            onClick={() => { setEditingRow(row.original); uploadedImageRef.current = null; setFormOpen(true) }}
                            aria-label={labels.editLabel}
                        >
                            <Pencil className="h-4 w-4" />
                        </Button>
                    )}
                    {canDelete && (
                        <Button
                            size="sm"
                            variant="ghost"
                            className="max-sm:size-11"
                            onClick={() => setRowToDelete(row.original)}
                            aria-label={labels.removeLabel}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            ),
        }
        return [...base, actionsCol]
    }, [metadata, visibleColumns, buildColumns, i18n?.language, timeZone, currency, showActions, canEdit, canDelete, labels.editLabel, labels.removeLabel])

    const table = useReactTable({
        data: orderedRows,
        columns,
        getCoreRowModel: getCoreRowModel(),
    })

    const cardLayout = useMobileCardLayout(visibleColumns, metadata)
    const [expandedCards, setExpandedCards] = useState<ReadonlySet<string>>(new Set())
    const toggleCard = (id: string) =>
        setExpandedCards((prev) => {
            const next = new Set(prev)
            if (!next.delete(id)) next.add(id)
            return next
        })

    const handleSubmit = useCallback(async (values: Record<string, any>) => {
        setSubmitting(true)
        // Derived columns (image size, next position) travel with the row even
        // though they are not form inputs.
        const derived = relationDerivedValues(metadata, {
            isCreate: !editingRow,
            rows,
            image: uploadedImageRef.current,
        })
        values = { ...values, ...derived }
        try {
            if (editingRow) {
                const res = await api.put(`${dataEndpoint}/${editingRow.id}`, values)
                if (!(res as any).data?.success) throw refused('update failed', res)
            } else {
                // Scope columns (polymorphic discriminators like owner_model)
                // are fixed for this relation, so a newly created child must
                // carry them too — otherwise it would not match the list filter.
                const payload = { ...(filters || {}), ...buildCreatePayload(foreignKey, parentId, values) }
                const res = await api.post(dataEndpoint, payload)
                if (!(res as any).data?.success) throw refused('create failed', res)
            }
            setFormOpen(false)
            setEditingRow(null)
            uploadedImageRef.current = null
            await fetchAll()
            onChange?.()
        } catch (err) {
            console.error('DynamicRelation submit error', err)
            // The form marks the fields the server refused; anything else is said here.
            const marked = extractFieldErrors(err)
            if (marked && formFields.some((f) => marked[f.key])) throw err
            toastServerError(err, { t, fallback: t('dynamic.save_error', { defaultValue: 'No se pudo guardar' }) })
        } finally {
            setSubmitting(false)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, dataEndpoint, editingRow, fetchAll, foreignKey, filtersKey, onChange, parentId, metadata, rows, formFields, t])

    // Highest position this panel created itself. `rows` can lag behind the
    // rows just created (the list refreshes after the batch), so two uploads in
    // a row must not both read the same stale maximum. Reset per parent.
    const createdMaxPositionRef = useRef(-1)
    useEffect(() => { createdMaxPositionRef.current = -1 }, [parentId])

    // Position writes (reorder and renumber) run one after another, never
    // interleaved: a renumber that read the server before a drag would
    // otherwise overwrite the order the user just chose.
    const positionQueueRef = useRef<Promise<unknown>>(Promise.resolve())
    const enqueuePositions = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
        const run = positionQueueRef.current.then(fn, fn)
        positionQueueRef.current = run.catch(() => undefined)
        return run
    }, [])

    // Renumbers the gallery 0..n-1 from what the SERVER holds (read when the
    // job runs, not from state): heals duplicated positions left by older
    // clients and closes the gap a deleted photo leaves. Reads every page;
    // writes only the rows that differ; a failed write does not stop the rest.
    const normalizePositions = useCallback(
        () =>
            enqueuePositions(async () => {
                if (!positionKey || !relationGalleryColumn(metadataRef.current)) return
                try {
                    const fresh: any[] = []
                    for (let page = 1; page <= 20; page++) {
                        const res = (await api.get(dataEndpoint, {
                            params: {
                                ...buildRelationFilterParams(foreignKey, parentId, filters),
                                page,
                                per_page: GALLERY_PAGE_SIZE,
                                sortBy: positionKey,
                                order: 'asc',
                            },
                        })) as { data?: ApiResponse<any[]> }
                        if (!res?.data?.success) return
                        const got = res.data.data ?? []
                        fresh.push(...got)
                        if (got.length < GALLERY_PAGE_SIZE) break
                        if (page === 20) return // too many to renumber safely
                    }
                    const { updates } = contiguousPositionUpdates(dedupeById([], fresh), positionKey)
                    let failed = 0
                    for (const u of updates) {
                        try {
                            const r = (await api.put(`${dataEndpoint}/${u.id}`, { [positionKey]: u.position })) as any
                            if (r?.data?.success === false) failed++
                        } catch {
                            failed++
                        }
                    }
                    createdMaxPositionRef.current = Math.max(createdMaxPositionRef.current, fresh.length - 1)
                    if (failed) toast.error(labels.reorderError ?? 'No se pudo guardar el nuevo orden.')
                } catch (err) {
                    console.error('DynamicRelation normalize positions error', err)
                }
            }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [api, dataEndpoint, positionKey, foreignKey, parentId, filtersKey, enqueuePositions],
    )

    // ── Gallery (opt-in: image column with display_config.gallery) ─────────
    // Same contracts as the table: POST /upload (multipart) for the file, then
    // POST /data/<model> for the row. Positions are assigned in pick order.
    const galleryUpload = useCallback(
        async (file: File, _offset: number, onProgress: (f: number) => void, reuseUrl?: string) => {
            if (!galleryColumn) return
            const size = await readImageSize(file)
            let url = reuseUrl
            if (!url) {
                const form = new FormData()
                form.append('file', file)
                const folder = (galleryColumn.styleConfig as any)?.storage_path ?? (galleryColumn.styleConfig as any)?.storagePath
                if (folder) {
                    form.append('folder', folder)
                    form.append('storage_path', folder)
                }
                const up = await api.post('/upload', form, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    onUploadProgress: (e: { loaded: number; total?: number }) => {
                        if (e.total) onProgress((e.loaded / e.total) * 0.9)
                    },
                } as any)
                const body = (up as { data?: any })?.data
                if (body && body.success === false) throw new Error(body.message || 'upload failed')
                url = extractUploadedValue(body)
                if (!url) throw new Error('upload failed')
            }
            const derived = relationDerivedValues(metadata, { isCreate: true, rows, image: size })
            if (positionKey && typeof derived[positionKey] === 'number') {
                derived[positionKey] = Math.max(derived[positionKey], createdMaxPositionRef.current + 1)
                createdMaxPositionRef.current = derived[positionKey]
            }
            const payload = {
                ...(filters || {}),
                ...buildCreatePayload(foreignKey, parentId, {
                    ...createInitialValues,
                    ...derived,
                    [galleryColumn.key]: url,
                }),
            }
            try {
                const res = await api.post(dataEndpoint, payload)
                if (!(res as any).data?.success) throw new Error((res as any).data?.message || 'create failed')
            } catch (err: any) {
                // The file is already stored: a retry reuses it instead of
                // uploading (and orphaning) a second copy.
                throw Object.assign(err instanceof Error ? err : new Error(String(err)), { uploadedUrl: url })
            }
            onProgress(1)
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [api, galleryColumn, metadata, rows, positionKey, filtersKey, foreignKey, parentId, createInitialValues, dataEndpoint],
    )

    const galleryReorder = useCallback(
        async (ordered: Record<string, any>[]) => {
            if (!positionKey) return
            // Optimistic: show the new order now, persist only what changed.
            setRows(ordered.map((r, i) => ({ ...r, [positionKey]: i })))
            await enqueuePositions(async () => {
                try {
                    await Promise.all(
                        ordered.map((r, i) => {
                            const raw = r[positionKey]
                            const same = raw !== null && raw !== undefined && raw !== '' && Number(raw) === i
                            return same ? null : api.put(`${dataEndpoint}/${r.id}`, { [positionKey]: i })
                        }),
                    )
                    onChange?.()
                } catch (err) {
                    console.error('DynamicRelation reorder error', err)
                    toast.error(labels.reorderError ?? 'No se pudo guardar el nuevo orden.')
                } finally {
                    await refreshSilently()
                }
            })
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [api, dataEndpoint, positionKey, refreshSilently, onChange, enqueuePositions],
    )

    // Confirmed delete → hidden at once, «Deshacer» for a few seconds, then the
    // real DELETE. Closing the panel before the toast ends still deletes.
    const deleteWithUndo = useCallback(
        (row: any) => {
            const key = String(row.id)
            setPendingDelete((s) => new Set(s).add(key))
            let undone = false
            const commit = async () => {
                if (undone) return
                try {
                    const res = await api.delete(`${dataEndpoint}/${row.id}`)
                    if (!(res as any).data?.success) throw new Error('delete failed')
                    await normalizePositions()
                    onChange?.()
                } catch (err) {
                    console.error('DynamicRelation delete error', err)
                    toast.error(labels.deleteError ?? 'No se pudo eliminar.')
                } finally {
                    setPendingDelete((s) => {
                        const n = new Set(s)
                        n.delete(key)
                        return n
                    })
                    await refreshSilently()
                }
            }
            const timer = setTimeout(() => void commit(), 6000)
            toast(labels.deletedToast ?? 'Foto eliminada', {
                duration: 6000,
                action: {
                    label: labels.undoLabel ?? 'Deshacer',
                    onClick: () => {
                        undone = true
                        clearTimeout(timer)
                        void normalizePositions().then(() => refreshSilently())
                        setPendingDelete((s) => {
                            const n = new Set(s)
                            n.delete(key)
                            return n
                        })
                    },
                },
            })
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [api, dataEndpoint, refreshSilently, onChange, normalizePositions],
    )

    const handleDelete = useCallback(async () => {
        if (!rowToDelete) return
        setSubmitting(true)
        try {
            const res = await api.delete(`${dataEndpoint}/${rowToDelete.id}`)
            if (!(res as any).data?.success) throw new Error('delete failed')
            setRowToDelete(null)
            await fetchAll()
            void normalizePositions().then(() => refreshSilently())
            onChange?.()
        } catch (err) {
            console.error('DynamicRelation delete error', err)
        } finally {
            setSubmitting(false)
        }
    }, [api, dataEndpoint, fetchAll, onChange, rowToDelete, normalizePositions, refreshSilently])

    return (
        <div className={className} data-relation-kind={kind} data-relation-model={model}>
            {(labels.title || canCreate || showSearch) && (
                <div className="flex items-center justify-between gap-2 pb-3 max-sm:flex-wrap">
                    {labels.title ? <h3 className="text-sm font-medium">{labels.title}</h3> : <span />}
                    <div className="flex items-center gap-2">
                        {showSearch && (
                            <div className="relative">
                                <Search className="absolute start-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
                                    placeholder={labels.searchPlaceholder}
                                    className="h-8 w-40 ps-7 max-sm:h-11 sm:w-56"
                                />
                            </div>
                        )}
                        {canCreate && !galleryColumn && (
                            <Button
                                size="sm"
                                variant="outline"
                                className="max-sm:h-11"
                                onClick={() => { setEditingRow(null); uploadedImageRef.current = null; setFormOpen(true) }}
                            >
                                <Plus className="h-4 w-4 mr-1" />
                                {labels.addLabel}
                            </Button>
                        )}
                    </div>
                </div>
            )}

            {loading ? (
                <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={`rel-skeleton-${i}`} className="h-10 w-full" />
                    ))}
                </div>
            ) : galleryColumn && fetchErrorStatus === null ? (
                <RelationGallery
                    rows={orderedRows}
                    rowKey={(row, i) => relationRowKey(row, i, foreignKey)}
                    imageKey={galleryColumn.key}
                    captionKey={captionKey}
                    getImageUrl={(p) => getImageUrl(p)}
                    accept={(galleryColumn as any).accept || 'image/*'}
                    maxSize={(() => {
                        const sc = (galleryColumn.styleConfig ?? {}) as any
                        const n = Number(sc.max_size ?? sc.maxSize)
                        return Number.isFinite(n) && n > 0 ? n : undefined
                    })()}
                    canCreate={canCreate}
                    canEdit={canEdit}
                    canReorder={canEdit && !!positionKey}
                    canDelete={canDelete}
                    hiddenKeys={pendingDelete}
                    lead={galleryLead ? { src: getImageUrl(galleryLead) } : undefined}
                    onUpload={galleryUpload}
                    onUploadsSettled={() => { void normalizePositions().then(() => refreshSilently()); onChange?.() }}
                    onReorder={galleryReorder}
                    onEdit={canEdit ? (row) => { setEditingRow(row); uploadedImageRef.current = null; setFormOpen(true) } : undefined}
                    onDelete={canDelete ? (row) => setRowToDelete(row) : undefined}
                />
            ) : rows.length === 0 ? (
                <div className="text-center text-sm text-muted-foreground py-8 border rounded-md bg-muted/30">
                    {fetchErrorStatus === 403
                        ? (labels.forbiddenState ?? 'Sin permiso para ver estos registros.')
                        : fetchErrorStatus !== null
                          ? (labels.errorState ?? 'No se pudieron cargar los registros relacionados.')
                          : labels.emptyState}
                </div>
            ) : asCards ? (
                <OptionsContext.Provider value={optionsCtx}>
                    <div className="flex flex-col gap-2" data-relation-cards="">
                        {table.getRowModel().rows.map((row: Row<any>, idx: number) => {
                            const id = String(relationRowKey(row.original, idx, foreignKey))
                            return (
                                <div key={id} className="flex flex-col gap-1.5 rounded-lg border bg-card p-3">
                                    <MobileRecordCardBody
                                        cells={cardCells(row, cardLayout)}
                                        layout={cardLayout}
                                        expanded={expandedCards.has(id)}
                                        onToggleExpanded={() => toggleCard(id)}
                                    />
                                </div>
                            )
                        })}
                        {/* No inner scroll here, so the next page is asked for, not
                            guessed from a sentinel inside a scroll box. */}
                        {loadingMore ? (
                            <Skeleton className="h-11 w-full" />
                        ) : canLoadMore ? (
                            <Button variant="outline" className="min-h-11" onClick={() => fetchPage(page + 1, true)}>
                                {t('dynamic.load_more', { defaultValue: 'Cargar más' })}
                            </Button>
                        ) : null}
                    </div>
                </OptionsContext.Provider>
            ) : (
                // Real metadata-driven table — same metacore-ui primitives and
                // cell renderers as `<DynamicTable>` so headers, money/currency,
                // FK thumbnails, dates and badges all match the main table.
                // `max-h` + scroll propio: la sub-tabla no puede estirar el modal
                // del padre a lo alto de cientos de filas. El sentinel del fondo
                // pide la página siguiente al entrar en vista.
                <OptionsContext.Provider value={optionsCtx}>
                <div ref={rootRef} className="relative overflow-auto max-h-[60vh] border rounded-md bg-card">
                    <Table noWrapper className="w-full">
                        <TableHeader>
                            {table.getHeaderGroups().map((headerGroup: HeaderGroup<any>) => (
                                <TableRow key={headerGroup.id} className="border-b-0 hover:bg-transparent">
                                    {headerGroup.headers.map((header: Header<any, unknown>) => {
                                        const isActions = header.id === 'actions'
                                        return (
                                            <TableHead
                                                key={header.id}
                                                colSpan={header.colSpan}
                                                style={header.column.columnDef.size ? { width: header.column.columnDef.size } : undefined}
                                                className={cn('bg-card border-b h-10', isActions && 'text-right')}
                                            >
                                                {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                                            </TableHead>
                                        )
                                    })}
                                </TableRow>
                            ))}
                        </TableHeader>
                        <TableBody>
                            {table.getRowModel().rows.map((row: Row<any>, idx: number) => (
                                <TableRow key={relationRowKey(row.original, idx, foreignKey)}>
                                    {row.getVisibleCells().map((cell: Cell<any, unknown>) => (
                                        <TableCell
                                            key={cell.id}
                                            style={cell.column.columnDef.size ? { width: cell.column.columnDef.size } : undefined}
                                            className="py-2"
                                        >
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    {loadingMore && (
                        <div className="p-2">
                            <Skeleton className="h-8 w-full" />
                        </div>
                    )}
                    <div ref={sentinelRef} aria-hidden className="h-px w-full" />
                </div>
                </OptionsContext.Provider>
            )}

            {!loading && !asCards && !galleryColumn && secondaryColumns.length > 0 && (
                <div className="pt-2">
                    <MoreFieldsToggle count={secondaryColumns.length} open={moreColumns} onToggle={() => setMoreColumns((o) => !o)} />
                </div>
            )}

            {/* Cuánto de la relación se ve. Sin esto una sub-tabla paginada
                miente: parece completa cuando solo trae la primera página. */}
            {!loading && rows.length > 0 && total > rows.length && (
                <div className="pt-2 text-end text-xs text-muted-foreground">
                    {labels.countLabel
                        .replace('{{loaded}}', String(rows.length))
                        .replace('{{total}}', String(total))}
                </div>
            )}

            <Dialog open={formOpen} onOpenChange={(open: boolean) => { setFormOpen(open); if (!open) { setEditingRow(null); uploadedImageRef.current = null } }}>
                {/* Alto acotado al viewport: el cuerpo del form hace scroll y el
                    footer (Guardar) queda fijo, para que un renglón con muchos
                    campos no deje el botón fuera de pantalla. */}
                <DialogContent
                    data-mobile-fullscreen=""
                    className="max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none max-md:border-0 sm:max-w-none md:max-w-lg md:max-h-[90dvh] flex flex-col overflow-hidden p-4 md:p-6 max-md:pb-[max(1rem,env(safe-area-inset-bottom))]"
                >
                    <DialogHeader className="shrink-0">
                        <DialogTitle>{editingRow ? labels.editLabel : labels.addLabel}</DialogTitle>
                    </DialogHeader>
                    <DynamicForm
                        key={editingRow ? `edit-${editingRow.id ?? ''}` : 'new'}
                        scrollableBody
                        fields={formFields}
                        viewMeta={metadata}
                        initialValues={editingRow || createSeed}
                        onFieldMeta={(_key, meta) => { uploadedImageRef.current = meta }}
                        onSubmit={handleSubmit}
                        onCancel={() => { setFormOpen(false); setEditingRow(null); uploadedImageRef.current = null }}
                        submitLabel={labels.saveLabel}
                        cancelLabel={labels.cancelLabel}
                        disabled={submitting}
                    />
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!rowToDelete} onOpenChange={(open: boolean) => !open && setRowToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{labels.confirmRemoveTitle}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {galleryColumn
                                ? (labels.confirmRemovePhotoDescription ?? 'Esta foto deja de verse en la tienda. Puedes deshacerlo unos segundos.')
                                : labels.confirmRemoveDescription}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={submitting}>{labels.cancelLabel}</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={(e: React.MouseEvent) => {
                                e.preventDefault()
                                if (galleryColumn && rowToDelete) {
                                    deleteWithUndo(rowToDelete)
                                    setRowToDelete(null)
                                    return
                                }
                                handleDelete()
                            }}
                            className="bg-red-600 hover:bg-red-700"
                            disabled={submitting}
                        >
                            {labels.removeLabel}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    )
}

function ManyToManyRelation({
    kind,
    through,
    references,
    foreignKey,
    referencesKey,
    parentId,
    filters,
    pivotEndpoint,
    referencesEndpoint,
    displayKey,
    canCreate = true,
    canDelete = true,
    readonly,
    readOnly,
    strings,
    className,
    onChange,
}: DynamicRelationManyToManyProps) {
    // Read-only relation always wins over host-passed perms (AND).
    if (readonly === true || readOnly === true) {
        canCreate = false
        canDelete = false
    }
    const api = useApi()
    const { getMetadata, setMetadata: cacheMetadata } = useMetadataCache()
    const labels = { ...DEFAULT_STRINGS, ...(strings || {}) }

    const refKey = referencesKey || `${references}_id`
    const pivotPath = pivotEndpoint || `/data/${through}`
    // referencesEndpoint is preserved as a legacy escape hatch — when set
    // we keep the old `/data/<references>` raw fetch path (so apps that
    // depend on a custom server route do not break). When unset we use
    // the canonical `/api/options/:references` endpoint via
    // useOptionsResolver, which is what the kernel auto-derives Ref to.
    const useResolver = !referencesEndpoint
    const legacyTargetPath = referencesEndpoint || `/data/${references}`

    const cachedTargetMeta = getMetadata(references)
    const [targetMeta, setTargetMeta] = useState<TableMetadata | null>(cachedTargetMeta || null)
    const [targetRows, setTargetRows] = useState<any[]>([])
    const [pivotRows, setPivotRows] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [syncing, setSyncing] = useState(false)
    // Same distinction as the 1:N sub-table (PIT-045): a 403 is not "no rows",
    // and an empty pivot is not "sin permiso".
    const [fetchErrorStatus, setFetchErrorStatus] = useState<number | null>(null)

    // Canonical path: SDK options resolver. Only fires when no legacy
    // override is set. The hook is a no-op when `useResolver` is false.
    const resolved = useOptionsResolver({
        modelKey: '',
        fieldKey: 'id',
        ref: useResolver ? references : undefined,
        enabled: useResolver,
    })

    const filtersKey = useMemo(() => (filters ? JSON.stringify(filters) : ''), [filters])

    const fetchPivotAndMeta = useCallback(async () => {
        setLoading(true)
        try {
            const params = buildRelationFilterParams(foreignKey, parentId, filters)
            const askedScope = cacheScope()
            const tasks: Promise<unknown>[] = [
                api.get(pivotPath, { params }),
            ]
            if (!targetMeta) tasks.push(api.get(`/metadata/table/${references}`))
            // Legacy fallback path: the resolver is disabled, fetch the
            // target rows the old way so callers that depend on a custom
            // route keep working.
            if (!useResolver) tasks.push(api.get(legacyTargetPath))
            const results = await Promise.all(tasks)
            const pivotRes = results[0] as { data: ApiResponse<any[]> }
            setFetchErrorStatus(null)
            if (pivotRes.data.success) setPivotRows(pivotRes.data.data || [])
            let cursor = 1
            if (!targetMeta) {
                const metaRes = results[cursor++] as { data: ApiResponse<TableMetadata> }
                if (metaRes.data?.success) {
                    setTargetMeta(metaRes.data.data)
                    cacheMetadata(references, metaRes.data.data, { scope: askedScope })
                }
            }
            if (!useResolver) {
                const targetRes = results[cursor++] as { data: ApiResponse<any[]> }
                if (targetRes.data.success) setTargetRows(targetRes.data.data || [])
            }
        } catch (err) {
            console.error('DynamicRelation m2m fetch error', err)
            setFetchErrorStatus((err as { response?: { status?: number } })?.response?.status ?? 0)
        } finally {
            setLoading(false)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, pivotPath, foreignKey, parentId, filtersKey, references, targetMeta, cacheMetadata, useResolver, legacyTargetPath])

    useEffect(() => { fetchPivotAndMeta() }, [fetchPivotAndMeta])

    const options = useMemo(() => {
        if (useResolver) {
            return resolved.options.map((o) => ({
                value: String(o.id),
                label: o.label,
            }))
        }
        return targetRows
            .filter(r => r && r.id !== undefined && r.id !== null && r.id !== '')
            .map(r => ({
                value: String(r.id),
                label: pickOptionLabel(r, displayKey, targetMeta?.columns),
            }))
    }, [useResolver, resolved.options, targetRows, displayKey, targetMeta])

    const selectedIds = useMemo(
        () => extractSelectedTargetIds(pivotRows, refKey),
        [pivotRows, refKey],
    )

    const pivotIndex = useMemo(
        () => buildPivotRowIndex(pivotRows, refKey),
        [pivotRows, refKey],
    )

    const handleChange = useCallback(async (next: string[]) => {
        if (syncing) return
        const { toAdd, toRemove } = diffSelection(selectedIds, next)
        if (toAdd.length === 0 && toRemove.length === 0) return
        if (toAdd.length > 0 && !canCreate) return
        if (toRemove.length > 0 && !canDelete) return
        setSyncing(true)
        try {
            for (const targetId of toAdd) {
                const payload = buildPivotAttachPayload(foreignKey, parentId, refKey, targetId, filters || undefined)
                const res = await api.post(pivotPath, payload)
                if (!(res as any).data?.success) throw new Error('attach failed')
            }
            for (const targetId of toRemove) {
                const pivotId = pivotIndex.get(targetId)
                if (pivotId === undefined) continue
                const res = await api.delete(`${pivotPath}/${pivotId}`)
                if (!(res as any).data?.success) throw new Error('detach failed')
            }
            await fetchPivotAndMeta()
            // Refresh resolver-driven options when active so newly attached
            // targets reflect immediately. Refetching the pivot rows alone
            // is enough when the resolver branch is off.
            if (useResolver) resolved.refetch()
            onChange?.()
        } catch (err) {
            console.error('DynamicRelation m2m sync error', err)
        } finally {
            setSyncing(false)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, canCreate, canDelete, fetchPivotAndMeta, useResolver, resolved, foreignKey, filtersKey, onChange, parentId, pivotIndex, pivotPath, refKey, selectedIds, syncing])

    return (
        <div
            className={className}
            data-relation-kind={kind}
            data-relation-through={through}
            data-relation-references={references}
        >
            {labels.title && (
                <div className="pb-3">
                    <h3 className="text-sm font-medium">{labels.title}</h3>
                </div>
            )}

            {(loading || (useResolver && resolved.loading)) ? (
                <Skeleton className="h-10 w-full" />
            ) : fetchErrorStatus !== null ? (
                <div className="text-center text-sm text-muted-foreground py-8 border rounded-md bg-muted/30">
                    {fetchErrorStatus === 403
                        ? (labels.forbiddenState ?? 'Sin permiso para ver estos registros.')
                        : (labels.errorState ?? 'No se pudieron cargar los registros relacionados.')}
                </div>
            ) : options.length === 0 ? (
                <div className="text-center text-sm text-muted-foreground py-8 border rounded-md bg-muted/30">
                    {labels.emptyState}
                </div>
            ) : (
                <MultiSelect
                    options={options}
                    selected={selectedIds}
                    onChange={handleChange}
                    placeholder={labels.selectPlaceholder}
                    searchPlaceholder={labels.selectSearchPlaceholder}
                    emptyMessage={labels.selectEmpty}
                />
            )}
        </div>
    )
}
