import { expect, it, vi } from 'vitest'
import type { AnalyticsBatch } from './analytics.js'
import { createBotAnalytics } from './bot-analytics.js'

it('aggregates public crawler reads, skips browsers and retains IDs on retry', async () => {
  const send = vi.fn<(batch: AnalyticsBatch) => Promise<boolean>>()
    .mockResolvedValueOnce(false)
    .mockResolvedValueOnce(true)
  const collector = createBotAnalytics({ store: 'store', market: 'mx', send })
  collector.observe({ route: 'robots', status: 200, userAgent: 'GPTBot/1.0' })
  collector.observe({ route: 'robots', status: 200, userAgent: 'GPTBot/1.0' })
  collector.observe({ route: 'product', status: 200, userAgent: 'Mozilla/5.0' })
  collector.observe({ route: 'llms', status: 200, userAgent: 'GPTBot/1.0', doNotTrack: true })

  expect(await collector.flush()).toBe(false)
  expect(await collector.flush()).toBe(true)
  expect(await collector.flush()).toBe(true)
  expect(send).toHaveBeenCalledTimes(2)
  const [event] = send.mock.calls[0]![0].events
  expect(event?.props).toEqual({ bot: 'GPTBot', bot_class: 'ai_training_crawler', route_kind: 'robots', status: 200, count: 2 })
  expect(send.mock.calls[0]![0].events).toHaveLength(1)
  expect(send.mock.calls[1]![0]).toEqual(send.mock.calls[0]![0])
})
