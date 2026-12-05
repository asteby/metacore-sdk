import { describe, expect, it, vi } from 'vitest'
import { run } from './fixtures'
import { createReviewedHistoryApi, listDataloadHistory, type ReviewedRun } from './reviewed-history'

const reviewed = (over: Partial<ReviewedRun> = {}): ReviewedRun => ({
  organizationId: 'org', actorId: 'actor', planId: 'plan', entity: 'item', planHash: 'hash',
  state: 'blocked', completed: 1, total: 3, outcomeUnknown: true,
  createdAt: '2026-10-19T10:00:00Z', updatedAt: '2026-10-19T11:00:00Z', ...over,
})
const ok = (data: unknown) => ({ data: { success: true, data } })

describe('reviewed history', () => {
  it('uses the actor-scoped endpoints and normalizes an empty list', async () => {
    const http = { get: vi.fn(async (_url: string) => ok(null)), post: vi.fn(async () => ok({})) }
    const api = createReviewedHistoryApi(http, { basePath: '/api/dataload/' })
    expect(await api.history(500)).toEqual([])
    expect(http.get).toHaveBeenLastCalledWith('/api/dataload/reviewed/plans?limit=200')
    http.get.mockResolvedValueOnce(ok(reviewed()))
    expect((await api.status('a/b')).outcomeUnknown).toBe(true)
    expect(http.get).toHaveBeenLastCalledWith('/api/dataload/reviewed/plans/a%2Fb')
  })

  it('merges by creation time and preserves type and uncertain outcomes', async () => {
    const api = { runs: vi.fn(async () => [run({ id: 'r', createdAt: '2026-10-18T10:00:00Z' })]) }
    const other = { history: vi.fn(async () => [reviewed()]), status: vi.fn() }
    const result = await listDataloadHistory(api, other, 2)
    expect(result.map((v) => v.kind)).toEqual(['reviewed', 'run'])
    expect(result[0]).toMatchObject({ kind: 'reviewed', run: { outcomeUnknown: true, state: 'blocked' } })
    expect(api.runs).toHaveBeenCalledWith(2)
    expect(other.history).toHaveBeenCalledWith(2)
  })

  it('does not hide permission failures from the reviewed endpoint', async () => {
    const api = { runs: vi.fn(async () => [run()]) }
    const other = { history: vi.fn(async (): Promise<ReviewedRun[]> => { throw new Error('forbidden') }), status: vi.fn() }
    await expect(listDataloadHistory(api, other)).rejects.toThrow('forbidden')
  })

  it('rejects invalid timestamps when merging multiple items', async () => {
    const api = { runs: vi.fn(async () => [run()]) }
    const other = { history: vi.fn(async () => [reviewed({ createdAt: 'bad' })]), status: vi.fn() }
    await expect(listDataloadHistory(api, other)).rejects.toThrow('timestamp')
  })
})
