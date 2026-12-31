// DynamicRecordDialog — renders a create/edit/view modal for a model based
// on metadata fetched from `/metadata/modal/:model`. This is the single,
// SDK-owned source of truth for declarative record rendering (the ops fork was
// consolidated back into here): tz-aware dates, FK image/label leads in both
// view and edit, resolved relation/user-object labels (never raw JSON), nil-UUID
// elision, pro option color/icon badges, and one_to_many child panels.
//
// Host-owned infra that was referenced by alias (axios client, branch store)
// flows through <ApiProvider> from runtime-react. Host-specific runtime values —
// the image-url resolver and the org IANA timezone — are passed as props so the
// SDK stays transport- and host-agnostic.
import { emitRecordMutation } from '../record-mutation-events'
import { modelVerbTitle, resolveModelNoun } from '../model-labels'
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { ModelSchema } from './types'

/** Model key of the open create/edit dialog — used to hide "+" on self-FK pickers
 *  (e.g. Customer.parent_id) so they don't nest another "Crear Cliente" modal. */
const RecordDialogModelContext = createContext<string | undefined>(undefined)
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    Button,
    Input,
    Textarea,
    Label,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Switch,
    Checkbox,
    Skeleton,
    Badge,
    Popover,
    PopoverContent,
    PopoverTrigger,
    Calendar,
} from '@asteby/metacore-ui/primitives'
import { cn } from '@asteby/metacore-ui/lib'
import { toast } from 'sonner'
import { format, parseISO } from 'date-fns'
import { parseCalendarDate } from '../calendar-date'
import { es } from 'date-fns/locale'
import { ExternalLink, Loader2, CalendarIcon, Upload, X as XIcon, ScanLine } from 'lucide-react'
import { BarcodeScanner } from '../barcode-scanner'
import { useApi } from '../api-context'
import { modelCapability, useCan } from '../permissions-context'
import { useBranchCreateGate } from '../branch-create-gate'
import { toastServerError, extractFieldErrors, localizeFieldIssue, localizeFieldErrorMap } from '../server-error'
import { DynamicSelectField, OptionLead, OptionThumb } from '../dynamic-select-field'
import { RecordPicker } from '../record-picker'
import { SearchableSelectField } from '../searchable-select-field'
import { isSearchableSelect } from '../searchable-select'
import { DynamicMultiSelectField } from '../dynamic-multi-select-field'
import { UploadField, validateUploadFile } from '../upload-field'
import { DynamicRelations } from '../dynamic-relations'
import { buildRelationFilterParams, buildRelationFilters, isEmbedded } from '../dynamic-relation-helpers'
import { getNestedValue, styleCfg } from '../dynamic-columns-helpers'
import { formatMoney, rowCurrency } from '../money'
import { AuditInfo, readAuditMeta } from '../audit-info'
import type { AuditMeta } from '../types'
import { useOptionsResolver, type ResolvedOption } from '../use-options-resolver'
import { getFieldRef, getVisibleWhen, getUploadConfig, ATTRIBUTE_CLASSES_KEY } from '../dynamic-form-schema'
import { useAttributeClasses, type AttributeClass } from '../attribute-classes'
import type { VisibleWhen } from '../types'
import { getFieldSection, groupFieldsBySection, pickMoreFieldKeys, splitMoreFields, type FieldGroup, type FormLayout } from '../form-layout'
import {
    FieldSection,
    MoreDataLine,
    MoreFieldsToggle,
    RelationFold,
    ShowMoreFieldsButton,
    WizardProgress,
    focusFirstMarkedField,
} from '../form-layout-ui'
import { hasViewProfile, sortByViewOrder, viewLevel, type ViewLevel, type ViewMarks } from '../view-levels'
import { fitsFlatForm, groupMainFields, groupViewSteps, splitByViewLevel, type ViewStep } from '../view-form'
import {
    equalsDeclaredDefault,
    fieldViewLevel,
    fieldHoldsData,
    getCreateDefault,
    holdsViewData,
    isEmptyViewValue,
    isFormFieldVisible,
    isOrgUnmet,
    passesOrgGate,
    passesSectionGate,
    readFieldValue,
    withKeys,
    type FieldViewScope,
    type FieldVisibilityScope,
} from '../form-field-visibility'
import { AssistInterview } from '../assist-interview'
import { RecordPrefillBar } from '../record-prefill-bar'
import { FieldCell } from '../field-grid'
import { isNullableBooleanField, omitUntouchedNullBooleans, usesTriState } from '../nullable-boolean'
import { isUnreadableColumn, omitUnreadableUntouched } from '../unreadable-fields'
import { NullBooleanMark, TriStateBooleanField } from '../tri-state-boolean'
import { isNilUuid, normalizeNilUuid } from '../nil-uuid'
import { normalizeRefFieldsForSubmit, withInlineChildren } from './normalize-submit'
import { relationMin, splitChildErrors } from './inline-relations'
import { useInlineRelations } from './use-inline-relations'
import { getRelationWidget, listRelationWidgets, relationWidgetSupportsView, useRelationWidgetRegistryVersion } from '../relation-widget-registry'
import { loadRelationRows, rowsFingerprint } from './relation-rows-loader'
import { useActiveMarket } from '../use-active-market'
import { useAdminMarketSelection } from '../admin-market-context'

// La tabla de filas hijas solo se usa al CREAR un registro cuyo modelo declara `create_inline`: se carga bajo demanda para no
// engordar el grafo inicial del panel (el shell de Ops tiene un techo de no-regresión).
const InlineRelationRows = lazy(() => import('./inline-relation-rows').then(m => ({ default: m.InlineRelationRows })))
import { validateDraftRows, type DraftRow } from '../draft-rows'
import { clearFieldErrorTree, lineItemErrorsFor } from '../field-validation-ui'
import { validateValues, bagHasErrors, exemptUnchangedRuleIssues } from '../validator'
import { DynamicIcon, Icon, isLucideIconName } from '../dynamic-icon'
import { IconPickerField } from '../icon-picker-field'
import { humanizeToken, localizeFieldLabel } from '../dynamic-columns-helpers'
import { formatDateCell } from '../dynamic-columns'
import {
    ImageStack,
    OptionBadge,
    statusColorFor,
    useIsDarkTheme,
    type DisplayOption,
} from '../display-value'
import { MediaValue, RichText } from '../rich-url'
import { generateBadgeStyles } from '@asteby/metacore-ui/lib'
import { CollectionCell, type ItemField } from '../collection-cell'
import type { ActionFieldDef, RelationMeta } from '../types'
import { ImageUrlContext, identityImageUrl, type GetImageUrl } from '../image-url-context'
import { getFieldWidget, useFieldWidgetRegistryVersion } from '../field-widget-registry'
import { HostWidgetBoundary } from '../host-widget-boundary'
// Loom: solo el núcleo ligero; la UI de los seams y el diff se cargan perezosos (loom/lazy).
import { ProposalReview, Seam } from '../loom/lazy'
import { useProposalQueue } from '../loom/queue'
import { RECORD_FORM_SECTION, recordDialogHeaderContract } from '../loom/seams'
import { effectiveApply } from '../loom/apply'
import { unwrapListResponse } from '@asteby/metacore-lib/envelope'
import { TimeZoneContext, CurrencyContext, useNumberLocale, useSystemActor } from '../org-runtime-context'
import { AuthorshipCell, hasSpecialAuthorship, readProvenance } from '../provenance'

// Re-export the resolver type so `index.ts`'s
// `export type { … GetImageUrl } from './dialogs/dynamic-record'` keeps working.
export type { GetImageUrl }

export interface FieldOption {
    value: string
    label: string
    /**
     * Pro option metadata the backend serves for enum/option fields (e.g.
     * `product_type`) so the view renders a colored/iconed badge instead of the
     * raw value ("storable" → "Almacenable"). All optional and driven entirely
     * by the served metadata — plain options stay plain.
     */
    color?: string
    icon?: string
    image?: string
    /** Secondary text; also matched by the searchable select search box. */
    description?: string
}

export interface FieldDef extends ViewMarks {
    key: string
    label: string
    type: 'text' | 'textarea' | 'select' | 'search' | 'number' | 'date' | 'email' | 'url' | 'boolean' | 'image'
        | 'password' | 'phone' | 'tel' | 'checkbox' | 'time' | 'hidden' | 'multiselect' | 'file' | string
    required?: boolean
    /** Validation rules served with the modal field, including date bounds. */
    validation?: ActionFieldDef["validation"]
    /**
     * Contrato de nulabilidad del kernel (`nullable = !required`). En un
     * booleano decide el control de tres estados (Sí / No / Sin definir).
     */
    nullable?: boolean
    options?: FieldOption[]
    /**
     * Searchable select: `true` always renders the combobox with a search box,
     * `false` always the flat select, unset = combobox when the field has more
     * than SEARCHABLE_SELECT_THRESHOLD (8) options. Served by the kernel as
     * `searchable`. `searchThreshold` overrides the 8.
     */
    searchable?: boolean
    searchThreshold?: number
    defaultValue?: any
    placeholder?: string
    readonly?: boolean
    hidden?: boolean
    searchEndpoint?: string
    filterBy?: string
    /**
     * FK target model the kernel auto-derives for a belongs_to column (>=
     * v0.46.x serves it on modal fields, not just action fields). When present
     * the native form renders an async searchable picker (`DynamicSelectField`)
     * against `/api/options/<ref>?field=id` — with option thumbnails when the
     * remote rows carry an `image` — instead of a raw FK text input. View mode
     * shows the resolved thumbnail + label. Tolerates the snake_case
     * `source`/`relation` aliases the manifest may serve.
     */
    ref?: string
    source?: string
    relation?: string
    /**
     * Explicit renderer hint. Wins over the `type` switch: `dynamic_select`
     * forces the searchable picker, `upload` forces the file dropzone. Lets the
     * kernel opt a plain text/uuid column into a rich widget without changing
     * its SQL type. Unknown values fall through to the `type`-based default.
     */
    widget?: string
    /**
     * Declarative display hint the backend stamps on the column/modal field
     * (mirrors the table column's `cellStyle`). `'currency'` makes the view
     * renderer format the numeric value in the org currency. Optional —
     * absent, a money-key heuristic still detects obvious money fields.
     */
    cellStyle?: string
    /**
     * Per-field style overrides served alongside `cellStyle` (e.g.
     * `{ currency: 'MXN' }`). When it carries an explicit `currency` it wins
     * over the org fallback.
     */
    styleConfig?: Record<string, any>
    /**
     * Declared schema for a jsonb line-items field (kernel v3 `item_fields`).
     * The backend serves this on modal/detail fields the same way it does on
     * table columns. When present the read-only detail view renders the
     * `CollectionCell` mini-table with these (already-localized) headers in
     * order and resolves `ref` columns to the backend-injected sibling label.
     * Tolerates the snake_case `item_fields` the kernel serves.
     */
    itemFields?: ItemField[]
    /** snake_case alias served by the kernel for `itemFields`. */
    item_fields?: ItemField[]
    /**
     * Conditional visibility: render — and required-check — this field only
     * while a sibling field's current value matches the predicate. Mirrors the
     * kernel v3 `visible_when` (projected onto the served modal FieldDef).
     * Tolerates the camelCase alias. Absent = always visible; a hidden field is
     * dropped from the required-gate so it never blocks submit. Evaluated by
     * `evaluateVisibleWhen` against the live form values.
     */
    visible_when?: VisibleWhen
    /** camelCase alias for `visible_when`. */
    visibleWhen?: VisibleWhen
    /**
     * The host marks a field that does not apply to this organization. It hides
     * unless it already holds data; see `form-field-visibility.ts`.
     */
    org_unmet?: boolean
    /** camelCase alias for `org_unmet`. */
    orgUnmet?: boolean
    /** Manifest default used ONLY to seed a new record, never to fill a stored empty value. */
    create_default?: string | boolean
    /** camelCase alias for `create_default`. */
    createDefault?: string | boolean
    /**
     * View mode only: keep the field on screen even when the record has no
     * value for it. By default the read-only detail hides empty fields so the
     * modal shows what matters instead of a wall of "—". Tolerates snake_case.
     */
    showWhenEmpty?: boolean
    /** snake_case alias for `showWhenEmpty`. */
    show_when_empty?: boolean
    /**
     * Form-layout membership: the key of the `form_layout` section this field
     * belongs to (kernel PR #230). Absent → the default group. See
     * `groupFieldsBySection`.
     */
    section?: string
    /** `icon` widget: only lucide names (no "Imagen" tab). */
    iconOnly?: boolean
    /** snake_case alias for `iconOnly`. */
    icon_only?: boolean
    /**
     * `file` / `image` upload: maximum size in bytes. A larger file is rejected
     * client-side (error toast + inline message) and never POSTed to `/upload`.
     * Absent → no limit (retrocompat).
     */
    maxSize?: number
    /**
     * `file` / `image` upload: accept list (`"image/*"`, `"image/png,.webp"`).
     * Forwarded to the file input and also enforced on pick and drag-and-drop.
     * Absent → `image/*` for `image`, anything for `file` (retrocompat).
     */
    accept?: string
    /**
     * Pre-fills this field from a sibling while the user has not edited it by
     * hand: `{ field: 'name', transform: 'slug' }` keeps `slug` in sync with
     * `name`. Once the user types in this field it is no longer derived.
     */
    deriveFrom?: { field: string; transform: 'slug' }
    /** snake_case alias for `deriveFrom`. */
    derive_from?: { field: string; transform: 'slug' }
}

/**
 * Lowercase, accent-free, hyphenated slug ("Asociaciones Médicas" →
 * "asociaciones-medicas"). Pure — used by `FieldDef.deriveFrom`.
 */
