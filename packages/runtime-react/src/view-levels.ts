// View profiles: what the host decided for THIS organization about each field,
// per surface. `main` is shown, `secondary` is one tap away, `off` is not
// offered at all (only the "Campos y vistas" settings bring it back).
//
// The host resolves templates, presets and the organization's own choices and
// serves the answer: `view_profile` on the metadata root and `view_levels` on
// each column, field and relation (a surface that is absent is `main`). Here it
// is only read. Presentation only: it never grants access, and an unknown value
// shows the field.
//
// Without `view_profile` on the metadata nothing here applies and every surface
// behaves as before, `org_unmet` included.
//
// Pure: no React, no UI imports.

export type ViewSurface = 'table' | 'card' | 'form' | 'detail'
export type ViewLevel = 'main' | 'secondary' | 'off'

/** `metadata.view_profile`, as served. */
export interface ViewProfileInfo {
    profile: string
    version: string
    /** Fields that go first, per surface. Absent = the current order. */
    order?: Partial<Record<ViewSurface, string[]>>
}

/** What the host stamps on a column, a field or a relation. */
export interface ViewMarks {
    view_levels?: Partial<Record<ViewSurface, string>>
    /** Literal default of the column: a value equal to it does not count as data. */
    view_default?: string | number | boolean | null
}

type OrgMark = { org_unmet?: boolean; orgUnmet?: boolean }

/** The host marked the field / column as irrelevant for this organization. */
export function isOrgUnmet(field: OrgMark | null | undefined): boolean {
    return (field?.org_unmet ?? field?.orgUnmet) === true
}

const profileOf = (meta: unknown): ViewProfileInfo | undefined => {
    const p = (meta as { view_profile?: unknown } | null | undefined)?.view_profile
    return p && typeof p === 'object' && !Array.isArray(p) ? (p as ViewProfileInfo) : undefined
}

/** The host resolved a view profile for this metadata. */
export function hasViewProfile(meta: unknown): boolean {
    return profileOf(meta) !== undefined
}

/** The level written on the entry, or undefined when the surface is not named (or unknown). */
export function declaredViewLevel(entry: unknown, surface: ViewSurface): ViewLevel | undefined {
    const level = (entry as ViewMarks | null | undefined)?.view_levels?.[surface]
    return level === 'main' || level === 'secondary' || level === 'off' ? level : undefined
}

/**
 * Level of a column, field or relation on a surface. With a profile,
 * `org_unmet` is ignored: the host already took it into account.
 */
export function viewLevel(entry: unknown, surface: ViewSurface, meta: unknown): ViewLevel {
    if (!hasViewProfile(meta)) return isOrgUnmet(entry as OrgMark) ? 'secondary' : 'main'
    return declaredViewLevel(entry, surface) ?? 'main'
}

/**
 * Puts the fields the profile orders first, in that order; the rest keep their
 * place after them. Returns the SAME array when there is nothing to order.
 */
export function sortByViewOrder<T extends { key?: string; name?: string }>(
    items: T[],
    surface: ViewSurface,
    meta: unknown,
): T[] {
    const order = profileOf(meta)?.order?.[surface]
    if (!Array.isArray(order) || order.length === 0) return items
    const rank = new Map(order.map((name, i) => [name, i]))
    const rankOf = (item: T) => rank.get(String(item.key ?? item.name ?? '')) ?? order.length
    return items
        .map((item, index) => ({ item, index, rank: rankOf(item) }))
        .sort((a, b) => a.rank - b.rank || a.index - b.index)
        .map((entry) => entry.item)
}
