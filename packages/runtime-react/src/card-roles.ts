// Roles a column plays in the compact record card (mobile) and, as a hint, in
// the order of the list columns. The kernel serves them as `card_role`
// (manifest v3 Column.card_role); an empty role keeps the legacy behaviour:
// every column is a «label: value» row in declared order.

import type { ColumnDefinition } from './types'

export type CardRole = 'title' | 'subtitle' | 'metric' | 'status' | 'hidden'

const ROLES: readonly CardRole[] = ['title', 'subtitle', 'metric', 'status', 'hidden']

/** The declared card role of a column, or undefined when absent/unknown. */
export function columnCardRole(
    col: Pick<ColumnDefinition, 'card_role' | 'cardRole'> | undefined,
): CardRole | undefined {
    const raw = col?.card_role ?? col?.cardRole
    return ROLES.includes(raw as CardRole) ? (raw as CardRole) : undefined
}

// title and subtitle lead; the columns without role keep their declared place;
// status and metrics (the figures, in declared order) close the row.
const COLUMN_RANK: Record<CardRole | 'none', number> = {
    title: 0,
    subtitle: 1,
    none: 2,
    hidden: 2,
    status: 3,
    metric: 4,
}

/**
 * Reorders list columns by card role: title, subtitle, the rest in declared
 * order, status, metrics. Stable, and a no-op when no column declares a role
 * (every existing list keeps its order).
 */
export function orderColumnsByCardRole<T>(items: T[], roleOf: (item: T) => CardRole | undefined): T[] {
    if (!items.some((item) => roleOf(item))) return items
    return items
        .map((item, index) => ({ item, index, rank: COLUMN_RANK[roleOf(item) ?? 'none'] }))
        .sort((a, b) => a.rank - b.rank || a.index - b.index)
        .map((entry) => entry.item)
}

type CardColumn = Pick<ColumnDefinition, 'key' | 'type' | 'cellStyle' | 'ref' | 'options' | 'card_role' | 'cardRole'>

export interface CardRoleHints {
    /** `metadata.title_field`, when the host serves it. */
    titleField?: string
    /** The lifecycle stage column (`stage_field`). */
    stageField?: string
}

const renderAs = (col: CardColumn): string => String(col.cellStyle || col.type || 'text')

/** An image column (a belongs_to with a logo is a relation, not an image). */
export const isCardImageColumn = (col: CardColumn): boolean =>
    !col.ref && ['image', 'image_stack'].includes(renderAs(col))

const TITLE_KEYS = ['name', 'title', 'number', 'folio', 'code']
const STATUS_KEYS = ['status', 'state', 'is_active']
const METRIC_WORDS = ['total', 'price', 'stock']
const TEXT_CELLS = ['text', 'code', 'truncate-text', 'email', 'phone']
const MAX_METRICS = 2

/**
 * Guesses the roles of a model that declares none, so its phone card reads as a
 * card and not as a list of every column. ONLY for the mobile card body: feeding
 * it to {@link orderColumnsByCardRole} would reorder every desktop table.
 *
 * Pass the visible columns. Empty when any of them declares a role: what the
 * manifest says always wins.
 */
export function inferCardRoles(columns: readonly CardColumn[], hints: CardRoleHints = {}): Map<string, CardRole> {
    const roles = new Map<string, CardRole>()
    if (columns.some((c) => columnCardRole(c))) return roles
    const candidates = columns.filter((c) => !isCardImageColumn(c))
    const byKey = (key: string | undefined) => (key ? candidates.find((c) => c.key === key) : undefined)
    const firstOf = (keys: string[]) => keys.map(byKey).find(Boolean)

    const stage = byKey(hints.stageField)
    const title =
        byKey(hints.titleField) ??
        firstOf(TITLE_KEYS) ??
        candidates.find((c) => c !== stage && !c.ref && !c.options?.length && !STATUS_KEYS.includes(c.key) && TEXT_CELLS.includes(renderAs(c)))
    if (title) roles.set(title.key, 'title')

    const status = stage ?? firstOf(STATUS_KEYS)
    if (status && status !== title) roles.set(status.key, 'status')

    const isMoney = (c: CardColumn) => renderAs(c) === 'currency' || (c.type as string) === 'currency'
    const figures = candidates.filter(
        (c) =>
            !roles.has(c.key) && !c.ref && !c.options?.length && c.key !== 'id' && !c.key.endsWith('_id') &&
            (isMoney(c) || renderAs(c) === 'number'),
    )
    const wanted = [
        ...METRIC_WORDS.map(
            (word) => figures.find((c) => c.key === word) ?? figures.find((c) => c.key.split(/[_.]/).includes(word)),
        ),
        ...figures.filter(isMoney),
        ...figures,
    ]
    const metrics = new Set(wanted.filter((c): c is CardColumn => !!c))
    for (const c of [...metrics].slice(0, MAX_METRICS)) roles.set(c.key, 'metric')
    return roles
}
