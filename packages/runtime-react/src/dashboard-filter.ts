// Pure helpers of the dashboard filter (no React, no DOM): defaults, validation,
// period resolution (the SAME ranges the host must apply), the comparison window,
// stable keys and URL (de)serialization. Calendar days are `YYYY-MM-DD` strings
// and all the arithmetic is done in UTC so the result never depends on the
// machine's time zone; only "today" depends on `filter.tz`.

import type {
    DashboardCompare,
    DashboardFilter,
    DashboardPreset,
} from './dashboard-types'

export const DASHBOARD_PRESETS: readonly DashboardPreset[] = [
    'today',
    'last_7_days',
    'last_30_days',
    'this_month',
    'last_month',
    'this_year',
    'custom',
]

export const DASHBOARD_COMPARES: readonly DashboardCompare[] = [
    'none',
    'previous_period',
    'same_period_last_year',
]

/** "This month" with no comparison and every branch. */
export const DEFAULT_DASHBOARD_FILTER: DashboardFilter = {
    preset: 'this_month',
    compare: 'none',
}

/** An inclusive calendar-day range. */
export interface DashboardRange {
    from: string
    to: string
}

/** The period a filter resolves to, plus its comparison window (if any). */
export interface ResolvedDashboardPeriod extends DashboardRange {
    compare?: DashboardRange
}

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Parses a strict `YYYY-MM-DD` into a UTC Date (undefined when not a real day). */
export function parseDay(day: unknown): Date | undefined {
    if (typeof day !== 'string') return undefined
    const m = DAY_RE.exec(day)
    if (!m) return undefined
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
    return d.getUTCFullYear() === Number(m[1]) &&
        d.getUTCMonth() === Number(m[2]) - 1 &&
        d.getUTCDate() === Number(m[3])
        ? d
        : undefined
}

export function isDashboardDay(day: unknown): day is string {
    return parseDay(day) !== undefined
}

const pad = (n: number, len = 2) => String(n).padStart(len, '0')

export function formatDay(d: Date): string {
    return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000)
const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000)
const lastDayOfMonth = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate()

/** Same month/day `years` earlier, clamped (29 Feb -> 28 Feb). */
function shiftYears(d: Date, years: number): Date {
    const y = d.getUTCFullYear() + years
    const m = d.getUTCMonth()
    return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), lastDayOfMonth(y, m))))
}

/** Same day-of-month `months` earlier, clamped to that month's length. */
function shiftMonths(d: Date, months: number): Date {
    const t = d.getUTCFullYear() * 12 + d.getUTCMonth() + months
    const y = Math.floor(t / 12)
    const m = ((t % 12) + 12) % 12
    return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), lastDayOfMonth(y, m))))
}

/** Today's calendar day in `tz` (default: the runtime's zone). */
export function todayIn(now: Date = new Date(), tz?: string): string {
    try {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: tz || undefined,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(now)
        const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
        return `${get('year')}-${get('month')}-${get('day')}`
    } catch {
        // Invalid IANA zone: fall back to the runtime's own zone.
        return formatDay(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())))
    }
}

/** Fills defaults and drops invalid pieces; never throws. */
export function normalizeDashboardFilter(f?: Partial<DashboardFilter> | null): DashboardFilter {
    const preset = DASHBOARD_PRESETS.includes(f?.preset as DashboardPreset)
        ? (f!.preset as DashboardPreset)
        : DEFAULT_DASHBOARD_FILTER.preset
    const compare = DASHBOARD_COMPARES.includes(f?.compare as DashboardCompare)
        ? (f!.compare as DashboardCompare)
        : 'none'
    const out: DashboardFilter = { preset, compare }
    if (preset === 'custom') {
        let from = isDashboardDay(f?.from) ? f!.from : undefined
        let to = isDashboardDay(f?.to) ? f!.to : undefined
        if (from && to && from > to) [from, to] = [to, from]
        if (from) out.from = from
        if (to) out.to = to
    }
    const branches = Array.from(new Set((f?.branches ?? []).filter((b) => typeof b === 'string' && b)))
    if (branches.length) out.branches = branches
    if (f?.tz) out.tz = f.tz
    if (typeof f?.week_start === 'number') out.week_start = f.week_start
    return out
}

