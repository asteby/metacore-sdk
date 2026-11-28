// DynamicSelectField — async, searchable single-select for declarative forms.
// A configuration of the shared <RecordPicker> (record-picker.tsx).
//
// This is the declarative answer to "I don't want to type a raw FK UUID".
// Instead of a plain <select> that dumps every option (RefSelect) or a free
// text input, it renders a typeahead combobox that queries the canonical
// options endpoint as the user types:
//
//   GET /api/options/<ref>?field=id&q=<text>&limit=<n>
//
// reusing `useOptionsResolver` (which already debounce-aborts in-flight
// requests). It is the metacore equivalent of 7leguas' `search.go` / dynamic
// `type: search` field, but driven entirely from the manifest — so an addon
// declares `type: "dynamic_select"` + `ref` and gets a searchable picker with
// zero custom React.
//
// Resolution path (highest priority first):
//   1. field.ref          → /options/<ref>?field=id        (canonical, preferred)
//   2. field.searchEndpoint→ used verbatim as the options endpoint (escape hatch)
//
// Edit mode: an EXISTING value is labelled from (in order) the option the user
// just picked, the loaded page, the caller's `seedOption`, and otherwise one
// `?ids=` lookup (useResolveOptionIds — batched and shared with every picker of
// the same ref on screen). While it resolves the trigger reads "Cargando…",
// never the raw id; an id that no longer exists reads "(registro eliminado)".
import { useEffect, useRef, useState } from 'react'
import { getOptionFilter } from './option-filter'
import { getOptionFitment } from './fitment/option-fitment'
import { useTranslation } from 'react-i18next'
import { Badge, Button } from '@asteby/metacore-ui/primitives'
import { Check, ScanLine } from 'lucide-react'
import { BarcodeScanner } from './barcode-scanner'
import { RecordPicker } from './record-picker'
import { OptionLead } from './record-picker-option'
import { OptionDisplayRow, OptionDisplayValue, getOptionDisplay, hasOptionDisplays } from './option-display'
import { useBranchCreateDestination } from './branch-create-gate'
import { recordLabel, requestRecordCreate, requestRecordEdit, withSearchPrefill } from './record-picker-actions'
import { useOptionsResolver, type ResolvedOption } from './use-options-resolver'
import { useResolveOptionIds } from './use-option-ids'
import { useDebouncedValue } from './use-debounced-value'
import { useActiveBranchSignature, useSoleOptionPreselect } from './branch-scope'
import { getDependsOn, getFieldRef, resolveOptionsSource } from './dynamic-form-schema'
import type { ActionFieldDef } from './types'

export { OptionLead, OptionThumb } from './record-picker-option'

/**
 * Default hint shown when a cascading picker's depended-on field is still
 * empty. Domain-neutral on purpose; a caller may override it per field via
 * `dependsHint`.
 */
export const DEFAULT_DEPENDS_HINT = 'Selecciona primero el campo del que depende'

/** Label of a held value whose record no longer exists (or is not visible). */
export const DELETED_RECORD_LABEL = '(registro eliminado)'

