// Minimal standalone DynamicForm. Factored from the dynamic-record-dialog
// pattern + ActionFieldDef renderer so callers can reuse the form layout
// outside the full record-edit modal.
import { isUnreadableColumn } from './unreadable-fields'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { groupFieldsBySection, pickMoreFieldKeys, splitMoreFields, type FieldGroup, type FormLayout } from './form-layout'
import { FieldSection, MoreDataLine, MoreFieldsToggle, ShowMoreFieldsButton, WizardProgress, focusFirstMarkedField } from './form-layout-ui'
import {
    fieldHoldsData,
    fieldViewLevel,
    getCreateDefault,
    holdsViewData,
    isEmptyViewValue,
    passesFieldGates,
    readFieldValue,
    withKeys,
    type FieldViewScope,
    type FieldVisibilityScope,
} from './form-field-visibility'
import { hasViewProfile, sortByViewOrder } from './view-levels'
import { fitsFlatForm, groupMainFields, groupViewSteps, splitByViewLevel, type ViewStep } from './view-form'
import { extractFieldErrors, localizeFieldIssue } from './server-error'
import { AssistInterview } from './assist-interview'
import {
    Input,
    Textarea,
    Label,
    Switch,
    Button,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@asteby/metacore-ui/primitives'
import type { ActionFieldDef } from './types'
import {
    buildZodSchema,
    resolveWidget,
    isLineItemsField,
    evaluateBalance,
    applyOptionWhen,
    getDependsOn,
} from './dynamic-form-schema'
import { ScanLine } from 'lucide-react'
import { BarcodeScanner } from './barcode-scanner'
import { getOptionFilter } from './option-filter'
import { getOptionFitment, resolveFitmentSubjectId } from './fitment/option-fitment'
import { useOptionsResolver, type ResolvedOption } from './use-options-resolver'
import { useActiveBranchSignature, useSoleOptionPreselect } from './branch-scope'
import { DynamicLineItems } from './dynamic-line-items'
import { DynamicSelectField } from './dynamic-select-field'
import { SearchableSelectField } from './searchable-select-field'
import { isSearchableSelect } from './searchable-select'
import { DynamicMultiSelectField } from './dynamic-multi-select-field'
import { DynamicDateField } from './dynamic-date-field'
import { UploadField } from './upload-field'
import { IconPickerField } from './icon-picker-field'
import { JsonField } from './json-field'
import { isStructuredValue } from './json-field-model'
import { ColorPickerField } from './color-picker-field'
import { getFieldWidget, useFieldWidgetRegistryVersion } from './field-widget-registry'
import { HostWidgetBoundary } from './host-widget-boundary'
import { isBooleanField, isNullableBooleanField, usesTriState } from './nullable-boolean'
import { TriStateBooleanField } from './tri-state-boolean'

export { buildZodSchema, resolveWidget }
export { DynamicLineItems } from './dynamic-line-items'
export { DynamicSelectField } from './dynamic-select-field'
export { DynamicMultiSelectField } from './dynamic-multi-select-field'
export { DynamicDateField } from './dynamic-date-field'
export { UploadField } from './upload-field'
export { IconPickerField } from './icon-picker-field'
export { ColorPickerField, DEFAULT_ROLE_COLOR, normalizeHex } from './color-picker-field'

export interface DynamicFormProps {
    fields: ActionFieldDef[]
    initialValues?: Record<string, any>
    onSubmit: (values: Record<string, any>) => void | Promise<void>
    onCancel?: () => void
    submitLabel?: string
    cancelLabel?: string
    disabled?: boolean
    /**
     * Declarative form layout served on the model metadata (kernel PR #230).
     * When present the visible fields are grouped by their `section` respecting
     * `sections` order: `mode:"sections"` stacks (optionally collapsible)
     * sections; `mode:"steps"` renders a Anterior/Siguiente wizard. Absent → the
     * legacy flat list (unchanged).
     */
    formLayout?: FormLayout
    /**
     * Para formularios dentro de un modal con alto acotado: el cuerpo de campos
     * hace scroll propio y la barra de botones (Guardar/Cancelar) queda fija
     * abajo, así nunca queda fuera de pantalla con muchos campos. El contenedor
     * debe ser flex-col con alto máximo (p.ej. `max-h-[90dvh]`).
     */
    scrollableBody?: boolean
    /**
     * Side data an upload widget learned about the file it stored (an image's
     * natural width/height). Lets the host fill derived columns that are not
     * form inputs. Optional; forms without it behave as before.
     */
    onFieldMeta?: (key: string, meta: { width?: number; height?: number }) => void
    /**
     * Metadata the fields come from, when the host resolved a view profile for
     * it (`{ view_profile }`; see view-levels.ts): the main fields show first,
     * the rest behind «Más campos». Absent, or without a profile: no change.
     */
    viewMeta?: unknown
}

// Valores iniciales del formulario: el registro (edición) gana sobre el default
// del campo. Se calcula de forma síncrona en el primer render para que ningún
// widget (p.ej. un Select de Radix) monte con '' y emita un cambio espurio que
// pise el valor real del registro.
function seedValues(fields: ActionFieldDef[], initialValues?: Record<string, any>): Record<string, any> {
    const defaults: Record<string, any> = {}
    for (const f of fields) {
        if (isLineItemsField(f)) {
            defaults[f.key] = initialValues?.[f.key] ?? f.defaultValue ?? []
            continue
        }
        // Booleano opcional que el registro trae en NULL: se queda en null
        // («Sin definir»), nunca cae al default ni a `false`. El default sólo
        // aplica cuando la llave no viene (alta).
        if (
            initialValues &&
            initialValues[f.key] === null &&
            Object.prototype.hasOwnProperty.call(initialValues, f.key) &&
            isNullableBooleanField(f)
        ) {
            defaults[f.key] = null
            continue
        }
        // `create_default` solo siembra un alta: con registro, un NULL guardado no
        // se convierte en el default.
        const createDefault = initialValues ? undefined : getCreateDefault(f)
        defaults[f.key] = initialValues?.[f.key] ?? f.defaultValue ?? createDefault ?? (f.type === 'boolean' ? false : '')
    }
    return defaults
}

const NO_KEYS: ReadonlySet<string> = new Set()
const NO_VIEW: FieldViewScope = { meta: null, surface: 'form' }

// Formulario largo sin secciones: qué campos van a «Más datos». Se decide al
// sembrar y se conserva, para que nada se mueva mientras el usuario escribe.
function seedMoreKeys(
    fields: ActionFieldDef[],
    initialValues: Record<string, any> | undefined,
    layout: FormLayout | undefined,
): ReadonlySet<string> {
    const values = seedValues(fields, initialValues)
    const visible = fields.filter((f) => passesFieldGates(f, values, { layout, baseline: initialValues }))
    return pickMoreFieldKeys(
        groupFieldsBySection(visible, layout, values),
        layout,
        (f) =>
            isLineItemsField(f) ||
            (!!f.widget && (f.widget.includes('.') || !!getFieldWidget(f.widget))) ||
            fieldHoldsData(f, readFieldValue(initialValues, f.key)),
    )
}

/** Options a STATIC select offers under the current values; undefined for any other field. */
function staticSelectOptions(field: ActionFieldDef, values: Record<string, any> | undefined) {
    return resolveWidget(field) === 'select' && !field.ref && Array.isArray(field.options)
        ? applyOptionWhen(field.options, values, getDependsOn(field))
        : undefined
}

const offers = (options: { value: unknown }[], value: unknown) => options.some((o) => String(o.value) === String(value))

/** A select with no option left is not painted (see FieldRow), so it cannot be required. */
const gateFields = (fields: ActionFieldDef[], values: Record<string, any>): ActionFieldDef[] =>
    fields.map((f) => (f.required && staticSelectOptions(f, values)?.length === 0 ? { ...f, required: false } : f))

const isReadonlyField = (f: ActionFieldDef) =>
    !!(f as { readonly?: boolean; readOnly?: boolean }).readonly ||
    !!(f as { readonly?: boolean; readOnly?: boolean }).readOnly

export function DynamicForm({
    fields,
    initialValues,
    onSubmit,
    onCancel,
    submitLabel = 'Guardar',
    cancelLabel = 'Cancelar',
    disabled = false,
    formLayout,
    scrollableBody = false,
    onFieldMeta,
    viewMeta,
}: DynamicFormProps) {
    const { t } = useTranslation()
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [submitting, setSubmitting] = useState(false)
    // Sube en cada envío fallido: abre la sección y lleva el foco al campo.
    const [failedSubmits, setFailedSubmits] = useState(0)
    const formRef = useRef<HTMLFormElement | null>(null)
    const markErrors = (next: Record<string, string>) => {
        setErrors(next)
        setFailedSubmits((n) => n + 1)
        // A field that is not on screen comes back with its error.
        if (view) {
            if (levels.secondary.some((f) => next[f.key])) setMoreOpen(true)
            setShownOff((prev) => withKeys(prev, gatedFields.filter((f) => next[f.key] && fieldViewLevel(f, view) === 'off').map((f) => f.key)))
        }
        // Wizard: the error may sit in another step, where nobody would see it.
        const marked = (g: FieldGroup<ActionFieldDef>) =>
            [...g.fields, ...((g as ViewStep<ActionFieldDef>).extra ?? [])].some((f) => next[f.key])
        if (isSteps && groups[stepIndex] && !marked(groups[stepIndex])) {
            const at = groups.findIndex(marked)
            if (at >= 0) setStepIndex(at)
        }
    }
    useEffect(() => {
        if (failedSubmits > 0) focusFirstMarkedField(formRef.current, 'data-form-field', errors)
        // Solo cuando falla un envío, no con cada error editado.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [failedSubmits])

    // Readonly fields are system-owned (connection state, sync-written values):
    // the server writes them, so the form never captures them — hidden outright
    // instead of rendered disabled, matching the metadata contract
    // (ColumnDef.Readonly). They are also excluded from defaults/submit so a
    // create never posts e.g. `status: ""` over the column default.
    const profiled = hasViewProfile(viewMeta)
    const editableFields = useMemo(
        () => {
            const editable = fields.filter((f) => !isReadonlyField(f))
            return profiled ? sortByViewOrder(editable, 'form', viewMeta) : editable
        },
        [fields, profiled, viewMeta],
    )

    const [values, setValues] = useState<Record<string, any>>(() => seedValues(editableFields, initialValues))
    // Campos que el usuario (o un reset dependiente) cambió desde la siembra.
    // En edición, un select que sigue vacío y nadie tocó no viaja en el PATCH.
    const touched = useRef<Set<string>>(new Set())

    // Fields the organization does not use (`org_unmet`) stay hidden unless the
    // record already held data, code wrote into them, or the user asks for them.
    const [revealed, setRevealed] = useState<ReadonlySet<string>>(NO_KEYS)
    const [showOrgUnmet, setShowOrgUnmet] = useState(false)
    const [moreKeys, setMoreKeys] = useState<ReadonlySet<string>>(() =>
        profiled ? NO_KEYS : seedMoreKeys(editableFields, initialValues, formLayout))

    // View profile (view-levels.ts): «Más campos» open and the `off` fields
    // brought back on this record.
    const isNew = initialValues?.id == null
    const [moreOpen, setMoreOpen] = useState(false)
    const [shownOff, setShownOff] = useState<ReadonlySet<string>>(NO_KEYS)
    const view = useMemo<FieldViewScope | undefined>(
        () => (profiled ? { meta: viewMeta, surface: 'form', create: isNew, open: moreOpen, touched: touched.current, shown: shownOff } : undefined),
        // `values`: typing adds to `touched` right before it changes them.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [profiled, viewMeta, isNew, moreOpen, shownOff, values],
    )
    // What a new record was given (by its parent) travels, whatever its level.
    const written = useMemo<ReadonlySet<string>>(
        () => (profiled && isNew ? withKeys(revealed, Object.keys(initialValues ?? {}).filter((k) => !isEmptyViewValue(initialValues?.[k]))) : revealed),
        [profiled, isNew, initialValues, revealed],
    )

    // Conditional visibility: a field is rendered — and validated, and submitted —
    // only while the shared predicate (form-field-visibility.ts) says so. Driving
    // BOTH the schema and the render off the same filtered list means a hidden
    // field never blocks submit (its required-gate is dropped with it) and never
    // reaches the payload (zod strips what the schema does not declare).
    const { visibleFields, orgHiddenCount } = useMemo(() => {
        const scope: FieldVisibilityScope = { layout: formLayout, baseline: initialValues, revealed: written, showOrgUnmet, view }
        const visible = editableFields.filter((f) => passesFieldGates(f, values, scope))
        const all = showOrgUnmet || view
            ? visible
            : editableFields.filter((f) => passesFieldGates(f, values, { ...scope, showOrgUnmet: true }))
        return { visibleFields: visible, orgHiddenCount: all.length - visible.length }
    }, [editableFields, values, formLayout, initialValues, written, showOrgUnmet, view])

    const schema = useMemo(() => buildZodSchema(gateFields(visibleFields, values)), [visibleFields, values])

    // Line-items fields carrying a balance rule gate submit: an unbalanced entry
    // (Σdebit ≠ Σcredit, or all-zero when require_nonzero) can't be saved. This
    // is fully declarative — `evaluateBalance` returns undefined for fields with
    // no rule, so non-balanced forms are unaffected.
    const balanceBlocked = useMemo(() => {
        for (const f of visibleFields) {
            const state = evaluateBalance(f, values[f.key])
            if (state && !state.balanced) return true
        }
        return false
    }, [visibleFields, values])

    // Group visible fields by their form_layout section (empty sections drop out
    // because visibleFields is already visibility-filtered). Without a layout
    // this is a single default group → the render below collapses to the legacy
    // flat grid, byte-for-byte.
    const moreTitle = t('dynamic.more_fields', { defaultValue: 'Más datos' })
    const gatedFields = useMemo(
        () => (view ? editableFields.filter((f) => passesFieldGates(f, values, { layout: formLayout, showOrgUnmet: true })) : []),
        [view, editableFields, values, formLayout],
    )
    const levels = useMemo(() => {
        const split = splitByViewLevel(gatedFields, view ?? NO_VIEW, { record: initialValues, live: values, revealed: written })
        // Nothing main: the rest is the form.
        if (split.main.length === 0 && formLayout?.mode !== 'steps') split.main = split.secondary.splice(0)
        return split
    }, [gatedFields, view, initialValues, values, written, formLayout])
    // The profile leaves something out of the first sight. One plain list or
    // sections is decided when the form is seeded: nothing jumps while typing.
    const shaped = !!view && gatedFields.some((f) => fieldViewLevel(f, view) !== 'main')
    const [flat, setFlat] = useState<boolean | null>(null)
    if (flat === null) setFlat(fitsFlatForm(levels.main, formLayout))
    const groups = useMemo<FieldGroup<ActionFieldDef>[]>(() => {
        if (view && formLayout?.mode === 'steps') return groupViewSteps(levels, gatedFields, formLayout, values)
        if (shaped) return groupMainFields(levels.main, formLayout, values, flat ?? true)
        return splitMoreFields(groupFieldsBySection(visibleFields, formLayout, values), moreKeys, moreTitle)
    }, [view, shaped, levels, gatedFields, flat, visibleFields, formLayout, values, moreKeys, moreTitle])
    const isSteps = formLayout?.mode === 'steps' && groups.length > 1

    // Wizard step cursor (steps mode only). Clamped whenever the group count
    // shrinks (a visible_when flip can empty a trailing step's section).
    const [stepIndex, setStepIndex] = useState(0)
    useEffect(() => {
        setStepIndex((i) => Math.min(i, Math.max(groups.length - 1, 0)))
    }, [groups.length])

    // Re-siembra cuando cambia el registro o los campos DESPUÉS del montaje (el
    // primer render ya quedó sembrado por el inicializador de useState).
    const seededFrom = useRef({ editableFields, initialValues })
    useEffect(() => {
        const prev = seededFrom.current
        if (prev.editableFields === editableFields && prev.initialValues === initialValues) return
        seededFrom.current = { editableFields, initialValues }
        touched.current = new Set()
        setValues(seedValues(editableFields, initialValues))
        setErrors({})
        setRevealed(NO_KEYS)
        setShowOrgUnmet(false)
        setMoreOpen(false)
        setShownOff(NO_KEYS)
        setFlat(null)
        setMoreKeys(profiled ? NO_KEYS : seedMoreKeys(editableFields, initialValues, formLayout))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editableFields, initialValues])

    const update = (k: string, v: any) => {
        touched.current.add(k)
        setValues((prev: Record<string, any>) => ({ ...prev, [k]: v }))
    }

    // FieldRow clears an option its sibling no longer allows, but a field in a
    // closed section (or another step) is not mounted: do it here too. Only when
    // an edit made it invalid; a stored value is never cleared out of sight.
    const prevValues = useRef(values)
    useEffect(() => {
        const before = prevValues.current
        prevValues.current = values
        if (before === values || touched.current.size === 0) return
        for (const f of visibleFields) {
            const value = values[f.key]
            if (!value || before[f.key] !== value) continue
            const now = staticSelectOptions(f, values)
            if (now && !offers(now, value) && offers(staticSelectOptions(f, before)!, value)) update(f.key, '')
        }
    }, [values, visibleFields])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (balanceBlocked) return
        const result = schema.safeParse(values)
        if (!result.success) {
            const next: Record<string, string> = {}
            for (const issue of result.error.issues) {
                const key = issue.path[0]
                if (typeof key === 'string' && !next[key]) next[key] = issue.message
            }
            markErrors(next)
            return
        }
        setErrors({})
        const data = { ...(result.data as Record<string, any>) }
        // Edición: un select vacío que el usuario no tocó no se manda — el update
        // es parcial, así que omitirlo conserva lo que tenga el registro en vez de
        // pisarlo con ''.
        if (initialValues) {
            for (const f of visibleFields) {
                if (resolveWidget(f) !== 'select') continue
                if (touched.current.has(f.key)) continue
                if (data[f.key] === '' || data[f.key] == null) delete data[f.key]
            }
            // Un booleano NULL que nadie tocó no viaja: el update parcial
            // conserva el NULL del registro en vez de pisarlo.
            for (const f of visibleFields) {
                if (!isBooleanField(f) || touched.current.has(f.key)) continue
                if (data[f.key] == null) delete data[f.key]
            }
            // Columna que el rol escribe pero no lee (ausente del registro): si el
            // usuario no la toco, no viaja vacia ni pisa el valor guardado.
            for (const f of visibleFields) {
                if (touched.current.has(f.key)) continue
                if (data[f.key] !== '' && data[f.key] != null) continue // un default con valor no se toca
                if (isUnreadableColumn(f, (k) => initialValues[k])) delete data[f.key]
            }
        }
        setSubmitting(true)
        try {
            await onSubmit(data)
        } catch (err) {
            // The server refused some fields: mark them here instead of losing the reason.
            const refused = extractFieldErrors(err)
            const known = Object.entries(refused ?? {}).filter(([key]) => editableFields.some((f) => f.key === key))
            if (known.length === 0) throw err
            markErrors(Object.fromEntries(known.map(([key, issues]) => {
                const label = editableFields.find((f) => f.key === key)?.label ?? key
                return [key, localizeFieldIssue(issues[0], label, t)]
            })))
        } finally {
            setSubmitting(false)
        }
    }

    // Writes that do not come from typing: the fields show, so their value is seen and submitted.
    const patchValues = (patch: Record<string, any>) => {
        for (const k of Object.keys(patch)) touched.current.add(k)
        setValues((prev: Record<string, any>) => ({ ...prev, ...patch }))
        setRevealed((prev) => withKeys(prev, Object.keys(patch)))
    }

    // Renders one group's fields into the responsive 2-column grid: scalar
    // header fields flow through it; line-items grids (and textareas) span full
    // width so the row table / memo gets room. Shared by every layout mode.
    const renderGrid = (groupFields: ActionFieldDef[]) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {groupFields.map((field) => (
                <FieldRow
                    key={field.key}
                    field={field}
                    value={values[field.key]}
                    onChange={(v: any) => update(field.key, v)}
                    values={values}
                    error={errors[field.key]}
                    initialValues={initialValues}
                    onFieldMeta={onFieldMeta}
                    setValues={patchValues}
                />
            ))}
        </div>
    )

    // «Más campos» with what it opens, and the quiet line for data in `off` fields.
    const renderViewTail = (tail: ActionFieldDef[], last: boolean) => view && (
        <>
            <MoreFieldsToggle
                count={tail.length}
                open={moreOpen}
                onToggle={() => setMoreOpen((o) => !o)}
                filledCount={tail.filter((f) => written.has(f.key) && holdsViewData(f, values[f.key])).length}
            />
            {moreOpen && groupMainFields(tail, isSteps ? undefined : formLayout, values, false).map((group) => (
                <FieldSection key={`more-${group.key}`} group={group}>{renderGrid(group.fields)}</FieldSection>
            ))}
            {!(formLayout?.mode === 'steps') && levels.shownOff.length > 0 && renderGrid(levels.shownOff)}
            {last && (
                <MoreDataLine
                    count={levels.heldOff.length}
                    onClick={() => setShownOff((prev) => withKeys(prev, levels.heldOff.map((f) => f.key)))}
                />
            )}
        </>
    )

    // scrollableBody: el cuerpo hace scroll y el footer de botones queda fijo.
    const formClass = scrollableBody ? 'flex min-h-0 flex-1 flex-col gap-4' : 'grid grid-cols-1 gap-4'
    const bodyClass = scrollableBody ? '-mx-1 grid min-h-0 grid-cols-1 flex-1 gap-4 overflow-y-auto px-1' : 'grid grid-cols-1 gap-4'
    const footerExtra = (scrollableBody ? ' shrink-0 border-t' : '') + ' max-md:[&>button]:min-h-11'

    // ── Steps (wizard) mode ────────────────────────────────────────────────
    // One step per section; Anterior/Siguiente navigate, submit only on the
    // last step. Advancing validates just the current step's fields so a later
    // step can't be blocked by an earlier untouched one and vice-versa.
    if (isSteps) {
        const step = groups[stepIndex]
        const isLast = stepIndex === groups.length - 1

        const goNext = () => {
            const stepSchema = buildZodSchema(gateFields(step.fields, values))
            const result = stepSchema.safeParse(values)
            if (!result.success) {
                const next: Record<string, string> = {}
                for (const issue of result.error.issues) {
                    const key = issue.path[0]
                    if (typeof key === 'string' && !next[key]) next[key] = issue.message
                }
                markErrors(next)
                return
            }
            setErrors({})
            setStepIndex((i) => Math.min(i + 1, groups.length - 1))
        }
        const goBack = () => setStepIndex((i) => Math.max(i - 1, 0))

        return (
            <form ref={formRef} onSubmit={handleSubmit} className={formClass}>
                <div className={bodyClass}>
                    <WizardProgress groups={groups} stepIndex={stepIndex} onStepClick={i => setStepIndex(i)} />
                    {step.assist ? (
                        <AssistInterview
                            assist={step.assist}
                            values={values}
                            eyebrow={step.title}
                            autoStart={step.assist.trigger !== 'button'}
                            onApply={patchValues}
                        />
                    ) : (
                        renderGrid(step.fields)
                    )}
                    {renderViewTail((step as ViewStep<ActionFieldDef>).extra ?? [], isLast)}
                    {isLast && <ShowMoreFieldsButton count={orgHiddenCount} onClick={() => setShowOrgUnmet(true)} />}
                </div>
                <div className={'flex justify-between gap-2 pt-2' + footerExtra}>
                    {stepIndex > 0 ? (
                        <Button type="button" variant="outline" onClick={goBack} disabled={submitting || disabled}>
                            Anterior
                        </Button>
                    ) : onCancel ? (
                        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting || disabled}>
                            {cancelLabel}
                        </Button>
                    ) : (
                        <span />
                    )}
                    {isLast ? (
                        <Button type="submit" disabled={submitting || disabled || balanceBlocked}>
                            {submitLabel}
                        </Button>
                    ) : (
                        <Button type="button" onClick={goNext} disabled={submitting || disabled}>
                            Siguiente
                        </Button>
                    )}
                </div>
            </form>
        )
    }

    // ── Sections / flat mode ───────────────────────────────────────────────
    // Layout: scalar header fields flow through a responsive 2-column grid;
    // line-items grids (and textareas) span the full width so the row table /
    // memo gets room. Mirrors the pro look of the federated journal modal but
    // stays fully declarative — driven only by field shape. With no layout this
    // is a single default group rendered without section chrome (unchanged).
    return (
        <form ref={formRef} onSubmit={handleSubmit} className={formClass}>
            <div className={bodyClass}>
                {groups.map((group) => (
                    <FieldSection
                        key={group.key}
                        group={group}
                        foldable={formLayout?.mode !== 'steps'}
                        hasError={group.fields.some((f) => !!errors[f.key])}
                        errorSignal={failedSubmits}
                        filledCount={group.fields.filter((f) => fieldHoldsData(f, values[f.key])).length}
                    >
                        {renderGrid(group.fields)}
                    </FieldSection>
                ))}
                {renderViewTail(levels.secondary, true)}
                <ShowMoreFieldsButton count={orgHiddenCount} onClick={() => setShowOrgUnmet(true)} />
            </div>
            <div className={'flex justify-end gap-2 pt-2' + footerExtra}>
                {onCancel && (
                    <Button type="button" variant="outline" onClick={onCancel} disabled={submitting || disabled}>
                        {cancelLabel}
                    </Button>
                )}
                <Button type="submit" disabled={submitting || disabled || balanceBlocked}>
                    {submitLabel}
                </Button>
            </div>
        </form>
    )
}

