import { relatedRecordTarget } from './related-record-action'
// Default `getDynamicColumns` factory used by hosts that don't need a custom
// renderer. Supports every cell type produced by kernel/dynamic metadata:
// badge (static + endpoint-loaded options), avatar/search, creator/user,
// phone, date, boolean, relation-badge-list, media-gallery, image, plus the
// declarative pro renderers url/link, email, currency, number, percent/
// progress, status, tags, color, code/truncate-text, relation (resolved FK
// chip), option/select badges, and a generic text fallback. The renderer
// resolves `cellStyle ?? type` for each column.
//
// The implementation was previously duplicated across multiple host apps
// (~550 LOC each, drifting). It now lives here so a single fix propagates
// to every host. Hosts inject app-specific URL helpers via the `helpers`
// argument so the SDK stays free of environment-bound code.

import * as React from 'react'
import { ColumnDef } from '@tanstack/react-table'
import { format, type Locale } from 'date-fns'
import { isCalendarDayValue, parseCalendarDate } from './calendar-date'
import { es, enUS } from 'date-fns/locale'
import { Calendar, Check, Copy, Mail, Minus } from 'lucide-react'
import {
    Avatar,
    AvatarFallback,
    AvatarImage,
    Badge,
    Button,
    Checkbox,
    InitialsAvatar,
} from '@asteby/metacore-ui'
import {
    DataTableColumnHeader,
    FilterableColumnHeader,
    type ColumnFilterMeta,
} from '@asteby/metacore-ui/data-table'
import {
    generateBadgeStyles,
    getInitials,
    optionColor,
    relationChipStyles,
} from '@asteby/metacore-ui/lib'
import { Progress } from './dialogs/_primitives'
import { RelativeDateCell, brandAvatarColors } from './relative-date'
import { useSystemActor } from './org-runtime-context'
import { AuthorshipCell, hasSpecialAuthorship } from './provenance'
import { formatAddressLine, getNestedValue, humanizeToken, resolveColumnOptions, styleCfg, translateMetadataLabel } from './dynamic-columns-helpers'
import { columnMoneyOptions, currencyTotalLines, formatMoney, rowCurrency } from './money'
import { objectLabel } from './dynamic-relation-helpers'
import {
    OptionBadge,
    RelationThumbnail,
    ImageStack,
    statusColorFor,
    useIsDarkTheme,
    useImageErrorGuard,
} from './display-value'
import { MediaValue } from './rich-url'
import { OptionsContext } from './options-context'
import { DynamicIcon, Icon, isLucideIconName } from './dynamic-icon'
import { CollectionCell } from './collection-cell'
import { columnCardRole } from './card-roles'
import { RelationSummaryCell } from './relation-summary-cell'
import { ChipsCell, MeterCell, SwatchCell } from './rich-cells'
import { isNilUuid, normalizeNilUuid } from './nil-uuid'
import { useOptionsResolver } from './use-options-resolver'
import { RowActionsMenu } from './row-actions-menu'
import type { TableMetadata, ColumnDefinition } from './types'
import { isColumnVisibleInTable } from './column-visibility'
import { NullBooleanMark } from './tri-state-boolean'
import type {
    ColumnFilterConfig,
    GetDynamicColumns,
    RowActionPredicate,
} from './dynamic-columns-shim'

/** Host-supplied helpers consumed by avatar/image cell renderers. */
export interface DynamicColumnsHelpers {
    /**
     * Resolves a relative or absolute media path into a renderable URL. Hosts
     * typically prepend their CDN/storage base. If omitted, paths are passed
     * through verbatim.
     */
    getImageUrl?: (path: string) => string
    /**
     * API origin used to build avatar URLs when the row carries a bare filename
     * instead of an absolute URL or sibling `.avatar` field. Usually
     * `import.meta.env.VITE_API_URL.replace('/api', '')`.
     */
    apiBaseUrl?: string
    /**
     * Optional host hook applied to the raw value of `type: 'image'` columns
     * BEFORE it is resolved (absolute URL / rooted path / bare filename +
     * basePath). Lets a host map its own storage convention (e.g. rewrite a
     * legacy prefix) without the SDK hardcoding it. Omitted = no-op.
     */
    normalizeImagePath?: (raw: string, col: ColumnDefinition) => string
}

const defaultGetImageUrl = (path: string) => path

const EmptyCell = () => <span className="text-muted-foreground">-</span>

/**
 * Resolves the currency of a column's FIGURES that carry no code of their own:
 * the column's explicit currency style wins, then the scope currency the host
 * names (a single branch). '' when neither exists: the figure then prints
 * neutral with the "sin moneda" marker, never a guessed currency.
 */
export const resolveCurrency = (col: ColumnDefinition, scopeCurrency?: string): string =>
    styleCfg(col, 'currency') || scopeCurrency || ''

const formatNumber = (
    value: number,
    opts: Intl.NumberFormatOptions,
    locale?: string,
) => new Intl.NumberFormat(locale || undefined, opts).format(value)

/**
 * Reads the column's footer-aggregate opt-in. A column opts into the table
 * footer total via its manifest `display_config.aggregate` (mapped by the
 * kernel to `styleConfig.aggregate` at runtime). Returns the aggregate kind
 * (e.g. `'sum'`) or undefined when the column carries no footer total.
 */
export const aggregateOf = (col: ColumnDefinition): string | undefined => {
    const v = styleCfg(col, 'aggregate')
    return typeof v === 'string' && v !== '' ? v : undefined
}

/**
 * Formats a footer aggregate total with the SAME rules the body cells use:
 * currency columns render through the shared `formatMoney` primitive (so
 * `minor_units` is honoured and an invalid code never throws), number columns
 * honour `styleConfig.decimals`, everything else falls back to a
 * locale-formatted number. Non-numeric/empty totals render as a dash so an
 * empty filtered set reads cleanly. `code` is the currency of THIS figure
 * (a per-currency total line); without it the column/scope currency applies.
 */
export const formatAggregateTotal = (
    col: ColumnDefinition,
    value: unknown,
    currency?: string,
    locale?: string,
    code?: string,
): string => {
    const num = typeof value === 'number' ? value : Number(value)
    if (value === null || value === undefined || isNaN(num)) return '—'
    const renderAs = col.cellStyle ?? col.type
    if (renderAs === 'currency') {
        return (
            formatMoney(num, code || resolveCurrency(col, currency), columnMoneyOptions(col, locale)) || '—'
        )
    }
    const decimals = styleCfg(col, 'decimals')
    return formatNumber(
        num,
        decimals !== undefined
            ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals }
            : {},
        locale,
    )
}

/**
 * The footer/lane lines of a column whose rows carry their own currency: one
 * formatted figure per currency (`meta.by_currency[col]`), the scope currency
 * first, the '' group (rows with no currency) last and apart as its own
 * "no currency" line. Returns null when the column has no per-currency
 * breakdown (old server, single-currency column) so the caller keeps the plain
 * total. A lone '' group is the whole column's figure and reads in the
 * column/scope currency; next to other groups it is its own marked line. Never converts: each line is in its own currency.
 */
export const formatAggregateLines = (
    col: ColumnDefinition,
    groups: Record<string, unknown> | null | undefined,
    currency?: string,
    locale?: string,
): Array<{ code: string; text: string }> | null => {
    const lines = currencyTotalLines(groups, resolveCurrency(col, currency))
    if (lines.length === 0) return null
    return lines.map((l) => ({
        code: l.code,
        // Next to real currencies the '' group prints neutral + marker: it must not borrow the scope currency.
        text:
            l.code === '' && lines.length > 1
                ? formatMoney(l.value, '', columnMoneyOptions(col, locale)) || '—'
                : formatAggregateTotal(col, l.value, currency, locale, l.code),
    }))
}

/** Same lines as plain strings (lane header, text-only callers). */
export const formatAggregateByCurrency = (
    col: ColumnDefinition,
    groups: Record<string, unknown> | null | undefined,
    currency?: string,
    locale?: string,
): string[] | null => formatAggregateLines(col, groups, currency, locale)?.map((l) => l.text) ?? null

/** Copyable monospaced text cell (code/IDs/hashes). */
const CodeCell: React.FC<{ text: string; maxLength?: number }> = ({ text, maxLength }) => {
    const [copied, setCopied] = React.useState(false)
    const display =
        maxLength && text.length > maxLength ? `${text.slice(0, maxLength)}…` : text
    const onCopy = () => {
        try {
            navigator.clipboard?.writeText(text)
            setCopied(true)
            setTimeout(() => setCopied(false), 1200)
        } catch {
            /* clipboard unavailable */
        }
    }
    return (
        <div className="group flex items-center gap-1.5">
            <code
                className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground/80"
                title={text}
            >
                {display}
            </code>
            <button
                type="button"
                onClick={onCopy}
                className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-foreground"
                aria-label="Copiar"
                title="Copiar"
            >
                {copied ? (
                    <Check className="h-3.5 w-3.5 text-green-500" />
                ) : (
                    <Copy className="h-3.5 w-3.5" />
                )}
            </button>
        </div>
    )
}