/**
 * Stable identity of a filter by VALUE (order of branches does not matter), used
 * as the effect dependency so a new-but-equal object never reloads the board.
 */
export function dashboardFilterKey(f?: Partial<DashboardFilter> | null): string {
    if (!f) return ''
    const n = normalizeDashboardFilter(f)
    return JSON.stringify([
        n.preset,
        n.from ?? '',
        n.to ?? '',
        n.compare,
        [...(n.branches ?? [])].sort(),
        n.tz ?? '',
        n.week_start ?? '',
    ])
}

export function dashboardFilterEquals(
    a?: Partial<DashboardFilter> | null,
    b?: Partial<DashboardFilter> | null,
): boolean {
    return dashboardFilterKey(a) === dashboardFilterKey(b)
}

/** True while a `custom` filter still lacks a valid from/to (nothing to query yet). */
export function isDashboardFilterIncomplete(f: DashboardFilter): boolean {
    return f.preset === 'custom' && !(isDashboardDay(f.from) && isDashboardDay(f.to))
}

function presetRange(f: DashboardFilter, now: Date): DashboardRange {
    const today = parseDay(todayIn(now, f.tz))!
    const y = today.getUTCFullYear()
    const m = today.getUTCMonth()
    switch (f.preset) {
        case 'today':
            return { from: formatDay(today), to: formatDay(today) }
        case 'last_7_days':
            return { from: formatDay(addDays(today, -6)), to: formatDay(today) }
        case 'last_30_days':
            return { from: formatDay(addDays(today, -29)), to: formatDay(today) }
        case 'last_month': {
            const first = new Date(Date.UTC(y, m - 1, 1))
            const last = new Date(Date.UTC(y, m, 0))
            return { from: formatDay(first), to: formatDay(last) }
        }
        case 'this_year':
            return { from: formatDay(new Date(Date.UTC(y, 0, 1))), to: formatDay(today) }
        case 'custom': {
            const from = parseDay(f.from)
            const to = parseDay(f.to)
            if (from && to) return { from: formatDay(from), to: formatDay(to) }
            // Incomplete custom range: behave like the default until it is filled in.
            break
        }
    }
    return { from: formatDay(new Date(Date.UTC(y, m, 1))), to: formatDay(today) }
}

/**
 * The comparison window of a resolved period. Calendar presets compare
 * like-for-like (this month to date vs the same elapsed days of the previous
 * month); every other range compares against the window of equal length that
 * ends the day before it starts.
 */
function compareRange(f: DashboardFilter, range: DashboardRange): DashboardRange | undefined {
    const mode = f.compare ?? 'none'
    if (mode === 'none') return undefined
    const from = parseDay(range.from)!
    const to = parseDay(range.to)!
    if (mode === 'same_period_last_year') {
        return { from: formatDay(shiftYears(from, -1)), to: formatDay(shiftYears(to, -1)) }
    }
    if (f.preset === 'this_month' || f.preset === 'last_month') {
        const first = shiftMonths(new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1)), -1)
        const end =
            f.preset === 'last_month'
                ? new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0))
                : shiftMonths(to, -1)
        return { from: formatDay(first), to: formatDay(end) }
    }
    if (f.preset === 'this_year') {
        return { from: formatDay(shiftYears(from, -1)), to: formatDay(shiftYears(to, -1)) }
    }
    const len = daysBetween(from, to) + 1
    return { from: formatDay(addDays(from, -len)), to: formatDay(addDays(from, -1)) }
}

/**
 * Resolves a filter to concrete inclusive days. `now` is injectable for tests.
 * The host should use the same ranges server-side (or return its own
 * `compare_period` on each widget, which the renderers prefer).
 */
export function resolveDashboardPeriod(
    filter?: Partial<DashboardFilter> | null,
    now: Date = new Date(),
): ResolvedDashboardPeriod {
    const f = normalizeDashboardFilter(filter)
    const range = presetRange(f, now)
    const compare = compareRange(f, range)
    return compare ? { ...range, compare } : range
}