interface FieldRendererProps {
    field: ActionFieldDef
    value: any
    onChange: (v: any) => void
    /** The form's initial record — used to seed an FK picker's existing label/image. */
    initialValues?: Record<string, any>
    /**
     * The full flat map of current form values — read by a STATIC enum select to
     * gate its options by a sibling field's value (`applyOptionWhen`).
     */
    values?: Record<string, any>
    onFieldMeta?: (key: string, meta: { width?: number; height?: number }) => void
    /** id único (useId) de la etiqueta visible; el control de tres estados la referencia. */
    labelId?: string
    /** Patches several form values at once (forwarded to host field widgets). */
    setValues?: (patch: Record<string, any>) => void
}

interface FieldRowProps extends FieldRendererProps {
    error?: string
}

// One form field row: label + renderer + inline error. Encapsulated as its own
// component so a STATIC enum select whose options are all gated out by a sibling
// value (`when`) can hide the ENTIRE row (label included) and run its reset
// effect with valid hook ordering.
function FieldRow({ field, value, onChange, values, error, initialValues, onFieldMeta, setValues }: FieldRowProps) {
    // Único por instancia: dos formularios montados con el mismo campo no chocan.
    const labelId = `${useId()}-label`
    const effectiveOptions = staticSelectOptions(field, values)
    const isStaticSelect = effectiveOptions !== undefined

    // Reset a selection that the current sibling value no longer permits (e.g.
    // the parent switched away from the value that made this option valid).
    useEffect(() => {
        if (!isStaticSelect || !effectiveOptions) return
        if (value && !offers(effectiveOptions, value)) {
            onChange('')
        }
    }, [isStaticSelect, effectiveOptions, value, onChange])

    // No option applies under the current sibling value → hide the whole field.
    if (isStaticSelect && effectiveOptions && effectiveOptions.length === 0) return null

    const fullWidth =
        isLineItemsField(field) ||
        resolveWidget(field) === 'textarea' ||
        resolveWidget(field) === 'json' ||
        (isStructuredValue(value) && ['text', 'textarea'].includes(resolveWidget(field))) ||
        resolveWidget(field) === 'richtext'
    return (
        <div className={'grid gap-2 ' + (fullWidth ? 'sm:col-span-2' : '')} data-form-field={field.key}>
            <Label id={labelId} htmlFor={field.key}>
                {field.label}
                {field.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            <FieldRenderer
                field={field}
                value={value}
                onChange={onChange}
                initialValues={initialValues}
                values={values}
                effectiveOptions={effectiveOptions}
                error={error}
                onFieldMeta={onFieldMeta}
                labelId={labelId}
                setValues={setValues}
            />
            {error && <span className="text-red-500 text-sm" role="alert">{error}</span>}
        </div>
    )
}

// seedOptionFromSibling builds a pre-resolved option for an FK field from the
// resolved sibling the backend served on the initial record (e.g. a line item's
// `product = { value, label, image }` alongside `product_id`). Lets the picker
// show the name + thumbnail for an existing value without a lookup. Returns
// undefined when the sibling carries nothing renderable.
function seedOptionFromSibling(
    field: ActionFieldDef,
    value: any,
    initialValues?: Record<string, any>,
): ResolvedOption | undefined {
    if (!field.key.endsWith('_id')) return undefined
    const sib = initialValues?.[field.key.replace(/_id$/, '')]
    if (!sib || typeof sib !== 'object') return undefined
    const label = sib.label ?? sib.name ?? ''
    if (!label && !sib.image) return undefined
    const id = String(sib.value ?? sib.id ?? value ?? '')
    return {
        id,
        value: id,
        label: String(label),
        name: String(label),
        image: sib.image,
        color: sib.color,
        icon: sib.icon,
    }
}

function FieldRenderer({
    field,
    value,
    onChange,
    initialValues,
    values,
    effectiveOptions,
    error,
    onFieldMeta,
    labelId,
    setValues,
}: FieldRendererProps & { effectiveOptions?: import('./types').OptionDef[]; error?: string }) {
    // Host-registered widget (`widget: "<name>"`) wins over every built-in and
    // type-based branch. Unregistered names fall through untouched.
    useFieldWidgetRegistryVersion()
    const HostWidget = getFieldWidget(field.widget)
    if (HostWidget) {
        return (
            <HostWidgetBoundary name={String(field.widget)} resetKeys={[HostWidget]}>
                <HostWidget field={field} value={value} onChange={onChange} error={error} record={values} setValues={setValues} />
            </HostWidgetBoundary>
        )
    }
    // Repeatable line-items group → render the row grid. Its value is an array
    // of row objects rather than a scalar.
    if (isLineItemsField(field)) {
        return <DynamicLineItems field={field} value={value} onChange={onChange} />
    }
    // Un valor estructurado (objeto/arreglo) en un campo servido como texto: se edita como JSON, jamás como `[object Object]`.
    const widget = isStructuredValue(value) && ['text', 'textarea'].includes(resolveWidget(field)) ? 'json' : resolveWidget(field)
    if (widget === 'json') return <JsonField field={field} value={value} onChange={onChange} invalid={Boolean(error)} />
    // Async searchable picker (typeahead against /api/options/<ref>?q=…).
    // Preferred for FK fields with large option sets — no UUID typing, no
    // dumping every row into a plain <select>.
    if (widget === 'dynamic_select') {
        const seedOption = seedOptionFromSibling(field, value, initialValues)
        return (
            <DynamicSelectField
                field={field}
                value={value}
                onChange={onChange}
                seedOption={seedOption}
                autoSelectSole={!isExistingRecord(initialValues)}
                fitmentSubjectId={resolveFitmentSubjectId(getOptionFitment(field), values)}
            />
        )
    }
    // Multi-value FK/jsonb-array field (field.multiple:true) — a record that
    // legitimately relates to several rows at once (e.g. a price list that
    // applies to more than one customer segment).
    if (widget === 'dynamic_multi_select') {
        return <DynamicMultiSelectField field={field} value={value} onChange={onChange} />
    }
    // File upload → themed picker that POSTs to the host upload endpoint and
    // stores the returned file url/path as the field value.
    if (widget === 'upload') {
        return (
            <UploadField
                field={field}
                value={value}
                onChange={onChange}
                onFileMeta={onFieldMeta ? (meta) => onFieldMeta(field.key, meta) : undefined}
            />
        )
    }
    // Icon picker → lucide glyph search grid, with an "Imagen" mode that
    // delegates to the same UploadField as `upload`. Stores a plain string:
    // lucide name or uploaded url/path.
    if (widget === 'icon') {
        return <IconPickerField field={field} value={value} onChange={onChange} />
    }
    // Ref-driven select: hook into useOptionsResolver so the canonical
    // /api/options/<ref>?field=id endpoint feeds the dropdown. This is
    // the path the kernel auto-derives for FK columns; legacy callers
    // shipping inline `options` keep working in the branch below.
    if (widget === 'select' && field.ref) {
        return <RefSelect field={field} value={value} onChange={onChange} values={values} initialValues={initialValues} />
    }
    switch (widget) {
        case 'textarea':
            return <Textarea id={field.key} value={value || ''} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)} placeholder={field.placeholder} />
        case 'richtext':
            // Until a real rich-text primitive lands in metacore-ui this maps
            // to a tagged Textarea. The data attribute lets app-level theming
            // / future MDX editor pick it up without breaking the contract.
            return <Textarea id={field.key} data-widget="richtext" value={value || ''} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)} placeholder={field.placeholder} />
        case 'color':
            return (
                <ColorPickerField
                    aria-label={field.label || field.key}
                    value={typeof value === 'string' ? value : ''}
                    onChange={onChange}
                />
            )
        case 'select': {
            const opts = effectiveOptions ?? field.options
            // Long static list (or `searchable: true`): combobox with a search box
            // instead of a flat dropdown the user has to scroll.
            if (isSearchableSelect(field, opts?.length ?? 0)) {
                return (
                    <SearchableSelectField
                        id={field.key}
                        ariaLabel={field.label || field.key}
                        options={opts ?? []}
                        value={value}
                        onChange={onChange}
                        placeholder={field.placeholder || undefined}
                        required={!!field.required}
                    />
                )
            }
            return (
                <Select value={value || ''} onValueChange={guardEmptySelect(value, onChange, (opts ?? []).map((o) => o.value))}>
                    <SelectTrigger className="w-full"><SelectValue placeholder={field.placeholder || 'Seleccionar...'} /></SelectTrigger>
                    <SelectContent>
                        {opts?.map((opt) => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}
                    </SelectContent>
                </Select>
            )
        }
        case 'switch':
            if (usesTriState(field, initialValues?.[field.key])) {
                return <TriStateBooleanField id={field.key} value={value} onChange={onChange} label={field.label} labelledBy={labelId} />
            }
            return <Switch id={field.key} checked={!!value} onCheckedChange={onChange} />
        case 'number':
            return <Input id={field.key} type="number" value={value ?? ''} onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const n = e.target.valueAsNumber
                onChange(e.target.value === '' || !Number.isFinite(n) ? '' : n)
            }} placeholder={field.placeholder} />
        case 'date':
            return <DynamicDateField field={field} value={value} onChange={onChange} />
        default:
            return (
                <ScannableInput
                    field={field}
                    value={value}
                    onChange={onChange}
                    type={field.type === 'email' ? 'email' : field.type === 'url' ? 'url' : 'text'}
                />
            )
    }
}

