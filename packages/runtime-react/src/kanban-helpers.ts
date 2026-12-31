// Pure helpers of the kanban board (no React, no transport). They live apart from
// `dynamic-kanban` so the package index can export them without pulling the board
// itself into the shell of a federated host (see lazy-heavy.tsx).
import { BOOLEAN_UNSET_FILTER_VALUE } from './nullable-boolean'
import { objectLabel } from './dynamic-relation-helpers'
import { addToCurrencyGroup, currencyCode } from './money'
import { getNestedValue } from './dynamic-columns-helpers'
import { hasViewProfile, sortByViewOrder, viewLevel } from './view-levels'
import { isColumnVisibleInTable } from './column-visibility'
import { relationKeyFor } from './dynamic-columns'
import type { TableMetadata, ColumnDefinition, StageMeta, StageTransition } from './types'

// ---------------------------------------------------------------------------
// Pure helpers (exported for unit tests — no React, no transport)
// ---------------------------------------------------------------------------

/**
 * Resolves the board lanes for a kanban view. Prefers the model-level
 * `metadata.stages` (the kernel's `stages[]`); falls back to the `group_by`
 * column's `options` (the kernel projects the stage machine onto the status
 * display). Returns lanes sorted by `order` (then declared order). Empty when
 * neither source is present — the caller renders a "no stages" notice.
 */
export function deriveStages(metadata: TableMetadata): StageMeta[] {
    const fromMeta = metadata.stages
    if (fromMeta && fromMeta.length > 0) {
        return [...fromMeta].sort(sortByOrder)
    }
    const groupBy = metadata.group_by
    if (!groupBy) return []
    const col = metadata.columns.find((c) => c.key === groupBy)
    const opts = col?.options ?? []
    return opts.map((o, i) => ({
        key: String(o.value),
        label: o.label,
        color: o.color,
        order: i,
    }))
}

export function sortByOrder(a: StageMeta, b: StageMeta): number {
    const ao = a.order ?? Number.MAX_SAFE_INTEGER
    const bo = b.order ?? Number.MAX_SAFE_INTEGER
    return ao - bo
}

/**
 * Buckets records into a `stageKey → rows[]` map, one entry per declared stage
 * (in stage order), plus a trailing `__unassigned__` bucket for rows whose
 * stage value matches no declared lane (so nothing silently vanishes). Empty
 * lanes are kept so the board always shows every stage.
 */
export const UNASSIGNED_LANE = '__unassigned__'

export function groupByStage(
    records: any[],
    groupByKey: string,
    stages: StageMeta[],
): Map<string, any[]> {
    const map = new Map<string, any[]>()
    for (const s of stages) map.set(s.key, [])
    const known = new Set(stages.map((s) => s.key))
    for (const row of records) {
        const raw = row?.[groupByKey]
        const key = raw === null || raw === undefined ? '' : String(raw)
        if (known.has(key)) {
            map.get(key)!.push(row)
        } else {
            if (!map.has(UNASSIGNED_LANE)) map.set(UNASSIGNED_LANE, [])
            map.get(UNASSIGNED_LANE)!.push(row)
        }
    }
    return map
}

/**
 * Whether a card may move `from → to` — the same rule as the kernel's
 * `StageMachine.Allows`, so a lane the board offers never ends in a 422:
 *
 * - no `transitions` in the metadata → no stage machine, any move;
 * - a move to the same stage is a no-op, always allowed;
 * - a card with no stage yet — or one outside `stageKeys` (a value written
 *   before the machine existed) — is being placed, not moved: any stage takes it;
 * - otherwise the move must be declared. An EMPTY list means the machine allows
 *   no moves between its stages.
 *
 * `'*'` is a wildcard on either side.
 */
export function isTransitionAllowed(
    transitions: StageTransition[] | undefined,
    from: string,
    to: string,
    stageKeys?: ReadonlySet<string>,
): boolean {
    if (from === to) return true
    if (!transitions) return true
    if (from === '' || (stageKeys && !stageKeys.has(from))) {
        return !stageKeys || stageKeys.has(to)
    }
    return transitions.some(
        (t) =>
            (t.from === from || t.from === '*') && (t.to === to || t.to === '*'),
    )
}