// RowActionMenuItem vive en row-actions-menu.tsx (junto al menú que lo usa);
// se re-exporta aquí por compatibilidad (dynamic-kanban, hosts).
export { RowActionMenuItem } from './row-actions-menu'

/**
 * Lifecycle column used by `requiresState`: prefer `status` (workshop, vehicles,
 * …) and fall back to `state` (purchases, inventory transfers, …). Empty string
 * is treated as missing so a blank `status` does not hide a populated `state`.
 */
const rowLifecycleState = (row: any, stageField?: string): unknown => {
    // A model with a stage machine gates its actions on the stage column, the
    // same field the kernel's checkRequiresState reads (dynamic/action.go).
    // Without this, WorkOrder actions declared with stage keys
    // (requiresState: ['reception', …]) were compared to `status` ('open') and
    // hidden in every row, so an OT could never be advanced from the UI.
    if (stageField) {
        const stage = row?.[stageField]
        if (stage !== undefined && stage !== null && stage !== '') return stage
    }
    const status = row?.status
    if (status !== undefined && status !== null && status !== '') return status
    const state = row?.state
    if (state !== undefined && state !== null && state !== '') return state
    return undefined
}

/**
 * State-machine gate for per-row actions.
 *
 * An action that declares a non-empty `requiresState` (camelCase) / `requires_state`
 * (snake_case, as served by some backends) is only surfaced for rows whose
 * lifecycle field (`status` or `state`) is contained in that array. This hides
 * e.g. "Recibir" (requiresState: ['confirmed','partial']) on a purchase order
 * still in `draft`.
 *
 * Null-safe & non-regressive:
 *   - action without requiresState (or empty array)  → always shown.
 *   - row with neither `status` nor `state`          → all actions shown.
 */
export const isActionAllowedForRowState = (action: any, row: any, stageField?: string): boolean => {
    const requires: unknown = action?.requiresState ?? action?.requires_state
    if (!Array.isArray(requires) || requires.length === 0) return true
    const status = rowLifecycleState(row, stageField)
    if (status === undefined) return true
    return requires.map(String).includes(String(status))
}

/**
 * Declarative `condition` gate for a per-row action: shows the action only when
 * the row's `field` satisfies the operator. Supports both the SDK dialect
 * (`eq` | `neq` | `in` | `not_in`) and the common host dialect
 * (`equals` | `notEquals` | `not_in`), plus the truthy/falsy family (same
 * operator set as the host's document print gate — services/document_gate.go
 * — kept in sync so a manifest author doesn't have to know which gate a given
 * contribution goes through). Nested paths (`user.verified`) are resolved via
 * `getNestedValue`. No condition → always shown.
 *
 * `default: return true` for a genuinely unknown operator is deliberate — an
 * addon shipped against a newer SDK than the host runs should degrade to
 * "always show" (worst case: an extra menu item), never to "always hide"
 * (worst case: a feature silently vanishes). That same permissiveness is why
 * `truthy`/`falsy` going unrecognized here was a real, silent bug rather
 * than a build error: confirmed live — a `condition: {field: "amount_due",
 * operator: "truthy"}` row action rendered on every row regardless of
 * amount_due, because the switch fell through to the default and nothing
 * ever signaled it wasn't actually gating anything.
 */
export const isActionConditionMet = (action: any, row: any): boolean => {
    if (!action?.condition) return true
    return evalActionCondition(action.condition, row)
}

/**
 * Evaluates one ActionCondition (or an `all`/`any` composition of them) against a row.
 * Besides the equality/membership/truthy family it supports numeric comparisons
 * (`gt` | `gte` | `lt` | `lte`: both sides coerced with Number(); a non-numeric side never matches)
 * and `all` / `any` groups (`{ operator: 'all', conditions: [...] }`), so a host can ship
 * `amount > 0 && status != 4` as data instead of an unexpressible legacy string.
 */
export const evalActionCondition = (cond: any, row: any): boolean => {
    const { field, operator, value } = cond ?? {}
    const group = String(operator ?? '').toLowerCase()
    if (group === 'all' || group === 'any') {
        const list: any[] = Array.isArray(cond.conditions) ? cond.conditions : []
        if (list.length === 0) return true
        return group === 'all' ? list.every((c) => evalActionCondition(c, row)) : list.some((c) => evalActionCondition(c, row))
    }
    if (!field) return true

    const coerce = (v: unknown): string => {
        if (v === null || v === undefined) return ''
        if (typeof v === 'boolean') return v ? 'true' : 'false'
        return String(v)
    }

    const raw = getNestedValue(row, field)
    const rowValue = coerce(raw)
    const values = (Array.isArray(value) ? value : [value]).map(coerce)
    const op = String(operator ?? '').toLowerCase()

    switch (op) {
        case 'eq':
        case 'equals':
        case '==':
            return rowValue === values[0]
        case 'neq':
        case 'notequals':
        case 'not_equals':
        case '!=':
            return rowValue !== values[0]
        case 'in':
            return values.includes(rowValue)
        case 'not_in':
        case 'notin':
            return !values.includes(rowValue)
        case 'truthy':
        case 'present':
        case 'set':
            return rowValue !== '' && rowValue !== 'false' && rowValue !== '0'
        case 'falsy':
        case 'blank':
        case 'empty':
            return rowValue === '' || rowValue === 'false' || rowValue === '0'
        case 'gt':
        case 'gte':
        case 'lt':
        case 'lte': {
            if (rowValue === '' || values[0] === '' || values[0] === undefined) return false
            const l = Number(rowValue)
            const r = Number(values[0])
            if (Number.isNaN(l) || Number.isNaN(r)) return false
            return op === 'gt' ? l > r : op === 'gte' ? l >= r : op === 'lt' ? l < r : l <= r
        }
        default:
            return true
    }
}

/**
 * Whether a per-row action should appear for `row`: both the state-machine gate
 * (`requiresState`) AND the declarative `condition` must pass. Shared by the
 * table's action column and the kanban card menu so they hide/show identically.
 */
export const isRowActionVisible = (
    action: any,
    row: any,
    stageField?: string,
    predicate?: RowActionPredicate,
): boolean => {
    if (action?.type === 'related_record' && !relatedRecordTarget(action, row)) return false
    if (!(isActionAllowedForRowState(action, row, stageField) && isActionConditionMet(action, row))) return false
    if (!predicate) return true
    // Consumer predicate: AND-ed with the metadata gates; fail-closed on throw.
    try {
        return !!predicate(action, row)
    } catch (err) {
        console.error('[metacore] isRowActionVisible predicate threw; hiding action', action?.key, err)
        return false
    }
}

/**
 * The column a model's `requiresState` gates read: the served `stage_field`
 * (or, for hosts that predate it, the `group_by` of a model with stages).
 * Undefined → the historical `status` / `state` lookup.
 */
export const lifecycleStageField = (metadata: any): string | undefined =>
    metadata?.stage_field ?? metadata?.stageField ?? (metadata?.stages?.length ? metadata?.group_by : undefined)

const lowerFirst = (value?: string) => {
    if (!value) return value
    return value.charAt(0).toLowerCase() + value.slice(1)
}

const getPathVariants = (path?: string) => {
    if (!path) return []
    const normalized = path
        .split('.')
        .map((segment) => lowerFirst(segment) || segment)
        .join('.')
    return Array.from(new Set([path, normalized])).filter(Boolean)
}

const getValueFromPathVariants = (obj: any, path?: string) => {
    if (!path) return undefined
    for (const candidate of getPathVariants(path)) {
        const value = getNestedValue(obj, candidate as string)
        if (value !== undefined && value !== null) return value
    }
    return undefined
}

const renderRelationBadges = (items: any, col: ColumnDefinition) => {
    if (!Array.isArray(items) || items.length === 0) {
        return <span className="text-muted-foreground">-</span>
    }
    return (
        <div className="flex flex-wrap gap-1">
            {items.map((item: any, idx: number) => {
                const relationTarget = col.relationPath
                    ? getValueFromPathVariants(item, col.relationPath) ?? item
                    : item
                const displaySource = relationTarget ?? item
                let displayValue =
                    col.displayField !== undefined && col.displayField !== null
                        ? getValueFromPathVariants(displaySource, col.displayField)
                        : displaySource
                if (displayValue === undefined || displayValue === null) {
                    displayValue = displaySource
                }
                const label =
                    displayValue !== undefined && displayValue !== null
                        ? String(displayValue)
                        : '-'
                let iconValue: string | undefined
                if (col.iconField) {
                    const rawIcon = getValueFromPathVariants(displaySource, col.iconField)
                    if (rawIcon !== undefined && rawIcon !== null) {
                        iconValue = String(rawIcon)
                    }
                }
                return (
                    <Badge
                        key={`${col.key}-${idx}`}
                        variant="outline"
                        className="flex items-center gap-1"
                    >
                        {iconValue && (
                            <DynamicIcon name={iconValue} className="h-3 w-3" />
                        )}
                        <span>{label}</span>
                    </Badge>
                )
            })}
        </div>
    )
}