/**
 * Human label of a range in `locale` (`01/11/2026 – 30/11/2026`). `short` drops
 * the year when it is the same on both ends (and equals `refYear` when given:
 * a window of another year always shows its year) and joins with a dash
 * (`01/10–31/10`), for the "vs ..." chip.
 */
export function formatDashboardRange(
    range: DashboardRange,
    locale?: string,
    short = false,
    refYear?: number,
): string {
    const from = parseDay(range.from)
    const to = parseDay(range.to)
    if (!from || !to) return ''
    const sameYear =
        from.getUTCFullYear() === to.getUTCFullYear() &&
        (refYear === undefined || from.getUTCFullYear() === refYear)
    const opts: Intl.DateTimeFormatOptions = {
        timeZone: 'UTC',
        day: '2-digit',
        month: '2-digit',
        ...(short && sameYear ? {} : { year: 'numeric' }),
    }
    let fmt: Intl.DateTimeFormat
    try {
        fmt = new Intl.DateTimeFormat(locale || undefined, opts)
    } catch {
        fmt = new Intl.DateTimeFormat(undefined, opts)
    }
    if (range.from === range.to) return fmt.format(from)
    return short ? `${fmt.format(from)}–${fmt.format(to)}` : `${fmt.format(from)} – ${fmt.format(to)}`
}

// ----------------------------------------------------------------------- URL

/** Query parameter names. */
export const DASHBOARD_FILTER_PARAMS = ['preset', 'from', 'to', 'compare', 'branches'] as const

type SearchInput = string | URLSearchParams | Record<string, string | undefined>

function toParams(search: SearchInput): URLSearchParams {
    if (search instanceof URLSearchParams) return search
    if (typeof search === 'string') return new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(search)) if (v !== undefined) p.set(k, v)
    return p
}

/**
 * Parses `?preset=&from=&to=&compare=&branches=` (comma-separated ids). Invalid
 * pieces are ignored, so a hand-edited URL can never break the board. Missing
 * pieces take `base` (default: this month, no comparison, all branches).
 */
export function dashboardFilterFromSearch(
    search: SearchInput,
    base: DashboardFilter = DEFAULT_DASHBOARD_FILTER,
): DashboardFilter {
    const p = toParams(search)
    const preset = p.get('preset')
    const compare = p.get('compare')
    const next: Partial<DashboardFilter> = { ...base }
    if (preset && DASHBOARD_PRESETS.includes(preset as DashboardPreset)) next.preset = preset as DashboardPreset
    if (compare && DASHBOARD_COMPARES.includes(compare as DashboardCompare)) next.compare = compare as DashboardCompare
    if (p.has('from')) next.from = p.get('from') ?? undefined
    if (p.has('to')) next.to = p.get('to') ?? undefined
    if (p.has('branches')) {
        next.branches = (p.get('branches') ?? '')
            .split(',')
            .map((b) => b.trim())
            .filter(Boolean)
    }
    return normalizeDashboardFilter(next)
}

/** True when the search string carries at least one filter parameter. */
export function searchHasDashboardFilter(search: SearchInput): boolean {
    const p = toParams(search)
    return DASHBOARD_FILTER_PARAMS.some((k) => p.has(k))
}

/**
 * Serializes a filter to query params. Values equal to the defaults are
 * omitted to keep links short; `from`/`to` only for `custom`. Pass an existing
 * `URLSearchParams` (or search string) as `into` to keep unrelated params.
 */
export function dashboardFilterToSearch(
    filter: DashboardFilter,
    into: SearchInput = '',
    defaults: DashboardFilter = DEFAULT_DASHBOARD_FILTER,
): URLSearchParams {
    const out = new URLSearchParams(toParams(into))
    for (const k of DASHBOARD_FILTER_PARAMS) out.delete(k)
    const f = normalizeDashboardFilter(filter)
    const d = normalizeDashboardFilter(defaults)
    if (f.preset !== d.preset) out.set('preset', f.preset)
    if (f.preset === 'custom') {
        if (f.from) out.set('from', f.from)
        if (f.to) out.set('to', f.to)
    }
    if ((f.compare ?? 'none') !== (d.compare ?? 'none')) out.set('compare', f.compare ?? 'none')
    if (f.branches?.length) out.set('branches', f.branches.join(','))
    return out
}