/**
 * Returns a NEW grouping with `cardId` moved from `fromStage` to `toStage`
 * (appended to the destination lane). Pure — does not mutate the input map.
 * Used by the optimistic drop handler so the board updates before the PUT
 * resolves, and so the previous grouping can be restored on failure.
 */
export function applyOptimisticMove(
    grouped: Map<string, any[]>,
    cardId: string | number,
    fromStage: string,
    toStage: string,
    groupByKey: string,
): Map<string, any[]> {
    const next = new Map<string, any[]>()
    for (const [k, rows] of grouped) next.set(k, [...rows])
    const fromRows = next.get(fromStage) ?? []
    const idx = fromRows.findIndex((r) => String(r.id) === String(cardId))
    if (idx === -1) return next
    const [moved] = fromRows.splice(idx, 1)
    const updated = { ...moved, [groupByKey]: toStage }
    const toRows = next.get(toStage) ?? []
    toRows.push(updated)
    next.set(toStage, toRows)
    return next
}

/**
 * Returns a NEW per-lane pagination map with the server totals adjusted for a
 * card moving `fromStage` → `toStage`: the source loses one, the destination
 * gains one. Lanes whose `total` is still unknown (`null`, not yet topped up)
 * are left alone. Pure — backs the optimistic drag so a partial lane's
 * `count/total` header stays truthful, and can be restored on PUT failure.
 */
export function applyLaneTotalsOnMove<T extends { total: number | null }>(
    pagination: Record<string, T>,
    fromStage: string,
    toStage: string,
): Record<string, T> {
    const next = { ...pagination }
    const bump = (key: string, delta: number) => {
        const st = next[key]
        if (st && st.total != null) {
            next[key] = { ...st, total: Math.max(0, st.total + delta) }
        }
    }
    bump(fromStage, -1)
    bump(toStage, +1)
    return next
}

/**
 * Formats a lane header's count badge. Three cases:
 *   - A lane filter/search is active → `shown/loaded` (the client-side narrowed
 *     count over what this lane has loaded).
 *   - Otherwise, when the stage's server total is known → `shown` alone once
 *     everything is loaded (`shown >= total`), else `shown/total` (partial).
 *   - Total still unknown → just `shown`.
 * Pure — exported for unit tests.
 */
export function formatLaneCount(
    shown: number,
    loaded: number,
    serverTotal: number | null,
    laneActive: boolean,
): string {
    if (laneActive) return `${shown}/${loaded}`
    if (serverTotal != null) {
        return shown >= serverTotal ? String(serverTotal) : `${shown}/${serverTotal}`
    }
    return String(shown)
}

/** Reads a boolean-ish opt-in from a column's `styleConfig` (`display_config`). */
export function cardFlag(col: ColumnDefinition, key: string): boolean {
    const v = (col.styleConfig as Record<string, unknown> | undefined)?.[key]
    return v === true || v === 'true' || v === 1
}

/**
 * Picks the columns shown on a card: a `title` column and the secondary fields.
 * Excludes the group_by column (it's the lane itself) and any column hidden
 * from the table view (visibility modal/list, or `hidden`).
 *
 * A model can lay its card out explicitly through the columns' manifest
 * `display_config`: `card_title: true` picks the title, `card: true` marks each
 * field the card shows, in column order (`explicit` is then true and ALL the
 * flagged fields are shown — the card is no longer capped at `maxFields`).
 * Without any flag the legacy heuristic applies: the first searchable / text
 * column is the title and the next `maxFields` visible columns are the fields.
 */