/**
 * Input de texto/número con opción de ESCANEO por cámara para "llenar rápido".
 * Cuando el campo declara `scan` (alias `scannable`) y el navegador soporta
 * `BarcodeDetector`, agrega un botón de cámara: el código escaneado se escribe
 * en el input y el escáner SE QUEDA ABIERTO (continuo) por si quieres corregir o
 * escanear otro — lo cerrás con la X. Sin el flag o sin soporte, es un Input
 * normal (retrocompat total).
 */
function ScannableInput({
    field,
    value,
    onChange,
    type,
}: FieldRendererProps & { type: string }) {
    const [scanOpen, setScanOpen] = useState(false)
    // El botón aparece SIEMPRE que el campo declara `scan`, igual que el POS
    // (que gatea por su handler, no por soporte). No lo escondemos por
    // `isCameraScanSupported()`: en un navegador sin `BarcodeDetector` el botón
    // seguía sin verse en escritorio aunque el campo lo pidiera, y el usuario no
    // entendía por qué el POS sí lo mostraba y el form no. El BarcodeScanner ya
    // degrada con un mensaje ("usa un lector físico / escribe a mano") cuando no
    // hay soporte, así que mostrar el botón es seguro y consistente.
    const scanEnabled = !!(field.scan ?? field.scannable)
    const input = (
        <Input
            id={field.key}
            type={type}
            value={value ?? ''}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                if (type !== 'number') {
                    onChange(e.target.value)
                    return
                }
                const n = e.target.valueAsNumber
                onChange(e.target.value === '' || !Number.isFinite(n) ? '' : n)
            }}
            placeholder={field.placeholder}
        />
    )
    if (!scanEnabled) return input
    return (
        <div className="flex w-full min-w-0 items-center gap-1.5">
            <div className="min-w-0 flex-1">{input}</div>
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
                onDetected={(code) => onChange(code)}
                // Un campo = un código: cerrar al detectar. El POS usa continuous
                // (default) porque suma varios productos seguidos.
                continuous={false}
                position="fixed"
                title={`Escanear ${field.label ?? ''}`.trim()}
            />
        </div>
    )
}

