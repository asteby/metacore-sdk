// ApiContext — the host injects its HTTP client (axios-like interface) so
// runtime-react components (DynamicTable, dialogs, action dispatcher) can
// talk to the backend without a bundler alias to `@/lib/api`. Hosts wrap
// their app in <ApiProvider value={axiosInstance}> once at the root.
import React, { createContext, useContext, useEffect, useMemo } from 'react'
import { batchGet, invalidateQueryBatchData } from './query-batch'
import { syncCacheScope } from './cache-scope'
import { invalidateOptionsCache } from './use-options-resolver'
import {
    epochFromAxiosHeaders,
    isStaleStateError,
    reportCacheEpoch,
    STALE_RETRIED_FLAG,
    STALE_RETRY_DELAY_MS,
} from './cache-coherence'

/** Minimal axios-compatible client shape consumed by runtime-react. */
export interface ApiClient {
    get: (url: string, config?: any) => Promise<{ data: any; headers?: any }>
    post: (url: string, body?: any, config?: any) => Promise<{ data: any; headers?: any }>
    put: (url: string, body?: any, config?: any) => Promise<{ data: any; headers?: any }>
    delete: (url: string, config?: any) => Promise<{ data: any; headers?: any }>
}

const ApiContext = createContext<ApiClient | null>(null)
const BatchContext = createContext<boolean>(true)
export const useQueryBatchEnabled = () => useContext(BatchContext)

export interface ApiProviderProps {
    client: ApiClient
    /**
     * Groups list, metadata and options reads into one `POST /q`. Defaults to
     * `true`. Pass `false` when the host backend does not implement `/q`: every
     * read then goes straight to its own GET and no POST is attempted. When
     * left on and `/q` answers 404/405, the batch turns itself off for that
     * client after the first failed attempt and the read falls back to GET.
     */
    batch?: boolean
    children: React.ReactNode
}

export function ApiProvider({ client, batch = true, children }: ApiProviderProps) {
    // Login, logout or an org/user/language switch (also from another tab)
    // empties the scoped caches (metadata store, query batch).
    useEffect(() => {
        syncCacheScope()
        if (typeof window === 'undefined') return
        const onChange = () => syncCacheScope()
        window.addEventListener('storage', onChange)
        window.addEventListener('focus', onChange)
        return () => {
            window.removeEventListener('storage', onChange)
            window.removeEventListener('focus', onChange)
        }
    }, [])
    // Hosts also write through their own client (native dialogs, settings
    // screens) without going through useApi(). When the client is axios,
    // every non-GET response drops what the runtime remembered as well.
    useEffect(() => {
        const interceptors = (client as AxiosLike).interceptors?.response
        if (!interceptors?.use) return
        const onSettled = (config: { method?: string; url?: string } | undefined) => {
            if (isWrite(config?.method, config?.url)) forgetRemembered()
        }
        const id = interceptors.use(
            (res: any) => {
                // Every answer carries the server's cache epoch: a token that
                // moved means an addon changed since this tab last looked.
                reportCacheEpoch(epochFromAxiosHeaders(res?.headers))
                onSettled(res?.config)
                return res
            },
            async (err: any) => {
                reportCacheEpoch(epochFromAxiosHeaders(err?.response?.headers))
                onSettled(err?.config)
                // A prepared plan outdated by an addon migration fails ONCE
                // (SQLSTATE 0A000 / 26000) before the statement runs and the
                // server drops it: re-send the request one time.
                const config = err?.config as Record<string, unknown> | undefined
                if (config && !config[STALE_RETRIED_FLAG] && isStaleStateError(err) && typeof (client as AxiosLike).request === 'function') {
                    config[STALE_RETRIED_FLAG] = true
                    await new Promise((r) => setTimeout(r, STALE_RETRY_DELAY_MS))
                    return (client as AxiosLike).request!(config)
                }
                return Promise.reject(err)
            },
        )
        return () => interceptors.eject?.(id)
    }, [client])
    return (
        <ApiContext.Provider value={client}>
            <BatchContext.Provider value={batch}>{children}</BatchContext.Provider>
        </ApiContext.Provider>
    )
}

interface AxiosLike {
    request?: (config: any) => Promise<any>
    interceptors?: {
        response?: {
            use?: (onFulfilled: (res: any) => any, onRejected: (err: any) => any) => number
            eject?: (id: number) => void
        }
    }
}

// POSTs that do not change any record a list or picker shows: the read batch
// (/q) and the bell inbox the host writes on every control toast
// (/notifications/me). Counting them as writes dropped the caches on each read
// or toast.
const NOT_A_RECORD_WRITE = [/(^|\/)q\/?(\?|$)/, /(^|\/)notifications\/me\/?(\?|$)/]

function isWrite(method: string | undefined, url: string | undefined): boolean {
    const m = (method ?? '').toLowerCase()
    if (m === '' || m === 'get' || m === 'head' || m === 'options') return false
    const u = url ?? ''
    return !NOT_A_RECORD_WRITE.some((re) => re.test(u))
}

/** Drops the batch rows and the picker options the runtime remembered. */
function forgetRemembered(): void {
    invalidateQueryBatchData()
    invalidateOptionsCache()
}

function mutating<T>(request: Promise<T>): Promise<T> {
    forgetRemembered()
    return request.finally(forgetRemembered)
}

/** Like {@link useApi} but returns `null` instead of throwing when no <ApiProvider> is mounted. */
export function useOptionalApi(): ApiClient | null {
    return useContext(ApiContext)
}

/** Returns the host-injected api client. Throws if no <ApiProvider> is mounted. */
export function useApi(): ApiClient {
    const ctx = useContext(ApiContext)
    const batch = useContext(BatchContext)
    if (!ctx) {
        throw new Error('useApi() requires an <ApiProvider> ancestor. Hosts must inject an axios-like client via runtime-react ApiProvider.')
    }
    // List, metadata and options GETs share one POST /api/q. Mutations stay
    // on the host client and, settled either way, drop the rows the batch
    // remembered, so the refresh after a save reads the saved row. The
    // wrapper is stable while the host client is.
    return useMemo<ApiClient>(() => ({
        // Each call reaches the host client with the arguments it was given —
        // never a trailing `undefined` it didn't ask for.
        get: (...args: Parameters<ApiClient['get']>) =>
            batch ? batchGet(ctx, ...args) : ctx.get(...args),
        post: (...args: Parameters<ApiClient['post']>) =>
            isWrite('post', args[0]) ? mutating(ctx.post(...args)) : ctx.post(...args),
        put: (...args: Parameters<ApiClient['put']>) => mutating(ctx.put(...args)),
        delete: (...args: Parameters<ApiClient['delete']>) => mutating(ctx.delete(...args)),
    }), [ctx, batch])
}

/** Optional branch context — hosts that support tenant branches can supply
 *  a `currentBranch` so DynamicTable resets pagination/selection on branch
 *  switches. Hosts without branches can omit this provider entirely. */
export interface BranchState {
    id: string | number | null | undefined
}

const BranchContext = createContext<BranchState>({ id: undefined })

export interface BranchProviderProps {
    branch: BranchState
    children: React.ReactNode
}

export function BranchProvider({ branch, children }: BranchProviderProps) {
    return <BranchContext.Provider value={branch}>{children}</BranchContext.Provider>
}

export function useCurrentBranch(): BranchState {
    return useContext(BranchContext)
}