/**
 * Read-side counterpart of `DynamicMultiSelectField` (dynamic-multi-select-
 * field.tsx): a `ref` column whose value is a plain jsonb array of target ids
 * (field.multiple:true at write time) rather than the single-FK sibling
 * `{value,label}` object `RelationCell` expects. There is no per-row backend
 * resolution for this shape, so this cell resolves labels itself — one
 * `useOptionsResolver` page (id → label) shared across every row of the
 * column via `OptionsContext` — and renders each id as a badge.
 */
const RelationIdListCell: React.FC<{ ids: string[]; ref: string }> = ({ ids, ref: relTarget }) => {
    const { options } = useOptionsResolver({ modelKey: '', fieldKey: 'id', ref: relTarget, limit: 200 })
    if (ids.length === 0) return <EmptyCell />
    return (
        <div className="flex flex-wrap gap-1">
            {ids.map((id) => {
                const opt = options.find((o) => String(o.id) === String(id))
                return (
                    <Badge key={id} variant="outline">
                        {opt ? opt.label : id.slice(0, 8)}
                    </Badge>
                )
            })}
        </div>
    )
}

const BadgeWithEndpointOptions: React.FC<{
    endpoint: string
    value: any
    getImageUrl?: (path: string) => string
}> = ({ endpoint, value, getImageUrl }) => {
    const { optionsMap } = React.useContext(OptionsContext)
    const options = optionsMap.get(endpoint) || []
    const option = options.find((opt: any) => opt.value === value)
    // Reference options carry the backend-projected `description` (the SKU/email
    // the author pointed the options config at) — surface it as the chip subtitle
    // so a resolved record reads "Name / SKU" instead of a bare name.
    if (option) return <OptionBadge option={{ ...option, subtitle: option.subtitle ?? (option as any).description }} fallback={String(value)} getImageUrl={getImageUrl} />
    // No declared option matched → humanize the raw token as a safety net so a
    // cell never shows `in_progress` verbatim (option.label still wins above).
    return <Badge variant="outline">{humanizeToken(value)}</Badge>
}

/**
 * Resolves the relation sibling object a backend serves alongside an FK column.
 * For a column keyed `category_id` the data row also carries
 * `row.category = { value, label }` (the FK key with the trailing `_id`
 * stripped) — mirroring how `created_by` ships as a `{ name, avatar, email }`
 * sibling consumed by the `creator` renderer. Returns the relation key so the
 * cell can read `row[relationKeyFor(col)]`.
 */
export const relationKeyFor = (col: Pick<ColumnDefinition, 'key'>): string => {
    const k = col.key
    return k.endsWith('_id') ? k.slice(0, -3) : k
}

/** Cell renderers (`cellStyle`/`type`) that resolve to the date renderer. */
export const DATE_CELL_TYPES = ['date', 'datetime', 'timestamp', 'timestamptz'] as const

/**
 * Pure formatter behind the date/datetime cell. Returns the display string and
 * an optional full-precision `title` (tooltip), or `null` when the value is
 * empty/invalid/the Go zero-time so the cell renders an em-dash.
 *   - `date`: day only (`PPP`), no tooltip.
 *   - `datetime`/`timestamp(tz)`: day + time (`Pp`) with a full-precision
 *     tooltip (`PPpp`) — the 7Leguas pattern.
 *
 * When a `timeZone` (IANA, e.g. the org's `America/Mexico_City`) is provided,
 * instants are rendered in that zone via the native `Intl.DateTimeFormat` so
 * the displayed day/time never shifts with the viewer's browser timezone:
 *   - instant (datetime/timestamp(tz)): `dateStyle:'medium' timeStyle:'short'`
 *     in the org zone, with a `dateStyle:'long' timeStyle:'medium'` +
 *     `timeZoneName:'short'` tooltip.
 *   - `date` (pure calendar day): rendered pinned to UTC so it never rolls to
 *     the previous/next day, no tooltip.
 * Without a `timeZone`, the exact date-fns behavior is preserved (back-compat).
 */
export function formatDateCell(
    value: unknown,
    renderAs: string | undefined,
    locale: Locale,
    timeZone?: string,
): { display: string; title?: string } | null {
    if (value === null || value === undefined || value === '') return null
    const date = new Date(value as any)
    if (isNaN(date.getTime()) || date.getFullYear() <= 1) return null
    const withTime = renderAs !== 'date'
    if (timeZone) {
        // `locale.code` is the BCP-47 tag date-fns ships (e.g. 'es', 'en-US').
        const localeTag = locale?.code || undefined
        if (withTime) {
            return {
                display: new Intl.DateTimeFormat(localeTag, {
                    timeZone,
                    dateStyle: 'medium',
                    timeStyle: 'short',
                }).format(date),
                // `dateStyle`/`timeStyle` can't be combined with explicit
                // component options like `timeZoneName`, so spell the tooltip
                // out: long date + seconds + the zone abbreviation.
                title: new Intl.DateTimeFormat(localeTag, {
                    timeZone,
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    timeZoneName: 'short',
                }).format(date),
            }
        }
        // Pure calendar date: pin to UTC so it never shifts across zones. A value
        // with a real time of day is an instant even under a day-only renderer
        // (timestamptz columns like invoice_date): show ITS day in the org zone.
        const calendarDay = typeof value !== 'string' || isCalendarDayValue(value)
        return {
            display: new Intl.DateTimeFormat(localeTag, {
                timeZone: calendarDay ? 'UTC' : timeZone,
                dateStyle: 'long',
            }).format(date),
        }
    }
    if (withTime) {
        return {
            display: format(date, 'Pp', { locale }),
            title: format(date, 'PPpp', { locale }),
        }
    }
    // Calendar day without an org zone: read YYYY-MM-DD as a local day.
    return { display: format(parseCalendarDate(value) ?? date, 'PPP', { locale }) }
}

/**
 * Reads the resolved relation/option label a backend serves for an FK or
 * option column, falling back to the raw value. Pure so the cell renderers and
 * tests share one resolution path:
 *   - relation: prefer the sibling `{ value, label }` object's label.
 *   - option:   prefer the matched `options[].label` (value compared as string).
 *   - else:     the raw value coerced to string ('' when nullish).
 */
export const resolveRelationLabel = (col: ColumnDefinition, row: any): string => {
    const sibling = getNestedValue(row, relationKeyFor(col))
    const label =
        sibling && typeof sibling === 'object'
            ? sibling.label ?? sibling.name
            : undefined
    if (label !== undefined && label !== null && label !== '') return String(label)
    const raw = getNestedValue(row, col.key)
    // An unresolved FK that arrived as the nil UUID reads as empty, not zeros.
    if (raw === undefined || raw === null || isNilUuid(raw)) return ''
    return String(raw)
}

/**
 * Reads the thumbnail URL a backend serves on a resolved FK sibling, when
 * present. The backend stamps `image` onto the `{ value, label }` relation
 * object when the referenced model carries an image column (brand logo,
 * product photo, customer avatar). Returns '' when there is no sibling image —
 * the chip then renders text-only, exactly as before.
 */
export const resolveRelationImage = (col: ColumnDefinition, row: any): string => {
    const sibling = getNestedValue(row, relationKeyFor(col))
    if (sibling && typeof sibling === 'object') {
        const img = sibling.image ?? sibling.avatar ?? sibling.photo ?? sibling.logo ?? sibling.thumbnail
        if (img !== undefined && img !== null && img !== '') return String(img)
    }
    return ''
}

/**
 * Label when an actor cell has no resolved name. `creator` cells and the
 * auto-injected `created_by.*` avatar column (hosts ship it as `type: avatar`
 * with `tooltip: created_by.name`) mean "system-created" → "Sistema". Other
 * avatar/user/search empties stay "N/A" (unassigned person).
 */
export function resolveMissingActorLabel(
    renderAs: string | undefined,
    colKey: string | undefined,
    namePath: string | undefined,
    t?: (key: string, options?: { defaultValue?: string }) => string,
): string {
    if (isSystemActorColumn(renderAs, colKey, namePath)) {
        return t ? t('common.system', { defaultValue: 'Sistema' }) : 'Sistema'
    }
    return 'N/A'
}

/**
 * True when an EMPTY actor in this cell means "the system did it": `creator`
 * cells and `created_by.*` columns. Exported so hosts and renderers share the
 * rule with resolveMissingActorLabel.
 */
export function isSystemActorColumn(
    renderAs: string | undefined,
    colKey: string | undefined,
    namePath: string | undefined,
): boolean {
    const path = namePath || ''
    const key = colKey || ''
    return (
        renderAs === 'creator' ||
        key === 'created_by' ||
        key === 'created_by_id' ||
        key.startsWith('created_by.') ||
        path === 'created_by' ||
        path === 'created_by.name' ||
        path.startsWith('created_by.')
    )
}

