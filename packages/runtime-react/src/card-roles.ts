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
