import { ANALYTICS_LIMITS, ANALYTICS_VERSION, type AnalyticsBatch, type AnalyticsContext, type AnalyticsEvent } from '@asteby/storefront/analytics'

/** An event waiting to be sent: `at` is the client clock (ms), turned into the batch-relative `t` when it is sent. */
export type QueuedEvent = Omit<AnalyticsEvent, 't'> & { at: number }

export type TransportOptions = {
  /** Same-origin collection URL (the provider defaults to `/_a`). */
  endpoint: string
  /** The batch context, read at send time; `null` (consent revoked) drops the queue instead of sending. */
  context: () => AnalyticsContext | null
  /** Flush this long after the first queued event. */
  flushMs?: number
  /** Flush as soon as this many events are queued. */
  maxEvents?: number
  /** In-memory retries of a failed `fetch` (a beacon gives no feedback). Nothing is persisted to disk. */
  retries?: number
  /** Oldest events are dropped beyond this many. */
  maxQueue?: number
  now?: () => number
}

export type Transport = {
  push(event: QueuedEvent): void
  /** Send what is queued now (also what the page-hide handler calls: a beacon survives the page). */
  flush(): void
  clear(): void
  size(): number
}

const TEXT = 'text/plain;charset=UTF-8'
export const uid = () => globalThis.crypto?.randomUUID?.() ?? Array.from({ length: 4 }, () => Math.random().toString(16).slice(2, 10)).join('')

export function createTransport(o: TransportOptions): Transport {
  const flushMs = o.flushMs ?? 5000
  const maxEvents = o.maxEvents ?? 20
  const retries = o.retries ?? 2
  const maxQueue = o.maxQueue ?? 200
  const now = o.now ?? Date.now
  let queue: QueuedEvent[] = []
  let timer: ReturnType<typeof setTimeout> | undefined

  const post = (body: string, left: number) => {
    // text/plain is CORS-safelisted: no preflight, and `sendBeacon` accepts it.
    if (typeof navigator !== 'undefined' && navigator.sendBeacon?.(o.endpoint, new Blob([body], { type: TEXT }))) return
    fetch(o.endpoint, { method: 'POST', body, keepalive: true, credentials: 'omit', headers: { 'Content-Type': TEXT } })
      .then((r) => {
        if (r.status >= 500) throw new Error(String(r.status))
      })
      .catch(() => {
        if (left > 0) setTimeout(() => post(body, left - 1), 1000 * (retries - left + 1))
      })
  }

  // A batch obeys the envelope limits: at most `maxBatchEvents` events and `maxBatchBytes` of JSON (split in halves when over).
  const send = (part: QueuedEvent[], ctx: AnalyticsContext, sent_at: number) => {
    const batch: AnalyticsBatch = { v: ANALYTICS_VERSION, batch_id: uid(), sent_at, ctx, events: part.map(({ at, ...e }) => ({ ...e, t: Math.min(0, at - sent_at) })) }
    const body = JSON.stringify(batch)
    if (part.length > 1 && new Blob([body]).size > ANALYTICS_LIMITS.maxBatchBytes) {
      const half = part.length >> 1
      send(part.slice(0, half), ctx, sent_at)
      send(part.slice(half), ctx, sent_at)
    } else post(body, retries)
  }

  const flush = () => {
    clearTimeout(timer)
    timer = undefined
    if (!queue.length) return
    const events = queue
    queue = []
    const ctx = o.context()
    if (!ctx) return
    const sent_at = now()
    for (let i = 0; i < events.length; i += ANALYTICS_LIMITS.maxBatchEvents) send(events.slice(i, i + ANALYTICS_LIMITS.maxBatchEvents), ctx, sent_at)
  }

  return {
    push(event) {
      queue.push(event)
      if (queue.length > maxQueue) queue.shift()
      if (queue.length >= maxEvents) flush()
      else timer ??= setTimeout(flush, flushMs)
    },
    flush,
    clear() {
      clearTimeout(timer)
      timer = undefined
      queue = []
    },
    size: () => queue.length,
  }
}