export interface DynamicSelectFieldProps {
    field: ActionFieldDef
    value: any
    onChange: (v: any) => void
    /** Opción completa recién elegida (incluye `meta` para autollenar columnas hermanas). */
    onPick?: (opt: ResolvedOption) => void
    /**
     * Pre-resolved option for the CURRENT value (label + image/color/icon) the
     * caller already has — e.g. the relation sibling the table served. Lets the
     * trigger show the name + thumbnail for an existing value without waiting for
     * a lookup (which only loads once the popover opens). Matched by id == value.
     */
    seedOption?: ResolvedOption | null
    /**
     * Cascade scope: the current value of the field this picker `dependsOn`
     * (the caller resolves it from the form context). Forwarded as
     * `filter_value`. When the field declares a `dependsOn` and this is empty,
     * the picker is disabled with `dependsHint` and the current selection is
     * cleared. Changing it re-fetches and clears the selection.
     */
    dependsValue?: string
    /** Overrides the disabled-state hint shown while `dependsValue` is empty. */
    dependsHint?: string
    /**
     * Renders the picker as a locked, non-interactive display of the current
     * value's resolved label (no popover, no inline-create). Used when the value
     * is fixed by context — e.g. the product of a receive-goods line is dictated
     * by the source document, not chosen. Options are fetched eagerly (not just
     * on open) so the label resolves to the NAME instead of showing the raw id.
     */
    readonly?: boolean
    /**
     * Caller-owned options (e.g. warehouses filtered by available stock for a
     * dispatch line). When set, skips `/options` and filters these client-side
     * by the search box. Federated process modals use this so they share the
     * same DynamicSelect chrome without reinventing a lighter picker.
     */
    staticOptions?: readonly ResolvedOption[] | null
    /**
     * Render `option.description` as a trailing Badge (stock, codes, …) instead
     * of the default muted subtitle under the label.
     */
    descriptionAsBadge?: boolean
    /**
     * Hide the inline create/edit affordances (joined "+" / pencil and the
     * "Crear …" list footer) even when `field.ref` is set.
     * Useful for static / filtered lists where creating a new record is not
     * meaningful in context.
     */
    hideCreate?: boolean
    /**
     * Pre-filled values for the record the inline "+" creates, forwarded to
     * the host's create modal via the `metacore:create-record` event.
     * Generic: any model, any fields (e.g. a mechanic picker seeding
     * `{ role: 'mecanico' }` on a new team user).
     */
    createDefaults?: Record<string, unknown>
    /**
     * Fields of the inline-created record the user must NOT change — the
     * host's create modal renders them locked. Pairs with `createDefaults`.
     */
    createLockedFields?: string[]
    /** Paint trigger with destructive border when validation failed. */
    invalid?: boolean
    /**
     * Picker context for the declarative option display's contributed
     * metrics (`?ctx.<key>=`), e.g. `{ warehouse_id }` of the document being
     * edited so the product stock is the one of that warehouse.
     */
    optionsContext?: Record<string, string | null | undefined>
    /**
     * Preselect the option when a REQUIRED, still-empty picker has exactly one (the
     * lookup is already narrowed to the active branch). Default on; a create-like
     * form passes nothing, an existing record passes `false`, and a field can opt
     * out with `autoSelectSole: false` in its manifest. Never overwrites a value
     * the operator chose.
     */
    autoSelectSole?: boolean
    /**
     * Id of the subject the column's `option_fitment` checks the options against
     * (resolved by the caller from the form / row). Ignored without the declaration.
     */
    fitmentSubjectId?: string
}

/**
 * Declarative `dynamic_select` (manifest `ref` / `optionsConfig.source`) on top
 * of the shared {@link RecordPicker}: options from the canonical options
 * endpoint (`useOptionsResolver`: option_filter, options[].when keep-value,
 * cascade `filter_value`), inline create/edit through the host modal events.
 */
