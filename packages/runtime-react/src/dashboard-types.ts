// Dashboard widget types — the SDK-facing surface of the modular dashboard
// contract (CONTRACT-dashboard-widgets.md §1, §3, §4). The host (ops/kernel)
// computes the data and ships the specs as raw i18n keys; the SDK renders.
//
// These mirror the v3 `contributions.dashboard[]` shape so a host can forward
// the backend response straight into <DashboardGrid> without remapping.

/** Widget renderer kinds. `custom` defers to a federated slot component. */
export type WidgetKind =
    | 'stat'
    | 'bar'
    | 'line'
    | 'area'
    | 'pie'
    | 'donut'
    | 'list'
    | 'progress'
    | 'custom'

/** Grid footprint in a 4-column grid: sm=1, md=2, lg=3, full=4. */
export type WidgetSize = 'sm' | 'md' | 'lg' | 'full'

import type { WidgetAccent, WidgetFormat } from '@asteby/metacore-charts'
export type { WidgetAccent, WidgetFormat }

/** Aggregation kinds for declarative queries. */
export type WidgetAggregate = 'count' | 'sum' | 'avg' | 'min' | 'max'

/** Where-clause operators (mirror the list builder). */
export interface WidgetWhereOp {
    eq?: unknown
    neq?: unknown
    gt?: unknown
    gte?: unknown
    lt?: unknown
    lte?: unknown
    contains?: unknown
}

/**
 * Declarative aggregation query (kinds other than `custom`). The host resolves
 * the logical table from `model` and computes the aggregate org-scoped.
 */
export interface DashboardWidgetQuery {
    model: string
    aggregate: WidgetAggregate
    field?: string
    where?: Record<string, unknown | WidgetWhereOp>
    group_by?: string
    label_field?: string
    date_field?: string
    interval?: 'day' | 'week' | 'month'
    range?:
        | 'this_day'
        | 'last_7_days'
        | 'last_30_days'
        | 'last_12_months'
        | 'this_month'
        | 'this_year'
        | 'all'
    order?: 'asc' | 'desc'
    limit?: number
}

/** Optional delta comparison against the previous window → `+14.2%` chip. */
export interface DashboardWidgetCompare {
    to: 'previous_period'
}

/**
 * A single dashboard widget spec (v3 contract §1). The host ships these as raw
 * i18n keys (`title`, `subtitle`, `group`, `empty`); the grid translates them.
 */
export interface DashboardWidgetSpec {
    /** Unique within the addon. Capability = `<addon>.dashboard.<key>`. */
    key: string
    /** i18n key for the title. */
    title: string
    /** i18n key for the subtitle. */
    subtitle?: string
    /** lucide icon slug. */
    icon?: string
    kind: WidgetKind
    size?: WidgetSize
    /** i18n key for the group heading. */
    group?: string
    /** Order within the group. */
    order?: number
    accent?: WidgetAccent
    format?: WidgetFormat
    /** Capability gating the widget (useCan). */
    permission?: string
    /** i18n key for the per-widget empty state. */
    empty?: string
    /** Optional visualization and localized labels for the existing grouped query. */
    presentation?: {
        variant?: 'funnel' | 'world-map' | 'geo-country' | 'geo-region'
        series_labels?: Record<string, string>
        stage_order?: string[]
    }

    // declarative kinds
    query?: DashboardWidgetQuery
    compare?: DashboardWidgetCompare

    // custom (federated) kind
    slot?: string
    expose?: string

    /** Per-widget behaviour under the dashboard filter (kernel contract). */
    params?: DashboardWidgetParams
}

// ---------------------------------------------------------------------------
// Dashboard filter (kernel contract `DashboardFilter` / `DashboardWidget.params`).
// Field names are identical to the wire format so the filter can be sent to the
// backend as-is. Every field except `preset` is optional.
// ---------------------------------------------------------------------------

/** Period presets. `custom` uses `from`/`to`. */
export type DashboardPreset =
    | 'today'
    | 'last_7_days'
    | 'last_30_days'
    | 'this_month'
    | 'last_month'
    | 'this_year'
    | 'custom'

/** What the period is compared against (the delta chip). */
export type DashboardCompare = 'none' | 'previous_period' | 'same_period_last_year'

/**
 * The dashboard-wide filter. `from`/`to` are inclusive calendar days
 * (`YYYY-MM-DD`) and only apply to `preset: 'custom'`. `branches` is a list of
 * branch (tenant) ids; empty/absent = every branch the user can see.
 */
export interface DashboardFilter {
    preset: DashboardPreset
    from?: string
    to?: string
    compare?: DashboardCompare
    branches?: string[]
    /** IANA time zone used to resolve relative presets ("today"). */
    tz?: string
    /** First day of the week (0 = Sunday ... 6). Reserved for weekly presets. */
    week_start?: number
}

