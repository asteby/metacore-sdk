/**
 * `@asteby/storefront-kit/cache` — stale-while-revalidate cache for Ops reads, HTTP cache headers and per-request memo.
 *
 * Skeleton: types only. The implementations replace the `swr-cache.server.ts`, `cache.ts` and `request-memo.server.ts`
 * copies the stores carry today. Sizes and lifetimes are always options, never constants.
 */

/** Who may keep the response: shared caches, the buyer's browser only, or nobody. */
export type CacheKind = 'public' | 'private' | 'no-store'

export interface SwrCacheOptions {
  /** Maximum entries kept (oldest evicted). */
  max: number
  /** Milliseconds an entry is served as fresh. */
  ttlMs: number
  /** Milliseconds after `ttlMs` during which an entry is still served while a refresh runs in the background. */
  staleMs: number
}

export interface SwrCache<T> {
  /** Returns the cached value, refreshing in the background when stale; calls `load` on a miss. */
  get(key: string, load: () => Promise<T>): Promise<T>
  /** Drops one key, or everything when called without arguments. */
  invalidate(key?: string): void
}

export interface CacheHeadersOptions {
  /** `s-maxage` in seconds (only meaningful for `public`). */
  sMaxAge?: number
  /** `stale-while-revalidate` in seconds. */
  staleWhileRevalidate?: number
  /** Extra `Vary` entries (for example the destination cookie). */
  vary?: readonly string[]
}