/**
 * Coerces a creator/user cell value into a display string. Backends often put
 * the whole `{name,avatar,email}` sibling at `created_by` (column key =
 * namePath), and `String(object)` leaked as `[object Object]` in the table.
 * Prefer `objectLabel`, then scalars; empty → undefined so the caller can fall
 * back to Sistema / N/A.
 */
export function resolveActorDisplayName(raw: unknown): string | undefined {
    if (raw === undefined || raw === null || raw === '') return undefined
    if (typeof raw === 'object') {
        return objectLabel(raw)
    }
    const s = String(raw).trim()
    return s === '' || s === '[object Object]' ? undefined : s
}

/**
 * Resolves the image source for `avatar`/`search`/`creator`/`user` cells.
 * Priority: sibling `.avatar`/`.photo` next to a nested key (`user.name` →
 * `user.avatar`), then the cell's own value. Bare filenames (backends often
 * store just `"2.png"`) are prefixed with `apiBaseUrl` + the column's declared
 * basePath (`styleConfig.base_path` or `col.basePath`).
 *
 * Contract (applies to both branches, so hosts get one predictable rule):
 *   1. absolute `http(s)://` URL → untouched
 *   2. rooted `/path` → untouched; the host's `getImageUrl` prepends its origin
 *   3. bare filename → `apiBaseUrl + basePath + filename`
 * Previously the sibling branch returned bare filenames untouched (broken for
 * any backend that stores just `"2.png"` next to a nested key) and the value
 * branch injected basePath into already-rooted paths (junk URLs).
 */
/**
 * Whether `raw` can plausibly be an image reference (URL, data/blob URI,
 * rooted/relative path or a file name with an image extension). A plain label
 * such as "Ana Perez" — what a backend sends when it fills `avatar` with the
 * display name instead of a file — is NOT, and must never be turned into a
 * request (it used to become `apiBaseUrl + "Ana Perez"`, a 404 per row).
 */
export const looksLikeImageRef = (raw: string): boolean => {
    const v = raw.trim()
    if (!v) return false
    if (/^(https?:|data:image\/|blob:)/i.test(v) || v.startsWith('/')) return true
    if (/\s/.test(v)) return false
    return v.includes('/') || /\.(png|jpe?g|gif|webp|avif|svg|bmp|ico)(\?.*)?$/i.test(v)
}

export const resolveAvatarSrc = (
    col: ColumnDefinition,
    row: any,
    value: any,
    apiBaseUrl = '',
): string | undefined => {
    let raw: string | undefined
    // Explicit per-row logo column (`display_config.image_field`) wins.
    const imageField = styleCfg(col, 'image_field', 'imageField')
    if (imageField) {
        const fromField = getNestedValue(row, String(imageField))
        if (fromField !== undefined && fromField !== null && fromField !== '') raw = String(fromField)
    }
    if (!raw && col.key.includes('.')) {
        const parentPath = col.key.split('.').slice(0, -1).join('.')
        const sibling =
            getNestedValue(row, `${parentPath}.avatar`) ||
            getNestedValue(row, `${parentPath}.photo`)
        if (sibling) raw = String(sibling)
    }
    if (!raw && value !== undefined && value !== null && value !== '') raw = String(value)
    if (!raw || !looksLikeImageRef(raw)) return undefined
    if (raw.startsWith('http') || raw.startsWith('/')) return raw
    const basePath = styleCfg(col, 'base_path', 'basePath') ?? col.basePath ?? ''
    return `${apiBaseUrl}${basePath}${raw}`
}

/**
 * Resolves the source of a `type: 'image'` cell with the same contract as
 * `resolveAvatarSrc`: absolute `http(s)` URL and rooted `/path` are untouched;
 * a bare filename gets `apiBaseUrl + basePath` only when the column declares a
 * basePath (`styleConfig.base_path` / `col.basePath`), otherwise it is left
 * as-is (previous behaviour). `normalizeImagePath` runs first. Exported for tests.
 */
export const resolveImageSrc = (
    col: ColumnDefinition,
    raw: string,
    apiBaseUrl = '',
    normalizeImagePath?: (raw: string, col: ColumnDefinition) => string,
): string => {
    const value = normalizeImagePath ? normalizeImagePath(raw, col) : raw
    if (value.startsWith('http') || value.startsWith('/')) return value
    const basePath = styleCfg(col, 'base_path', 'basePath') ?? col.basePath ?? ''
    if (!basePath) return value
    return `${apiBaseUrl}${basePath}${value}`
}

/**
 * Reads a secondary identifier the backend stamps on a resolved FK sibling — a
 * product's SKU, a user's email — projected as `subtitle`/`description` (the
 * relational twin of `image` via the column's `label_description`). Rendered
 * muted under the label so a reference chip reads "Name / SKU". Domain-agnostic:
 * only the generic `subtitle`/`description` keys are read (never a hardcoded
 * `sku`/`code`), so the author picks the column declaratively. '' when absent.
 */
export const resolveRelationSubtitle = (col: ColumnDefinition, row: any): string => {
    const sibling = getNestedValue(row, relationKeyFor(col))
    if (sibling && typeof sibling === 'object') {
        const sub = sibling.subtitle ?? sibling.description
        if (sub !== undefined && sub !== null && sub !== '') return String(sub)
    }
    return ''
}

/**
 * Renders a resolved FK relation as a clean, truncated chip. Reads the
 * backend-resolved sibling `{ value, label[, image] }` (see `relationKeyFor`)
 * and shows its `label`, prefixed with a small thumbnail when the sibling
 * carries an `image`. Falls back to the raw id when no sibling was resolved, and
 * to an empty marker when there is no value at all. Domain-agnostic: works for
 * every `belongs_to` column (category, supplier, brand, …) without per-addon code.
 *
 * When `stack` is true (column `display: "image_stack"`), the landscape mark
 * sits ON TOP of the label — wide logos fit without cropping and the cell
 * stays readable in dense tables.
 */
const RelationCell: React.FC<{
    col: ColumnDefinition
    row: any
    getImageUrl?: (path: string) => string
    /** Landscape stack: image above, text below (display: image_stack). */
    stack?: boolean
}> = ({ col, row, getImageUrl, stack = false }) => {
    const display = resolveRelationLabel(col, row)
    if (!display) return <EmptyCell />
    const image = resolveRelationImage(col, row)
    const subtitle = resolveRelationSubtitle(col, row)
    if (stack) {
        return (
            <ImageStack
                src={image || undefined}
                label={display}
                subtitle={subtitle || undefined}
                getImageUrl={getImageUrl}
                size="md"
            />
        )
    }
    // FLAT reference cell: no tinted capsule around the pair. A reference is
    // data, not a status — the pill treatment (and its per-label tint) made a
    // products/warehouses listing read as a wall of badges. What identifies the
    // record is the ROUNDED-SQUARE thumb (the record's image, or the neutral
    // initials fallback) next to plain text; enum/status badges keep their
    // colored pill so the two vocabularies stay distinct.
    return (
        <span
            className="inline-flex max-w-[220px] items-center gap-1.5 text-sm font-medium"
            title={subtitle ? `${display} · ${subtitle}` : display}
        >
            {image ? (
                <RelationThumbnail src={image} alt={display} getImageUrl={getImageUrl} size={subtitle ? 24 : 18} />
            ) : (
                <InitialsAvatar name={display} size={subtitle ? 24 : 18} rounded="sm" tone="neutral" />
            )}
            {subtitle ? (
                <span className="flex flex-col leading-tight min-w-0">
                    <span className="truncate">{display}</span>
                    <span className="truncate text-[0.7rem] opacity-70">{subtitle}</span>
                </span>
            ) : (
                <span className="truncate">{display}</span>
            )}
        </span>
    )
}

/**
 * Renders a SAP-style polymorphic source-document reference as a navigable
 * chip. Reads the backend-resolved sibling `row[<key w/o _id>] =
 * { value, label, kind, table }` (see `relationKeyFor`) — the discriminator
 * (`source_kind`) selects the target model and the backend stamps the resolved
 * SQL `table` so the cell can link to `/m/<table>/<value>` (the host router
 * handles `/m/:model/:id`). Shows the resolved `label` when present, else a
 * short id (first 8 chars of the value). Domain-agnostic: any polymorphic FK
 * (`source_id`, `document_id`, …) carrying `display: "reference"` works without
 * per-addon code. Mirrors `RelationCell`'s chip look (subtle tint, dark-mode
 * aware) so references read consistently next to plain relations.
 */