/** `DashboardWidget.params`: how one widget reacts to the dashboard filter. */
export interface DashboardWidgetParams {
    /**
     * `false` = the widget ignores the dashboard period (fixed window, e.g. "last
     * 30 days" or a running balance): it shows a "fixed" badge and no delta.
     * Default `true`.
     */
    period_override?: boolean
    /** Comparison modes the widget supports. Absent = all. */
    compare?: DashboardCompare[]
    /** How the widget scopes by branch (host-defined, e.g. `'all' | 'active'`). */
    branch_scope?: string
    /** Fixed ISO-4217 currency for the widget. */
    currency?: string
}

/** One currency line of a money widget (`by_currency`). */
export interface WidgetCurrencyValue {
    currency: string
    value?: number
    delta?: number
}

/** One branch cell of a money widget (`by_branch`). */
export interface WidgetBranchValue {
    branch_id: string
    name?: string
    currency: string
    value: number
}

/** The series of ONE currency (`series_by_currency`). */
export interface WidgetCurrencySeries {
    currency: string
    series: WidgetSeriesPoint[]
}

/** A bucket of an aggregated series. */
export interface WidgetSeriesPoint {
    key: string
    label: string
    value: number
    /** ISO 3166-1 alpha-2 country supplied by the data source for a geographic ranking. */
    country_code?: string
}

/**
 * The computed data for one widget (CONTRACT §3). `value` for scalars,
 * `series` for bucketed/temporal aggregates, `delta` for the compare chip
 * (fraction, e.g. `0.142` → `+14.2%`).
 */
export interface WidgetData {
    value?: number
    delta?: number
    series?: WidgetSeriesPoint[]
    /** Money widgets: the single currency of ALL the rows. */
    currency?: string
    /** Money widgets over several currencies (never summed or converted). */
    by_currency?: WidgetCurrencyValue[]
    /** Per-branch detail when several branches are in scope. */
    by_branch?: WidgetBranchValue[]
    /** The backend refuses an honest total (see `reason`). Not an error. */
    unavailable?: boolean
    /** Why: `mixed_currencies`, `too_many_currencies`, `too_many_branches`, ... */
    reason?: string
    /**
     * The window the delta was computed against (inclusive `YYYY-MM-DD`). When the
     * host sends it, the "vs 01/10–31/10" caption uses it instead of the range the
     * SDK derives from the filter.
     */
    compare_period?: { from: string; to: string }
    /**
     * One series per currency. Either the array form or a `{ [currency]: points }`
     * map is accepted.
     */
    series_by_currency?: WidgetCurrencySeries[] | Record<string, WidgetSeriesPoint[]>
}

/** A titled group of widgets (CONTRACT §3 — backend grouping/order). */
export interface DashboardWidgetGroup {
    /** i18n key for the group heading. */
    title: string
    widgets: DashboardWidgetSpec[]
}

/**
 * Loads the data for a batch of widget keys. The host runs the aggregation and
 * returns a `{ [key]: WidgetData }` map. Keys missing from the result render
 * their empty state.
 */
export type LoadWidgetData = (
    keys: string[],
    filter?: DashboardFilter,
) => Promise<Record<string, WidgetData>>

/** Props for <DashboardGrid>. */
export interface DashboardGridProps {
    /** Pre-grouped widgets (backend grouping/order). */
    groups?: DashboardWidgetGroup[]
    /** Flat widget list — grouped client-side by `group`/`order`. */
    widgets?: DashboardWidgetSpec[]
    /** Batch loader for widget data (org-scoped, host-side aggregation). */
    loadData: LoadWidgetData
    /**
     * Dashboard-wide filter, forwarded to `loadData(keys, filter)`. The batch
     * reloads whenever its content changes (compared by value, not identity).
     * Absent = no filtering (`loadData` is called with the keys only).
     */
    filter?: DashboardFilter
    /** When true, bypass permission gating (admin/owner sees everything). */
    isAdmin?: boolean
    /** BCP-47 locale for number/currency/date formatting. */
    locale?: string
    /** ISO-4217 currency for `format: 'currency'` widgets. */
    currency?: string
    /** Extra class on the grid root. */
    className?: string
    /** Max ms the batch load may take before an error + retry replaces the skeletons. Default 15000; 0 disables. */
    loadTimeoutMs?: number
    /** Optional override for empty/loading/error copy. */
    strings?: Partial<DashboardGridStrings>
}

/** Translatable copy used by the grid chrome. Defaults are English. */
export interface DashboardGridStrings {
    /** Global empty state title (no widgets at all). */
    emptyTitle: string
    /** Global empty state description. */
    emptyDescription: string
    /** Per-widget error message. */
    widgetError: string
    /** Per-widget empty (no data) fallback when the spec has no `empty` key. */
    widgetEmpty: string
    /** Optional overrides of the load-failure state (default: i18n `loadState.*`). */
    loadErrorTitle?: string
    loadErrorHint?: string
    retry?: string
}