export function selectCardColumns(
    metadata: TableMetadata,
    maxFields = 3,
): { title: ColumnDefinition | null; fields: ColumnDefinition[]; explicit: boolean } {
    const groupBy = metadata.group_by
    // With a view profile the board shows what is main on the card.
    const profiled = hasViewProfile(metadata)
    const visible = sortByViewOrder(
        metadata.columns.filter(
            (c) =>
                c.key !== groupBy &&
                !c.hidden &&
                isColumnVisibleInTable(c) &&
                (!profiled || viewLevel(c, 'card', metadata) === 'main') &&
                c.key !== 'id',
        ),
        'card',
        metadata,
    )
    const flagged = visible.filter((c) => cardFlag(c, 'card'))
    const flaggedTitle = visible.find((c) => cardFlag(c, 'card_title'))
    const explicit = flagged.length > 0 || !!flaggedTitle
    const title =
        flaggedTitle ??
        visible.find((c) => c.searchable) ??
        visible.find((c) => c.type === 'text' || c.cellStyle === 'truncate-text') ??
        visible[0] ??
        null
    const fields = explicit
        ? flagged.filter((c) => c.key !== title?.key)
        : visible.filter((c) => c.key !== title?.key).slice(0, maxFields)
    return { title, fields, explicit }
}

/**
 * Whether a card's date field is past due — the SDK paints it as a warning.
 * A column opts in with `display_config.overdue: true`; the optional
 * `display_config.overdue_unless` (`{ <field>: [values…] }`) exempts cards whose
 * row matches (a work order already delivered is never late). Pure — exported
 * for unit tests.
 */
export function isCardOverdue(card: any, col: ColumnDefinition, now: number = Date.now()): boolean {
    if (!cardFlag(col, 'overdue')) return false
    const raw = card?.[col.key]
    if (raw === null || raw === undefined || raw === '') return false
    const at = typeof raw === 'number' ? raw : Date.parse(String(raw))
    if (!Number.isFinite(at) || at >= now) return false
    const unless = (col.styleConfig as Record<string, unknown> | undefined)?.overdue_unless
    if (unless && typeof unless === 'object') {
        for (const [field, values] of Object.entries(unless as Record<string, unknown>)) {
            const list = Array.isArray(values) ? values : [values]
            if (list.map(String).includes(String(card?.[field] ?? ''))) return false
        }
    }
    return true
}

/**
 * The metadata regrouped by another column (a nav entry's `group_by`). A model
 * can serve several boards over the same records — by stage, by technician, by
 * bay — but the host projects ONE `group_by` per model, so the entry's own wins.
 * The stage machine (stages, transitions, smart lanes) belongs to the model's
 * stage column (`stage_field`; older hosts that do not serve it: the served
 * group_by): grouping by it keeps the machine, grouping by anything else drops
 * it and the lanes come from the new column.
 *
 * The served group_by is the LAST kanban nav entry's, which need not be the
 * stage column: a board opened without `?group_by=` (the list's view toggle)
 * groups by the stage column, and a board grouped by the served column keeps
 * the machine only when that column IS the stage column. Otherwise the stage
 * lanes were painted over another column (by bay: every card under «Sin etapa»
 * and a drop wrote `service_bay_id = 'diagnosis'`, 422). Returns the SAME
 * object when there is nothing to change. Pure — exported for unit tests.
 */
export function withGroupBy(
    metadata: TableMetadata | null,
    groupBy: string | undefined,
): TableMetadata | null {
    if (!metadata) return metadata
    const hasMachine = (metadata.stages?.length ?? 0) > 0
    const stageColumn = metadata.stage_field ?? (hasMachine ? metadata.group_by : undefined)
    if (!groupBy) {
        if (!hasMachine || !stageColumn || stageColumn === metadata.group_by) return metadata
        return { ...metadata, group_by: stageColumn }
    }
    if (groupBy === stageColumn) {
        return groupBy === metadata.group_by ? metadata : { ...metadata, group_by: groupBy }
    }
    if (!metadata.columns.some((c) => c.key === groupBy)) return metadata
    if (
        groupBy === metadata.group_by &&
        !hasMachine &&
        !metadata.transitions &&
        !metadata.smart_lanes
    ) {
        return metadata
    }
    return {
        ...metadata,
        group_by: groupBy,
        stages: undefined,
        transitions: undefined,
        smart_lanes: undefined,
    }
}

/**
 * Whether the board's lanes must come from the group_by column's REFERENCE
 * (one lane per technician, per bay, per owner…): the metadata declares no
 * stages, the column has no inline options, but it points at a record list.
 * Pure — exported for unit tests.
 */