export function slugify(input: unknown): string {
    return String(input ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

const getDeriveFrom = (f: FieldDef) => f.deriveFrom ?? f.derive_from

/**
 * `editPayload: 'declared'` — keeps only the keys of the fields declared in the
 * modal metadata. A declared field with no value is sent as '' (so a value can
 * be cleared); one hidden by `visible_when` (already stripped) stays out, and so
 * does any key in `omit` (hidden by its section or by the organization).
 */
export function pickDeclaredFieldValues(
    values: Record<string, any>,
    fields: FieldDef[] | undefined,
    omit?: ReadonlySet<string>,
): Record<string, any> {
    const out: Record<string, any> = {}
    for (const f of fields ?? []) {
        if (f.key in values) {
            // Un booleano opcional en null viaja null («Sin definir»): '' lo
            // descartaría el kernel y no podría volver a NULL.
            out[f.key] = values[f.key] === null && isNullableBooleanField(f) ? null : values[f.key] ?? ''
        } else if (!omit?.has(f.key) && !getVisibleWhen(f) && !f.hidden && f.type !== 'hidden' && !f.readonly) {
            out[f.key] = ''
        }
    }
    return out
}

// Permissive shape: the wire payload may omit some fields (e.g. `title` is
// optional on legacy backends). Keep field types loose so a host-supplied
// `ModelSchema` (see ./types.ts) is structurally assignable here.
interface ModalMetadata {
    /** Resolved by the host for this organization; see view-levels.ts. */
    view_profile?: unknown
    translation_fields?: string[]
    locales?: string[]
    primary_locale?: string
    /** Column holding each record's ISO currency (served by the kernel); lets the relation panels inherit the parent's currency. */
    currency_field?: string
    title?: string
    /**
     * i18n key for the model name (e.g. "accounting.model.account"). The backend
     * can't always localize it (the addon bundle is only registered at install
     * time), so it ships the key and we translate here — the frontend loads each
     * addon's i18n live from the hub, so it resolves without a reinstall.
     */
    titleKey?: string
    createTitle?: string
    editTitle?: string
    /** Backend-localized singular noun ("cliente"): feeds "Crear/Editar/Eliminar {noun}". Host i18n `models.<model>.singular` wins. */
    singular_label?: string
    singularLabel?: string
    /**
     * Optional per-model dialog texts. When present they replace the generic
     * description / submit label of the mode; absent → the built-in texts.
     * snake_case aliases accepted (wire format).
     */
    createDescription?: string
    editDescription?: string
    viewDescription?: string
    createSubmitLabel?: string
    editSubmitLabel?: string
    create_description?: string
    edit_description?: string
    view_description?: string
    create_submit_label?: string
    edit_submit_label?: string
    fields?: FieldDef[]
    /**
     * Shape of the PUT payload in `mode='edit'`. `'all'` (default) sends every
     * form value as before; `'declared'` sends only the keys of the fields
     * declared in this metadata (a declared empty field goes as ''). Create is
     * unaffected. Tolerates the snake_case alias `edit_payload`.
     */
    editPayload?: 'all' | 'declared'
    edit_payload?: 'all' | 'declared'
    /**
     * Declarative form layout (kernel PR #230): groups the fields into named
     * sections rendered stacked (`mode:"sections"`) or as a wizard
     * (`mode:"steps"`). Absent → the legacy flat two-column grid. Tolerates the
     * camelCase alias an app might author.
     */
    form_layout?: FormLayout
    /** camelCase alias for `form_layout`. */
    formLayout?: FormLayout
    /**
     * Attribute classes of the model's extensions enabled for the org
     * (CONTRACT-item-master §3.2); fields with `visible_when.class` show when
     * the record's category carries the class.
     */
    attribute_classes?: AttributeClass[]
    /** Field whose referenced record carries the classes (default category_id). */
    attribute_class_field?: string
    /**
     * Backend-localized CRUD success messages (modal metadata). Preferred over
     * the raw response message which is not localized.
     */
    messages?: { created?: string; updated?: string; deleted?: string }
}

type TFn = (key: string, opts?: Record<string, unknown>) => string

// Metadata is JSON-shaped; parents often recreate an equivalent schema or
// ensureFields array on render. Keep it stable so that does not reseed drafts.
function equalMetadata(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
    if (Array.isArray(a) || Array.isArray(b)) {
        return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => equalMetadata(v, b[i]))
    }
    if (Object.getPrototypeOf(a) !== Object.prototype || Object.getPrototypeOf(b) !== Object.prototype) return false
    const left = Object.keys(a)
    const right = Object.keys(b)
    return left.length === right.length && left.every(key => Object.prototype.hasOwnProperty.call(b, key) && equalMetadata((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
}

function useStableMetadata<T>(value: T): T {
    const ref = useRef(value)
    if (!equalMetadata(ref.current, value)) ref.current = value
    return ref.current
}

type TranslationConfig = { fields: string[]; locales: string[]; primary: string }

function getTranslationConfig(meta: ModalMetadata | null | undefined): TranslationConfig | undefined {
    const fields = meta?.translation_fields
    const locales = meta?.locales
    const primary = meta?.primary_locale
    if (!Array.isArray(fields) || !fields.length || !fields.every(f => typeof f === 'string' && f.length > 0) ||
        !Array.isArray(locales) || locales.length < 2 || !locales.every(l => typeof l === 'string' && l.length > 0) ||
        new Set(locales).size !== locales.length || locales[0] !== primary) return undefined
    return { fields: [...new Set(fields)], locales, primary }
}

// Prefer an exact locale, then a language match. OPS sends language-only
// codes even when the panel uses a regional locale such as es-MX.
function initialTranslationLocale(locales: string[], primary: string, panelLocale?: string): string {
    const normalize = (locale: string) => locale.trim().replace(/_/g, '-').toLowerCase()
    const panel = normalize(panelLocale ?? '')
    if (!panel) return primary
    const exact = locales.find(locale => normalize(locale) === panel)
    if (exact) return exact
    const language = panel.split('-')[0]
    const matches = locales.filter(locale => normalize(locale).split('-')[0] === language)
    return matches.includes(primary) ? primary : (matches[0] ?? primary)
}

// Undefined is unknown, while null is an explicitly read empty JSONB column.
function readTranslations(raw: unknown): Record<string, Record<string, string>> | undefined {
    if (raw === undefined) return undefined
    if (raw === null) return {}
    if (typeof raw === 'string') {
        try { raw = JSON.parse(raw) } catch { return undefined }
        if (raw === null) return {}
    }
    if (typeof raw !== 'object' || Array.isArray(raw)) return undefined
    const result: Record<string, Record<string, string>> = {}
    for (const [locale, fields] of Object.entries(raw as Record<string, unknown>)) {
        if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return undefined
        result[locale] = {}
        for (const [field, value] of Object.entries(fields)) {
            if (typeof value !== 'string') return undefined
            result[locale][field] = value
        }
    }
    return result
}

function buildTranslationPatches(config: TranslationConfig, drafts: Record<string, Record<string, any>>, baseline: Record<string, Record<string, string>>, visible: Set<string>) {
    const patches: Array<{ locale: string; field: string; expected: string | null; value: string | null }> = []
    for (const locale of config.locales.slice(1)) {
        for (const field of config.fields) {
            if (!visible.has(field)) continue
            const expected = baseline[locale]?.[field] ?? null
            const draft = drafts[locale]?.[field]
            if (typeof draft !== 'string') continue
            const value = draft === '' ? null : draft
            // An unchanged empty stored string remains untouched.
            if (draft === (expected ?? '')) continue
            patches.push({ locale, field, expected, value })
        }
    }
    return patches
}

// Prefer the translated titleKey, falling back to the backend-provided title.
function localizedModelName(meta: ModalMetadata, t: TFn, model = ''): string {
    return resolveModelNoun(t, {
        model,
        singularLabel: meta.singular_label ?? meta.singularLabel,
        titleKey: meta.titleKey,
        title: meta.title,
    })
}

export interface DynamicRecordDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    /**
     * Set by the host's inline-create bridge on the sibling "Crear" dialog:
     * marks this dialog as the nested-create SELF so the ui Dialog stamps
     * data-nested-inline-create (surgical focus release) and the body guard
     * lets it close while the depth lock is held.
     */
    nestedInlineCreateSelf?: boolean
    /**
     * Fields merged into the modal schema after load (by key). Existing keys are
     * shallow-merged; missing keys are prepended. Hosts use this to inject
     * required scope fields (e.g. branch_id) omitted from compiled DefineModal.
     */
    ensureFields?: FieldDef[]
    mode: 'view' | 'edit' | 'create'
    model: string
    recordId?: string | null
    endpoint?: string
    /** Fired after a successful save; receives the persisted record (when the
     * backend returns it) so callers — e.g. the inline-create bridge behind a
     * dynamic_select "+" — can auto-select the new row. */
    onSaved?: (record?: any) => void
    /**
     * Optional override invoked instead of the default `POST` when the dialog
     * is in `create` mode. Hosts may use this to route writes through custom
     * mutations (optimistic updates, audit hooks, etc.). The dialog still
     * closes and fires `onSaved` on success.
     */
    onCreate?: (data: Record<string, any>) => Promise<{ id?: string | number } | void>
    /**
     * Optional override invoked instead of the default `PUT` when the dialog
     * is in `edit` mode. Receives the record id and the form payload.
     */
    onUpdate?: (recordId: string, data: Record<string, any>) => Promise<{ id?: string | number } | void>
    /**
     * Optional default values seeded into the form on `create`. Ignored when
     * `mode` is `'edit'` or `'view'` (those fetch from the record endpoint).
     */
    defaults?: Record<string, any>
    /**
     * Field keys that render locked (visible, disabled, seeded from
     * `defaults`) on create instead of editable. Ignored outside create mode.
     * See `CreateRecordDialogProps.lockedFields` for the rationale.
     */
    lockedFields?: string[]
    /**
     * Optional pre-fetched metadata. When provided the dialog skips the
     * `/metadata/modal/:model` request and uses this shape directly.
     */
    schema?: ModelSchema
    /**
     * Optional handler shown as a "Delete" action in `view` mode. The dialog
     * awaits the promise and closes on success. Omit to hide the action.
     */
    onDelete?: () => Promise<void>
    /**
     * Optional handler shown as an "Edit" action in `view` mode. Omit to hide
     * the action.
     */
    onEdit?: () => void
    /**
     * Deliberate escape hatch: open the full `/m/:model/:id` detail page (with
     * cross-module related records) for records too heavy for the modal.
     * Rendered as a footer link in view mode when provided.
     */
    onOpenFullPage?: () => void
    /**
     * The row object the table already loaded. When provided, the dialog renders
     * instantly from it (no spinner) and reuses the table's pro siblings — the
     * resolved relation (`row.category = {value,label}`), served option lists and
     * image urls. A background fetch only fills in fields the list row omitted.
     */
    initialRecord?: Record<string, any> | null
    /**
     * Host resolver turning a (possibly relative) storage path into a fetchable
     * URL for images/avatars/thumbnails. Defaults to identity. Pass the host's
     * `getImageUrl` so addon-served relative paths render.
     */
    getImageUrl?: GetImageUrl
    /**
     * Org IANA timezone (e.g. `America/Mexico_City`). Threaded into the tz-aware
     * `formatDateCell` so datetime/timestamp instants render in the org zone
     * regardless of the viewer's browser timezone. Pure `date` values pin to UTC.
     */
    timeZone?: string
    /**
     * Org ISO-4217 currency code (e.g. `MXN`) used as the fallback for money
     * fields (`cellStyle:'currency'` or the money-key heuristic) that lack an
     * explicit per-field currency. Optional — defaults to 'USD'.
     */
    currency?: string
    /**
     * Fired after a child relation row (line item, etc.) is created/updated/
     * deleted from within the dialog. The dialog ALREADY refetches its own
     * parent record so server-recomputed rollups (sub_total, tax_amount, total)
     * appear in place — this callback additionally lets the host invalidate its
     * own list/detail query so the parent row's totals refresh underneath.
     */
    onChange?: () => void
    /**
     * Intenciones que piden los injertos del seam `record.dialog.header` (Loom, RFC 0005):
     * `record.select` `{ record }` y `record.edit` `{ id, patch }`. Devuelve true si la atendió.
     */
    onIntent?: (intent: string, payload: unknown) => boolean
    /**
     * Propuesta inicial (p. ej. la que trae una intención `record.edit`): se muestra como diff
     * revisable sobre el registro cargado. Sólo pasan campos editables del formulario.
     */
    initialProposal?: { patch: Record<string, unknown>; reason?: string; labels?: Record<string, string>; apply?: 'review' | 'auto' }
}

function resolvePath(obj: any, path: string): any {
    return path.split('.').reduce((acc, part) => acc?.[part], obj)
}

// objectLabel pulls a human label off a resolved relation/user object the
// backend serves: `{value,label}` (FK sibling), `{name,...}` (user object such
// as created_by), or `{title}`. Returns undefined for plain/empty objects.
export function objectLabel(value: any): string | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
    const label = value.label ?? value.name ?? value.title
    if (label != null && label !== '') return String(label)
    return undefined
}

// pickImage reads an image-ish path off a resolved object (FK sibling, user).
function pickImage(value: any): string | undefined {
    if (!value || typeof value !== 'object') return undefined
    const img = value.image ?? value.avatar ?? value.logo ?? value.thumbnail
    return typeof img === 'string' && img !== '' ? img : undefined
}

// relationSiblingValue reads the resolved relation the table served alongside an
// FK column. A field `category_id` (search/dynamic_select/ref) ships a sibling
// `record.category = {value,label,image?}` (or a bare string/{name}); returns
// the raw sibling (object or string) so the caller can extract label + image.
export function relationSiblingValue(field: FieldDef, record: any): any {
    if (!record) return undefined
    const candidates: string[] = []
    const ref = getFieldRef(field as ActionFieldDef)
    if (ref) candidates.push(ref)
    if (typeof field.key === 'string' && field.key.endsWith('_id')) candidates.push(field.key.slice(0, -3))
    for (const key of candidates) {
        const sib = record[key]
        if (sib === undefined || sib === null) continue
        if (typeof sib === 'string') {
            if (sib === '' || isNilUuid(sib)) continue
            return sib
        }
        if (typeof sib === 'object') return sib
    }
    return undefined
}

// fieldItemFields reads the declared jsonb line-items schema off a field,
// tolerating the snake_case `item_fields` alias the kernel serves.
export function fieldItemFields(field: FieldDef): ItemField[] | undefined {
    return field.itemFields ?? field.item_fields
}

// isLineItemsField — a jsonb line-items column (e.g. Transfer.items): it either
// declares an `item_fields` schema, or its value is a structured array/object.
// These are action-built documents; field-by-field editing of the array is out
// of scope, so the edit dialog renders them read-only (the inline table) rather
// than an input that would stringify to "[object Object]". Scalars and known
// editable widgets (media/upload, color, dates) are NOT line-items.
export function isLineItemsField(field: FieldDef, value: any): boolean {
    if (field.type === 'image' || field.widget === 'upload') return false
    // A `ref` field declared `multiple: true` (DynamicMultiSelectField) is a
    // plain array of target ids, not a structured line-items document — it
    // has its own editable picker and must not fall into the read-only
    // inline-table branch just because its current value is an array
    // (including the [] default on a freshly-created record).
    if ((field as ActionFieldDef).multiple) return false
    // `multiselect` stores a plain array of ids/values (editable picker), not a
    // structured line-items document.
    if (field.type === 'multiselect') return false
    if (fieldItemFields(field)?.length) return true
    if (Array.isArray(value)) return true
    return (
        value !== null &&
        typeof value === 'object' &&
        !(value instanceof Date)
    )
}

// fkSeedOption builds the pre-resolved option for a FK select's CURRENT value
// from the relation sibling the backend injected alongside the column
// (`source_warehouse_id` → `source_warehouse = {value,label,image?}`, the key
// without `_id`; same convention as the jsonb refs). Lets the edit picker show
// the related record's NAME instead of the raw uuid without waiting for a
// network lookup. Returns null when there is no usable sibling (the picker then
// falls back to its existing typeahead/lookup behaviour).
export function fkSeedOption(field: FieldDef, value: any, record: any): ResolvedOption | null {
    if (value === undefined || value === null || value === '') return null
    const sib = relationSiblingValue(field, record)
    const label = typeof sib === 'string' ? sib : objectLabel(sib)
    if (!label) return null
    const id = String(value)
    return {
        id,
        value: id,
        label,
        name: label,
        image: pickImage(sib) ?? null,
    }
}

// servedOption matches a field's served option list (enum/select with
// {value,label,color,icon,image}) against the current value.
function servedOption(field: FieldDef, value: any): FieldOption | undefined {
    if (!field.options?.length) return undefined
    return field.options.find(o => o.value === String(value ?? ''))
}

// createdBySibling reads the resolver object the backend serves for the
// auto-injected `created_by` avatar column: {name, avatar, email}.
function createdBySibling(value: any, record: any): { name?: string; avatar?: string; email?: string } | undefined {
    const obj = (value && typeof value === 'object' ? value : undefined) ?? record?.created_by
    if (obj && typeof obj === 'object' && (obj.name || obj.avatar || obj.email)) return obj
    return undefined
}

// isRelationField — a field that resolves to another row (so view renders a lead
// + label and edit renders the searchable picker).
function isRelationField(field: FieldDef): boolean {
    return (
        field.type === 'search' ||
        field.type === 'dynamic_select' ||
        field.widget === 'dynamic_select' ||
        !!getFieldRef(field as ActionFieldDef) ||
        !!field.searchEndpoint
    )
}

// looksLikeForeignKey — true only for real FKs. A bare `*_id` suffix is NOT
// enough: columns like `external_id`, `trace_id`, or `invoice_uid` are plain
// text identifiers from a PAC/provider, not belongs_to relations. Treating them
// as relations rendered an InitialsAvatar ("6" chip next to "6a8c…") and made
// fiscal detail modals look broken.
function looksLikeForeignKey(field: FieldDef): boolean {
    if (isRelationField(field)) return true
    if (typeof field.key !== 'string' || !field.key.endsWith('_id')) return false
    const t = String(field.type || '').toLowerCase()
    return (
        t === 'uuid' ||
        t === 'search' ||
        t === 'relation' ||
        t === 'dynamic_select' ||
        t === 'belongs_to'
    )
}

function formatDisplayValue(rawValue: any, field: FieldDef): string {
    // Unset nullable FK serialized as the nil UUID renders as empty, not zeros.
    const value = normalizeNilUuid(rawValue)
    if (value === null || value === undefined || value === '') return '—'
    const objLabel = objectLabel(value)
    if (objLabel !== undefined) return objLabel
    if (field.type === 'boolean' || field.type === 'checkbox' || typeof value === 'boolean') return value ? 'Sí' : 'No'
    if (isPasswordField(field)) return '••••••••'
    if (field.type === 'multiselect' && Array.isArray(value)) {
        return value.map(v => field.options?.find(o => o.value === String(v))?.label ?? String(v)).join(', ')
    }

    if (field.type === 'select' && field.options?.length) {
        const match = field.options.find(o => o.value === String(value))
        // Matched option label wins (localized); humanize the raw token only
        // when no declared option matches the value.
        return match?.label ?? humanizeToken(value)
    }

    // Structured value with no label — JSON beats "[object Object]".
    if (typeof value === 'object') return JSON.stringify(value)

    return String(value)
}

// modeTexts resolves the per-model description / submit label for a mode,
// falling back to the generic MODE_CONFIG strings when metadata omits them.
function modeTexts(
    meta: ModalMetadata | null | undefined,
    mode: 'create' | 'edit' | 'view',
    base: { description: string; submitLabel: string },
): { description: string; submitLabel: string } {
    const pick = (...v: Array<string | undefined>) => v.find((x) => typeof x === 'string' && x.trim() !== '')
    if (!meta) return base
    if (mode === 'create') {
        return {
            description: pick(meta.createDescription, meta.create_description) ?? base.description,
            submitLabel: pick(meta.createSubmitLabel, meta.create_submit_label) ?? base.submitLabel,
        }
    }
    if (mode === 'edit') {
        return {
            description: pick(meta.editDescription, meta.edit_description) ?? base.description,
            submitLabel: pick(meta.editSubmitLabel, meta.edit_submit_label) ?? base.submitLabel,
        }
    }
    return {
        description: pick(meta.viewDescription, meta.view_description) ?? base.description,
        submitLabel: base.submitLabel,
    }
}

const MODE_CONFIG = {
    create: {
        getTitle: (meta: ModalMetadata, t: TFn, model = '') => {
            const name = localizedModelName(meta, t, model)
            return name ? modelVerbTitle(t, 'create', name, `Crear ${name}`) : (meta.createTitle || meta.title || 'Nuevo registro')
        },
        description: 'Completa los campos para crear un nuevo registro.',
        submitLabel: 'Crear',
        submittingLabel: 'Creando...',
        cancelLabel: 'Cancelar',
    },
    edit: {
        getTitle: (meta: ModalMetadata, t: TFn, model = '') => {
            const name = localizedModelName(meta, t, model)
            return name ? modelVerbTitle(t, 'edit', name, `Editar ${name}`) : (meta.editTitle || meta.title || 'Editar registro')
        },
        description: 'Modifica los campos y guarda los cambios.',
        submitLabel: 'Guardar cambios',
        submittingLabel: 'Guardando...',
        cancelLabel: 'Cancelar',
    },
    view: {
        getTitle: (meta: ModalMetadata, t: TFn, model = '') => localizedModelName(meta, t, model) || meta.title || 'Ver registro',
        description: 'Información detallada del registro.',
        submitLabel: '',
        submittingLabel: '',
        cancelLabel: 'Cerrar',
    },
}

// Context threading host runtime values to nested field components (uploads,
// image leads, tz-aware dates) without prop-drilling through every renderer.
const ModelContext = createContext('')

const NO_KEYS: ReadonlySet<string> = new Set()
const NO_VIEW: FieldViewScope = { meta: null, surface: 'form' }

/** A widget an addon provides (federated `addon.Widget`, or registered by name). */
const isAddonWidget = (widget: string | undefined): boolean =>
    !!widget && (widget.includes('.') || !!getFieldWidget(widget))

// Money-key heuristic mirroring the backend's `inferDisplayCellStyle`: lets the
// dialog format obvious money fields as currency even when the backend hasn't
// stamped `cellStyle:'currency'` yet. Case-insensitive; matches a key that
// equals one of these, or ends with `_<m>`, or starts with `<m>_`.
const MONEY_KEY_HEURISTIC = ['price', 'amount', 'total', 'cost', 'subtotal', 'balance', 'paid']

// isMoneyField decides whether a field should render as currency. The explicit
// `cellStyle:'currency'` stamp always wins; otherwise a numeric value whose key
// matches the money heuristic qualifies (robustness fallback).
export function isMoneyField(field: FieldDef, value: any): boolean {
    if (field.cellStyle === 'currency') return true
    if (value === null || value === undefined || value === '') return false
    const num = typeof value === 'number' ? value : Number(value)
    if (isNaN(num)) return false
    const key = String(field.key || '').toLowerCase()
    if (!key) return false
    return MONEY_KEY_HEURISTIC.some(
        m => key === m || key.endsWith(`_${m}`) || key.startsWith(`${m}_`),
    )
}

// filterVisibleFields decides which declared fields render in the form for a
// given mode. `hidden` fields never render. A `readonly` (server/system-
// generated) field is EXCLUDED on create — the user can't set a value the
// server will overwrite — but stays visible on edit/view (rendered disabled).
//
// `formValues`, when provided, additionally applies each field's `visible_when`
// predicate against the live form values (conditional visibility): a field is
// dropped while the referenced sibling's value does not match. Driving both the
// render and the required-gate off this same list means a hidden field never
// blocks submit. Omitting `formValues` keeps the legacy (always-visible)
// behaviour for callers that only gate on mode. `scope` adds the section and
// organization rules (see form-field-visibility.ts, the one predicate).
export function filterVisibleFields(
    fields: FieldDef[] | undefined,
    mode: 'view' | 'edit' | 'create',
    formValues?: Record<string, any>,
    attributeClasses?: string[],
    scope?: FieldVisibilityScope,
): FieldDef[] {
    const values = withAttributeClasses(formValues, attributeClasses)
    return (fields ?? []).filter(f => isFormFieldVisible(f, mode, values, scope))
}

/** The form values plus the record's attribute classes, which `visible_when.class` reads. */
function withAttributeClasses<T extends Record<string, any> | undefined>(values: T, classes: string[] | undefined): T {
    return values && classes ? { ...values, [ATTRIBUTE_CLASSES_KEY]: classes } : values
}

export { isEmptyViewValue }

// hideEmptyViewFields drops, for the read-only detail only, the fields the
// record has no value for (industry-agnostic: a POS sale has no shipping
// guide, a service order has no SKU). Fields flagged `show_when_empty` and
// boolean/checkbox fields (tri-state NULL is meaningful) stay.
// With no loaded values at all it is a no-op so a cold modal never flashes
// empty while the record is still loading.
//
// With `layout`, a boolean still at its declared default is dropped too when its
// section starts collapsed or the organization does not use it: a fold full of
// "No" says nothing. Elsewhere booleans stay, as always.
export function hideEmptyViewFields(
    fields: FieldDef[],
    values: Record<string, any> | undefined,
    layout?: FormLayout | null,
): FieldDef[] {
    if (!values || Object.keys(values).length === 0) return fields
    const folded = new Set((layout?.sections ?? []).filter(s => s.collapsed === true).map(s => s.key))
    return fields.filter(f => {
        if ((f.showWhenEmpty ?? f.show_when_empty) === true) return true
        // Booleans stay: a NULL tri-state is a state ("Sin definir"), not a gap.
        if (f.type === 'boolean' || f.type === 'checkbox') {
            const quiet = layout !== undefined && (isOrgUnmet(f) || folded.has(getFieldSection(f) ?? ''))
            return !(quiet && equalsDeclaredDefault(f, values[f.key]))
        }
        return !isEmptyViewValue(values[f.key])
    })
}

// stripHiddenFieldValues drops from a flat form-values object the keys of any
// declared field currently hidden by its `visible_when` predicate, so the
// submit never POSTs a value the form isn't showing (e.g. a DiscountRule with
// rule_scope=category must not send the product_id / customer_id it hides).
// This mirrors dynamic-form.tsx, which builds its Zod schema only over the
// visible fields — hidden fields are dropped from BOTH the render/required-gate
// AND the submitted values. Keys with no matching declared field, or whose
// field carries no `visible_when`, always pass through (retrocompat).
// NOTE: a `type:'hidden'` field is never in the visible set, so with a
// `visible_when` it is ALWAYS stripped (even when the predicate is true);
// without `visible_when` it passes through with its default. Pinned by tests.
// With `scope`, a field hidden by its section or by the organization is stripped
// too: omitted (the server keeps the stored value or applies its default), never
// sent empty.
// TODO(deuda): hay dos resolvers de campos (EditField de este diálogo y
// resolveWidget de dynamic-form); converger en uno solo.
export function stripHiddenFieldValues(
    values: Record<string, any>,
    fields: FieldDef[] | undefined,
    mode: 'view' | 'edit' | 'create',
    attributeClasses?: string[],
    scope?: FieldVisibilityScope,
): Record<string, any> {
    const visibleKeys = new Set(filterVisibleFields(fields, mode, values, attributeClasses, scope).map(f => f.key))
    const gateValues = withAttributeClasses(values, attributeClasses)
    const out: Record<string, any> = {}
    for (const [key, value] of Object.entries(values)) {
        const field = (fields ?? []).find(f => f.key === key)
        if (field && !visibleKeys.has(key)) {
            if (getVisibleWhen(field)) continue
            if (scope && !(passesSectionGate(field, gateValues, scope.layout) && passesOrgGate(field, scope))) continue
        }
        out[key] = value
    }
    return out
}

/** `password` fields are write-only: never prefilled, never shown, and an empty value is not submitted. */
const isPasswordField = (f: FieldDef | undefined): boolean => f?.type === 'password'

// dropEmptyPasswords removes empty `password` fields from a submit payload:
// on edit an empty password means "keep the current one" (the record never
// carries it, so the input starts blank); on create an optional empty password
// must not send "" to the server either.
export function dropEmptyPasswords(
    values: Record<string, any>,
    fields: FieldDef[] | undefined,
): Record<string, any> {
    const out = { ...values }
    for (const f of fields ?? []) {
        if (isPasswordField(f) && (out[f.key] === '' || out[f.key] == null)) delete out[f.key]
    }
    return out
}

// requiredGateFields leaves out, on edit, the password fields left empty: an
// empty password on edit means "keep the current one" (it is not submitted), so
// a `required` password must not block saving. On create it stays required.
function requiredGateFields(
    fields: FieldDef[],
    mode: 'view' | 'edit' | 'create',
    values: Record<string, any>,
): FieldDef[] {
    if (mode !== 'edit') return fields
    return fields.filter(f => !(isPasswordField(f) && (values[f.key] === '' || values[f.key] == null)))
}

function applyEnsureFields(meta: ModalMetadata | null | undefined, ensureFields?: FieldDef[]): ModalMetadata | null {
    if (!meta) return meta ?? null
    if (!ensureFields?.length) return meta
    const fields = Array.isArray(meta.fields) ? [...meta.fields] : []
    for (const ensure of ensureFields) {
        const idx = fields.findIndex((f) => f?.key === ensure.key)
        if (idx >= 0) {
            fields[idx] = { ...fields[idx], ...ensure }
        } else {
            fields.unshift(ensure)
        }
    }
    return { ...meta, fields }
}

/**
 * Intenciones de Loom con manejo por defecto: si quien abrió el diálogo no atiende
 * `record.select` / `record.edit` (devuelve false o no pasa `onIntent`), el propio diálogo pasa al
 * registro existente: `record.select` abre su edición (o su ficha si el usuario no puede editar) y
 * `record.edit` abre su edición con el parche como propuesta revisable. El diálogo se remonta, así
 * que no arrastra estado (valores ni propuestas) del alta.
 */
export function DynamicRecordDialog(props: DynamicRecordDialogProps) {
    const can = useCan()
    const [target, setTarget] = useState<{
        seq: number
        recordId: string
        mode: 'edit' | 'view'
        proposal?: DynamicRecordDialogProps['initialProposal']
    } | null>(null)
    // Al cerrar se vuelve al diálogo original.
    useEffect(() => {
        if (!props.open) setTarget(null)
    }, [props.open])
    const hostIntent = props.onIntent
    const model = props.model
    const onIntent = useCallback(
        (intent: string, payload: unknown): boolean => {
            if (hostIntent?.(intent, payload)) return true
            const p = (payload ?? {}) as {
                record?: { id?: unknown }
                id?: unknown
                patch?: Record<string, unknown>
                reason?: string
                apply?: 'review' | 'auto'
            }
            if (intent === 'record.select' && p.record?.id != null) {
                const mode = can(modelCapability(model, 'update')) ? 'edit' : 'view'
                setTarget((t) => ({ seq: (t?.seq ?? 0) + 1, recordId: String(p.record!.id), mode }))
                return true
            }
            if (intent === 'record.edit' && p.id != null) {
                const proposal = p.patch ? { patch: p.patch, reason: p.reason, apply: p.apply } : undefined
                setTarget((t) => ({ seq: (t?.seq ?? 0) + 1, recordId: String(p.id), mode: 'edit', proposal }))
                return true
            }
            return false
        },
        [hostIntent, can, model],
    )
    if (!target) return <DynamicRecordDialogImpl {...props} onIntent={onIntent} />
    return (
        <DynamicRecordDialogImpl
            key={`target-${target.seq}`}
            {...props}
            mode={target.mode}
            recordId={target.recordId}
            initialRecord={undefined}
            defaults={undefined}
            lockedFields={undefined}
            initialProposal={target.proposal}
            onIntent={onIntent}
        />
    )
}

function DynamicRecordDialogImpl({
    open,
    onOpenChange,
    nestedInlineCreateSelf,
    ensureFields,
    mode,
    model,
    recordId,
    endpoint,
    onSaved,
    onCreate,
    onUpdate,
    defaults,
    lockedFields,
    schema,
    onDelete,
    onEdit,
    onOpenFullPage,
    initialRecord,
    getImageUrl = identityImageUrl,
    timeZone,
    currency,
    onChange,
    onIntent,
    initialProposal,
}: DynamicRecordDialogProps) {
    const api = useApi()
    const branchGate = useBranchCreateGate()
    const { t, i18n } = useTranslation()
    const stableSchema = useStableMetadata(schema)
    const stableEnsureFields = useStableMetadata(ensureFields)
    const [modalMeta, setModalMeta] = useState<ModalMetadata | null>(
        schema ? (schema as ModalMetadata) : null,
    )
    const [relations, setRelations] = useState<RelationMeta[]>([])
    // Metadata the relations were served with (its view profile marks them).
    const [relationsMeta, setRelationsMeta] = useState<unknown>(null)
    // Rows of each relation that is not main; null = could not be read.
    const [relationCounts, setRelationCounts] = useState<Record<string, number | null>>({})
    const [audit, setAudit] = useState<AuditMeta | undefined>(undefined)
    const [record, setRecord] = useState<any | null>(null)
    const [formValues, setFormValues] = useState<Record<string, any>>({})
    const [translationLocale, setTranslationLocale] = useState('')
    const [translationDrafts, setTranslationDrafts] = useState<Record<string, Record<string, any>>>({})
    const [translationsLoaded, setTranslationsLoaded] = useState(false)
    const translationBaseline = useRef<Record<string, Record<string, string>>>({})
    const translationConfig = getTranslationConfig(modalMeta)
    const switchTranslationLocale = (locale: string) => {
        if (!translationConfig || locale === translationLocale) return
        const current: Record<string, any> = {}
        for (const field of translationConfig.fields) current[field] = formValues[field]
        const drafts = { ...translationDrafts, [translationLocale]: current }
        setTranslationDrafts(drafts)
        setFormValues(prev => ({ ...prev, ...(drafts[locale] ?? {}) }))
        setTranslationLocale(locale)
        setFieldErrors({})
    }
    // Derived fields (`deriveFrom`) the user has typed in by hand: no longer derived.
    const manualDerived = useRef<Set<string>>(new Set())
    // Valores con los que se sembro el formulario de edicion: base para saber que
    // columnas no legibles (ausentes del registro) el usuario NO toco.
    const seededValues = useRef<Record<string, any>>({})
    // Classes of the record's category (plus those its saved data carries), for
    // `visible_when.class` fields.
    const attributeClasses = useAttributeClasses(api, modalMeta, formValues, record)
    // Per-field validation errors (localized strings), keyed by field.key. Shown
    // inline under each input; populated from a 422 `errors` map or the client
    // required-field check, cleared per-field on change and wholesale on reopen.
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    // Unique form id per dialog instance — nested create must not share
    // id={formId} or the child footer submits the parent.
    const formId = useId()
    const [loading, setLoading] = useState(false)
    const [formReady, setFormReady] = useState(false)
    const [saving, setSaving] = useState(false)
    const [deleting, setDeleting] = useState(false)
    // Wizard step cursor (form_layout mode:"steps" only).
    const [stepIndex, setStepIndex] = useState(0)

    // What decides whether a field the organization does not use still shows (see
    // form-field-visibility.ts): the record as loaded (or `defaults` on create),
    // the keys code wrote, and the "Mostrar N campos más" button.
    const [baseline, setBaseline] = useState<Record<string, any> | null>(null)
    const [revealed, setRevealed] = useState<ReadonlySet<string>>(NO_KEYS)
    const [showOrgUnmet, setShowOrgUnmet] = useState(false)
    const formLayout = modalMeta?.form_layout ?? modalMeta?.formLayout
    // View profile (view-levels.ts): «Más campos» open, `off` fields and
    // relations brought back on this record, and what the user typed in.
    const profiled = hasViewProfile(modalMeta)
    const [moreOpen, setMoreOpen] = useState(false)
    const [shownOff, setShownOff] = useState<ReadonlySet<string>>(NO_KEYS)
    const typedIn = useRef<Set<string>>(new Set())
    const view: FieldViewScope | undefined = profiled
        ? {
              meta: modalMeta,
              surface: mode === 'view' ? 'detail' : 'form',
              create: mode === 'create',
              open: moreOpen,
              touched: typedIn.current,
              shown: shownOff,
              pinned: mode === 'create' && lockedFields ? new Set(lockedFields) : undefined,
          }
        : undefined
    const visibility: FieldVisibilityScope = { layout: formLayout, baseline, revealed, showOrgUnmet, view }
    const resetView = () => {
        setMoreOpen(false)
        setShownOff(NO_KEYS)
        typedIn.current = new Set()
    }
    // Every write that does not come from the user's typing goes through here:
    // the field shows, so its value is seen and submitted.
    const patchFormValues = useCallback((patch: Record<string, any>) => {
        setFormValues(prev => ({ ...prev, ...patch }))
        setRevealed(prev => withKeys(prev, Object.keys(patch)))
    }, [])
    // Bumped once per seeded form: the long-form split is decided then and kept.
    const [seedCount, setSeedCount] = useState(0)
    const [moreFields, setMoreFields] = useState<{ seed: string; keys: ReadonlySet<string>; flat: boolean }>({ seed: '', keys: NO_KEYS, flat: false })
    // Bumped on every failed submit: opens the section and moves the focus.
    const [failedSubmits, setFailedSubmits] = useState(0)
    const formRef = useRef<HTMLFormElement | null>(null)
    const markFieldErrors = (errors: Record<string, string>) => {
        setFieldErrors(errors)
        setFailedSubmits(n => n + 1)
        // A field that is not on screen comes back with its error: a save is
        // never blocked by something the user cannot see.
        if (view) {
            const { secondary, heldOff } = levels
            const off = heldOff.concat(gatedFields.filter(f => errors[f.key] && !levels.main.includes(f) && !secondary.includes(f)))
            if (secondary.some(f => errors[f.key])) setMoreOpen(true)
            setShownOff(prev => withKeys(prev, off.filter(f => errors[f.key]).map(f => f.key)))
        }
        // Wizard: the error may sit in another step, where nobody would see it.
        const marked = (g: FieldGroup<FieldDef>) => [...g.fields, ...((g as ViewStep<FieldDef>).extra ?? [])].some(f => errors[f.key])
        if (isSteps && groups[clampedStep] && !marked(groups[clampedStep])) {
            const at = groups.findIndex(marked)
            if (at >= 0) setStepIndex(at)
        }
    }
    useEffect(() => {
        if (failedSubmits > 0) focusFirstMarkedField(formRef.current, 'data-aby-field', fieldErrors)
        // Only when a submit fails, not on every edited error.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [failedSubmits])

    const isCreate = mode === 'create'

    // Widgets de relación (`relation.widget`): el host puede pintar la relación en lugar de la tabla.
    useRelationWidgetRegistryVersion()
    const isEditMode = mode === 'edit'
    // Relaciones hijas `create_inline`: se capturan como filas borrador y viajan con el padre en
    // `_children`. Al CREAR son todas; al EDITAR solo las que un widget registrado pinta (el resto
    // sigue en su panel, `DynamicRelations`, que guarda cada fila por su cuenta). Ver no cambia.
    const inline = useInlineRelations<FieldDef>({
        enabled: open && (isCreate || (isEditMode && listRelationWidgets().length > 0)),
        model,
        localizeLabel: (label) => (t(label) !== label ? t(label) : label),
    })
    const inlineRels = useMemo(
        () => (isCreate ? inline.relations : isEditMode ? inline.relations.filter(r => !!getRelationWidget(r.widget)) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [isCreate, isEditMode, inline.relations, listRelationWidgets().join('|')],
    )
    // Ver: una relación de composición (`embed`) con widget que declara `supportsView` se pinta con ese widget en solo
    // lectura, en lugar del panel genérico (que solo lista renglones explícitos y decía «No hay registros» para, p. ej.,
    // un producto cuyo precio sale del precio base). Sin la marca, el panel genérico de siempre.
    const hasViewWidgets = mode === 'view' && relations.some(r => r.embed === true && relationWidgetSupportsView(getRelationWidget(r.widget)))
    const activeMarket = useActiveMarket({ enabled: open && (hasViewWidgets || inlineRels.some(r => !!getRelationWidget(r.widget))) })
    const catalogMarket = useAdminMarketSelection()
    const [inlineRows, setInlineRows] = useState<Record<string, DraftRow[]>>({})
    // Editar: filas ya guardadas leídas COMPLETAS (si no, la relación no se envía y no se borra nada)
    // y su huella inicial, para enviar solo lo que el usuario cambió.
    const [inlineLoaded, setInlineLoaded] = useState<Record<string, boolean>>({})
    const inlineBaseline = useRef<Record<string, string>>({})
    // Las relaciones pintadas por un widget (editar) salen del panel de relaciones: no se duplican.
    const panelRelations = useMemo(() => {
        if (!isEditMode || inlineRels.length === 0) return relations
        const taken = new Set(inlineRels.map(r => r.name))
        return relations.filter(r => !taken.has(r.name))
    }, [isEditMode, inlineRels, relations])
    const renderViewRelation = useCallback(
        (rel: RelationMeta): ReactNode => {
            const Widget = getRelationWidget(rel.widget)
            if (mode !== 'view' || !Widget || !relationWidgetSupportsView(Widget)) return null
            return (
                <div data-slot="relation-widget" data-relation={rel.name} data-widget={rel.widget} data-mode="view">
                    <HostWidgetBoundary name={String(rel.widget)} resetKeys={[Widget]}>
                        <Widget
                            relation={rel}
                            fields={inline.fields[rel.name] ?? []}
                            rows={[]}
                            onChange={noopRows}
                            values={(record as Record<string, any> | null | undefined) ?? formValues}
                            readOnly
                            mode="view"
                            recordId={(record as { id?: string | number } | null | undefined)?.id ?? recordId ?? undefined}
                            context={{ branchId: activeMarket.branchId, market: activeMarket.market, catalogMarket }}
                        />
                    </HostWidgetBoundary>
                </div>
            )
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [mode, record, recordId, formValues, inline.fields, activeMarket.branchId, activeMarket.market, catalogMarket, listRelationWidgets().join('|')],
    )
    // Editar: lee las filas guardadas de cada relación con widget (completas o nada).
    const editRecordId = isEditMode && open && recordId ? String(recordId) : null
    useEffect(() => {
        setInlineLoaded({})
        inlineBaseline.current = {}
        if (!editRecordId || inlineRels.length === 0 || inline.loading) return
        setInlineRows({})
        let cancelled = false
        void (async () => {
            for (const rel of inlineRels) {
                const cols = inline.fields[rel.name] ?? []
                const res = await loadRelationRows(api, rel, editRecordId, cols)
                if (cancelled) return
                if (!res.complete) continue // no se leyó entera: no se envía, no se borra nada
                inlineBaseline.current[rel.name] = rowsFingerprint(res.rows, cols)
                setInlineRows(prev => ({ ...prev, [rel.name]: res.rows }))
                setInlineLoaded(prev => ({ ...prev, [rel.name]: true }))
            }
        })()
        return () => {
            cancelled = true
        }
    }, [api, editRecordId, inlineRels, inline.fields, inline.loading])
    // Errores de filas hijas, ya localizados: `"<relación>.<i>.<campo>"`.
    const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({})
    const inlineLabel = (relation: string, key: string): string => {
        const f = inline.fields[relation]?.find(x => x.key === key)
        return f?.label ? localizeFieldLabel(f.label, t) : key
    }
    // Validación de las filas (requeridos + mínimo) con mensajes localizados.
    const validateInline = () => {
        const errors: Record<string, string> = {}
        for (const rel of inlineRels) {
            if (!isCreate && !inlineLoaded[rel.name]) continue
            const v = validateDraftRows(inlineRows[rel.name] ?? [], inline.fields[rel.name] ?? [], {
                min: relationMin(rel),
                messages: {
                    required: label =>
                        localizeFieldIssue({ code: 'required' }, label, t),
                    min: (min, count) =>
                        t('inlineRelation.min', {
                            defaultValue: 'Agrega al menos {{min}} {{label}} (hay {{count}})',
                            label: rel.label || rel.name,
                            min,
                            count,
                        }),
                },
            })
            for (const [k, msg] of Object.entries(v.errors)) errors[`${rel.name}.${k}`] = msg
            if (v.form) errors[rel.name] = v.form
        }
        return errors
    }
    const isView = mode === 'view'
    const isEditable = mode === 'create' || mode === 'edit'
    // Claves que un ayudante de captura (RecordPrefillBar) puede escribir: sólo
    // los campos que este formulario declara (incluye fiscal_data.* de las
    // ModelExtension). Readonly fuera: un prefill no salta un candado.
    const prefillAllowedKeys = useMemo(
        () => new Set<string>((modalMeta?.fields ?? []).filter((f: any) => !f.readonly).map((f: any) => f.key)),
        [modalMeta],
    )
    const applyPrefill = patchFormValues
    // Widgets de relación que derivan campos del padre: solo los capturables del modal (mismo filtro que el prefill).
    const patchFromRelationWidget = useCallback(
        (patch: Record<string, any>) => {
            const allowed = Object.fromEntries(Object.entries(patch ?? {}).filter(([k]) => prefillAllowedKeys.has(k)))
            if (Object.keys(allowed).length > 0) patchFormValues(allowed)
        },
        [prefillAllowedKeys, patchFormValues],
    )
    // Loom: seam `record.dialog.header`. Los injertos proponen; el diálogo muestra el diff y aplica.
    const proposals = useProposalQueue(formValues, applyPrefill)
    // Campos secretos (contraseñas, `data_class: secret`): una propuesta que los toca nunca se aplica sola.
    const fieldClasses = useMemo(() => {
        const out: Record<string, 'secret'> = {}
        for (const f of (modalMeta?.fields ?? []) as any[]) {
            if (f.type === 'password' || f.widget === 'password' || f.data_class === 'secret') out[f.key] = 'secret'
        }
        return out
    }, [modalMeta])
    const headerContract = useMemo(
        () => recordDialogHeaderContract(prefillAllowedKeys, undefined, fieldClasses),
        [prefillAllowedKeys, fieldClasses],
    )
    const sectionContract = useMemo(
        () => recordDialogHeaderContract(prefillAllowedKeys, RECORD_FORM_SECTION, fieldClasses),
        [prefillAllowedKeys, fieldClasses],
    )
    const headerLenses = useMemo(
        () => ({
            model,
            mode: isCreate ? 'create' : 'edit',
            recordId: recordId ?? undefined,
            values: formValues,
            fields: (modalMeta?.fields ?? []).map((f: any) => ({
                key: String(f.key),
                label: f.label ? localizeFieldLabel(f.label, t) : String(f.key),
                type: f.type,
            })),
        }),
        [model, isCreate, recordId, formValues, modalMeta, t],
    )
    const fieldLabelOf = useCallback(
        (key: string) => headerLenses.fields.find(f => f.key === key)?.label ?? key,
        [headerLenses],
    )
    // La propuesta inicial entra una vez, cuando el formulario ya tiene sus campos.
    // Loom `records.find`: búsqueda mediada para injertos sin red. Igualdad exacta con el filtro
    // estándar del listado (`f_<campo>=eq:<valor>`) y el RBAC del servidor; la validación y los
    // límites los aplica el seam (loom/records.ts).
    const findRecords = useCallback(
        async (q: { model: string; field: string; value: string; limit: number }) => {
            const bareOf = (m: string) => m.split('.').pop() ?? m
            const base = bareOf(q.model) === bareOf(model) && endpoint ? endpoint : `/data/${q.model}`
            const res = await api.get(base, { params: { [`f_${q.field}`]: `eq:${q.value}`, per_page: q.limit } })
            return unwrapListResponse<Record<string, unknown>>(res as { data?: unknown }).items
        },
        [api, model, endpoint],
    )
    const seededProposal = useRef(false)
    useEffect(() => {
        if (!open) {
            seededProposal.current = false
            return
        }
        if (seededProposal.current || !initialProposal || !formReady || loading || !modalMeta) return
        seededProposal.current = true
        const patch: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(initialProposal.patch)) if (prefillAllowedKeys.has(k)) patch[k] = v
        if (!Object.keys(patch).length) return
        proposals.push({
            ...initialProposal,
            // La revisión propia ya la exigió el seam al emitir; aquí solo se veta `secret`.
            apply: effectiveApply(initialProposal.apply, true, Object.keys(patch), fieldClasses),
            patch,
            id: 'host#initial',
            graft: 'host.initial',
            addon: 'host',
            previous: {},
            dropped: [],
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, initialProposal, formReady, loading, modalMeta, prefillAllowedKeys, fieldClasses])
    const config = MODE_CONFIG[mode]

    // ── Fetch metadata + record when dialog opens ──────────────────────────
    useEffect(() => {
        if (!open) return
        if (!isCreate && !recordId) return

        // Fresh open → drop any validation errors from a prior submit and reset
        // the wizard to its first step.
        setFieldErrors({})
        setStepIndex(0)
        setFormReady(false)
        setBaseline(null)
        setRevealed(NO_KEYS)
        setShowOrgUnmet(false)
        resetView()
        manualDerived.current.clear()

        let cancelled = false

        // Seed instantly from the row the table already has so view/edit render
        // without a spinner. The list row carries the pro siblings (resolved
        // relation, served options, image url) the table cells used.
        const seed = !isCreate && initialRecord ? initialRecord : null
        if (seed) setRecord(seed)

        const initializeTranslations = (meta: ModalMetadata, initial: Record<string, any>, rec?: any) => {
            const config = getTranslationConfig(meta)
            if (!config) {
                setTranslationLocale('')
                setTranslationDrafts({})
                setTranslationsLoaded(false)
                setFormValues(initial)
                return
            }
            const parsed = isCreate ? {} : readTranslations(rec?.translations)
            const loaded = parsed !== undefined
            const baseline = parsed ?? {}
            translationBaseline.current = baseline
            setTranslationsLoaded(loaded)
            const drafts: Record<string, Record<string, any>> = {}
            for (const locale of config.locales) {
                drafts[locale] = {}
                for (const field of config.fields) {
                    drafts[locale][field] = locale === config.primary ? initial[field] : (baseline[locale]?.[field] ?? '')
                }
            }
            const panelLocale = i18n.language || i18n.resolvedLanguage
            const selected = loaded ? initialTranslationLocale(config.locales, config.primary, panelLocale) : config.primary
            setTranslationDrafts(drafts)
            setTranslationLocale(selected)
            setFormValues({ ...initial, ...drafts[selected] })
        }

        const seedForm = (meta: ModalMetadata, rec: any) => {
            const initial: Record<string, any> = {}
            for (const field of meta.fields ?? []) {
                const v = resolvePath(rec, field.key)
                // Booleano opcional en NULL: se queda null («Sin definir»). Si
                // cayera al default o a '' el PUT lo convertiría en otro valor.
                if (v === null && isNullableBooleanField(field)) {
                    initial[field.key] = null
                    continue
                }
                initial[field.key] = isPasswordField(field)
                    ? ''
                    : v ?? field.defaultValue ?? ''
            }
            // En edición, un destino derivado ya guardado no se pisa: cuenta como manual.
            if (!isCreate) {
                for (const field of meta.fields ?? []) {
                    if (getDeriveFrom(field) && initial[field.key] !== '' && initial[field.key] != null) {
                        manualDerived.current.add(field.key)
                    }
                }
            }
            seededValues.current = initial
            setBaseline(rec)
            initializeTranslations(meta, initial, rec)
        }

        // A field value is "missing" from the seed row when the list omitted that
        // column. Sibling pro fields aren't form fields, so we only check the
        // declared field keys.
        const seedIsComplete = (meta: ModalMetadata, rec: any) =>
            (meta.fields ?? []).every(f => {
                if (f.hidden) return true
                const v = resolvePath(rec, f.key)
                return v !== undefined
            })

        const load = async () => {
            // Always skeleton until modal metadata is ready to paint fields.
            // A list-row `initialRecord` seed is NOT enough on its own: without
            // meta we don't know which fields to render, which left the dialog
            // body blank (only the "Información detallada…" description) until
            // `/metadata/modal` resolved — especially visible on slow/cold loads.
            setLoading(true)
            try {
                let meta: ModalMetadata | null = stableSchema ? (stableSchema as ModalMetadata) : null
                if (!meta) {
                    const metaRes = await api.get(`/metadata/modal/${model}`)
                    if (cancelled) return
                    meta = metaRes.data?.data ?? metaRes.data
                }
                meta = applyEnsureFields(meta, stableEnsureFields)
                setModalMeta(meta)

                if (isCreate) {
                    const initial: Record<string, any> = {}
                    for (const field of meta?.fields ?? []) {
                        const given = defaults?.[field.key]
                        // An explicit null (a copied record's empty value) stays empty.
                        initial[field.key] =
                            given === null ? '' : given ?? field.defaultValue ?? getCreateDefault(field) ?? ''
                    }
                    setBaseline(defaults ?? null)
                    // A plain `true` never counts as data (it may be a default the
                    // host did not declare), but here the caller asked for it.
                    setRevealed(withKeys(
                        NO_KEYS,
                        hasViewProfile(meta)
                            ? // What the caller gave travels, whatever the profile says of the field.
                              (meta?.fields ?? []).filter(f => !isEmptyViewValue(defaults?.[f.key])).map(f => f.key)
                            : (meta?.fields ?? []).filter(f => isOrgUnmet(f) && defaults?.[f.key] === true &&
                            !equalsDeclaredDefault(f, true)).map(f => f.key),
                    ))
                    if (meta) initializeTranslations(meta, initial)
                    else setFormValues(initial)
                    return
                }

                // Render immediately from the seed row.
                if (seed && meta) seedForm(meta, seed)

                // Only hit the record endpoint if the seed is absent or missing
                // some declared field — keeps the modal instant for full rows.
                if (!seed || (meta && (!seedIsComplete(meta, seed) || (getTranslationConfig(meta) && readTranslations(seed.translations) === undefined)))) {
                    const recordEndpoint = endpoint
                        ? `${endpoint}/${recordId}`
                        : `/dynamic/${model}/${recordId}`

                    const recRes = await api.get(recordEndpoint)
                    if (cancelled) return

                    const rec = recRes.data?.data ?? recRes.data
                    // Merge so the fetched record fills gaps without dropping the
                    // table's pro siblings (the detail endpoint may omit them).
                    const merged = seed ? { ...seed, ...rec } : rec
                    setRecord(merged)
                    if (meta) seedForm(meta, merged)
                }
            } catch (err) {
                console.error('[DynamicRecordDialog] load error:', err)
                if (!seed) toast.error(t('dynamic.load_error', { defaultValue: 'No se pudieron cargar los datos' }))
            } finally {
                if (!cancelled) {
                    setLoading(false)
                    setFormReady(true)
                    setSeedCount(n => n + 1)
                }
            }
        }

        load()
        return () => { cancelled = true }
    // initialRecord intentionally omitted: the row identity is captured per open
    // via recordId; re-seeding mid-open would clobber edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, recordId, model, endpoint, isCreate, stableSchema, stableEnsureFields])

    // Reset when closed
    useEffect(() => {
        if (!open) {
            setModalMeta(null)
            setFormReady(false)
            setRelations([])
            setRecord(null)
            setFormValues({})
            setTranslationLocale('')
            setTranslationDrafts({})
            setTranslationsLoaded(false)
            translationBaseline.current = {}
            setInlineRows({})
            setInlineErrors({})
            setBaseline(null)
            setRevealed(NO_KEYS)
            setShowOrgUnmet(false)
            resetView()
        }
    }, [open])

    // Fetch the model's declared one_to_many/many_to_many edges so view AND edit
    // show child records (e.g. a sales order's line items) below the scalar
    // fields. The modal form is driven by MODAL metadata (fields); relations live
    // on TABLE metadata, hence the separate fetch. Skipped on create (no parent
    // record yet). View renders them read-only; edit lets the user add/edit/delete.
    useEffect(() => {
        if (!open || mode === 'create' || !recordId) {
            setRelations([])
            setAudit(undefined)
            return
        }
        let cancelled = false
        api.get(`/metadata/table/${model}`)
            .then(res => {
                if (cancelled) return
                const meta = res.data?.data ?? res.data
                const rels: RelationMeta[] = Array.isArray(meta?.relations) ? meta.relations : []
                setAudit(readAuditMeta(meta?.audit))
                setRelationsMeta(hasViewProfile(meta) ? { view_profile: meta.view_profile } : null)
                // Localize each panel header: the backend serves `label` as an
                // i18n key (addon bundle, loaded live) and the SDK renders it verbatim.
                setRelations(
                    rels.map(rel => ({
                        ...rel,
                        label:
                            rel.label && t(rel.label) !== rel.label
                                ? t(rel.label)
                                : rel.label || rel.name,
                    })),
                )
            })
            .catch(() => {
                if (!cancelled) setRelations([])
            })
        return () => { cancelled = true }
    }, [open, mode, model, recordId, api, t])

    // Level of a related list. One the server needs rows of is always shown.
    const relationLevel = (rel: RelationMeta): ViewLevel =>
        (isCreate && relationMin(rel) > 0) || !hasViewProfile(relationsMeta ?? inline.meta)
            ? 'main'
            : viewLevel(rel, mode === 'view' ? 'detail' : 'form', relationsMeta ?? inline.meta)
    // A list that is one tap away says how many rows it has, and one that is off
    // must not hide them in silence: ask for the totals only, not the rows.
    const countRelations = useCallback(async () => {
        if (!hasViewProfile(relationsMeta) || recordId == null) return
        const pending = relations.filter(r => (isEmbedded(r) || r.create_inline === true) &&
            viewLevel(r, mode === 'view' ? 'detail' : 'form', relationsMeta) !== 'main')
        const found = await Promise.all(pending.map(async (rel): Promise<[string, number | null]> => {
            try {
                const res = await api.get(`/data/${rel.through}`, {
                    params: { ...buildRelationFilterParams(rel.foreign_key, recordId, buildRelationFilters(rel, recordId)), page: 1, per_page: 1 },
                })
                const body = res.data as { data?: unknown[]; meta?: { total?: number } } | undefined
                return [rel.name, body?.meta?.total ?? (Array.isArray(body?.data) ? body.data.length : null)]
            } catch (err) {
                // Not allowed or not installed: nothing to announce.
                const status = (err as { response?: { status?: number } })?.response?.status
                return [rel.name, status === 403 || status === 404 ? 0 : null]
            }
        }))
        return Object.fromEntries(found)
    }, [api, relations, relationsMeta, recordId, mode])
    // Where each list goes is decided by the first answer, so nothing jumps while editing.
    const [relationHadRows, setRelationHadRows] = useState<Record<string, boolean>>({})
    useEffect(() => {
        let cancelled = false
        setRelationCounts({})
        setRelationHadRows({})
        void countRelations().then(counts => {
            if (cancelled || !counts) return
            setRelationCounts(counts)
            setRelationHadRows(Object.fromEntries(Object.entries(counts).map(([name, n]) => [name, n !== 0])))
        })
        return () => { cancelled = true }
    }, [countRelations])

    // After a child relation mutation (add/edit/delete line item) the server
    // recomputes the parent's declarative rollups (sub_total, tax_amount, total).
    // Refetch the parent record so those fresh totals render in place — view mode
    // reads `record`; edit mode also reseeds the form so derived fields update.
    // Then bubble onChange so the host can refresh its own list/detail query.
    const handleChildChange = useCallback(async () => {
        if (!isCreate && recordId) {
            try {
                const recordEndpoint = endpoint
                    ? `${endpoint}/${recordId}`
                    : `/dynamic/${model}/${recordId}`
                const recRes = await api.get(recordEndpoint)
                const rec = recRes.data?.data ?? recRes.data
                if (rec) {
                    setRecord((prev: any) => (prev ? { ...prev, ...rec } : rec))
                    // The refresh may bring data into a field the organization
                    // does not use: stored data is never hidden.
                    const gained = (modalMeta?.fields ?? [])
                        .filter(f => isOrgUnmet(f) && fieldHoldsData(f, readFieldValue(rec, f.key)))
                        .map(f => f.key)
                    setRevealed(prev => withKeys(prev, gained))
                    setFormValues(prev => {
                        const next = { ...prev }
                        for (const field of modalMeta?.fields ?? []) {
                            if (isPasswordField(field)) continue
                            // A parent refresh contains primary-language values; never
                            // replace the active translation or a locally edited field.
                            if (getTranslationConfig(modalMeta) &&
                                (modalMeta?.translation_fields?.includes(field.key) || prev[field.key] !== seededValues.current[field.key])) continue
                            const v = resolvePath(rec, field.key)
                            if (v !== undefined) next[field.key] = v
                        }
                        return next
                    })
                }
            } catch (err) {
                console.error('[DynamicRecordDialog] parent refetch error:', err)
            }
        }
        void countRelations().then(counts => counts && setRelationCounts(counts))
        onChange?.()
    }, [api, endpoint, model, recordId, isCreate, modalMeta, onChange, countRelations])

    // The human label for a field key, for localizing validation errors. Falls
    // back to a humanized key when the field is unknown (e.g. a server-side key
    // with no matching form field).
    const labelForKey = (key: string): string => {
        const f = (modalMeta?.fields ?? []).find(x => x.key === key)
        if (f?.label) return localizeFieldLabel(f.label, t)
        return key.replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
    }

    // Turn a failed submit (422 `errors` map, or a bare `{errors}` body) into
    // inline field errors + a summary toast. When there is no field map, fall
    // back to the existing single cause-carrying toast.
    const handleSubmitError = (err: unknown) => {
        const rawMap = extractFieldErrors(err)
        // Errores de filas hijas (`_children.<relación>.<i>.<campo>`) van a su celda.
        const split = rawMap
            ? splitChildErrors(rawMap, inlineRels, inlineLabel, t, i18n.language)
            : undefined
        const map = split?.parent
        const childMsgs = split?.children ?? {}
        const hasChildErrors = Object.keys(childMsgs).length > 0
        if (hasChildErrors) setInlineErrors(childMsgs)
        if (map && (Object.keys(map).length > 0 || hasChildErrors)) {
            const next: Record<string, string> = {}
            for (const [key, issues] of Object.entries(map)) {
                next[key] = localizeFieldIssue(issues[0], labelForKey(key), t)
            }
            markFieldErrors(next)
            // With a view profile markFieldErrors brings back whatever is folded or off.
            const visibleKeys = new Set(
                (view ? gatedFields : filterVisibleFields(modalMeta?.fields ?? [], mode, formValues, attributeClasses, visibility)).map(f => f.key),
            )
            const orphans = Object.entries(next).filter(([k]) => !visibleKeys.has(k))
            const description = orphans.length
                ? orphans.map(([k, msg]) => `${labelForKey(k)}: ${msg}`).join(' · ')
                : hasChildErrors
                  ? Object.values(childMsgs).join(' · ')
                  : undefined
            toast.error(
                t('dynamic.validation_failed', { defaultValue: 'Revisa los campos marcados' }),
                description ? { description } : undefined,
            )
            return
        }
        toastServerError(err, { t, fallback: t('dynamic.save_error', { defaultValue: 'No se pudo guardar' }) })
    }

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault()
        if (!modalMeta) return

        const drafts = translationConfig ? {
            ...translationDrafts,
            [translationLocale]: Object.fromEntries(translationConfig.fields.map(field => [field, formValues[field]])),
        } : {}
        const primaryValues = translationConfig ? { ...formValues, ...drafts[translationConfig.primary] } : formValues

        // Filas hijas (solo crear): se validan junto al padre para marcar todo de una vez.
        const inlineIssues = inlineRels.length > 0 ? validateInline() : {}
        setInlineErrors(inlineIssues)

        if (isEditable) {
            // Laravel-style: collect every issue from the shared validator
            // (required + rule strings / min/max / email…) on visible fields only.
            const visible = filterVisibleFields(modalMeta.fields, mode, primaryValues, attributeClasses, visibility)
            let bag = validateValues(requiredGateFields(visible, mode, primaryValues) as ActionFieldDef[], primaryValues)
            // Edit: a legacy value re-sent unchanged is not re-judged by a rule
            // added after it was written (same grandfathering as the kernel).
            if (mode === 'edit' && record) {
                const persisted: Record<string, unknown> = {}
                for (const f of visible) {
                    const v = resolvePath(record, f.key)
                    if (v !== undefined) persisted[f.key] = v
                }
                bag = exemptUnchangedRuleIssues(bag, primaryValues, persisted)
            }
            if (bagHasErrors(bag)) {
                const labels: Record<string, string> = {}
                for (const f of visible) labels[f.key] = localizeFieldLabel(f.label, t)
                const next = localizeFieldErrorMap(bag, t, { labels })
                if (translationConfig && translationLocale !== translationConfig.primary) switchTranslationLocale(translationConfig.primary)
                markFieldErrors(next)
                const description = Object.entries(next)
                    .map(([k, msg]) => {
                        const label = labels[k] || labelForKey(k)
                        return msg.toLowerCase().startsWith(String(label).toLowerCase())
                            ? msg
                            : `${label}: ${msg}`
                    })
                    .join(' · ')
                toast.error(
                    t('dynamic.validation_failed', { defaultValue: 'Revisa los campos marcados' }),
                    description ? { description } : undefined,
                )
                return
            }
        }

        // Secondary translations are optional. Validate only edited, nonempty values;
        // absence means fallback to the primary language, not a required-field error.
        if (translationConfig && translationsLoaded) {
            for (const locale of translationConfig.locales.filter(l => l !== translationConfig.primary)) {
                const values = { ...primaryValues, ...drafts[locale] }
                const fields = filterVisibleFields(modalMeta.fields, mode, values, attributeClasses, visibility).filter(f =>
                    translationConfig.fields.includes(f.key) && values[f.key] !== '' && values[f.key] != null &&
                    values[f.key] !== (translationBaseline.current[locale]?.[f.key] ?? ''))
                    .map(f => ({ ...f, required: false }))
                const bag = validateValues(fields as ActionFieldDef[], values)
                if (bagHasErrors(bag)) {
                    if (locale !== translationLocale) switchTranslationLocale(locale)
                    const labels = Object.fromEntries(fields.map(f => [f.key, localizeFieldLabel(f.label, t)]))
                    markFieldErrors(localizeFieldErrorMap(bag, t, { labels }))
                    toast.error(t('dynamic.validation_failed', { defaultValue: 'Revisa los campos marcados' }))
                    return
                }
            }
        }

        // Required check passed → clear any prior validation errors.
        setFieldErrors({})

        if (Object.keys(inlineIssues).length > 0) {
            const description = Object.values(inlineIssues).join(' · ')
            toast.error(t('dynamic.validation_failed', { defaultValue: 'Revisa los campos marcados' }), { description })
            return
        }

        // Fields hidden by their `visible_when` predicate, by their section or by
        // the organization must not be POSTed:
        // the render, the required-gate and the payload all drive off the same
        // filter, so a DiscountRule with scope=category never submits the
        // product_id / customer_id it isn't showing. Mirrors dynamic-form.tsx,
        // which builds its Zod only over visibleFields.
        let submittedValues = stripHiddenFieldValues(primaryValues, modalMeta.fields, mode, attributeClasses, visibility)
        if (mode === 'edit' && (modalMeta.editPayload ?? modalMeta.edit_payload) === 'declared') {
            const stripped = new Set(Object.keys(primaryValues).filter(k => !(k in submittedValues)))
            submittedValues = pickDeclaredFieldValues(submittedValues, modalMeta.fields, stripped)
        }

        // Empty reference pickers → null (not "" / nil-UUID) so nullable FK
        // columns accept them instead of raising a 23503 FK violation.
        let payload = dropEmptyPasswords(
            normalizeRefFieldsForSubmit(submittedValues, modalMeta.fields),
            modalMeta.fields,
        )
        // Edición: un booleano NULL que nadie tocó no viaja (conserva el NULL).
        if (mode === 'edit' && record) {
            payload = omitUntouchedNullBooleans(payload, modalMeta.fields, (k) => resolvePath(record, k))
            // Columna que el rol escribe pero no lee (no vino en el registro): si no la
            // toco, no viaja vacia ni pisa el valor guardado.
            payload = omitUnreadableUntouched(payload, modalMeta.fields, (k) => resolvePath(record, k), seededValues.current)
        }

        if (translationConfig) {
            // Never send the JSON bag alongside patches or overwrite translations
            // that were not loaded. The backend merges each patch with a CAS check.
            delete payload.translations
            if (mode === 'edit') {
                for (const field of translationConfig.fields) {
                    if (primaryValues[field] === seededValues.current[field]) delete payload[field]
                }
            }
            const visible = new Set(filterVisibleFields(modalMeta.fields, mode, primaryValues, attributeClasses, visibility).map(f => f.key))
            const patches = translationsLoaded ? buildTranslationPatches(translationConfig, drafts, translationBaseline.current, visible) : []
            if (patches.length) payload._translation_patches = patches
        }

        if (
            isCreate &&
            branchGate &&
            (payload.branch_id == null || payload.branch_id === '')
        ) {
            const branchId = await branchGate.ensureBranchForCreate(model)
            if (branchId === null) return
            if (branchId) payload = { ...payload, branch_id: branchId }
        }

        if (isCreate) {
            payload = withInlineChildren(
                payload,
                // Off for this organization and empty: nothing to send.
                inlineRels.filter(rel => relationLevel(rel) !== 'off' || (inlineRows[rel.name] ?? []).length > 0).map(rel => ({
                    relation: rel.name,
                    rows: inlineRows[rel.name] ?? [],
                    columns: inline.fields[rel.name] ?? [],
                })),
            )
        } else if (isEditMode) {
            // Editar: `_children[relación]` es el conjunto completo (lo que falta se borra), así que solo
            // viaja una relación que se leyó entera Y que el usuario cambió. Las filas guardadas llevan `id`.
            const changed = inlineRels.filter(rel => {
                if (!inlineLoaded[rel.name]) return false
                return rowsFingerprint(inlineRows[rel.name] ?? [], inline.fields[rel.name] ?? []) !== inlineBaseline.current[rel.name]
            })
            payload = withInlineChildren(
                payload,
                changed.map(rel => ({
                    relation: rel.name,
                    rows: inlineRows[rel.name] ?? [],
                    columns: inline.fields[rel.name] ?? [],
                    includeId: true,
                })),
            )
        }

        setSaving(true)
        try {
            if (isCreate && onCreate) {
                const created = await onCreate(payload)
                toast.success(modalMeta?.messages?.created || t('dynamic.create_success', { defaultValue: 'Registro creado correctamente' }))
                emitRecordMutation(model, 'create')
                onSaved?.(created ?? undefined)
                onOpenChange(false)
                return
            }

            if (!isCreate && recordId && onUpdate) {
                const updated = await onUpdate(String(recordId), payload)
                toast.success(modalMeta?.messages?.updated || t('dynamic.update_success', { defaultValue: 'Guardado correctamente' }))
                emitRecordMutation(model, 'update')
                onSaved?.(updated ?? undefined)
                onOpenChange(false)
                return
            }

            let res
            if (isCreate) {
                const createEndpoint = endpoint || `/dynamic/${model}`
                res = await api.post(createEndpoint, payload)
            } else {
                const updateEndpoint = endpoint
                    ? `${endpoint}/${recordId}`
                    : `/dynamic/${model}/${recordId}`
                res = await api.put(updateEndpoint, payload)
            }

            if (res.data?.success !== false) {
                // Prefer the addon's localized message (modal metadata), then a
                // localized fallback. NOT res.data.message — the dynamic CRUD
                // endpoint returns a raw English string that would leak into the toast.
                toast.success(
                    modalMeta?.messages?.[isCreate ? 'created' : 'updated']
                        || (isCreate
                            ? t('dynamic.create_success', { defaultValue: 'Registro creado correctamente' })
                            : t('dynamic.update_success', { defaultValue: 'Guardado correctamente' })),
                )
                // Hand the persisted record back so callers can auto-select it.
                emitRecordMutation(model, isCreate ? 'create' : 'update')
                onSaved?.(res.data?.data ?? res.data ?? undefined)
                onOpenChange(false)
            } else {
                // Surface the server's real cause (`details`) as the toast
                // description, not just the generic headline. `res.data` is the
                // `{ success:false, message, details }` envelope.
                handleSubmitError(res.data)
            }
        } catch (err: any) {
            handleSubmitError(err)
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async () => {
        if (!onDelete) return
        setDeleting(true)
        try {
            await onDelete()
            emitRecordMutation(model, 'delete')
            onOpenChange(false)
        } catch (err: any) {
            console.error('[DynamicRecordDialog] delete error:', err)
            toastServerError(err, { t, fallback: t('dynamic.delete_error', { defaultValue: 'No se pudo eliminar el registro' }) })
        } finally {
            setDeleting(false)
        }
    }

    const title = modalMeta
        ? config.getTitle(modalMeta, t, model)
        : mode === 'create'
          ? 'Nuevo registro'
          : mode === 'edit'
            ? 'Editar registro'
            : 'Ver registro'

    // Generic dialog texts go through the host's i18n (`dynamic.*`, es defaults) so an English host
    // gets English buttons without per-model metadata; per-model metadata texts still win.
    const genericDescription = t(`dynamic.${mode}_description`, { defaultValue: config.description })
    const texts = modeTexts(modalMeta, mode, {
        description: genericDescription,
        submitLabel: t(`dynamic.${mode}_submit`, { defaultValue: config.submitLabel }),
    })
    const submittingLabel = t(`dynamic.${mode}_submitting`, { defaultValue: config.submittingLabel })
    const cancelLabel = t(`dynamic.${mode}_cancel`, { defaultValue: config.cancelLabel })

    // With a view profile: every field the other rules allow, split by its level.
    const gatedFields = view
        ? sortByViewOrder(
              filterVisibleFields(modalMeta?.fields, mode, formValues, attributeClasses, { layout: formLayout, showOrgUnmet: true }),
              view.surface,
              modalMeta,
          )
        : []
    const levels = splitByViewLevel(gatedFields, view ?? NO_VIEW, { record: isCreate ? baseline : record, live: formValues, revealed })
    if (isView && view) {
        levels.main = hideEmptyViewFields(levels.main, formValues, formLayout ?? null)
        levels.secondary = levels.secondary.filter(f =>
            f.type === 'boolean' || f.type === 'checkbox' ? holdsViewData(f, formValues[f.key]) : !isEmptyViewValue(formValues[f.key]))
        // Nothing main holds a value: show the rest instead of an empty window.
        if (levels.main.length === 0) levels.main = levels.secondary.splice(0)
    } else if (view && levels.main.length === 0 && formLayout?.mode !== 'steps') {
        levels.main = levels.secondary.splice(0)
    }
    const allVisibleFields = view
        ? [...levels.main, ...levels.shownOff]
        : filterVisibleFields(modalMeta?.fields, mode, formValues, attributeClasses, visibility)
    // Read-only detail: show only what the record actually has.
    const visibleFields = isView && !view ? hideEmptyViewFields(allVisibleFields, formValues, formLayout ?? null) : allVisibleFields
    // Fields this organization does not use, behind one button. Never in view mode.
    const orgHiddenCount =
        isEditable && !showOrgUnmet && !view
            ? filterVisibleFields(modalMeta?.fields, mode, formValues, attributeClasses, { ...visibility, showOrgUnmet: true }).length -
              allVisibleFields.length
            : 0

    // Declarative form layout: group the (already visibility-filtered) fields by
    // their section. Empty sections drop out for free. Steps mode only drives a
    // wizard in editable modes — view mode always stacks the sections.
    const layoutValues = withAttributeClasses(formValues, attributeClasses)
    // The profile leaves something out of the first sight: the main fields read
    // as one short list. Without that, the form keeps today's sections.
    const shaped = !!view && gatedFields.some(f => fieldViewLevel(f, view) !== 'main')
    const seed = `${seedCount}:${mode}`
    const flat = shaped && (isView || moreFields.seed !== seed ? fitsFlatForm(levels.main, formLayout) : moreFields.flat)
    const stepped = !!view && isEditable && formLayout?.mode === 'steps'
    const sectionGroups: FieldGroup<FieldDef>[] = stepped
        ? groupViewSteps(levels, gatedFields, formLayout, layoutValues)
        : shaped
          ? groupMainFields(levels.main, formLayout, layoutValues, flat)
          : groupFieldsBySection(visibleFields, formLayout, layoutValues)
    // Long form with no sections: the tail goes to a collapsed "Más datos" group.
    // Decided once per seeded form (state adjusted while rendering) and kept, so
    // nothing moves while the user types.
    if (isEditable && formReady && modalMeta && moreFields.seed !== seed) {
        // One button is enough: with secondary fields there is no second fold.
        const keys = levels.secondary.length > 0 || flat ? NO_KEYS : pickMoreFieldKeys(
            sectionGroups,
            formLayout,
            f => revealed.has(f.key) || isAddonWidget(f.widget) || fieldHoldsData(f, readFieldValue(baseline, f.key)),
        )
        setMoreFields({ seed, keys, flat })
    }
    const groups = isEditable
        ? splitMoreFields(sectionGroups, moreFields.keys, t('dynamic.more_fields', { defaultValue: 'Más datos' }))
        : sectionGroups
    const foldable = formLayout?.mode !== 'steps'
    const isSteps = isEditable && formLayout?.mode === 'steps' && groups.length > 1
    const clampedStep = Math.min(stepIndex, Math.max(groups.length - 1, 0))
    const isLastStep = clampedStep === groups.length - 1
    // What «Más campos» opens here: every secondary field, or those of the step.
    const tailFields = !view ? [] : isSteps ? ((groups[clampedStep] as ViewStep<FieldDef>).extra ?? []) : levels.secondary

    // Related lists by level. `more` goes behind «Más campos»; `fold` is one line
    // with its count; an `off` one with rows only counts in «Hay N datos más».
    const hasInlineError = (rel: RelationMeta) => Object.keys(inlineErrors).some(k => k === rel.name || k.startsWith(`${rel.name}.`))
    const relationKeyOf = (rel: RelationMeta) => `relation:${rel.name}`
    const placeOf = (rel: RelationMeta): 'main' | 'fold' | 'more' | 'held' | 'none' => {
        const level = relationLevel(rel)
        if (level === 'main' || (level === 'off' && hasInlineError(rel))) return 'main'
        if (isCreate) return level === 'secondary' ? 'more' : 'none'
        const hadRows = relationHadRows[rel.name]
        if (level === 'off') return shownOff.has(relationKeyOf(rel)) ? 'main' : hadRows && relationCounts[rel.name] !== null ? 'held' : 'none'
        return hadRows === undefined ? 'none' : hadRows ? 'fold' : isView ? 'none' : 'more'
    }
    const inlineNames = new Set(inlineRels.map(r => r.name))
    const orderedRelations = sortByViewOrder(
        [
            ...(isCreate ? [] : panelRelations.filter(isEmbedded)),
            ...(isView ? [] : inlineRels),
        ].map(rel => ({ key: relationKeyOf(rel), rel })),
        isView ? 'detail' : 'form',
        relationsMeta ?? inline.meta,
    ).map(entry => entry.rel)
    const relationsAt = (place: ReturnType<typeof placeOf>) => orderedRelations.filter(rel => placeOf(rel) === place)
    const moreRelations = isSteps && !isLastStep ? [] : relationsAt('more')
    const heldRelations = relationsAt('held')
    const moreCount = tailFields.length + moreRelations.length
    const moreIsOpen = moreOpen && moreCount > 0
    const showHeld = !isSteps || isLastStep
    const heldCount = showHeld ? levels.heldOff.length + heldRelations.length : 0
    const revealHeld = () =>
        setShownOff(prev => withKeys(prev, [...levels.heldOff.map(f => f.key), ...heldRelations.map(relationKeyOf)]))

    // Siblings that follow `key` (`deriveFrom`) and nobody typed by hand.
    const derivedPatch = (prev: Record<string, any>, key: string, val: any): Record<string, any> => {
        const patch: Record<string, any> = {}
        for (const target of modalMeta?.fields ?? []) {
            const d = getDeriveFrom(target)
            if (!d || d.field !== key || d.transform !== 'slug') continue
            // A secondary translation must not derive a shared or primary field.
            if (translationConfig && translationLocale !== translationConfig.primary &&
                translationConfig.fields.includes(key) && !translationConfig.fields.includes(target.key)) continue
            if (manualDerived.current.has(target.key)) continue
            // Off for this organization: the server decides its value.
            if (view && fieldViewLevel(target, view) === 'off' && !shownOff.has(target.key)) continue
            const current = prev[target.key] ?? ''
            if (current === '' || current === slugify(prev[key])) patch[target.key] = slugify(val)
        }
        return patch
    }

    // Renders a list of fields into the shared two-column grid (each FieldCell
    // gives min-w-0 so long values can't blow the columns past the dialog).
    const renderFields = (groupFields: FieldDef[]) =>
        groupFields.map(field => {
            const isFullWidth =
                field.type === 'textarea' ||
                field.widget === 'textarea' ||
                field.widget === 'richtext'
            return (
                <FieldCell key={field.key} fullWidth={isFullWidth}>
                    <FieldRow
                        field={field}
                        record={record}
                        value={formValues[field.key] ?? ''}
                        mode={mode}
                        locked={isCreate && !!lockedFields?.includes(field.key)}
                        error={fieldErrors[field.key]}
                        setValues={patchFormValues}
                        onChange={val => {
                            typedIn.current.add(field.key)
                            if (getDeriveFrom(field)) {
                                if (val === '' || val == null) manualDerived.current.delete(field.key)
                                else manualDerived.current.add(field.key)
                            }
                            setFormValues((prev: Record<string, any>) => ({
                                ...prev,
                                [field.key]: val,
                                ...derivedPatch(prev, field.key, val),
                            }))
                            setRevealed(prev => withKeys(prev, Object.keys(derivedPatch(formValues, field.key, val))))
                            setFieldErrors(prev => {
                                if (!prev[field.key]) return prev
                                const next = { ...prev }
                                delete next[field.key]
                                return next
                            })
                        }}
                    />
                </FieldCell>
            )
        })

    const filledCount = (groupFields: FieldDef[]) => groupFields.filter(f => fieldHoldsData(f, formValues[f.key])).length

    // Wizard "Siguiente": gate only the CURRENT step's required (visible) fields,
    // then advance. Mirrors handleSubmit's required check but scoped to the step.
    const goNextStep = () => {
        const step = groups[clampedStep]
        const stepFields = step?.fields ?? []
        const stepValues = translationConfig ? {
            ...formValues,
            ...(translationLocale === translationConfig.primary ? {} : translationDrafts[translationConfig.primary]),
        } : formValues
        const bag = validateValues(requiredGateFields(stepFields, mode, stepValues) as ActionFieldDef[], stepValues)
        if (bagHasErrors(bag)) {
            if (translationConfig && translationLocale !== translationConfig.primary) switchTranslationLocale(translationConfig.primary)
            const labels: Record<string, string> = {}
            for (const f of stepFields) labels[f.key] = localizeFieldLabel(f.label, t)
            markFieldErrors(localizeFieldErrorMap(bag, t, { labels }))
            toast.error(t('dynamic.validation_failed', { defaultValue: 'Revisa los campos marcados' }))
            return
        }
        setFieldErrors({})
        setStepIndex(Math.min(clampedStep + 1, groups.length - 1))
    }
    const goBackStep = () => setStepIndex(Math.max(clampedStep - 1, 0))

    // One inline (draft rows) relation: a registered widget, or the rows table.
    const renderInlineRelation = (rel: RelationMeta) => {
        const onRowRemoved = () => setInlineErrors(prev => clearFieldErrorTree(prev, rel.name))
        const onCellEdited = (i: number, f: string) =>
            setInlineErrors(prev => clearFieldErrorTree(clearFieldErrorTree(prev, `${rel.name}.${i}.${f}`), rel.name))
        const onRowsChange = (rows: DraftRow[]) => setInlineRows(prev => ({ ...prev, [rel.name]: rows }))
        const errors = lineItemErrorsFor(rel.name, inlineErrors)
        const Widget = getRelationWidget(rel.widget)
        if (Widget) {
            return (
                <div key={rel.name} data-slot="relation-widget" data-relation={rel.name} data-widget={rel.widget}>
                    <HostWidgetBoundary name={String(rel.widget)} resetKeys={[Widget]}>
                    <Widget
                        relation={rel}
                        fields={inline.fields[rel.name] ?? []}
                        rows={inlineRows[rel.name] ?? []}
                        onChange={onRowsChange}
                        values={formValues}
                        setValues={patchFromRelationWidget}
                        readOnly={saving || (!isCreate && !inlineLoaded[rel.name])}
                        mode={isCreate ? 'create' : 'edit'}
                        errors={errors}
                        formError={inlineErrors[rel.name]}
                        onRowRemoved={onRowRemoved}
                        onCellEdited={onCellEdited}
                        context={{ branchId: activeMarket.branchId, market: activeMarket.market, catalogMarket }}
                    />
                    </HostWidgetBoundary>
                </div>
            )
        }
        return (
            <InlineRelationRows
                key={rel.name}
                relation={rel}
                fields={inline.fields[rel.name] ?? []}
                view={inline.views[rel.name]}
                rows={inlineRows[rel.name] ?? []}
                onChange={onRowsChange}
                errors={errors}
                formError={inlineErrors[rel.name]}
                onRowRemoved={onRowRemoved}
                onCellEdited={onCellEdited}
                disabled={saving}
                renderField={(field, value, onChange, state) => (
                    <EditField
                        field={field as FieldDef}
                        value={value}
                        onChange={onChange}
                        record={null}
                        invalid={state.invalid}
                        error={state.error}
                    />
                )}
            />
        )
    }
    const renderPanels = (rels: RelationMeta[]) => (
        <DynamicRelations
            record={record}
            currencyField={modalMeta?.currency_field}
            relations={rels}
            lineSubtable
            embedOnly
            renderRelation={mode === 'view' ? renderViewRelation : undefined}
            canCreate={mode === 'edit'}
            canEdit={mode === 'edit'}
            canDelete={mode === 'edit'}
            onChange={handleChildChange}
        />
    )
    // A list outside its usual place; under a fold the line already carries the name.
    const renderRelation = (rel: RelationMeta, named: boolean) =>
        inlineNames.has(rel.name) ? renderInlineRelation(rel) : renderPanels([named ? { ...rel, label: '' } : rel])
    const mainRelations = relationsAt('main')
    const mainPanels = mainRelations.filter(r => !inlineNames.has(r.name))
    const mainInline = mainRelations.filter(r => inlineNames.has(r.name))
    const extraRelations = [...(moreIsOpen || moreRelations.some(hasInlineError) ? moreRelations : []), ...relationsAt('fold')]

    return (
        <RecordDialogModelContext.Provider value={model}>
        <Dialog open={open} onOpenChange={onOpenChange} nestedInlineCreateSelf={nestedInlineCreateSelf}>
            {/* Phones: the whole screen, one scroller (the body). An inline
                max-height would win over the phone classes. */}
            <DialogContent
                data-mobile-fullscreen=""
                className="max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none max-md:border-0 sm:max-w-none md:max-w-2xl md:max-h-[90dvh] flex flex-col p-0 gap-0 overflow-hidden"
            >
                <DialogHeader className="p-4 md:p-6 md:pb-4 border-b shrink-0">
                    <DialogTitle>{title}</DialogTitle>
                    {/* The generic sentence only takes room on a phone; a text the model wrote stays. */}
                    <DialogDescription className={texts.description === genericDescription ? 'max-md:sr-only' : undefined}>
                        {texts.description}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6">
                    {loading ? (
                        <LoadingSkeleton />
                    ) : modalMeta ? (
                        <ModelContext.Provider value={model}>
                        <ImageUrlContext.Provider value={getImageUrl}>
                        <TimeZoneContext.Provider value={timeZone}>
                        <CurrencyContext.Provider value={currency}>
                            {/* The form element groups its fields by the declared
                                form_layout (sections stacked, or the current
                                wizard step). Without a layout this is a single
                                default group rendered with no chrome — the legacy
                                two-column grid, unchanged. FieldCell gives each
                                cell `min-w-0` so a long select/input value can't
                                blow the two columns past the dialog width. */}
                            {isEditable && (
                                <RecordPrefillBar
                                    model={model}
                                    mode={isCreate ? 'create' : 'edit'}
                                    recordId={recordId}
                                    values={formValues}
                                    allowedKeys={prefillAllowedKeys}
                                    onApply={applyPrefill}
                                />
                            )}
                            {isEditable && (
                                <Seam
                                    contract={headerContract}
                                    lenses={headerLenses}
                                    host={{ model, mode: isCreate ? 'create' : 'edit' }}
                                    onProposal={proposals.push}
                                    onIntent={onIntent ? (intent, payload) => onIntent(intent, payload) : undefined}
                                    records={findRecords}
                                />
                            )}
                            {isEditable && <ProposalReview queue={proposals} values={formValues} labelOf={fieldLabelOf} />}
                            <form
                                id={formId}
                                ref={formRef}
                                // Stable Aby / guidance contract: unique id={formId}
                                // keeps nested create footers from submitting the
                                // parent, while data-aby-* lets tours find the
                                // open form without a hardcoded id.
                                data-aby-record-form=""
                                data-aby-model={model}
                                data-aby-mode={mode}
                                onSubmit={handleSubmit}
                                className="grid grid-cols-1 gap-y-4"
                            >
                                {translationConfig && (
                                    <div className="grid gap-2">
                                        <label htmlFor={`${formId}-locale`}>{t('dynamic.translation_language', { defaultValue: 'Idioma de traducción' })}</label>
                                        <select id={`${formId}-locale`} value={translationLocale} onChange={e => switchTranslationLocale(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm">
                                            {translationConfig.locales.map(locale => <option key={locale} value={locale} disabled={!translationsLoaded && locale !== translationConfig.primary}>{locale}</option>)}
                                        </select>
                                        {!translationsLoaded && <p className="text-sm text-muted-foreground">{t('dynamic.translations_unavailable', { defaultValue: 'No se pudieron cargar las traducciones.' })}</p>}
                                        {translationsLoaded && translationLocale !== translationConfig.primary && <p className="text-sm text-muted-foreground">{t('dynamic.translation_fallback', { defaultValue: 'Deja el campo vacío para usar el idioma principal.' })}</p>}
                                    </div>
                                )}
                                {isSteps && (
                                    <WizardProgress groups={groups} stepIndex={clampedStep} onStepClick={i => setStepIndex(i)} />
                                )}
                                {(isSteps ? [groups[clampedStep]] : groups).map(group =>
                                    // An assisted step IS the interview: no form inputs, the
                                    // provider asks what it needs and fills the fields.
                                    isSteps && isEditable && group.assist ? (
                                        <AssistInterview
                                            key={group.key}
                                            assist={group.assist}
                                            values={formValues}
                                            eyebrow={group.title}
                                            autoStart={group.assist.trigger !== 'button'}
                                            onApply={patchFormValues}
                                        />
                                    ) : (
                                        <FieldSection
                                            key={group.key}
                                            group={group}
                                            foldable={foldable}
                                            hasError={group.fields.some(f => !!fieldErrors[f.key])}
                                            errorSignal={failedSubmits}
                                            filledCount={filledCount(group.fields)}
                                            startOpen={isView && filledCount(group.fields) > 0}
                                        >
                                            <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                                                {renderFields(group.fields)}
                                            </div>
                                            {isEditable && group.assist && (
                                                <AssistInterview
                                                    assist={group.assist}
                                                    values={formValues}
                                                    eyebrow={group.title}
                                                    autoStart={group.assist.trigger === 'auto'}
                                                    onApply={patchFormValues}
                                                />
                                            )}
                                        </FieldSection>
                                    ),
                                )}

                                {view && (
                                    <MoreFieldsToggle
                                        count={moreCount}
                                        open={moreOpen}
                                        onToggle={() => setMoreOpen(o => !o)}
                                        filledCount={isView ? 0 : tailFields.filter(f => revealed.has(f.key) && holdsViewData(f, formValues[f.key])).length}
                                        detail={isView}
                                    />
                                )}
                                {view && moreIsOpen && (isSteps
                                    ? [{ key: '__default__', isDefault: true, fields: tailFields } as FieldGroup<FieldDef>]
                                    : groupMainFields(tailFields, formLayout, layoutValues, false)
                                ).map(group => (
                                    <FieldSection key={`more-${group.key}`} group={group}>
                                        <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                                            {renderFields(group.fields)}
                                        </div>
                                    </FieldSection>
                                ))}
                                {view && !stepped && levels.shownOff.length > 0 && (
                                    <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2" data-view-shown="">
                                        {renderFields(levels.shownOff)}
                                    </div>
                                )}
                                {view && <MoreDataLine count={heldCount} onClick={revealHeld} />}
                                {(!isSteps || isLastStep) && (
                                    <ShowMoreFieldsButton count={orgHiddenCount} onClick={() => setShowOrgUnmet(true)} />
                                )}

                                {record?.external_url && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2">
                                        <div className="sm:col-span-2 min-w-0">
                                            <a
                                                href={record.external_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline mt-1"
                                            >
                                                <ExternalLink className="h-3.5 w-3.5" />
                                                Ver en {record.external_provider ?? 'proveedor externo'}
                                            </a>
                                        </div>
                                    </div>
                                )}
                            </form>
                            {isEditable && (
                                <Seam
                                    contract={sectionContract}
                                    lenses={headerLenses}
                                    host={{ model, mode: isCreate ? 'create' : 'edit' }}
                                    onProposal={proposals.push}
                                    onIntent={onIntent ? (intent, payload) => onIntent(intent, payload) : undefined}
                                    records={findRecords}
                                    className="mt-4 grid gap-3"
                                />
                            )}


                            {/* Líneas del documento: SOLO las relaciones de
                                composición (`embed`). El resto de las 1:N —
                                existencias, traspasos, cualquier colección grande
                                de gestión independiente — vive en su propia
                                página, no adentro de este formulario.
                                View = strictly read-only; edit = add/edit/delete. */}
                            {!isCreate && record && mainPanels.length > 0 && (
                                <div className="mt-6">{renderPanels(mainPanels)}</div>
                            )}
                            {(isCreate || isEditMode) && mainInline.length > 0 && (
                                <div className="mt-6 space-y-6" data-slot="inline-relations">
                                    <Suspense fallback={inlineFallback}>{mainInline.map(renderInlineRelation)}</Suspense>
                                </div>
                            )}
                            {(isCreate || record) && extraRelations.length > 0 && (
                                <div className="mt-4 grid grid-cols-1 gap-4" data-slot="more-relations">
                                    <Suspense fallback={inlineFallback}>
                                        {extraRelations.map(rel =>
                                            placeOf(rel) === 'fold' ? (
                                                <RelationFold
                                                    key={rel.name}
                                                    label={rel.label || rel.name}
                                                    count={(inlineLoaded[rel.name] ? inlineRows[rel.name]?.length : relationCounts[rel.name]) ?? undefined}
                                                    forceOpen={hasInlineError(rel)}
                                                >
                                                    {renderRelation(rel, true)}
                                                </RelationFold>
                                            ) : (
                                                <div key={rel.name}>{renderRelation(rel, false)}</div>
                                            ),
                                        )}
                                    </Suspense>
                                </div>
                            )}
                            {!isCreate && record && audit && (
                                <AuditInfo
                                    record={record}
                                    audit={audit}
                                    timeZone={timeZone}
                                    className="mt-6 border-t pt-3"
                                />
                            )}
                        </CurrencyContext.Provider>
                        </TimeZoneContext.Provider>
                        </ImageUrlContext.Provider>
                        </ModelContext.Provider>
                    ) : null}
                </div>

                <DialogFooter className="p-4 border-t shrink-0 sm:justify-between max-md:pb-[max(1rem,env(safe-area-inset-bottom))] max-md:[&_button]:min-h-11">
                    {isView && onOpenFullPage ? (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground"
                            onClick={() => { onOpenChange(false); onOpenFullPage() }}
                        >
                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                            Ver página completa
                        </Button>
                    ) : <span />}
                    <div className="flex items-center gap-2 max-sm:[&>button]:flex-1">
                        {/* Wizard "Anterior" replaces Cancel from the second step
                            on; the first step still shows Cancel. */}
                        {isSteps && clampedStep > 0 ? (
                            <Button variant="outline" onClick={goBackStep} disabled={saving || deleting}>
                                {t('dynamic.previous', { defaultValue: 'Anterior' })}
                            </Button>
                        ) : (
                            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving || deleting}>
                                {cancelLabel}
                            </Button>
                        )}
                        {isView && onDelete && (
                            <Button
                                variant="destructive"
                                onClick={handleDelete}
                                disabled={deleting || loading}
                            >
                                {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {deleting ? t('dynamic.deleting', { defaultValue: 'Eliminando...' }) : t('dynamic.delete_confirm', { defaultValue: 'Eliminar' })}
                            </Button>
                        )}
                        {isView && onEdit && (
                            <Button onClick={onEdit} disabled={deleting || loading}>
                                {t('dynamic.edit', { defaultValue: 'Editar' })}
                            </Button>
                        )}
                        {/* Non-final wizard step → "Siguiente" validates the step
                            and advances instead of submitting. The last step (and
                            every non-wizard form) keeps the real submit button. */}
                        {isEditable && isSteps && !isLastStep && (
                            <Button type="button" onClick={goNextStep} disabled={saving || loading}>
                                {t('dynamic.next', { defaultValue: 'Siguiente' })}
                            </Button>
                        )}
                        {isEditable && (!isSteps || isLastStep) && (
                            <Button
                                type="submit"
                                form={formId}
                                disabled={saving || loading}
                            >
                                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {saving ? submittingLabel : texts.submitLabel}
                            </Button>
                        )}
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
        </RecordDialogModelContext.Provider>
    )
}

function LoadingSkeleton() {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex flex-col gap-1.5">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-9 w-full" />
                </div>
            ))}
        </div>
    )
}

interface FieldRowProps {
    field: FieldDef
    record: any
    value: any
    mode: 'view' | 'edit' | 'create'
    onChange: (val: any) => void
    /** Patches several form values at once (forwarded to host field widgets). */
    setValues?: (patch: Record<string, any>) => void
    /** Localized validation error for this field, shown in red under the input. */
    error?: string
    /**
     * Caller-forced lock (via `lockedFields`), independent of `field.readonly`.
     * Renders the same disabled/muted input as an edit-mode readonly field, but
     * applies on CREATE — where a plain `readonly` field would be excluded
     * instead. The seeded `value` (from `defaults`) still submits.
     */
    locked?: boolean
}

function FieldRow({ field, record, value, mode, onChange, setValues, error, locked }: FieldRowProps) {
    // A `readonly` field is server/system-generated (e.g. the GitHub addon's
    // `number`/`github_url`, filled by the API after the outbound create). On
    // CREATE it is excluded from the form entirely (see `visibleFields`); on EDIT
    // it stays visible but is NOT editable — rendered as a disabled, muted input
    // so the user sees its value without being able to change it. View mode keeps
    // the rich read-only renderer. `locked` forces the same disabled rendering on
    // CREATE for a caller-specified field (see `lockedFields`).
    const isEditReadonly = (mode === 'edit' && !!field.readonly) || !!locked
    const { t } = useTranslation()
    // Único por instancia (dos diálogos abiertos con el mismo campo no chocan).
    const labelId = `${useId()}-label`

    return (
        <div className="flex flex-col gap-1.5" data-aby-field={field.key}>
            <Label id={labelId} className="text-sm font-medium text-foreground/80">
                {localizeFieldLabel(field.label, t)}
                {field.required && mode !== 'view' && !isEditReadonly && (
                    <span className="text-destructive ml-0.5">*</span>
                )}
            </Label>

            {mode === 'view' ? (
                <ViewValue field={field} value={value} record={record} />
            ) : isEditReadonly ? (
                <ReadonlyEditField field={field} value={value} />
            ) : (
                <EditField field={field} value={value} onChange={onChange} setValues={setValues} record={record} invalid={!!error} error={error} labelId={labelId} />
            )}

            {error && mode !== 'view' && (
                <p className="text-destructive text-xs mt-1">{error}</p>
            )}

            {mode === 'edit' && !isEditReadonly && record && isUnreadableColumn(field, (k) => resolvePath(record, k)) && (
                <p className="text-muted-foreground text-xs mt-1" data-aby-unreadable={field.key}>
                    {t('dynamic.field_unreadable', {
                        defaultValue: 'No tienes permiso para ver este campo. Déjalo vacío para conservar el valor actual.',
                    })}
                </p>
            )}
        </div>
    )
}

// ReadonlyEditField — the edit-mode rendering of a `readonly` (system-generated)
// field: a disabled, muted input that shows the current value without allowing
// edits. Booleans render as a disabled switch to match their editable
// counterpart; everything else renders the formatted display value in a disabled
// text input.
const inlineFallback = <div role="status" aria-busy="true" className="h-24 animate-pulse rounded-md bg-muted" data-slot="inline-relations-loading" />
const noopChange = () => {}
/** Ver: el widget de relación recibe `onChange` por contrato, pero en solo lectura nunca lo llama. */
const noopRows = () => {}

export function ReadonlyEditField({ field, value }: { field: FieldDef; value: any }) {
    useFieldWidgetRegistryVersion()
    const HostWidget = getFieldWidget(field.widget)
    if (HostWidget) {
        return (
            <HostWidgetBoundary name={String(field.widget)} resetKeys={[HostWidget]}>
                <HostWidget field={field as unknown as ActionFieldDef} value={value} onChange={noopChange} disabled />
            </HostWidgetBoundary>
        )
    }
    if (field.type === 'boolean' || field.type === 'checkbox' || typeof value === 'boolean') {
        if (value === null || value === undefined || value === '') {
            return (
                <div className="flex items-center gap-2 py-1">
                    <NullBooleanMark className="text-sm text-muted-foreground" />
                </div>
            )
        }
        return (
            <div className="flex items-center gap-2 py-1">
                <Switch checked={!!value} disabled />
                <span className="text-sm text-muted-foreground">{value ? 'Sí' : 'No'}</span>
            </div>
        )
    }
    const fieldRef = getFieldRef(field as ActionFieldDef)
    if (fieldRef || field.searchEndpoint) {
        return <ReadonlyRelationField field={field} value={value} fieldRef={fieldRef} />
    }
    const display = formatDisplayValue(value, field)
    return <Input value={display === '—' ? '' : display} disabled readOnly className="text-muted-foreground" />
}

// ReadonlyRelationField — a locked/readonly FK field (customer_id, category_id…)
// resolves the record's label instead of showing the raw id, mirroring
// RelationViewValue's lookup but rendered as a disabled input to match the rest
// of ReadonlyEditField.
function ReadonlyRelationField({
    field,
    value,
    fieldRef,
}: {
    field: FieldDef
    value: any
    fieldRef?: string
}) {
    const rawVal = value && typeof value === 'object' ? (value.value ?? value.id) : value
    const needResolve = fieldRef != null || !!field.searchEndpoint
    const { options } = useOptionsResolver({
        modelKey: '',
        fieldKey: 'id',
        ref: fieldRef,
        endpoint: fieldRef ? undefined : field.searchEndpoint,
        query: '',
        limit: 50,
        enabled: needResolve && rawVal != null && rawVal !== '',
    })
    const resolved = options.find(o => String(o.id) === String(rawVal))
    const display = resolved?.label ?? (rawVal != null && rawVal !== '' ? String(rawVal) : '')
    return <Input value={display} disabled readOnly className="text-muted-foreground" />
}

// RelationViewValue — read-only FK lead. Resolves the relation's label + image
// from (1) the sibling object the table served, then (2) the canonical options
// endpoint, and renders an OptionLead (thumbnail / icon / color dot) + label.
// When `stack` is true (`display: "image_stack"`), the landscape mark sits ON
// TOP of the label — wide logos (brand marks) fit without cropping.
function RelationViewValue({
    field,
    value,
    record,
    stack = false,
}: {
    field: FieldDef
    value: any
    record: any
    stack?: boolean
}) {
    const getImageUrl = useContext(ImageUrlContext)
    const sib = relationSiblingValue(field, record)
    const sibLabel = typeof sib === 'string' ? sib : objectLabel(sib)
    const sibImage = pickImage(sib)
    // The raw FK id, tolerating an inline resolved object as the value itself.
    const rawVal = value && typeof value === 'object' ? (value.value ?? value.id) : value
    const inlineLabel = sibLabel ?? objectLabel(value)
    const inlineImage = sibImage ?? pickImage(value)

    const fieldRef = getFieldRef(field as ActionFieldDef)
    // Only resolve over the network when we still lack both label and image and
    // there is something to look up.
    const needResolve = !inlineLabel && !inlineImage && !!(fieldRef || field.searchEndpoint) && rawVal != null && rawVal !== ''
    const { options } = useOptionsResolver({
        modelKey: '',
        fieldKey: 'id',
        ref: fieldRef,
        endpoint: fieldRef ? undefined : field.searchEndpoint,
        query: '',
        limit: 50,
        enabled: needResolve,
    })
    const resolved = options.find(o => String(o.id) === String(rawVal))

    const label =
        inlineLabel ??
        resolved?.label ??
        (rawVal != null && rawVal !== '' && !isNilUuid(rawVal) ? String(rawVal) : undefined)
    const image = inlineImage ?? resolved?.image ?? undefined

    if (!label && !image) {
        return <p className="text-sm py-1 text-muted-foreground">—</p>
    }

    if (stack) {
        return (
            <div className="py-1">
                <ImageStack
                    src={image || undefined}
                    label={label}
                    getImageUrl={getImageUrl}
                    size="lg"
                />
            </div>
        )
    }

    const lead: Pick<ResolvedOption, 'image' | 'color' | 'icon' | 'label'> = {
        image: image ? getImageUrl(image) : null,
        color: resolved?.color ?? null,
        icon: resolved?.icon ?? null,
        // Carry the label so an imageless reference falls back to its initials
        // avatar (shared InitialsAvatar via OptionLead) instead of a blank lead.
        label: label ?? '',
    }

    return (
        <div className="flex items-center gap-2 py-1">
            <OptionLead option={lead} size={24} />
            <span className="text-sm">{label ?? '—'}</span>
        </div>
    )
}

export function ViewValue({
    field,
    value: rawValue,
    record,
    getImageUrl: getImageUrlProp,
    timeZone: timeZoneProp,
    currency: currencyProp,
    model,
}: {
    field: FieldDef
    value: any
    record: any
    /** Model key; lets the host origin resolver name legacy system rows. */
    model?: string
    /** Optional override; when omitted falls back to the nearest provider/identity. */
    getImageUrl?: GetImageUrl
    /** Optional override; when omitted falls back to the nearest provider. */
    timeZone?: string
    /** Optional override; when omitted falls back to the nearest provider. */
    currency?: string
}) {
    const { t, i18n } = useTranslation()
    const numberLocale = useNumberLocale(i18n.language)
    const systemActor = useSystemActor()
    const ctxImageUrl = useContext(ImageUrlContext)
    const ctxTimeZone = useContext(TimeZoneContext)
    const ctxCurrency = useContext(CurrencyContext)
    const getImageUrl = getImageUrlProp ?? ctxImageUrl
    const timeZone = timeZoneProp ?? ctxTimeZone
    const currency = currencyProp ?? ctxCurrency

    // Declarative display hint the backend stamps (mirrors the table column's
    // `cellStyle`). The table renders each cell off `cellStyle ?? type`; the
    // detail view keys off the SAME resolved renderer so both stay in lock-step
    // (a `datetime` display on a numeric column, a `url` display on a text
    // column, a `status`/`badge` pill, …).
    const renderAs = field.cellStyle ?? field.type

    // created_by / avatar resolver sibling → name (+ avatar) instead of "—".
    if (
        field.type === 'avatar' ||
        renderAs === 'avatar' ||
        renderAs === 'creator' ||
        renderAs === 'user' ||
        field.key === 'created_by' ||
        field.key === 'created_by_id'
    ) {
        const isCreatedByField =
            field.key === 'created_by' ||
            field.key === 'created_by_id' ||
            (typeof field.key === 'string' && field.key.startsWith('created_by.')) ||
            renderAs === 'creator'
        // Provenance: person with the agent, the agent alone, the system or an
        // integration with its origin (kernel `provenance`).
        if (isCreatedByField && (hasSpecialAuthorship(record) || readProvenance(record))) {
            return (
                <div className="py-1">
                    <AuthorshipCell row={record} model={model} variant="inline" />
                </div>
            )
        }
        const user = createdBySibling(rawValue, record)
        if (user) {
            return (
                <div className="flex items-center gap-2 py-1">
                    {user.avatar ? (
                        <img src={getImageUrl(String(user.avatar))} alt={user.name ?? ''} className="h-6 w-6 rounded-full object-cover" />
                    ) : null}
                    <span className="text-sm">{user.name ?? user.email ?? '—'}</span>
                </div>
            )
        }
        // Null created_by on a creator/created_by field = system actor, same
        // contract as the table cell (resolveMissingActorLabel).
        const isCreatedBy =
            field.key === 'created_by' ||
            field.key === 'created_by_id' ||
            (typeof field.key === 'string' && field.key.startsWith('created_by.')) ||
            renderAs === 'creator'
        if (isCreatedBy) {
            return <p className="text-sm py-1">{systemActor?.name || t('common.system', { defaultValue: 'Sistema' })}</p>
        }
        return <p className="text-sm py-1 text-muted-foreground">—</p>
    }

    // Nil/zero UUID (unset nullable FK serialized as all-zeros) → empty marker.
    if (isNilUuid(rawValue)) {
        return <p className="text-sm py-1 text-muted-foreground">—</p>
    }

    const value = normalizeNilUuid(rawValue)

    // Landscape stack on a relation FK (brand marks, product cards): image ON
    // TOP, label UNDERNEATH. Checked before the default relation lead so a
    // `display: "image_stack"` FK does not fall through to the side-by-side chip.
    if (renderAs === 'image_stack' && looksLikeForeignKey(field)) {
        return <RelationViewValue field={field} value={value} record={record} stack />
    }

    // Relation (search / dynamic_select / ref / uuid *_id FK) → resolved
    // thumbnail + label. Plain text `*_id` columns (external_id, …) stay text.
    if (looksLikeForeignKey(field)) {
        return <RelationViewValue field={field} value={value} record={record} />
    }

    // The value is itself a resolved object the backend served inline — render
    // its label/name, never the raw JSON.
    const inlineLabel = objectLabel(value)
    if (inlineLabel !== undefined) {
        return <p className="text-sm py-1">{inlineLabel}</p>
    }

    if (field.type === 'boolean' || field.type === 'checkbox' || typeof value === 'boolean') {
        // NULL no es «No»: se pinta «—» (misma convención que formatDisplayValue).
        if (value === null || value === undefined || value === '') {
            return <p className="text-sm py-1"><NullBooleanMark /></p>
        }
        return (
            <div className="flex items-center gap-2 py-1">
                <Switch checked={!!value} disabled />
                <span className="text-sm text-muted-foreground">
                    {value ? 'Sí' : 'No'}
                </span>
            </div>
        )
    }

    if (field.type === 'color') {
        return value ? (
            <div className="flex items-center gap-2">
                <div className="h-5 w-5 rounded-full border shadow-sm" style={{ backgroundColor: value }} />
                <span className="text-sm">{value}</span>
            </div>
        ) : (
            <p className="text-sm py-1 text-muted-foreground">-</p>
        )
    }

    // Landscape stack for image/logo URL columns (and `type: image` with
    // `cellStyle: image_stack`). Wide marks sit above an optional caption.
    if (renderAs === 'image_stack') {
        if (value && isLucideIconName(value)) {
            return <IconNameViewValue name={value} />
        }
        const labelField =
            (field.styleConfig &&
                (field.styleConfig.label_field as string | undefined)) ||
            (field.styleConfig && (field.styleConfig.labelField as string | undefined))
        let caption: string | undefined
        if (labelField && record && typeof record === 'object') {
            const raw = (record as Record<string, unknown>)[labelField]
            if (raw != null && String(raw) !== '') caption = String(raw)
        }
        return value || caption ? (
            <div className="py-1">
                <ImageStack
                    src={value ? String(value) : undefined}
                    label={caption}
                    getImageUrl={getImageUrl}
                    size="lg"
                />
            </div>
        ) : (
            <p className="text-sm py-1 text-muted-foreground">Sin imagen</p>
        )
    }

    // Explicit `type: 'icon'`: any stored icon format via the universal resolver.
    if (renderAs === 'icon') {
        const empty = <p className="text-sm py-1 text-muted-foreground">-</p>
        if (!value) return empty
        return (
            <div className="py-1">
                <Icon
                    name={value}
                    className="h-6 w-6"
                    fallback={empty}
                    resolveImageSrc={(src) => (/^(?:data:|https?:)/i.test(src) ? src : getImageUrl(src))}
                />
            </div>
        )
    }

    if (field.type === 'image' || renderAs === 'image') {
        if (isLucideIconName(value)) {
            return <IconNameViewValue name={value} />
        }
        return value ? (
            <img src={getImageUrl(String(value))} alt={field.label} className="h-16 w-16 rounded-lg object-cover border" />
        ) : (
            <p className="text-sm py-1 text-muted-foreground">Sin imagen</p>
        )
    }

    // Icon-name column served as plain text (the table infers cellStyle image,
    // but the detail/modal field keeps the storage type): render the glyph.
    if (
        isLucideIconName(value) &&
        typeof field.key === 'string' &&
        (field.key === 'icon' || field.key.endsWith('_icon'))
    ) {
        return <IconNameViewValue name={value} />
    }

    // URL/link display (matches the table's `url`/`link` cell). Triggers on the
    // stamped display type — not just the storage `type` — so a text column
    // carrying `cellStyle:'url'` (e.g. `github_url`) renders as a clickable
    // external link, opening in a new tab, truncated.
    if ((renderAs === 'url' || renderAs === 'link') && value) {
        // Shared media renderer (same as the table cell): an image URL shows a
        // larger inline thumbnail, a file a chip, else a compact link chip with
        // a smart label — never the raw 120-char URL.
        return (
            <div className="py-1">
                <MediaValue
                    url={String(value)}
                    getImageUrl={getImageUrl}
                    label={field.styleConfig?.label as string | undefined}
                    icon={field.styleConfig?.icon as string | undefined}
                    thumbHeight={200}
                    maxLabelWidth={360}
                />
            </div>
        )
    }

    // Money → org-currency string. Detected by the backend `cellStyle:'currency'`
    // stamp or a numeric value whose key matches the money heuristic (fallback
    // mirroring the table cell + backend `inferDisplayCellStyle`).
    if (isMoneyField(field, value)) {
        // Currency of THIS record (`currency_field`, stamped by the kernel), else the
        // field's fixed currency, else the scope currency; honours `minor_units`/`decimals`
        // and never throws on an invalid code.
        const formatted = formatMoney(value, rowCurrency(field, record, currency), {
            decimals: styleCfg(field, 'decimals') ?? 2,
            minorUnits: styleCfg(field, 'minor_units', 'minorUnits') === true,
            locale: numberLocale || 'es',
        })
        if (formatted) return <p className="text-sm py-1 tabular-nums">{formatted}</p>
    }

    // Date/datetime/timestamp → tz-aware format. `date` pins to UTC (calendar
    // day); instants render in the org timezone with a full-precision tooltip.
    // Keys off the display type (`cellStyle ?? type`) so a numeric/epoch column
    // stamped `datetime` (e.g. `synced_at`) formats as a date, never raw digits.
    if (
        renderAs === 'date' ||
        renderAs === 'datetime' ||
        renderAs === 'timestamp' ||
        renderAs === 'timestamptz'
    ) {
        const dateRenderAs = renderAs === 'date' ? 'date' : renderAs
        const formatted = formatDateCell(value, dateRenderAs, es, timeZone)
        if (formatted) {
            return (
                <p className="text-sm py-1" title={formatted.title}>
                    {formatted.display}
                </p>
            )
        }
        return <p className="text-sm py-1 text-muted-foreground">—</p>
    }

    // Enum/option field with served options → the SAME colored/iconed pill the
    // table renders (shared `OptionBadge`): resolved color, thumbnail/icon and
    // the localized option label (e.g. "Almacenable" instead of "storable").
    const opt = servedOption(field, value)
    if (opt) {
        return (
            <div className="py-1">
                <OptionBadge
                    option={{
                        value: String(opt.value ?? value ?? ''),
                        label: opt.label,
                        color: opt.color ?? undefined,
                        icon: opt.icon ?? undefined,
                        image: opt.image ?? undefined,
                    }}
                    getImageUrl={getImageUrl}
                />
            </div>
        )
    }

    // Array of scalars / label objects (e.g. github `labels`, tags, a
    // group-badge list) → a row of pills, mirroring the table's `tags` /
    // `relation-badge-list` cells. Checked before the structured-object branch
    // so a flat label array never renders as a mini-table.
    if (
        Array.isArray(value) &&
        (renderAs === 'tags' ||
            renderAs === 'relation-badge-list' ||
            value.every((v) => v === null || typeof v !== 'object' || 'label' in v || 'name' in v))
    ) {
        return <BadgeListViewValue items={value} getImageUrl={getImageUrl} />
    }

    // Status / badge / select display with no served option list — a bare enum
    // token (e.g. a kanban `stage` like "backlog"). Render a colored pill with a
    // semantic/value-derived color and a localized-or-humanized label, matching
    // the table's `status`/`badge` cells.
    if (
        (renderAs === 'status' ||
            renderAs === 'badge' ||
            renderAs === 'select' ||
            renderAs === 'option') &&
        value !== null &&
        value !== undefined &&
        typeof value !== 'object'
    ) {
        return <StatusBadgeViewValue field={field} value={value} t={t} />
    }

    // Structured value (jsonb column, e.g. fiscal_data) with no label/name/title
    // to surface — render readable key/value pairs instead of falling through to
    // String(value) ("[object Object]").
    if (value !== null && typeof value === 'object') {
        return (
            <StructuredViewValue
                value={value}
                field={field}
                locale={numberLocale}
                t={t}
            />
        )
    }

    const display = formatDisplayValue(value, field)
    // Free text may embed URLs (a github body, notes, a long-text field). Turn
    // them into rich chips / inline thumbnails with the shared linkifier instead
    // of showing raw URLs — the rest of the text is preserved verbatim.
    const hasUrl = display !== '—' && /(https?:\/\/|www\.)\S/i.test(display)

    if (field.type === 'textarea' || renderAs === 'textarea' || renderAs === 'long-text') {
        return (
            <p className="text-sm whitespace-pre-wrap rounded-md bg-muted/40 p-3 min-h-[60px] [&_img]:my-1">
                {hasUrl ? (
                    <RichText text={display} getImageUrl={getImageUrl} imageHeight={200} />
                ) : (
                    display
                )}
            </p>
        )
    }

    return (
        <p className="text-sm py-1">
            {hasUrl ? (
                <RichText text={display} getImageUrl={getImageUrl} imageHeight={160} />
            ) : (
                display
            )}
        </p>
    )
}

// IconNameViewValue — read view for a column whose value is a lucide icon name
// (an addon's `icon` column): the glyph plus the name, so the value stays
// copyable/recognizable next to its rendering.
function IconNameViewValue({ name }: { name: string }) {
    return (
        <div className="flex items-center gap-2 py-1">
            <div className="h-8 w-8 flex items-center justify-center rounded bg-muted">
                <DynamicIcon name={name} className="h-4 w-4" />
            </div>
            <span className="text-sm text-muted-foreground">{name}</span>
        </div>
    )
}

// StatusBadgeViewValue — a bare enum/status token (no served option list) as a
// colored pill: a semantic/value-derived color (same `statusColorFor` the table
// uses) plus a localized-or-humanized label. Mirrors the table's `status`/
// `badge` cell so a kanban `stage` ("backlog") reads as a colored, translated
// badge instead of the raw token.
function StatusBadgeViewValue({
    field,
    value,
    t,
}: {
    field: FieldDef
    value: any
    t: (key: string, options?: any) => string
}) {
    const isDark = useIsDarkTheme()
    const token = String(value)
    // Prefer an explicit per-option color served on the field (metadata.stages /
    // options), else derive a semantic color from the token.
    const declared = field.options?.find((o) => String(o.value) === token)
    const color = declared?.color || statusColorFor(token)
    // Localized label: the option's already-localized label wins, then a manifest
    // i18n key matching the raw token, then a humanized fallback.
    const label =
        declared?.label ?? t(token, { defaultValue: humanizeToken(token) })
    return (
        <div className="py-1">
            <Badge
                variant="outline"
                className="border-0 flex w-fit items-center gap-1"
                style={generateBadgeStyles(color, { isDark })}
            >
                {label}
            </Badge>
        </div>
    )
}

// BadgeListViewValue — an array of scalars / label objects as a row of pills
// (github `labels`, tags, a group-badge list). Objects carrying a `color` render
// as colored `OptionBadge`s; plain strings render as neutral secondary pills.
function BadgeListViewValue({
    items,
    getImageUrl,
}: {
    items: any[]
    getImageUrl: GetImageUrl
}) {
    if (!items || items.length === 0) {
        return <p className="text-sm py-1 text-muted-foreground">—</p>
    }
    return (
        <div className="flex flex-wrap gap-1 py-1">
            {items.map((item, i) => {
                if (item !== null && typeof item === 'object') {
                    const opt: DisplayOption = {
                        value: String(item.value ?? item.id ?? item.name ?? item.label ?? i),
                        label: String(item.label ?? item.name ?? item.value ?? ''),
                        color: item.color ?? undefined,
                        icon: item.icon ?? undefined,
                        image: item.image ?? item.avatar ?? undefined,
                    }
                    return <OptionBadge key={i} option={opt} getImageUrl={getImageUrl} />
                }
                return (
                    <Badge key={i} variant="secondary" className="w-fit">
                        {String(item)}
                    </Badge>
                )
            })}
        </div>
    )
}

// StructuredViewValue renders a jsonb object/array that has no resolvable label.
// It delegates to the shared `CollectionCell` in `'inline'` mode so the detail
// view gets the SAME pro rendering as the table: a declared `item_fields` schema
// drives localized headers + resolved ref labels (the injected `{value,label}`
// sibling) for line-items; without a schema it falls back to a localized
// key→value pair list / mini-table — never raw `JSON.stringify`. Empty arrays /
// empty objects keep the "—" marker (CollectionCell renders a muted dash, which
// we normalize to the em-dash the detail view uses elsewhere).
function StructuredViewValue({
    value,
    field,
    locale,
    t,
}: {
    value: any
    field?: FieldDef
    locale?: string
    t?: (key: string, options?: any) => string
}) {
    const getImageUrl = useContext(ImageUrlContext)
    const isEmpty =
        value === null ||
        value === undefined ||
        value === '' ||
        (Array.isArray(value) && value.length === 0) ||
        (typeof value === 'object' &&
            !Array.isArray(value) &&
            Object.keys(value).length === 0)
    if (isEmpty) {
        return <p className="text-sm py-1 text-muted-foreground">—</p>
    }
    // Line-items arrays with a declared itemFields schema → mini-table.
    // Plain objects (PAC provider_data, fiscal_data bags) → readable key/value
    // list; nested objects/arrays render as pretty JSON instead of `key: {…}`
    // stubs that looked broken in fiscal detail modals.
    const hasItemFields = !!(field?.itemFields ?? field?.item_fields)
    if (
        !hasItemFields &&
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
    ) {
        return <JsonObjectViewValue value={value as Record<string, unknown>} />
    }
    return (
        <div className="text-sm py-1">
            <CollectionCell
                value={value}
                itemFields={field?.itemFields ?? field?.item_fields}
                variant="inline"
                locale={locale}
                t={t}
                getImageUrl={getImageUrl}
            />
        </div>
    )
}

/** Flatten a jsonb/object bag into labeled rows; nest as pretty JSON. */
function JsonObjectViewValue({ value }: { value: Record<string, unknown> }) {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined)
    if (entries.length === 0) {
        return <p className="text-sm py-1 text-muted-foreground">—</p>
    }
    return (
        <dl className="grid gap-2 py-1 text-sm">
            {entries.map(([key, raw]) => {
                const label = humanizeToken(key)
                const isNest =
                    raw !== null &&
                    typeof raw === 'object' &&
                    !(raw instanceof Date)
                return (
                    <div key={key} className="min-w-0">
                        <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            {label}
                        </dt>
                        <dd className="mt-0.5 break-words text-foreground">
                            {isNest ? (
                                <pre className="max-h-48 overflow-auto rounded-md bg-muted/40 p-2 text-[11px] leading-relaxed whitespace-pre-wrap">
                                    {JSON.stringify(raw, null, 2)}
                                </pre>
                            ) : raw === null || raw === '' ? (
                                <span className="text-muted-foreground">—</span>
                            ) : (
                                String(raw)
                            )}
                        </dd>
                    </div>
                )
            })}
        </dl>
    )
}

export function EditField({ field, value, onChange, setValues, record, invalid, error, labelId }: {
    field: FieldDef
    /** id de la etiqueta visible (FieldRow); el control de tres estados la referencia. */
    labelId?: string
    value: any
    onChange: (val: any) => void
    /** Patches several form values at once (forwarded to host field widgets). */
    setValues?: (patch: Record<string, any>) => void
    /** The full record being edited — supplies FK relation siblings + line-items. */
    record?: any
    /** When true, paint the control with a destructive border (Laravel-style). */
    invalid?: boolean
    /** Validation message, forwarded to a host-registered field widget. */
    error?: string
}) {
    const invalidCls = invalid
        ? 'border-destructive ring-1 ring-destructive/30 focus-visible:ring-destructive aria-invalid:border-destructive'
        : undefined

    const { t, i18n } = useTranslation()
    const numberLocale = useNumberLocale(i18n.language)
    const editFieldImageUrl = useContext(ImageUrlContext)
    const dialogModel = useContext(RecordDialogModelContext)

    // Host-registered widget (`widget: "<name>"`) wins over every built-in and
    // type-based branch. Unregistered names fall through untouched.
    useFieldWidgetRegistryVersion()
    const HostWidget = getFieldWidget(field.widget)
    if (HostWidget) {
        return (
            <HostWidgetBoundary name={String(field.widget)} resetKeys={[HostWidget]}>
                <HostWidget
                    field={field as unknown as ActionFieldDef}
                    value={value}
                    onChange={onChange}
                    setValues={setValues}
                    error={error}
                    record={record}
                />
            </HostWidgetBoundary>
        )
    }

    // Jsonb line-items columns (e.g. Transfer.items) are action-built documents:
    // editing the array field-by-field is out of scope. Render them READ-ONLY
    // with the same inline table the detail view uses — a localized, ref-resolved
    // mini-table — instead of an input that stringifies to "[object Object]".
    if (isLineItemsField(field, value)) {
        return (
            <div className="space-y-1">
                <div className="rounded-md border bg-muted/30 p-2">
                    <CollectionCell
                        value={value}
                        itemFields={fieldItemFields(field)}
                        variant="inline"
                        locale={numberLocale}
                        t={t}
                        getImageUrl={editFieldImageUrl}
                    />
                </div>
                <p className="text-[11px] text-muted-foreground">
                    {t('datatable.readOnly', { defaultValue: 'Solo lectura' })}
                </p>
            </div>
        )
    }

    // Booleano opcional (nullable): Sí / No / Sin definir. Nunca convierte un
    // NULL en `false` sin que el usuario lo elija.
    if (
        (field.type === 'boolean' || field.type === 'checkbox') &&
        usesTriState(field, record ? resolvePath(record, field.key) : undefined)
    ) {
        return (
            <div className="py-1">
                <TriStateBooleanField id={field.key} value={value} onChange={onChange} label={localizeFieldLabel(field.label, t)} labelledBy={labelId} invalid={invalid} />
            </div>
        )
    }

    if (field.type === 'boolean') {
        return (
            <div className="flex items-center gap-2 py-1">
                <Switch
                    checked={!!value}
                    onCheckedChange={onChange}
                />
                <span className="text-sm text-muted-foreground">
                    {value ? 'Sí' : 'No'}
                </span>
            </div>
        )
    }

    // Checkbox: boolean like `boolean`, rendered as a checkbox with its label.
    if (field.type === 'checkbox') {
        return (
            <div className="flex items-center gap-2 py-1">
                <Checkbox
                    checked={value === true || value === 'true'}
                    onCheckedChange={(c: boolean | 'indeterminate') => onChange(c === true)}
                    aria-invalid={invalid || undefined}
                />
            </div>
        )
    }

    // Multiselect: array of ids/values. A `ref`/`searchEndpoint` resolves options
    // remotely (same contract as `multiple`); otherwise the static `options`.
    if (field.type === 'multiselect') {
        return (
            <DynamicMultiSelectField
                field={field as ActionFieldDef}
                value={value}
                onChange={onChange}
                staticOptions={field.options}
            />
        )
    }

    // File: generic uploader (POST to the host upload endpoint, stores the
    // returned url/path). `image` / `widget: 'upload'` keep the image dropzone.
    if (field.type === 'file') {
        return <UploadField field={field as ActionFieldDef} value={value} onChange={onChange} />
    }

    if (field.type === 'textarea') {
        return (
            <Textarea
                value={value ?? ''}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)}
                placeholder={field.placeholder}
                rows={4}
                aria-invalid={invalid || undefined}
                className={invalidCls}
            />
        )
    }

    // Icon picker: the kernel serves `type: 'icon'` (or an explicit
    // `widget: 'icon'`) when the manifest column declares `widget: "icon"`.
    // This modal renderer is SEPARATE from dynamic-form's FieldRenderer, so it
    // needs its own branch — without it the field fell through to a raw text
    // input. Same lucide-search-or-upload picker used elsewhere.
    if (field.type === 'icon' || field.widget === 'icon') {
        // IconPickerField types `field` as ActionFieldDef; the modal's FieldDef
        // is structurally compatible for the props it reads (key/label/etc).
        return (
            <IconPickerField
                field={field as unknown as ActionFieldDef}
                value={value}
                onChange={onChange}
            />
        )
    }

    // Media widgets: the kernel may serve an explicit `widget: 'upload'` (or the
    // `image` type) for a file/photo column.
    if (field.type === 'image' || field.widget === 'upload') {
        return <ImageUploadField field={field} value={value} onChange={onChange} />
    }

    // Dynamic pickers: a `ref` (kernel-derived belongs_to target), an explicit
    // `widget: 'dynamic_select'`, OR a `type: 'dynamic_select'` (the kernel maps
    // any column carrying an `optionsConfig` source — e.g. `currencies` /
    // `POSOrgCurrency` — to this type) renders the SDK's async searchable picker,
    // with option thumbnails and the inline-create "+", against the options
    // endpoint resolved by `resolveOptionsSource` (ref → /api/options/<ref>,
    // else optionsConfig.source → /api/options/<source>). Without the `type`
    // check a source-backed picker with no `ref` silently degraded to a raw text
    // input. Static inline `options` are handled by the enum <Select> branch below.
    // Multi-value ref field (field.multiple:true — see DynamicMultiSelectField):
    // checked BEFORE the single-value dynamic_select branch below, which would
    // otherwise claim it too (both trigger on the same `ref`/`getFieldRef`
    // check) and render a picker that stores a single id instead of an array.
    if (getFieldRef(field as ActionFieldDef) && (field as ActionFieldDef).multiple) {
        return (
            <DynamicMultiSelectField
                field={field as ActionFieldDef}
                value={value}
                onChange={onChange}
            />
        )
    }

    if (
        (getFieldRef(field as ActionFieldDef) ||
            field.type === 'dynamic_select' ||
            field.widget === 'dynamic_select') &&
        !field.options?.length
    ) {
        const ref = getFieldRef(field as ActionFieldDef)
        // Self-FK (Customer.parent_id → Customer): nesting another "Crear Cliente"
        // on top of the open create dialog confuses operators — select only.
        const hideSelfCreate =
            !!dialogModel &&
            !!ref &&
            dialogModel.replace(/_/g, '').toLowerCase() === ref.replace(/_/g, '').toLowerCase()
        return (
            <DynamicSelectField
                field={field as ActionFieldDef}
                value={value}
                onChange={onChange}
                // Seed the trigger with the related record's NAME (from the
                // backend-injected FK sibling, key without `_id`) so an existing
                // selection shows the label, not the raw uuid — without waiting
                // for the popover to open and fetch a page.
                seedOption={fkSeedOption(field, value, record)}
                hideCreate={hideSelfCreate}
                invalid={invalid}
            />
        )
    }

    if (field.type === 'search' && field.searchEndpoint) {
        return <SearchField field={field} value={value} onChange={onChange} />
    }

    if (field.type === 'select' && field.searchEndpoint && !field.options?.length) {
        return <SearchField field={{ ...field, type: 'search' }} value={value} onChange={onChange} />
    }

    if (field.type === 'select' && field.options?.length) {
        // Long static list (or `searchable: true`): combobox with a search box.
        if (isSearchableSelect(field, field.options.length)) {
            return (
                <SearchableSelectField
                    id={field.key}
                    ariaLabel={field.label || field.key}
                    options={field.options}
                    value={value}
                    onChange={onChange}
                    required={!!field.required}
                    invalid={invalid}
                />
            )
        }
        return (
            <Select value={String(value ?? '')} onValueChange={onChange}>
                <SelectTrigger className={cn("w-full", invalidCls)} aria-invalid={invalid || undefined}>
                    <SelectValue placeholder={t('dynamic.select_placeholder', { defaultValue: 'Seleccionar...' })} />
                </SelectTrigger>
                <SelectContent>
                    {field.options.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        )
    }

    if (field.type === 'color') {
        return (
            <div className="flex items-center gap-2">
                <input
                    type="color"
                    value={value || '#6366f1'}
                    onChange={(e) => onChange(e.target.value)}
                    className="h-9 w-14 cursor-pointer rounded-md border p-1"
                />
                <Input
                    value={value || ''}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
                    placeholder="#6366f1"
                    className="flex-1 h-9"
                />
            </div>
        )
    }

    if (field.type === 'date' || field.type === 'datetime' || field.type === 'timestamp' || field.type === 'timestamptz') {
        // A pure `date` is a calendar day: read its YYYY-MM-DD as a local day so
        // UTC midnight does not render as the day before (PIT-025).
        const dateValue = field.type === 'date'
            ? parseCalendarDate(value)
            : value ? (typeof value === 'string' ? parseISO(value) : new Date(value)) : undefined
        // Treat the Go zero-time (0001-01-01) as empty so an unset date shows the
        // placeholder instead of "31 de diciembre de 1".
        const validDate =
            dateValue && !isNaN(dateValue.getTime()) && dateValue.getFullYear() > 1
                ? dateValue
                : undefined
        const clearable = !field.required && Boolean(validDate)
        const vObj =
            field.validation && typeof field.validation === 'object'
                ? (field.validation as Record<string, unknown>)
                : undefined
        const minBound = parseCalendarDate(vObj?.minDate ?? vObj?.min_date ?? (typeof vObj?.min === 'string' ? vObj.min : undefined))
        const maxBound = parseCalendarDate(vObj?.maxDate ?? vObj?.max_date ?? (typeof vObj?.max === 'string' ? vObj.max : undefined))
        const disabledDates =
            minBound && maxBound
                ? { before: minBound, after: maxBound }
                : minBound
                    ? { before: minBound }
                    : maxBound
                        ? { after: maxBound }
                        : undefined

        return (
            <div className="relative flex items-center w-full">
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            type="button"
                            variant="outline"
                            className={cn(
                                "w-full justify-start text-left font-normal h-9",
                                clearable && "pr-8",
                                !validDate && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            <span className="truncate">
                                {validDate
                                    ? format(validDate, 'PPP', { locale: es })
                                    : t('dynamic.select_date', { defaultValue: 'Seleccionar fecha' })}
                            </span>
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                            mode="single"
                            selected={validDate}
                            disabled={disabledDates}
                            onSelect={(date) => onChange(date ? format(date, 'yyyy-MM-dd') : '')}
                            locale={es}
                        />
                    </PopoverContent>
                </Popover>
                {clearable && (
                    <button
                        type="button"
                        aria-label={t('dynamic.clear_date', { defaultValue: 'Limpiar fecha' })}
                        data-clear-date=""
                        onClick={() => onChange('')}
                        className="absolute right-2 inline-flex h-5 w-5 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                        <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                )}
            </div>
        )
    }

    const inputType = field.type === 'number'
        ? 'number'
        : field.type === 'email'
            ? 'email'
            : field.type === 'password'
                ? 'password'
                : field.type === 'phone' || field.type === 'tel'
                    ? 'tel'
                    : field.type === 'time'
                        ? 'time'
                        : 'text'

    return <ScannableRecordInput field={field} value={value} onChange={onChange} inputType={inputType} invalid={invalid} className={invalidCls} />
}

/**
 * Input de texto/número del modal de crear/editar registro con opción de ESCANEO
 * por cámara. Cuando el campo declara `scan` (alias `scannable`) y el navegador
 * lo soporta, agrega un botón de cámara: el código escaneado LLENA el input (ej.
 * el SKU/CÓDIGO al crear producto o variante) y el escáner queda abierto para
 * corregir/reintentar. Sin el flag o sin soporte, es un Input normal.
 *
 * NOTA: este modal renderer es SEPARADO del FieldRenderer de dynamic-form, por
 * eso el escaneo se cablea también acá (si no, el auto-CRUD de crear producto
 * nunca mostraba el botón).
 */
function ScannableRecordInput({
    field,
    value,
    onChange,
    inputType,
    invalid,
    className,
}: {
    field: FieldDef
    value: any
    onChange: (val: any) => void
    inputType: string
    invalid?: boolean
    className?: string
}) {
    const [scanOpen, setScanOpen] = useState(false)
    // El botón de escaneo aparece siempre que el campo declara `scan` (como el
    // POS), sin esconderse por `isCameraScanSupported()`. El BarcodeScanner ya
    // muestra un mensaje amable cuando el navegador no tiene cámara.
    const scanEnabled = !!(
        (field as { scan?: boolean; scannable?: boolean }).scan ??
        (field as { scan?: boolean; scannable?: boolean }).scannable
    )
    const input = (
        <Input
            type={inputType}
            value={value ?? ''}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                onChange(
                    inputType === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value,
                )
            }
            placeholder={field.placeholder}
            autoComplete={inputType === 'password' ? 'new-password' : undefined}
            aria-invalid={invalid || undefined}
            className={className}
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

function ImageUploadField({ field, value, onChange }: { field: FieldDef; value: any; onChange: (val: any) => void }) {
    const { t } = useTranslation()
    const api = useApi()
    const model = useContext(ModelContext)
    const getImageUrl = useContext(ImageUrlContext)
    const [uploading, setUploading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [dragging, setDragging] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)
    const { accept: declaredAccept, maxSize } = getUploadConfig(field as ActionFieldDef)
    const accept = declaredAccept || 'image/*'

    async function upload(file: File) {
        const rejected = validateUploadFile(file, { accept: declaredAccept, maxSize })
        if (rejected) {
            const msg =
                rejected === 'type'
                    ? t('common.upload.invalid_type', { defaultValue: 'File type not allowed.' })
                    : t('common.upload.too_large', {
                          mb: ((maxSize ?? 0) / (1024 * 1024)).toFixed(1),
                          defaultValue: 'File too large (max {{mb}} MB).',
                      })
            setError(msg)
            toast.error(msg)
            if (inputRef.current) inputRef.current.value = ''
            return
        }
        setError(null)
        setUploading(true)
        try {
            const formData = new FormData()
            formData.append('file', file)
            formData.append('folder', model || 'uploads')
            const res = await api.post('/upload', formData)
            const url = res.data?.data?.url || res.data?.url
            if (url) onChange(url)
        } catch {
            toast.error(t('dynamic.image_upload_error', { defaultValue: 'No se pudo subir la imagen' }))
        } finally {
            setUploading(false)
            if (inputRef.current) inputRef.current.value = ''
        }
    }

    function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        if (!file) return
        void upload(file)
    }

    return (
        <div className="grid gap-1.5">
            <div
                className="flex items-center gap-3"
                onDragOver={(e) => {
                    // Siempre preventDefault: si no, el navegador abre el archivo soltado.
                    e.preventDefault()
                    if (value || uploading) return
                    setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault()
                    setDragging(false)
                    const dropped = e.dataTransfer?.files?.[0]
                    if (!dropped || value || uploading) return
                    void upload(dropped)
                }}
            >
                {value ? (
                    <div className="relative">
                        <img src={getImageUrl(String(value))} alt="" className="h-16 w-16 rounded-lg object-cover border" />
                        <button
                            type="button"
                            onClick={() => onChange('')}
                            className="absolute -top-1.5 -right-1.5 size-5 bg-destructive text-white rounded-full flex items-center justify-center hover:bg-destructive/90"
                        >
                            <XIcon className="size-3" />
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={uploading}
                        className={cn(
                            'h-16 w-16 rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 hover:border-primary/50 hover:bg-muted/50 transition-colors disabled:opacity-50',
                            dragging && 'border-primary/50 bg-muted/50',
                        )}
                    >
                        {uploading ? (
                            <Loader2 className="size-4 animate-spin text-muted-foreground" />
                        ) : (
                            <Upload className="size-4 text-muted-foreground" />
                        )}
                    </button>
                )}
                <input ref={inputRef} type="file" accept={accept} onChange={handleFile} className="hidden" />
                {!value && <span className="text-xs text-muted-foreground">PNG, JPG, WebP</span>}
            </div>
            {error && (
                <span className="text-sm text-destructive" role="alert">
                    {error}
                </span>
            )}
        </div>
    )
}

function extractArray(res: any): any[] {
    const d = res.data
    if (Array.isArray(d)) return d
    if (d?.data && Array.isArray(d.data)) return d.data
    return []
}

const searchCache = new Map<string, any[]>()

function SearchField({ field, value, onChange }: { field: FieldDef; value: any; onChange: (val: any) => void }) {
    const { t } = useTranslation()
    const api = useApi()
    const [selectedLabel, setSelectedLabel] = useState('')
    const ep = field.searchEndpoint!

    useEffect(() => {
        if (!value || !ep) return
        const cached = searchCache.get(ep)
        if (cached) {
            const match = cached.find((item: any) => item.value === value || item.id === value)
            if (match) { setSelectedLabel(match.label || match.name || ''); return }
        }
        api.get(ep, { params: { search: '', limit: 50 } }).then(res => {
            const items = extractArray(res)
            searchCache.set(ep, items)
            const match = items.find((item: any) => item.value === value || item.id === value)
            if (match) setSelectedLabel(match.label || match.name || '')
        }).catch(() => {})
    }, [value, ep, api])

    // Legacy `type: search` + searchEndpoint — same <RecordPicker> as every
    // relation field; the empty query is served from the per-endpoint cache.
    const search = useCallback(async (q: string) => {
        if (!q) {
            const cached = searchCache.get(ep)
            if (cached) return cached
        }
        const items = extractArray(await api.get(ep, { params: { search: q, limit: 20 } }))
        if (!q) searchCache.set(ep, items)
        return items
    }, [api, ep])

    const itemValue = (item: any) => item.value ?? item.id
    const itemLabel = (item: any): string => item.label ?? item.name ?? ''
    const what = field.label?.toLowerCase() || ''
    return (
        <RecordPicker<any>
            search={search}
            minChars={0}
            getKey={(item) => String(itemValue(item))}
            getLabel={itemLabel}
            getDescription={(item) => item.description}
            renderLead={(item) => <OptionThumb image={item.image} name={itemLabel(item)} size={20} />}
            value={value}
            selected={value ? { value, label: selectedLabel } : null}
            renderValue={() => (
                <span className={cn('min-w-0 flex-1 truncate', !selectedLabel && 'text-muted-foreground')}>
                    {selectedLabel || t('dynamic.select_what', { what, defaultValue: `Seleccionar ${what}...` })}
                </span>
            )}
            onSelect={(item) => {
                onChange(itemValue(item))
                setSelectedLabel(itemLabel(item))
            }}
            searchPlaceholder={t('dynamic.search_what', { what, defaultValue: `Buscar ${what}...` })}
            emptyText="Sin resultados."
        />
    )
}
