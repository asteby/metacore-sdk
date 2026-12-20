import { randomUUID } from 'node:crypto'
import { ANALYTICS_LIMITS, ANALYTICS_VERSION, classifyUserAgent, sanitizeBatch, type AnalyticsBatch, type AnalyticsEvent } from './analytics.js'

const routeKinds = ['page', 'product', 'collection', 'robots', 'sitemap', 'llms', 'feed'] as const
type BotRouteKind = (typeof routeKinds)[number]
type BotProps = NonNullable<AnalyticsEvent<'bot.fetch'>['props']>

export interface BotAnalyticsOptions {
  store: string
  market: string
  /** Send through the authenticated storefront server connection. */
  send(batch: AnalyticsBatch): Promise<boolean>
}

/**
 * Counts requests classified from their declared UA, even when JavaScript never
 * runs. Call observe on completed public reads and flush on a server cadence.
 * It keeps at most one retry batch and one bounded set of new counters.
 */
export function createBotAnalytics({ store, market, send }: BotAnalyticsOptions) {
  const buckets = new Map<string, BotProps>()
  let pending: AnalyticsBatch | undefined
  let sending = false

  return {
    observe(input: { userAgent?: string; route: BotRouteKind; status: number; doNotTrack?: boolean }) {
      if (input.doNotTrack || !routeKinds.includes(input.route) || !Number.isInteger(input.status) || input.status < 100 || input.status > 599) return
      const identity = classifyUserAgent(input.userAgent)
      if (!identity || identity.class === 'ai_referral') return
      const key = `${identity.class}/${identity.bot}/${input.route}/${input.status}`
      const previous = buckets.get(key)
      if (previous) {
        previous.count = Math.min((previous.count ?? 0) + 1, 1e9)
      } else if (buckets.size < ANALYTICS_LIMITS.maxBatchEvents) {
        buckets.set(key, { bot: identity.bot, bot_class: identity.class, route_kind: input.route, status: input.status, count: 1 })
      }
    },

    async flush(): Promise<boolean> {
      if (sending) return false
      if (!pending && buckets.size > 0) {
        const batchId = randomUUID()
        pending = sanitizeBatch({
          v: ANALYTICS_VERSION,
          batch_id: batchId,
          sent_at: Date.now(),
          ctx: { store, market, sid: batchId, consent: 'essential' },
          events: [...buckets.values()].map((props, index) => ({
            id: `${batchId}:${index}`,
            name: 'bot.fetch',
            seq: index + 1,
            t: 0,
            props,
          })),
        })?.batch
        buckets.clear()
      }
      if (!pending) return true

      sending = true
      try {
        if (!await send(pending)) return false
        pending = undefined
        return true
      } catch {
        return false
      } finally {
        sending = false
      }
    },
  }
}