/**
 * Radix Select puede emitir `onValueChange('')` sin interacción del usuario (su
 * <select> nativo oculto colapsa a '' si recibe el valor antes que sus
 * <option>s, p.ej. dentro de un <form> en el primer render). Ese '' pisaría el
 * valor real del registro y viajaría en el PATCH. Se ignora cuando ya hay un
 * valor y '' no es una opción válida — el usuario nunca puede elegir '' así.
 */
export function guardEmptySelect(
    current: unknown,
    onChange: (v: any) => void,
    optionValues: readonly unknown[],
): (v: string) => void {
    return (v: string) => {
        const hasValue = current !== undefined && current !== null && current !== ''
        if (v === '' && hasValue && !optionValues.some((o) => String(o) === '')) return
        onChange(v)
    }
}

/** A form that edits a saved record (has an id): its empty fields are the record's own state, not defaults to fill. */
function isExistingRecord(initialValues?: Record<string, any>): boolean {
    const id = initialValues?.id
    return id !== undefined && id !== null && id !== ''
}

function RefSelect({ field, value, onChange, values, initialValues }: FieldRendererProps) {
    const { options, meta, loading } = useOptionsResolver({
        modelKey: '',          // unused — `ref` drives the URL
        fieldKey: 'id',
        ref: field.ref,
        optionFilter: getOptionFilter(field),
        keepValue: value,
        fitment: getOptionFitment(field),
        fitmentSubjectId: resolveFitmentSubjectId(getOptionFitment(field), values),
    })
    // Required + empty + exactly one option (already narrowed to the active branch): preselect it.
    const { markTouched } = useSoleOptionPreselect({
        enabled: (field as { autoSelectSole?: boolean }).autoSelectSole !== false && !isExistingRecord(initialValues),
        required: !!field.required,
        value,
        options,
        meta,
        loading,
        searching: false,
        onChange,
        branch: useActiveBranchSignature(),
    })
    return (
        <Select
            value={value || ''}
            onValueChange={(v: string) => {
                markTouched()
                guardEmptySelect(value, onChange, options.map((o: ResolvedOption) => String(o.id)))(v)
            }}
            disabled={loading}
        >
            <SelectTrigger className="w-full">
                <SelectValue placeholder={loading ? 'Cargando…' : (field.placeholder || 'Seleccionar...')} />
            </SelectTrigger>
            <SelectContent>
                {options.map((opt: ResolvedOption) => (
                    <SelectItem key={String(opt.id)} value={String(opt.id)}>{opt.label}</SelectItem>
                ))}
            </SelectContent>
        </Select>
    )
}

