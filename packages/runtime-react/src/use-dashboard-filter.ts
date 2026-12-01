// useDashboardFilter — the state of the dashboard filter with optional
// persistence. Priority when it mounts: URL (`?preset=&from=&to=&compare=&branches=`)
// > storage adapter > `initial` > the default (this month). Every change is
// written back to the enabled sinks. Router-agnostic: the URL sink uses
// `history.replaceState`; hosts with their own router pass a `url` adapter.

import * as React from 'react'
import type { DashboardFilter } from './dashboard-types'
import {
    DEFAULT_DASHBOARD_FILTER,
    dashboardFilterEquals,
    dashboardFilterFromSearch,
    dashboardFilterToSearch,
    normalizeDashboardFilter,
    resolveDashboardPeriod,
    searchHasDashboardFilter,
    type ResolvedDashboardPeriod,
} from './dashboard-filter'

/** Persistence adapter (localStorage, user preferences API, ...). */
export interface DashboardFilterStorage {
    load(): Partial<DashboardFilter> | null | undefined
    save(filter: DashboardFilter): void
}

/** URL adapter for hosts that own the router. */
export interface DashboardFilterUrlAdapter {
    /** Current search string (with or without `?`). */
    read(): string
    /** Replace the search string (no new history entry). */
    write(search: string): void
}

export interface UseDashboardFilterOptions {
    /** `true` = sync with `window.location.search`; or a custom adapter. */
    url?: boolean | DashboardFilterUrlAdapter
    /** Optional persistence (see `localStorageDashboardFilter`). */
    storage?: DashboardFilterStorage
}

export interface UseDashboardFilterResult {
    filter: DashboardFilter
    setFilter: (next: DashboardFilter | ((prev: DashboardFilter) => DashboardFilter)) => void
    /** Back to `initial` (or the default). */
    reset: () => void
    /** The concrete days the filter resolves to (and its comparison window). */
    period: ResolvedDashboardPeriod
}

/** `window.location.search` + `history.replaceState`. No-op outside a browser. */
export const browserUrlAdapter: DashboardFilterUrlAdapter = {
    read: () => (typeof window === 'undefined' ? '' : window.location.search),
    write: (search) => {
        if (typeof window === 'undefined') return
        const url = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`
        window.history.replaceState(window.history.state, '', url)
    },
}

/** A `DashboardFilterStorage` over a Web Storage under `key` (never throws). */
export function webStorageDashboardFilter(
    key: string,
    storage?: Pick<Storage, 'getItem' | 'setItem'>,
): DashboardFilterStorage {
    const get = (): Pick<Storage, 'getItem' | 'setItem'> | undefined => {
        try {
            return storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
        } catch {
            return undefined
        }
    }
    return {
        load() {
            try {
                const raw = get()?.getItem(key)
                return raw ? (JSON.parse(raw) as Partial<DashboardFilter>) : null
            } catch {
                return null
            }
        },
        save(filter) {
            try {
                get()?.setItem(key, JSON.stringify(filter))
            } catch {
                /* private mode / quota: persistence is a convenience */
            }
        },
    }
}

export function useDashboardFilter(
    initial?: Partial<DashboardFilter>,
    options: UseDashboardFilterOptions = {},
): UseDashboardFilterResult {
    const { storage } = options
    const urlAdapter = options.url === true ? browserUrlAdapter : options.url || undefined

    const base = React.useMemo(
        () => normalizeDashboardFilter({ ...DEFAULT_DASHBOARD_FILTER, ...initial }),
        // `initial` is read once; later changes of the prop do not reset the user's choice.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    )

    const [filter, setState] = React.useState<DashboardFilter>(() => {
        let start = base
        const stored = storage?.load()
        if (stored) start = normalizeDashboardFilter({ ...base, ...stored })
        const search = urlAdapter?.read() ?? ''
        if (urlAdapter && searchHasDashboardFilter(search)) start = dashboardFilterFromSearch(search, start)
        return start
    })

    const urlRef = React.useRef(urlAdapter)
    urlRef.current = urlAdapter
    const storageRef = React.useRef(storage)
    storageRef.current = storage

    // Write-through (also on mount so a restored filter is reflected in the URL).
    React.useEffect(() => {
        storageRef.current?.save(filter)
        const adapter = urlRef.current
        if (adapter) {
            const next = dashboardFilterToSearch(filter, adapter.read(), base).toString()
            const current = (adapter.read() || '').replace(/^\?/, '')
            if (next !== current) adapter.write(next)
        }
    }, [filter, base])

    const setFilter = React.useCallback<UseDashboardFilterResult['setFilter']>((next) => {
        setState((prev) => {
            const value = normalizeDashboardFilter(typeof next === 'function' ? next(prev) : next)
            return dashboardFilterEquals(prev, value) ? prev : value
        })
    }, [])

    const reset = React.useCallback(() => setState(base), [base])

    const period = React.useMemo(
        () => resolveDashboardPeriod(filter),
        // Re-resolve only when the filter's value changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [filter],
    )

    return { filter, setFilter, reset, period }
}