const ReferenceCell: React.FC<{
    col: ColumnDefinition
    row: any
}> = ({ col, row }) => {
    const isDark = useIsDarkTheme()
    const sibling = getNestedValue(row, relationKeyFor(col))
    const value =
        (sibling && typeof sibling === 'object' ? sibling.value : undefined) ??
        getNestedValue(row, col.key)
    if (value === undefined || value === null || value === '' || isNilUuid(value)) {
        return <EmptyCell />
    }
    const label =
        sibling && typeof sibling === 'object' ? sibling.label : undefined
    const kind =
        sibling && typeof sibling === 'object' ? sibling.kind : undefined
    const table =
        sibling && typeof sibling === 'object' ? sibling.table : undefined
    const displayText =
        label !== undefined && label !== null && label !== ''
            ? String(label)
            : `${String(value).slice(0, 8)}`
    // Tint keyed on the discriminator (when present) so e.g. sale/transfer/
    // adjustment chips read as visually distinct families; falls back to the
    // display text. Same subtle relation-chip look + dark-mode handling.
    const chipStyles = relationChipStyles(String(kind || displayText), { isDark })
    const className =
        'inline-flex max-w-[220px] items-center gap-1 rounded-md px-2 py-0.5 text-sm font-medium'
    if (table && value) {
        return (
            <a
                href={`/m/${table}/${value}`}
                onClick={(e) => e.stopPropagation()}
                className={`${className} hover:underline`}
                style={chipStyles}
                title={displayText}
            >
                <span className="truncate">{displayText}</span>
            </a>
        )
    }
    return (
        <span className={className} style={chipStyles} title={displayText}>
            <span className="truncate">{displayText}</span>
        </span>
    )
}

/**
 * Generic avatar-style cell: round/rounded photo (or initials fallback) +
 * primary name + optional subtitle. Backs the `avatar`/`search` columns as
 * well as the `creator`/`user` cellStyles. Paths are parameterised so the same
 * JSX serves every variant.
 */
const AvatarCell: React.FC<{
    name: string
    desc?: string
    avatarSrc?: string
    getImageUrl: (path: string) => string
    /** `display_config.shape`: rounded (default, logos) | circle (people). */
    shape?: 'rounded' | 'circle'
    /** Per-row brand colour (hex) for the initials fallback. */
    color?: string
    /** Paint the initials fallback with a stable colour derived from `name`. */
    autoColor?: boolean
}> = ({ name, desc, avatarSrc, getImageUrl, shape, color, autoColor }) => {
    const radius = shape === 'circle' ? 'rounded-full' : 'rounded-lg'
    // Brand colour wins; with `autoColor` a stable per-name colour (same hash as
    // every other avatar in the platform) so the imageless case needs no backend colour.
    const brand = brandAvatarColors(color) ?? (autoColor ? brandAvatarColors(`#${optionColor(name)}`) : undefined)
    return (
    <div className="flex items-center gap-3 min-w-0">
        <Avatar className={`h-8 w-8 ${radius} ring-1 ring-border/50`}>
            {avatarSrc ? (
                <AvatarImage
                    src={getImageUrl(avatarSrc)}
                    alt={name}
                    className={shape === 'circle' ? 'object-cover' : 'object-contain p-0.5'}
                />
            ) : null}
            <AvatarFallback
                className={`text-[10px] font-bold ${radius} ${brand ? '' : 'bg-primary/5 text-primary'}`}
                style={brand ? { backgroundColor: brand.background, color: brand.color } : undefined}
            >
                {getInitials(name)}
            </AvatarFallback>
        </Avatar>
        <div className="flex flex-col min-w-0 overflow-hidden">
            <span className="font-medium text-sm truncate leading-none mb-0.5 text-foreground/90">
                {name}
            </span>
            {desc && (
                <span className="text-[11px] text-muted-foreground truncate leading-none">
                    {desc}
                </span>
            )}
        </div>
    </div>
    )
}

/**
 * Avatar cell for the system actor: the OrgRuntimeProvider `systemActor`
 * name/avatar when set, else the localized fallback label with initials.
 */
const identityUrl = (p: string) => p
const SystemActorCell: React.FC<{
    fallbackName: string
    desc?: string
    getImageUrl: (path: string) => string
}> = ({ fallbackName, desc, getImageUrl }) => {
    const actor = useSystemActor()
    return (
        <AvatarCell
            name={actor?.name || fallbackName}
            desc={desc}
            avatarSrc={actor?.avatarUrl}
            getImageUrl={actor?.avatarUrl ? identityUrl : getImageUrl}
        />
    )
}

/**
 * Builds the canonical column factory used by `<DynamicTable>` when the host
 * does not supply its own. Pass `{ getImageUrl, apiBaseUrl }` to wire avatar
 * URL resolution.
 */
/**
 * `image`-type cell body. A value that is a lucide icon name (PascalCase or
 * kebab slug, e.g. "Banknote" / "credit-card") — the convention the `icon`
 * form widget stores — renders the glyph instead of an <img> that would 404
 * into an empty grey box. Exported for tests.
 */
export const ImageCell: React.FC<{
    value: unknown
    getImageUrl: (path: string) => string
    /** Optional caption under the image (display: image_stack). */
    label?: string
    stack?: boolean
}> = ({ value, getImageUrl, label, stack = false }) => {
    if (!value && !label) return <span className="text-muted-foreground">-</span>
    if (value && isLucideIconName(value)) {
        return (
            <div className="h-10 w-10 flex items-center justify-center rounded bg-muted">
                <DynamicIcon name={value} className="h-5 w-5" />
            </div>
        )
    }
    if (stack) {
        return (
            <ImageStack
                src={value ? String(value) : undefined}
                label={label}
                getImageUrl={getImageUrl}
                size="md"
            />
        )
    }
    if (!value) return <span className="text-muted-foreground">-</span>
    return <ThumbImage src={getImageUrl(String(value))} />
}

/** <img> 40x40 de `type: image`; se oculta solo si la carga falla sin respaldo del host. */
const ThumbImage: React.FC<{ src: string }> = ({ src }) => {
    const [broken, setBroken] = React.useState(false)
    React.useEffect(() => {
        setBroken(false)
    }, [src])
    const onImgError = useImageErrorGuard(src, () => setBroken(true))
    return (
        <div className="h-10 w-10 relative rounded overflow-hidden bg-muted flex items-center justify-center">
            <img
                src={src}
                alt="Thumbnail"
                className="h-full w-full object-contain"
                style={broken ? { display: 'none' } : undefined}
                onError={onImgError}
            />
        </div>
    )
}

