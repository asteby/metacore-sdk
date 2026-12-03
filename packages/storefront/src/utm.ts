/** A single tagged visit. Values are untrusted input and must not be treated as verified. */
export type UtmSnapshot = Partial<Record<'utm_source' | 'utm_medium' | 'utm_campaign' | 'utm_content' | 'utm_term', string>>

export type UtmOptions = {
  store: string
  market: string
  /** Set false to disable capture and read. Defaults to true when called. */
  enabled?: boolean
  /** Lifetime in milliseconds, default 30 days. */
  ttlMs?: number
  /** Optional storage adapter; defaults to browser localStorage. */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
}

const FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const
const DEFAULT_TTL = 30 * 24 * 60 * 60 * 1000
const key = (o: UtmOptions) => `sf_utm:${JSON.stringify([o.store, o.market])}`
const validScope = (o: UtmOptions) => Boolean(o.store?.trim() && o.market?.trim())
const storage = (o: UtmOptions) => o.storage ?? (typeof window === 'undefined' ? undefined : window.localStorage)

/** Capture a complete replacement for a tagged visit; an untagged visit preserves the prior snapshot. */
export function captureUtm(options: UtmOptions, search?: string): UtmSnapshot | null {
  if (options.enabled === false || !validScope(options) || !Number.isFinite(options.ttlMs ?? DEFAULT_TTL) || (options.ttlMs ?? DEFAULT_TTL) <= 0) return null
  try {
    const query = search ?? (typeof window === 'undefined' ? '' : window.location.search)
    const params = new URLSearchParams(query)
    const values: UtmSnapshot = {}
    for (const field of FIELDS) {
      const value = params.get(field)?.trim()
      if (value) values[field] = value.slice(0, 256)
    }
    if (!Object.keys(values).length) return readUtm(options)
    try { storage(options)?.setItem(key(options), JSON.stringify({ capturedAt: Date.now(), values })) } catch { /* still return the current visit */ }
    return values
  } catch { return null }
}

/** Read the current, unexpired snapshot. Disabled or unavailable storage returns null. */
export function readUtm(options: UtmOptions): UtmSnapshot | null {
  if (options.enabled === false || !validScope(options)) return null
  try {
    const target = storage(options)
    const raw = target?.getItem(key(options))
    if (!raw) return null
    const data: unknown = JSON.parse(raw)
    if (!data || typeof data !== 'object') return null
    const record = data as { capturedAt?: unknown; values?: unknown }
    const ttl = options.ttlMs ?? DEFAULT_TTL
    if (!Number.isFinite(ttl) || ttl <= 0 || typeof record.capturedAt !== 'number' || !Number.isFinite(record.capturedAt) || record.capturedAt > Date.now() || Date.now() - record.capturedAt >= ttl) {
      target?.removeItem(key(options))
      return null
    }
    if (!record.values || typeof record.values !== 'object' || Array.isArray(record.values)) return null
    const values: UtmSnapshot = {}
    for (const field of FIELDS) {
      const value = (record.values as Record<string, unknown>)[field]
      if (typeof value === 'string' && value.trim()) values[field] = value.slice(0, 256)
    }
    return Object.keys(values).length ? values : null
  } catch { return null }
}

/** Clear this store and market even when capture is disabled, e.g. after consent withdrawal. */
export function clearUtm(options: UtmOptions): void {
  if (!validScope(options)) return
  try { storage(options)?.removeItem(key(options)) } catch { /* storage may be blocked */ }
}