export function refLaneSource(
    metadata: TableMetadata | null,
): { ref?: string; endpoint?: string } | null {
    if (!metadata?.group_by) return null
    if ((metadata.stages?.length ?? 0) > 0) return null
    const col = metadata.columns.find((c) => c.key === metadata.group_by)
    if (!col || (col.options?.length ?? 0) > 0) return null
    if (col.searchEndpoint) return { endpoint: col.searchEndpoint }
    if (col.ref) return { ref: col.ref }
    return null
}

/**
 * The metadata with one lane per resolved option of a reference group_by column
 * (labels ordered alphabetically). No transitions are declared, so a card can
 * be dragged to any lane — i.e. re-assigned to another technician / bay.
 * Returns the metadata untouched when there are no options. Pure.
 */
export function withRefLanes(
    metadata: TableMetadata,
    options: { value: string | number; label: string; color?: string | null }[],
): TableMetadata {
    if (options.length === 0) return metadata
    const stages: StageMeta[] = [...options]
        .sort((a, b) => String(a.label).localeCompare(String(b.label)))
        .map((o, i) => ({
            key: String(o.value),
            label: String(o.label),
            color: o.color ?? undefined,
            order: i,
        }))
    return { ...metadata, stages }
}

/** The all-zeros UUID — a Go zero-value FK serialized as "set" when it isn't. */
export const ZERO_UUID = /^0{8}-0{4}-0{4}-0{4}-0{12}$/

/**
 * The value a card cell should render for a column — same resolution the
 * table's cells apply. An FK column (`<rel>_id`) prefers the backend-resolved
 * sibling object (`card.<rel>`, e.g. `{ name }` / `{ value, label }`) over the
 * raw UUID; a zero-UUID FK counts as unset (renders the em-dash). Pure —
 * exported for unit tests.
 */
export function cardCellValue(card: any, col: ColumnDefinition): unknown {
    const raw = card?.[col.key]
    if (typeof raw === 'string' && ZERO_UUID.test(raw)) return null
    const relKey = relationKeyFor(col)
    if (relKey !== col.key) {
        const sibling = card?.[relKey]
        if (sibling && typeof sibling === 'object') return sibling
    }
    return raw
}

/**
 * Plain text of a card cell — what a person reads on the card. A resolved
 * relation reads as its label/name (never the raw FK uuid), so the lane search
 * and the drag announcements match what is on screen. Pure — exported for tests.
 */