export function DynamicSelectField({
    field,
    value,
    onChange,
    onPick,
    seedOption,
    dependsValue,
    dependsHint,
    readonly = false,
    staticOptions = null,
    descriptionAsBadge = false,
    hideCreate = false,
    createDefaults,
    createLockedFields,
    invalid = false,
    optionsContext,
    autoSelectSole,
    fitmentSubjectId,
}: DynamicSelectFieldProps) {
    const destination = useBranchCreateDestination()
    const { t } = useTranslation()
    const ph = (fallback: string) =>
        field.placeholder ? t(field.placeholder, { defaultValue: field.placeholder }) : fallback
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState('')
    const [scanOpen, setScanOpen] = useState(false)
    const debounced = useDebouncedValue(search, 250)

    // Escaneo por cámara para "llenar rápido": opt-in por campo (`scan`). El
    // botón aparece SIEMPRE que el campo lo declara (igual que el POS). El
    // BarcodeScanner ya degrada con un mensaje cuando no hay cámara. Un código
    // escaneado alimenta la búsqueda y abre el picker.
    const scanEnabled = !!(field.scan ?? field.scannable)
    const handleScanDetected = (code: string) => {
        setSearch(code)
        setOpen(true)
    }
    // Remember the option the user actually picked so the trigger shows a name
    // (not a UUID) without a round-trip.
    const [picked, setPicked] = useState<ResolvedOption | null>(null)

    // Tolerate the snake_case `source`/`relation` aliases for the FK target.
    const fieldRef = getFieldRef(field)
    // An `optionsConfig.source` (dependent/scoped picker) wins over `ref`.
    const source = resolveOptionsSource(field)

    // Cascade: a `dependsOn` field whose value is still empty leaves this
    // picker disabled until the parent is set.
    const dependsOn = getDependsOn(field)
    const scope = dependsValue ? String(dependsValue) : ''
    const blockedByDependency = !!dependsOn && scope === ''

    const useStatic = Array.isArray(staticOptions)
    const optionFilter = getOptionFilter(field)

    // optionsConfig.source → `/options/<source>`. Else searchEndpoint only
    // drives the URL when there's no ref (ref is canonical and wins).
    const optionsEndpoint = source.endpoint ?? (source.ref ? undefined : field.searchEndpoint)
    // Sole-option preselection (required + empty): the lookup runs on mount, not only
    // when the popover opens, and shares the cache entry of the unfiltered open list.
    const required = !!field.required
    const autoEnabled =
        autoSelectSole !== false && (field as { autoSelectSole?: boolean }).autoSelectSole !== false && required && !readonly && !useStatic && !blockedByDependency
    const [autoHeld, setAutoHeld] = useState(false)
    const emptyValue = value == null || value === ''
    const probe = autoEnabled && (emptyValue || autoHeld)
    const { options: fetchedOptions, meta: fetchedMeta, loading: fetchLoading } = useOptionsResolver({
        modelKey: '',
        fieldKey: source.fieldKey,
        ref: source.ref,
        endpoint: optionsEndpoint,
        query: debounced,
        limit: 20,
        filterValue: dependsOn ? scope : undefined,
        optionFilter,
        keepValue: value,
        context: optionsContext,
        fitment: getOptionFitment(field),
        fitmentSubjectId,
        // Fetch only while open (a held value's label comes from the `?ids=`
        // lookup below, readonly included). Blocked cascades and static lists
        // never fetch.
        enabled: !useStatic && (open || probe) && !blockedByDependency,
    })

    const options = useStatic
        ? (staticOptions as ResolvedOption[]).filter((o) => {
              if (!debounced) return true
              const q = debounced.toLowerCase()
              return (
                  String(o.label ?? '').toLowerCase().includes(q) ||
                  String(o.description ?? '').toLowerCase().includes(q)
              )
          })
        : fetchedOptions
    const loading = useStatic ? false : fetchLoading

    const branchSig = useActiveBranchSignature()
    const { markTouched } = useSoleOptionPreselect({
        enabled: autoEnabled,
        required,
        value,
        options: fetchedOptions,
        meta: fetchedMeta,
        loading: fetchLoading,
        searching: search !== '' || debounced !== '',
        onChange: (v) => onChange(v),
        onAuto: (o) => {
            setPicked(o)
            setAutoHeld(!!o)
        },
        branch: branchSig,
    })

    // A new cascade scope invalidates the selection (skip the initial mount).
    const prevScopeRef = useRef<string>(scope)
    useEffect(() => {
        if (!dependsOn) return
        if (prevScopeRef.current !== scope) {
            prevScopeRef.current = scope
            setPicked(null)
            if (value) onChange('')
        }
    }, [dependsOn, scope, value, onChange])

    const valueKey = value != null && value !== '' ? String(value) : ''
    // Branch the held value was last checked against. After a switch what was
    // picked or seeded under the OLD branch proves nothing: only the new branch's
    // options (or an `?ids=` lookup under it) can confirm the value still belongs.
    const verifiedBranchRef = useRef(branchSig)
    const branchChanged = verifiedBranchRef.current !== branchSig
    const knownOption =
        (!branchChanged && picked && String(picked.id) === valueKey ? picked : null) ??
        options.find((o) => String(o.id) === valueKey) ??
        (!branchChanged && seedOption && String(seedOption.id) === valueKey ? seedOption : null) ??
        null
    // A held value nobody has labelled yet: one `?ids=` lookup (no popover).
    const needsLookup = !!valueKey && !knownOption && !useStatic
    const { resolved, loading: idsLoading } = useResolveOptionIds({
        ref: source.ref,
        endpoint: optionsEndpoint,
        field: source.fieldKey,
        ids: needsLookup ? [valueKey] : [],
        enabled: needsLookup,
    })
    const resolution = needsLookup ? resolved.get(valueKey) : undefined
    const selectedOption = knownOption ?? (resolution?.status === 'found' ? resolution.option : null)
    const valueResolving = needsLookup && !selectedOption && idsLoading
    const valueMissing = needsLookup && !selectedOption && resolution?.status === 'missing'
    const [scopeNote, setScopeNote] = useState(false)
    useEffect(() => {
        if (!branchChanged) return
        if (valueKey === '') {
            verifiedBranchRef.current = branchSig
            return
        }
        if (selectedOption) {
            verifiedBranchRef.current = branchSig
        } else if (valueMissing) {
            // The value is not visible under the new branch: drop it and say so.
            verifiedBranchRef.current = branchSig
            setPicked(null)
            setAutoHeld(false)
            onChange('')
            setScopeNote(true)
        }
    }, [branchChanged, branchSig, valueKey, selectedOption, valueMissing, onChange])
    useEffect(() => {
        if (scopeNote && valueKey !== '') setScopeNote(false)
    }, [scopeNote, valueKey])
    const selectedLabel =
        selectedOption?.label ?? (valueResolving ? '' : valueMissing ? DELETED_RECORD_LABEL : valueKey)
    const resolvingNode = (
        <span className="min-w-0 flex-1 truncate animate-pulse text-muted-foreground" data-slot="record-picker-value-loading">
            Cargando…
        </span>
    )
    const missingNode = (
        <span className="min-w-0 flex-1 truncate italic text-muted-foreground" data-slot="record-picker-value-missing">
            {DELETED_RECORD_LABEL}
        </span>
    )

    const handlePick = (opt: ResolvedOption) => {
        markTouched()
        setAutoHeld(false)
        setPicked(opt)
        onChange(String(opt.id))
        onPick?.(opt)
        setOpen(false)
        setSearch('')
    }

    const toOption = (id: string, label: string): ResolvedOption => ({ id, value: id, label, name: label })

    // Inline create / edit: the REFERENCED model's real modal, rendered by the
    // host (RecordCreateBridge) via decoupled window events — no host import.
    const openCreate = (query: string) => {
        if (!fieldRef) return
        setOpen(false)
        requestRecordCreate({
            ...(destination && { branchId: destination.branchId }),
            model: fieldRef,
            // The searched text seeds the new record's name; explicit
            // createDefaults win. Keys that aren't fields are ignored.
            defaults: withSearchPrefill(query, 'name', createDefaults),
            lockedFields: createLockedFields,
            onCreated: (rec: any) => {
                if (rec && rec.id != null) {
                    const id = String(rec.id)
                    handlePick(toOption(id, recordLabel(rec) ?? id))
                }
            },
        })
    }
    const openEdit = () => {
        if (!fieldRef || !value) return
        setOpen(false)
        const id = String(value)
        requestRecordEdit({
            model: fieldRef,
            recordId: id,
            onSaved: (rec: any) => {
                const label = recordLabel(rec)
                if (label != null) setPicked({ ...(selectedOption ?? toOption(id, label)), id, value: id, label, name: label })
            },
        })
    }

    const canMutate = !!fieldRef && !hideCreate && !useStatic && !blockedByDependency
    const fieldName = field.label ? t(field.label, { defaultValue: field.label }) : fieldRef ?? ''
    // Declarative option display (manifest `option_display`): rich rows with
    // avatar, two-line title, subtitle and toned metrics (price, stock…).
    const richRows = hasOptionDisplays(options)
    const selectedDisplay = getOptionDisplay(selectedOption)
    const badge = (opt: ResolvedOption) =>
        opt.description ? (
            <Badge variant="secondary" className="shrink-0 font-normal tabular-nums">
                {opt.description}
            </Badge>
        ) : null

    const picker = (
        <RecordPicker<ResolvedOption>
            slot="dynamic-select"
            id={field.key}
            items={options}
            loading={loading}
            getKey={(o) => String(o.id)}
            getLabel={(o) => o.label}
            value={value}
            selected={selectedOption}
            onSelect={handlePick}
            query={search}
            onQueryChange={setSearch}
            open={open && !blockedByDependency}
            onOpenChange={(o) => {
                if (!blockedByDependency) setOpen(o)
            }}
            disabled={blockedByDependency}
            readOnly={readonly}
            invalid={invalid}
            renderLead={(o, where) => <OptionLead option={o} size={where === 'option' ? 24 : 20} />}
            renderItem={
                richRows
                    ? (o, st) => {
                          const d = getOptionDisplay(o)
                          return (
                              <>
                                  {d ? (
                                      <OptionDisplayRow display={d} label={o.label} active={st.active} selected={st.selected} />
                                  ) : (
                                      <span className="flex w-full min-w-0 items-center gap-3">
                                          <OptionLead option={o} size={32} />
                                          <span className="flex min-w-0 flex-1 flex-col">
                                              <span className="line-clamp-2 text-sm font-medium">{o.label}</span>
                                              {o.description ? <span className="truncate text-xs text-muted-foreground">{o.description}</span> : null}
                                          </span>
                                      </span>
                                  )}
                                  <Check
                                      className={'size-4 shrink-0 text-primary ' + (st.selected ? 'opacity-100' : 'opacity-0')}
                                      aria-hidden
                                  />
                              </>
                          )
                      }
                    : undefined
            }
            isItemDisabled={richRows ? (o) => !!getOptionDisplay(o)?.blocked : undefined}
            minListWidth={richRows ? '26rem' : undefined}
            getDescription={descriptionAsBadge ? undefined : (o) => o.description}
            renderTrailing={descriptionAsBadge ? (o) => badge(o) : undefined}
            renderValue={() => {
                // Never flash the raw id while the label resolves.
                if (valueResolving) return resolvingNode
                if (valueMissing) return missingNode
                if (selectedDisplay && value && !blockedByDependency) {
                    return <OptionDisplayValue display={selectedDisplay} label={selectedOption?.label} />
                }
                if (readonly) {
                    return (
                        <>
                            {selectedOption ? <OptionLead option={selectedOption} size={20} /> : null}
                            <span className={'min-w-0 flex-1 truncate ' + (selectedOption ? '' : 'text-muted-foreground')}>
                                {selectedOption?.label ?? ph('—')}
                            </span>
                        </>
                    )
                }
                return (
                    <>
                        {value && selectedOption ? <OptionLead option={selectedOption} size={20} /> : null}
                        <span className={'min-w-0 flex-1 truncate ' + (selectedLabel ? '' : 'text-muted-foreground')}>
                            {blockedByDependency ? dependsHint || DEFAULT_DEPENDS_HINT : selectedLabel || ph('Buscar…')}
                        </span>
                        {descriptionAsBadge && selectedOption ? badge(selectedOption) : null}
                    </>
                )
            }}
            placeholder={ph('Buscar…')}
            searchPlaceholder={ph('Buscar…')}
            emptyText={debounced ? 'Sin resultados' : useStatic ? 'Sin opciones' : 'Sin resultados — escribe para filtrar'}
            entityLabel={fieldName}
            onCreate={canMutate ? openCreate : undefined}
            onEdit={canMutate ? openEdit : undefined}
            triggerProps={{
                'data-depends-blocked': blockedByDependency ? '' : undefined,
            }}
            after={
                scanEnabled ? (
                    <>
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-9 shrink-0"
                            onClick={() => setScanOpen(true)}
                            title="Escanear con la cámara"
                            aria-label="Escanear código de barras con la cámara"
                        >
                            <ScanLine className="size-4" />
                        </Button>
                        <BarcodeScanner
                            open={scanOpen}
                            onClose={() => setScanOpen(false)}
                            onDetected={handleScanDetected}
                            continuous={false}
                            position="fixed"
                            title={`Escanear ${field.label ?? ''}`.trim()}
                        />
                    </>
                ) : null
            }
        />
    )
    if (!scopeNote) return picker
    return (
        <>
            {picker}
            <p role="status" data-slot="branch-scope-note" className="mt-1 text-xs text-muted-foreground">
                {t('runtime.branch_scope.cleared', {
                    defaultValue: 'La selección no pertenece a la sucursal activa y se quitó.',
                })}
            </p>
        </>
    )
}

export default DynamicSelectField