export function makeDefaultGetDynamicColumns(
    helpers: DynamicColumnsHelpers = {},
): GetDynamicColumns {
    const getImageUrl = helpers.getImageUrl ?? defaultGetImageUrl
    const apiBaseUrl = helpers.apiBaseUrl ?? ''
    const normalizeImagePath = helpers.normalizeImagePath

    return function defaultGetDynamicColumns(
        metadata: TableMetadata,
        onAction?: (action: string, row: any) => void,
        t?: (key: string, options?: any) => string,
        currentLanguage?: string,
        filterConfigs?: Map<string, ColumnFilterConfig>,
        timeZone?: string,
        currency?: string,
        rowActionPredicate?: RowActionPredicate,
    ): ColumnDef<any>[] {
        // Model key for the provenance origin resolver: last endpoint segment
        // ("/data/findings" → "findings").
        const model = (metadata.endpoint || '').split('?')[0].split('/').filter(Boolean).pop()
        // currentLanguage may be a regional number locale (es-MX, en-US) when
        // the host sets OrgRuntimeProvider numberLocales; dates key off its base.
        const dateLocale = currentLanguage?.toLowerCase().startsWith('en') ? enUS : es
        const columns: ColumnDef<any>[] = [
            {
                id: 'select',
                header: ({ table }) => (
                    <Checkbox
                        checked={
                            table.getIsAllPageRowsSelected() ||
                            (table.getIsSomePageRowsSelected() && 'indeterminate')
                        }
                        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                        aria-label="Select all"
                        className="translate-y-[2px]"
                    />
                ),
                cell: ({ row }) => (
                    <Checkbox
                        checked={row.getIsSelected()}
                        onCheckedChange={(value) => row.toggleSelected(!!value)}
                        aria-label="Select row"
                        className="translate-y-[2px]"
                    />
                ),
                enableSorting: false,
                enableHiding: false,
            },
        ]

        const stageField = lifecycleStageField(metadata)
        metadata.columns.forEach((rawCol) => {
            // Honors both the legacy `hidden` boolean and the kernel's
            // `visibility` scope (skips `'modal'` and `'list'`).
            if (!isColumnVisibleInTable(rawCol)) return

            // Enum/status cells paint from translated option labels: the
            // column's own options, or the stage labels for the stage column
            // («Listo», not the humanized raw value «Ready»).
            const resolvedOptions = resolveColumnOptions({
                columnKey: rawCol.key,
                options: rawCol.options as any,
                stages: metadata.stages,
                stageField,
                translate: t,
            })
            const fromStages = !!resolvedOptions && !(rawCol.options && rawCol.options.length > 0)
            const col: typeof rawCol = resolvedOptions
                ? {
                      ...rawCol,
                      options: resolvedOptions as any,
                      // A stage column served as plain text paints as a status badge.
                      ...(fromStages && !rawCol.cellStyle && (!rawCol.type || rawCol.type === 'text')
                          ? { type: 'status' as any }
                          : {}),
                  } as typeof rawCol
                : rawCol

            const translatedLabel = translateMetadataLabel(col.label, t)
            const filterConfig = filterConfigs?.get(col.key)

            const columnMeta: Record<string, unknown> = {
                label: translatedLabel,
            }
            const cardRole = columnCardRole(col)
            if (cardRole) columnMeta.cardRole = cardRole
            if (filterConfig) {
                const fm: ColumnFilterMeta = {
                    filterable: true,
                    filterType: filterConfig.filterType as ColumnFilterMeta['filterType'],
                    filterKey: filterConfig.filterKey,
                    filterOptions: filterConfig.options,
                    filterLoading: filterConfig.loading,
                    filterSearchEndpoint: filterConfig.searchEndpoint,
                    selectedValues: filterConfig.selectedValues,
                    onFilterChange: filterConfig.onFilterChange,
                    loadOptions: filterConfig.loadOptions,
                }
                Object.assign(columnMeta, fm)
            }

            columns.push({
                accessorKey: col.key,
                id: col.key,
                meta: columnMeta,
                header: ({ column }) =>
                    filterConfig ? (
                        <FilterableColumnHeader column={column} title={translatedLabel} />
                    ) : (
                        <DataTableColumnHeader column={column} title={translatedLabel} />
                    ),
                cell: ({ row }) => {
                    // Treat the nil UUID (unset nullable FK serialized as
                    // all-zeros) as no value, so every type below hits its
                    // existing empty branch instead of printing the zeros.
                    const value = normalizeNilUuid(getNestedValue(row.original, col.key))
                    // Kernel emits the renderer flag as `type`; older hosts used
                    // `cellStyle`. Accept both so a single backend works across
                    // SDK versions.
                    const renderAs = col.cellStyle ?? col.type

                    // Endpoint-loaded badge options (preloaded into OptionsContext)
                    if (renderAs === 'badge' && col.useOptions && col.searchEndpoint) {
                        if (!value) return <span className="text-muted-foreground">-</span>
                        return <BadgeWithEndpointOptions endpoint={col.searchEndpoint} value={value} getImageUrl={getImageUrl} />
                    }

                    // Static badge options — map value → label/icon/color
                    if (renderAs === 'badge' && col.options && col.options.length > 0) {
                        if (!value && value !== 0) return <span className="text-muted-foreground">-</span>
                        const option = col.options.find((o) => o.value === String(value))
                        if (option) return <OptionBadge option={option} fallback={String(value)} getImageUrl={getImageUrl} />
                        return <Badge variant="outline">{humanizeToken(value)}</Badge>
                    }

                    if (renderAs === 'relation-badge-list') {
                        return renderRelationBadges(value, col)
                    }

                    // Generic badge (no options/endpoint) — still pill it, and
                    // humanize raw enum tokens (no option exists to localize it).
                    if (renderAs === 'badge') {
                        if (!value && value !== 0) return <EmptyCell />
                        return <Badge variant="outline">{humanizeToken(value)}</Badge>
                    }

                    // Status — semantic color by value, options color wins.
                    if (renderAs === 'status') {
                        if (!value && value !== 0) return <EmptyCell />
                        const sv = String(value)
                        const option = col.options?.find((o) => o.value === sv)
                        if (option) return <OptionBadge option={option} fallback={sv} getImageUrl={getImageUrl} />
                        const isDark =
                            typeof document !== 'undefined' &&
                            document.documentElement.classList.contains('dark')
                        const styles = generateBadgeStyles(statusColorFor(sv), { isDark })
                        // No declared option → humanize the status token so
                        // `in_progress` reads as "In Progress" instead of raw.
                        return (
                            <Badge variant="outline" className="border-0" style={styles}>
                                {humanizeToken(sv)}
                            </Badge>
                        )
                    }

                    // Polymorphic source-document reference (SAP-style). Reads
                    // the backend-resolved `{ value, label, kind, table }`
                    // sibling and renders a navigable `/m/<table>/<value>` chip.
                    // Checked before the relation branch so a polymorphic FK
                    // carrying a `ref` still routes here.
                    if (renderAs === 'reference') {
                        return <ReferenceCell col={col} row={row.original} />
                    }

                    // Landscape stack: wide image ON TOP, label UNDERNEATH.
                    // Declared via `display: "image_stack"` on an image column
                    // or on a belongs_to FK whose sibling carries a logo/photo
                    // (brand marks, product cards). Fits logos that are wider
                    // than tall without cropping into a square thumb.
                    if (renderAs === 'image_stack') {
                        // FK relation (brand_id → brands) OR any column that
                        // already resolved a sibling with an image — stack it.
                        // Don't require `col.ref` alone: enrichment sometimes
                        // leaves type=text while cellStyle carries image_stack.
                        const looksRelation =
                            !!col.ref ||
                            (typeof col.key === 'string' &&
                                col.key.endsWith('_id') &&
                                resolveRelationLabel(col, row.original) != null)
                        if (looksRelation) {
                            return (
                                <RelationCell
                                    col={col}
                                    row={row.original}
                                    getImageUrl={getImageUrl}
                                    stack
                                />
                            )
                        }
                        const labelField = styleCfg(col, 'label_field', 'labelField')
                        const caption = labelField
                            ? String(getNestedValue(row.original, labelField) ?? '')
                            : undefined
                        // Misma resolución que `type: image` (base_path,
                        // normalizeImagePath); `/storage/...` y http(s) pasan intactos.
                        const stackSrc =
                            value && !isLucideIconName(value)
                                ? resolveImageSrc(col, String(value), apiBaseUrl, normalizeImagePath)
                                : value
                        return (
                            <ImageCell
                                value={stackSrc}
                                getImageUrl={getImageUrl}
                                label={caption || undefined}
                                stack
                            />
                        )
                    }

                    // Resolved FK relation chip. Triggers on an explicit
                    // `cellStyle: 'relation'` or on any column carrying a `ref`
                    // (a belongs_to FK) that isn't being rendered as an
                    // option/badge. Reads the backend-resolved
                    // `row[<key w/o _id>] = { value, label }` sibling.
                    if (
                        renderAs === 'relation' ||
                        (col.ref && !col.options?.length && renderAs !== 'badge' && renderAs !== 'status')
                    ) {
                        // A `ref` column backed by a jsonb array (field.multiple:
                        // true at write time — see DynamicMultiSelectField) has no
                        // resolved sibling object; RelationCell expects one. Route
                        // it to the id-list cell instead.
                        if (Array.isArray(value)) {
                            return <RelationIdListCell ids={value.map(String)} ref={col.ref!} />
                        }
                        return <RelationCell col={col} row={row.original} getImageUrl={getImageUrl} />
                    }

                    // Option/type column: a `select`-style column ships its
                    // localized `options: [{value,label,color,icon}]` inline and
                    // the cell value is the raw option value (e.g. "storable").
                    // Render the matched option's label as a colored badge —
                    // same OptionBadge the `badge`/`status` cells use.
                    if (
                        (renderAs === 'select' || renderAs === 'option' || col.type === 'select') &&
                        col.options &&
                        col.options.length > 0
                    ) {
                        if (!value && value !== 0) return <EmptyCell />
                        const option = col.options.find((o) => o.value === String(value))
                        if (option) return <OptionBadge option={option} fallback={String(value)} getImageUrl={getImageUrl} />
                        return <Badge variant="outline">{humanizeToken(value)}</Badge>
                    }

                    switch (renderAs) {
                        case 'date':
                        case 'datetime':
                        case 'timestamp':
                        case 'timestamptz': {
                            const formatted = formatDateCell(value, renderAs, dateLocale, timeZone)
                            if (!formatted)
                                return <span className="text-muted-foreground">-</span>
                            return (
                                <div
                                    className="flex items-center gap-1.5 text-muted-foreground"
                                    title={formatted.title}
                                >
                                    <Calendar className="h-3.5 w-3.5 opacity-70" />
                                    <span className="text-sm font-medium">
                                        {formatted.display}
                                    </span>
                                </div>
                            )
                        }

                        case 'initial':
                        case 'initials':
                        case 'search':
                        case 'avatar':
                        case 'creator':
                        case 'user': {
                            // `creator`/`user` resolve the name from an explicit
                            // styleConfig.name_field first, then the legacy
                            // tooltip/displayField hints, then the column key.
                            const namePath =
                                styleCfg(col, 'name_field', 'nameField') ||
                                col.tooltip ||
                                col.displayField ||
                                col.key
                            // A creator / created_by cell with no resolved actor
                            // means the record was created by the SYSTEM (seed /
                            // event / host auto-inject with null created_by_id),
                            // not a missing value — show "Sistema" rather than
                            // "N/A". Hosts often inject the column as
                            // `type: avatar` + `key: created_by.avatar` +
                            // `tooltip: created_by.name`, so renderAs is `avatar`
                            // even though the semantic is creator. Plain
                            // user/avatar/search columns (unassigned person)
                            // still keep "N/A".
                            const resolvedName = resolveActorDisplayName(
                                getNestedValue(row.original, namePath),
                            )
                            const name =
                                resolvedName ||
                                resolveMissingActorLabel(renderAs, col.key, namePath, t)
                            const subtitleField = styleCfg(col, 'subtitle_field', 'subtitleField')
                            const desc = getNestedValue(
                                row.original,
                                subtitleField ? String(subtitleField) : col.description || '',
                            )
                            const colorField = styleCfg(col, 'color_field', 'colorField')
                            const brandColor = colorField
                                ? getNestedValue(row.original, String(colorField))
                                : undefined
                            const avatarShape =
                                styleCfg(col, 'shape') === 'circle' ? 'circle' : 'rounded'

                            // Provenance (kernel `provenance`): a person with
                            // the agent, the agent alone, or the system /
                            // an integration with its origin.
                            if (
                                isSystemActorColumn(renderAs, col.key, namePath) &&
                                hasSpecialAuthorship(row.original as Record<string, unknown>)
                            ) {
                                return <AuthorshipCell row={row.original as Record<string, unknown>} model={model} />
                            }

                            if (!resolvedName && isSystemActorColumn(renderAs, col.key, namePath)) {
                                return (
                                    <SystemActorCell
                                        fallbackName={String(name)}
                                        desc={desc ? String(desc) : undefined}
                                        getImageUrl={getImageUrl}
                                    />
                                )
                            }

                            // `initial`/`initials`: declarative imageless avatar — never
                            // resolves a source, so it can't hit the network.
                            const isInitialStyle = renderAs === 'initial' || renderAs === 'initials'
                            const avatarSrc =
                                isInitialStyle
                                    ? undefined
                                    : resolveAvatarSrc(col, row.original, value, apiBaseUrl)

                            return (
                                <AvatarCell
                                    name={String(name)}
                                    desc={desc ? String(desc) : undefined}
                                    avatarSrc={avatarSrc}
                                    getImageUrl={getImageUrl}
                                    shape={avatarShape}
                                    color={brandColor ? String(brandColor) : undefined}
                                    autoColor={isInitialStyle || styleCfg(col, 'tone') === 'auto'}
                                />
                            )
                        }

                        case 'relative_date': {
                            const fmt = formatDateCell(value, 'datetime', dateLocale, timeZone)
                            return (
                                <RelativeDateCell
                                    value={value}
                                    locale={dateLocale}
                                    config={col.styleConfig}
                                    absolute={fmt ? fmt.title ?? fmt.display : undefined}
                                />
                            )
                        }

                        case 'relation-badge-list':
                            return renderRelationBadges(value, col)

                        case 'relation_summary':
                            return <RelationSummaryCell value={value} t={t as any} label={translatedLabel} />

                        case 'address': {
                            const line = formatAddressLine(value)
                            if (!line) return <EmptyCell />
                            // Two lines at most: the full address stays in the tooltip.
                            return (
                                // Focusable so the full address is reachable by keyboard (the
                                // clamp lifts on focus), not only through the hover title.
                                <div
                                    className="line-clamp-2 max-w-[320px] whitespace-normal break-words rounded-sm focus:line-clamp-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                                    title={line}
                                    tabIndex={0}
                                >
                                    {line}
                                </div>
                            )
                        }

                        case 'url':
                        case 'link': {
                            const labelField = styleCfg(col, 'label_field', 'labelField')
                            const urlField = styleCfg(col, 'url_field', 'urlField')
                            const rawUrl = urlField
                                ? getNestedValue(row.original, urlField)
                                : value
                            if (!rawUrl) return <EmptyCell />
                            const urlStr = String(rawUrl)
                            // Explicit label from a `label_field` wins; otherwise
                            // the shared primitive derives a smart label (hostname
                            // / file name). Images render as a small (~h-8) inline
                            // thumbnail, files as a chip, else a link chip. Same
                            // renderer as the detail dialog.
                            const label = labelField
                                ? String(getNestedValue(row.original, labelField) ?? '')
                                : undefined
                            const iconName = styleCfg(col, 'icon')
                            return (
                                <MediaValue
                                    url={urlStr}
                                    getImageUrl={getImageUrl}
                                    label={label || undefined}
                                    icon={iconName || undefined}
                                    thumbHeight={32}
                                    maxLabelWidth={260}
                                />
                            )
                        }

                        case 'email': {
                            if (!value) return <EmptyCell />
                            const email = String(value)
                            return (
                                <a
                                    href={`mailto:${email}`}
                                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <Mail className="h-3.5 w-3.5 shrink-0 opacity-70" />
                                    <span className="truncate max-w-[260px]">{email}</span>
                                </a>
                            )
                        }

                        case 'currency': {
                            const rawNum =
                                typeof value === 'number' ? value : Number(value)
                            if (value === null || value === undefined || isNaN(rawNum))
                                return (
                                    <div className="text-right">
                                        <EmptyCell />
                                    </div>
                                )
                            // Amount in the currency of THIS row (`styleConfig.currency_field`,
                            // stamped by the kernel), else the column / scope currency.
                            // `minor_units` (cents) and invalid codes (`Bs 1,234.56`)
                            // are handled by the shared money primitive.
                            const formatted = formatMoney(
                                rawNum,
                                rowCurrency(col, row.original, currency),
                                columnMoneyOptions(col, currentLanguage),
                            )
                            return (
                                <span className="block text-right font-medium tabular-nums">
                                    {formatted}
                                </span>
                            )
                        }

                        case 'number': {
                            const num =
                                typeof value === 'number' ? value : Number(value)
                            if (value === null || value === undefined || isNaN(num))
                                return (
                                    <div className="text-right">
                                        <EmptyCell />
                                    </div>
                                )
                            const decimals = styleCfg(col, 'decimals')
                            return (
                                <span className="block text-right font-medium tabular-nums">
                                    {formatNumber(
                                        num,
                                        decimals !== undefined
                                            ? {
                                                  minimumFractionDigits: decimals,
                                                  maximumFractionDigits: decimals,
                                              }
                                            : {},
                                        currentLanguage,
                                    )}
                                </span>
                            )
                        }

                        case 'percent':
                        case 'progress': {
                            const num =
                                typeof value === 'number' ? value : Number(value)
                            if (value === null || value === undefined || isNaN(num))
                                return <EmptyCell />
                            const pct = Math.max(0, Math.min(100, num))
                            return (
                                <div className="flex items-center gap-2 min-w-[120px]">
                                    <Progress value={pct} className="flex-1" />
                                    <span className="text-xs font-medium tabular-nums text-muted-foreground w-9 text-right">
                                        {Math.round(pct)}%
                                    </span>
                                </div>
                            )
                        }

                        case 'tags': {
                            const list: string[] = Array.isArray(value)
                                ? value.map((v) =>
                                      v && typeof v === 'object'
                                          ? String((v as { label?: unknown; name?: unknown; key?: unknown }).label ?? (v as { name?: unknown }).name ?? (v as { key?: unknown }).key ?? '')
                                          : String(v),
                                  ).filter(Boolean)
                                : value
                                  ? String(value)
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean)
                                  : []
                            if (list.length === 0) return <EmptyCell />
                            return (
                                <div className="flex flex-wrap gap-1">
                                    {list.map((tag, i) => (
                                        <Badge
                                            key={`${col.key}-${i}`}
                                            variant="secondary"
                                            className="px-1.5 py-0 text-[10px]"
                                        >
                                            {tag}
                                        </Badge>
                                    ))}
                                </div>
                            )
                        }

                        case 'chips': {
                            // A list (JSON array or CSV) as colored badges: what an instance exposes, a license's presets.
                            // `display_config`: labels {value→text|i18n key}, colors {value→color}, icons {value→lucide}, max.
                            const maxCfg = Number(styleCfg(col, 'max'))
                            return (
                                <ChipsCell
                                    value={value}
                                    labels={styleCfg(col, 'labels')}
                                    colors={styleCfg(col, 'colors')}
                                    icons={styleCfg(col, 'icons')}
                                    max={Number.isFinite(maxCfg) && maxCfg >= 1 ? maxCfg : undefined}
                                    t={t as any}
                                    getImageUrl={getImageUrl}
                                />
                            )
                        }

                        case 'meter': {
                            // A number with a bar when a ceiling is known: `display_config.max` or `max_field` (a row column).
                            const maxField = styleCfg(col, 'max_field', 'maxField')
                            const ceiling = maxField
                                ? getNestedValue(row.original, String(maxField))
                                : styleCfg(col, 'max')
                            return (
                                <MeterCell
                                    value={value}
                                    max={ceiling}
                                    unit={styleCfg(col, 'unit')}
                                    locale={currentLanguage}
                                />
                            )
                        }

                        case 'color': {
                            // `display_config.also: [<column>…]` paints the sibling columns' colors in the same cell (brand
                            // primary + accent) instead of one column per color.
                            const also: unknown = styleCfg(col, 'also')
                            if (Array.isArray(also) && also.length > 0) {
                                return (
                                    <SwatchCell
                                        colors={[value, ...also.map((k) => getNestedValue(row.original, String(k)))]}
                                    />
                                )
                            }
                            if (!value) return <EmptyCell />
                            const hex = String(value)
                            return (
                                <div className="flex items-center gap-2">
                                    <span
                                        className="h-4 w-4 rounded border border-border/60 shrink-0"
                                        style={{ background: hex }}
                                    />
                                    <code className="font-mono text-xs text-muted-foreground">
                                        {hex}
                                    </code>
                                </div>
                            )
                        }

                        case 'code':
                        case 'truncate-text': {
                            if (value === null || value === undefined || value === '')
                                return <EmptyCell />
                            const maxLength = styleCfg(col, 'max_length', 'maxLength')
                            return <CodeCell text={String(value)} maxLength={maxLength} />
                        }

                        case 'phone': {
                            if (!value) return <span className="text-muted-foreground">-</span>
                            return <span className="font-medium text-sm">{String(value)}</span>
                        }

                        case 'boolean': {
                            // NULL (booleano opcional sin definir) no es «No».
                            if (value === null || value === undefined) return <NullBooleanMark />
                            const showText = styleCfg(col, 'show_text', 'showText') !== false
                            return (
                                <span className="inline-flex items-center gap-1.5">
                                    {value ? (
                                        <Check className="h-4 w-4 text-green-500" />
                                    ) : (
                                        <Minus className="h-4 w-4 text-muted-foreground" />
                                    )}
                                    {showText && (
                                        <span className="text-sm text-muted-foreground">
                                            {value ? 'Sí' : 'No'}
                                        </span>
                                    )}
                                </span>
                            )
                        }

                        case 'media-gallery': {
                            if (!value || (Array.isArray(value) && value.length === 0)) {
                                return <span className="text-muted-foreground">-</span>
                            }
                            const mediaItems = Array.isArray(value) ? value : []
                            const visibleItems = mediaItems.slice(0, 3)
                            const remaining = mediaItems.length - 3
                            return (
                                <div className="flex -space-x-2 overflow-hidden">
                                    {visibleItems.map((item: any, i: number) => {
                                        const src = item.url
                                        if (item.type === 'image') {
                                            return (
                                                <Avatar
                                                    key={i}
                                                    className="inline-block h-8 w-8 rounded-full ring-2 ring-background"
                                                >
                                                    <AvatarImage src={src} className="object-cover" />
                                                    <AvatarFallback>{item.type?.[0]}</AvatarFallback>
                                                </Avatar>
                                            )
                                        }
                                        return (
                                            <div
                                                key={i}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted ring-2 ring-background"
                                            >
                                                <DynamicIcon
                                                    name={
                                                        item.type === 'video'
                                                            ? 'Video'
                                                            : item.type === 'audio'
                                                              ? 'AudioLines'
                                                              : 'FileText'
                                                    }
                                                    className="h-4 w-4"
                                                />
                                            </div>
                                        )
                                    })}
                                    {remaining > 0 && (
                                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-medium ring-2 ring-background">
                                            +{remaining}
                                        </div>
                                    )}
                                </div>
                            )
                        }

                        case 'image': {
                            const imageValue =
                                value ||
                                (Array.isArray(row.original.media)
                                    ? row.original.media.find((m: any) => m.type === 'image')?.url
                                    : null)
                            const imageSrc =
                                imageValue && !isLucideIconName(imageValue)
                                    ? resolveImageSrc(col, String(imageValue), apiBaseUrl, normalizeImagePath)
                                    : imageValue
                            return <ImageCell value={imageSrc} getImageUrl={getImageUrl} />
                        }

                        case 'icon': {
                            // Explicit `type: 'icon'` only: any stored icon format
                            // (Lucide, FontAwesome classes, emoji, image URL).
                            // Uninterpretable values show the dash, never raw text.
                            if (!value) return <EmptyCell />
                            return (
                                <Icon
                                    name={value}
                                    className="h-5 w-5 text-foreground/80"
                                    fallback={<EmptyCell />}
                                    resolveImageSrc={(src) =>
                                        /^(?:data:|https?:)/i.test(src)
                                            ? src
                                            : getImageUrl(
                                                  resolveImageSrc(col, src, apiBaseUrl, normalizeImagePath),
                                              )
                                    }
                                />
                            )
                        }

                        case 'image_stack': {
                            // Defensive: normally handled above before the
                            // switch; kept so a late `type: image_stack` without
                            // cellStyle still stacks.
                            const labelField = styleCfg(col, 'label_field', 'labelField')
                            const caption = labelField
                                ? String(getNestedValue(row.original, labelField) ?? '')
                                : undefined
                            return (
                                <ImageCell
                                    value={value}
                                    getImageUrl={getImageUrl}
                                    label={caption || undefined}
                                    stack
                                />
                            )
                        }

                        default: {
                            if (typeof value === 'object' && value !== null) {
                                return (
                                    <CollectionCell
                                        value={value}
                                        locale={currentLanguage}
                                        t={t}
                                        itemFields={col.itemFields ?? col.item_fields}
                                        getImageUrl={getImageUrl}
                                    />
                                )
                            }
                            const text =
                                value !== null && value !== undefined ? String(value) : '-'
                            // Clamp de texto largo GENÉRICO: un `truncate` en un
                            // span suelto no limita nada dentro de una celda de
                            // tabla (la celda crece con el contenido). Cualquier
                            // texto largo — biografías, notas, direcciones — se
                            // acota a 350px con tooltip del valor completo. La
                            // heurística por longitud cubre lo que la heurística
                            // por nombre ('description') dejaba pasar.
                            const isLongText =
                                text.length > 60 ||
                                col.key === 'description' ||
                                col.key === 'features' ||
                                col.key.includes('description')
                            if (isLongText) {
                                return (
                                    <div className="max-w-[350px]" title={text}>
                                        <span className="truncate font-medium block">
                                            {text}
                                        </span>
                                    </div>
                                )
                            }
                            return <span className="truncate font-medium">{text}</span>
                        }
                    }
                },
                enableSorting: col.sortable,
                enableHiding: true,
            })
        })

        // Resolve which actions to surface in the row dropdown:
        //   1. If the host metadata declares its own actions, use them as-is.
        //   2. Otherwise, when enableCRUDActions is true, fall back to the
        //      canonical View / Edit / Delete trio so any model with CRUD on
        //      gets the same dropdown without the host having to declare it.
        // The DynamicTable wires `view`/`edit`/`delete` to its own dialogs
        // through onAction, so labels/icons are the only thing this needs to
        // ship.
        const explicitActions = metadata.actions ?? []
        const hasExplicitActions = (metadata.hasActions ?? explicitActions.length > 0) && explicitActions.length > 0
        const tx = (key: string, fallback: string) =>
            t ? t(key, { defaultValue: fallback }) : fallback
        const defaultCRUDActions: typeof explicitActions =
            metadata.enableCRUDActions
                ? [
                      {
                          key: 'view',
                          name: 'view',
                          label: tx('datatable.view', 'Ver'),
                          icon: 'Eye',
                      } as any,
                      {
                          key: 'edit',
                          name: 'edit',
                          label: tx('datatable.edit', 'Editar'),
                          icon: 'Pencil',
                      } as any,
                      {
                          key: 'delete',
                          name: 'delete',
                          label: tx('datatable.delete', 'Eliminar'),
                          icon: 'Trash2',
                      } as any,
                  ]
                : []
        const resolvedActions = hasExplicitActions ? explicitActions : defaultCRUDActions

        if (resolvedActions.length > 0) {
            columns.push({
                id: 'actions',
                header: () => <div className="text-right">{t ? t('common.actions') : 'Acciones'}</div>,
                size: 80,
                maxSize: 80,
                meta: {},
                cell: ({ row }) => (
                    // Primaria destacada, principales y un «Más…» con las
                    // secundarias (compartir/imprimir/correo/chat + las que
                    // aporten addons instalados). Ver row-actions-menu.tsx.
                    <RowActionsMenu
                        actions={resolvedActions.filter((action) => isRowActionVisible(action, row.original, lifecycleStageField(metadata), rowActionPredicate))}
                        row={row.original}
                        onAction={onAction}
                    />
                ),
            })
        }

        return columns
    }
}

/**
 * Eager-built variant — equivalent to `makeDefaultGetDynamicColumns()`. Use
 * this when the host has no helpers to inject and a stable function reference
 * suffices.
 */
export const defaultGetDynamicColumns: GetDynamicColumns =
    makeDefaultGetDynamicColumns()