export function cardCellText(card: any, col: ColumnDefinition): string {
    const v = cardCellValue(card, col)
    if (v === null || v === undefined) return ''
    if (typeof v === 'object') {
        if (Array.isArray(v)) {
            return v
                .map((x) => (typeof x === 'object' ? objectLabel(x) ?? '' : String(x)))
                .filter(Boolean)
                .join(', ')
        }
        return objectLabel(v) ?? ''
    }
    return String(v)
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Whether a card field has nothing worth a row: unset, blank, an empty list,
 * `false`, or an opaque id that no relation resolved to a name (a soft-ref
 * uuid column). The card hides those rows instead of painting "Campo: —".
 * Pure — exported for unit tests.
 */
export function isEmptyCardValue(card: any, col: ColumnDefinition): boolean {
    const v = cardCellValue(card, col)
    if (v === null || v === undefined || v === false) return true
    if (typeof v === 'string') {
        const s = v.trim()
        return s === '' || UUID_RE.test(s)
    }
    if (Array.isArray(v)) return v.length === 0
    if (typeof v === 'object') return Object.keys(v).length === 0
    return false
}

/**
 * The fields a card shows: the first `max` candidates that carry a value for
 * THIS card. Candidates come in metadata order, so a card with an empty
 * "Asignado a" shows the next useful field instead of a dash. Pure.
 */
export function visibleCardFields(
    card: any,
    candidates: ColumnDefinition[],
    max = 3,
): ColumnDefinition[] {
    const out: ColumnDefinition[] = []
    for (const col of candidates) {
        if (out.length >= max) break
        if (!isEmptyCardValue(card, col)) out.push(col)
    }
    return out
}

/**
 * Records as the board paints them: each card with an unconfirmed move shows in
 * its destination lane. The fetched records stay as the server sent them, so a
 * rejected move just drops its override and the card is back where it was.
 * Pure — exported for unit tests.
 */
export function applyStageOverrides(
    records: any[],
    overrides: Record<string, string> | undefined,
    groupByKey: string,
): any[] {
    if (!overrides || Object.keys(overrides).length === 0) return records
    return records.map((r) => {
        const to = overrides[String(r.id)]
        if (to === undefined || String(r?.[groupByKey] ?? '') === to) return r
        return { ...r, [groupByKey]: to }
    })
}

/** Per-lane change an in-flight move makes to the server totals. */
export interface LaneDelta {
    count: number
    sums: Record<string, number>
    /** Per-currency shifts (column -> code -> amount); only for columns with a per-row currency. */
    byCurrency?: Record<string, Record<string, number>>
}

export function numericValue(v: unknown): number | null {
    if (v === null || v === undefined || v === '') return null
    const n = typeof v === 'number' ? v : Number(v)
    return Number.isFinite(n) ? n : null
}

/**
 * How the unconfirmed moves shift each lane's server count and aggregate sums:
 * the source lane loses the card (and its values), the destination gains them.
 * Lets the header totals follow the drag live and snap back on a rollback
 * without touching the server figures. Pure — exported for unit tests.
 */
export function laneDeltasFromOverrides(
    records: any[],
    overrides: Record<string, string> | undefined,
    groupByKey: string,
    aggregateKeys: string[] = [],
    currencyFields: Record<string, string> = {},
): Record<string, LaneDelta> {
    const out: Record<string, LaneDelta> = {}
    if (!overrides) return out
    const bump = (stage: string, card: any, sign: 1 | -1) => {
        const d = (out[stage] ??= { count: 0, sums: {} })
        d.count += sign
        for (const key of aggregateKeys) {
            const n = numericValue(card?.[key])
            if (n === null) continue
            d.sums[key] = (d.sums[key] ?? 0) + sign * n
            const field = currencyFields[key]
            if (field) {
                const groups = (d.byCurrency ??= {})
                groups[key] = addToCurrencyGroup(
                    groups[key],
                    currencyCode(getNestedValue(card, field)),
                    sign * n,
                )
            }
        }
    }
    for (const r of records) {
        const to = overrides[String(r.id)]
        if (to === undefined) continue
        const from = String(r?.[groupByKey] ?? '')
        if (from === to) continue
        bump(from, r, -1)
        bump(to, r, 1)
    }
    return out
}

/**
 * Returns a NEW per-lane aggregate map with a card's numeric values moved from
 * `fromStage` to `toStage`. Lanes with no known sums yet are left alone. Pure.
 */
export function applyLaneAggregatesOnMove(
    aggregates: Record<string, Record<string, number>>,
    card: any,
    fromStage: string,
    toStage: string,
    aggregateKeys: string[],
): Record<string, Record<string, number>> {
    const next = { ...aggregates }
    const shift = (stage: string, sign: 1 | -1) => {
        const cur = next[stage]
        if (!cur) return
        const updated = { ...cur }
        for (const key of aggregateKeys) {
            const n = numericValue(card?.[key])
            if (n !== null) updated[key] = (numericValue(updated[key]) ?? 0) + sign * n
        }
        next[stage] = updated
    }
    shift(fromStage, -1)
    shift(toStage, 1)
    return next
}

/**
 * Moves a card's per-currency amounts from `fromStage` to `toStage` (each in
 * its own currency, never converted). Lanes with no known figures yet are left
 * alone. Pure - exported for unit tests.
 */
export function applyLaneCurrencyOnMove(
    totals: LaneCurrencyTotals,
    card: any,
    fromStage: string,
    toStage: string,
    currencyFields: Record<string, string>,
): LaneCurrencyTotals {
    const next = { ...totals }
    const shift = (stage: string, sign: 1 | -1) => {
        const cur = next[stage]
        if (!cur) return
        const updated = { ...cur }
        for (const [key, field] of Object.entries(currencyFields)) {
            const n = numericValue(card?.[key])
            if (n === null || !updated[key]) continue
            updated[key] = addToCurrencyGroup(
                updated[key],
                currencyCode(getNestedValue(card, field)),
                sign * n,
            )
        }
        next[stage] = updated
    }
    shift(fromStage, -1)
    shift(toStage, 1)
    return next
}

/** A lane's on-screen box, as the keyboard navigation reads it. */
export interface LaneRect {
    id: string
    left: number
    top: number
    width: number
}

/**
 * Keyboard drag: where the dragged card goes when the user presses ← or →.
 * Picks the nearest lane to the left/right of the card's current center and
 * returns the top-left coordinates that center the card in that lane, just
 * under its header. Undefined when there is no lane further in that direction.
 * Pure — exported for unit tests.
 */
export function nextLaneCoordinates(
    direction: 'left' | 'right',
    current: { left: number; top: number; width: number },
    lanes: LaneRect[],
): { x: number; y: number } | undefined {
    const center = current.left + current.width / 2
    const sorted = [...lanes].sort((a, b) => a.left - b.left)
    const target =
        direction === 'right'
            ? sorted.find((l) => l.left > center)
            : [...sorted].reverse().find((l) => l.left + l.width < center)
    if (!target) return undefined
    return {
        x: target.left + (target.width - current.width) / 2,
        y: Math.max(current.top, target.top + 56),
    }
}

/**
 * Whether a card passes a lane funnel. Picked select/facet `values` match by
 * equality (IN — the card's field value must be one of them); a free-text
 * `text` matches by case-insensitive substring. No field / no criteria → passes.
 * Pure — exported for unit tests.
 */
export function cardMatchesLaneFunnel(
    card: any,
    filter: { field?: string; values?: string[]; text?: string } | undefined,
): boolean {
    if (!filter?.field) return true
    const value = card?.[filter.field]
    const raw = String(value ?? '')
    if (filter.values && filter.values.length > 0) {
        // «Sin definir» de un booleano (valor de filtro NULL) casa sólo con null
        // explícito: una tarjeta sin la columna o con '' no es «Sin definir».
        if (value === null && filter.values.includes(BOOLEAN_UNSET_FILTER_VALUE)) return true
        return filter.values.includes(raw)
    }
    if (filter.text?.trim()) {
        return raw.toLowerCase().includes(filter.text.trim().toLowerCase())
    }
    return true
}

/**
 * Count of applied criteria on a lane funnel: the number of picked select/facet
 * `values`, else 1 for a free-text `text`, else 0. Drives the funnel's count
 * badge. Pure — exported for unit tests.
 */
export function laneFunnelCount(
    value: { values?: string[]; text?: string } | undefined,
): number {
    if (value?.values?.length) return value.values.length
    if (value?.text?.trim()) return 1
    return 0
}

/**
 * Whether a card matches a free-text lane search: a case-insensitive substring
 * over the card's title + every visible field value (`String(v)`). Empty query
 * matches everything. Pure — exported for unit tests.
 */
export function cardMatchesLaneQuery(
    card: any,
    cols: ColumnDefinition[],
    query: string,
): boolean {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return cols.some((c) => {
        // Match what the card shows (a relation's name) and the raw value.
        const shown = cardCellText(card, c).toLowerCase()
        if (shown.includes(q)) return true
        const raw = card?.[c.key]
        return typeof raw !== 'object' && String(raw ?? '').toLowerCase().includes(q)
    })
}

// ---------------------------------------------------------------------------
// Theme hook (mirrors the private one in dynamic-columns / activity-renderer)
// ---------------------------------------------------------------------------


/**
 * Per-lane client-side filter. Two AND-combined dimensions:
 *   - The funnel: a `field` plus EITHER `values` (chosen from a select/facet —
 *     matched by equality/IN against the card's field value) OR `text` (a
 *     free-text substring for text-only fields).
 *   - `query`: the lane search — a substring over the card title + field values.
 */
export interface LaneFilterState {
    field?: string
    values?: string[]
    text?: string
    query?: string
}

/**
 * Per-currency figures of one lane: stage -> column -> currency code -> sum, for the
 * columns whose rows carry their own currency (`meta.by_currency`). '' is the
 * group of rows with no code. Different currencies are never added together.
 */
export type LaneCurrencyTotals = Record<string, Record<string, Record<string, number>>>
