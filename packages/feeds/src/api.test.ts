import { describe, expect, it, vi } from 'vitest'
import { apiErrorMessage, apiErrorStatus, createFeedsApi, createFeedsClient } from './api'
import type { FeedRun, FeedSpec, FeedsHttpClient } from './types'

const PROTEK_FEED: FeedSpec = {
  key: 'protek_existencias_diaria',
  label: 'Existencias diarias',
  captor: { kind: 'email_inbox', match: 'Lista_*', format: 'auto' },
  profile: { ref: 'preset:lista-existencias-2-bodegas@1', overrides: {} },
  sink: {
    kind: 'inventory.stock_snapshot',
    mode: 'snapshot',
    missing_sku: 'ignore',
    reason: 'feed_sync',
    warehouses: { 'stock.cdmx': 'CDMX', 'stock.edomex': 'EDO-MEX' },
  },
  guards: {
    max_changed_pct: 40,
    max_unknown_sku_pct: 5,
    max_error_cell_pct: 1,
    on_breach: 'review',
  },
  schedule: { cron: '0 7 * * *', tz: 'America/Caracas', on_missing: 'notify' },
}

function mockHttp() {
  const get = vi.fn()
  const post = vi.fn()
  const put = vi.fn()
  return { get, post, put } satisfies FeedsHttpClient
}

describe('createFeedsApi / createFeedsClient', () => {
  it('rejects malformed list responses', async () => {
    const http = mockHttp()
    http.get.mockResolvedValueOnce({ data: { data: { unexpected: true } } })
    await expect(createFeedsApi(http).list()).rejects.toThrow('Invalid feeds list response')
  })

  it('converts kernel preview objects into header-ordered rows', async () => {
    const http = mockHttp()
    http.post.mockResolvedValueOnce({ data: { format: 'csv', headers: ['sku', 'stock'], rows: [{ stock: 5, sku: 'A' }] } })
    const preview = await createFeedsApi(http).previewColumns('feed', { artifact_id: 'artifact' })
    expect(preview.rows).toEqual([['A', '5']])
  })
  it('lists, gets, and saves feeds with envelope unwrapping', async () => {
    const http = mockHttp()
    http.get.mockResolvedValueOnce({ data: { success: true, data: [PROTEK_FEED] } })
    http.get.mockResolvedValueOnce({ data: { data: [PROTEK_FEED] } })
    http.put.mockResolvedValueOnce({ data: { data: PROTEK_FEED } })

    const { feeds } = createFeedsClient(http)
    expect(await feeds.list()).toEqual([PROTEK_FEED])
    expect(http.get).toHaveBeenCalledWith('/api/feeds')

    expect(await feeds.get('protek_existencias_diaria')).toEqual(PROTEK_FEED)
    expect(http.get).toHaveBeenCalledWith('/api/feeds')

    expect(await feeds.save(PROTEK_FEED)).toEqual(PROTEK_FEED)
    expect(http.put).toHaveBeenCalledWith('/api/feeds', PROTEK_FEED)

    http.put.mockResolvedValueOnce({ data: { data: [PROTEK_FEED] } })
    expect(await feeds.saveAll([PROTEK_FEED])).toEqual([PROTEK_FEED])
    expect(http.put).toHaveBeenLastCalledWith('/api/feeds', [PROTEK_FEED])
  })

  it('normalizes nil slices and Go zero times on FeedRun and RunPlan', async () => {
    const http = mockHttp()
    const rawRun = {
      id: 'run-1',
      org: 'org-1',
      feed_key: 'protek_existencias_diaria',
      state: 'review',
      dry_run: true,
      created_at: '2026-12-02T10:00:00Z',
      started_at: '0001-01-01T00:00:00Z',
      finished_at: '0001-01-01T00:00:00Z',
      plan: {
        profile: 'preset:lista-existencias-2-bodegas@1',
        headers: null,
        row_count: 5105,
        valid_rows: 5102,
        invalid_rows: 0,
        duplicate_rows: 0,
        issues: null,
        sink_plan: {
          kind: 'inventory.stock_snapshot',
          total_rows: 5105,
          changed_rows: 120,
          unchanged_rows: 4982,
          unknown_skus: null,
          missing_skus: null,
          changes: null,
        },
        guards: {
          passed: false,
          action: 'review',
          metrics: {
            total_rows: 5105,
            changed_rows: 120,
            unknown_sku_rows: 3,
            error_cell_rows: 6,
            changed_pct: 2.35,
            unknown_sku_pct: 0.06,
            error_cell_pct: 0.12,
          },
          breaches: null,
        },
      },
    }
    http.post.mockResolvedValueOnce({ data: { data: rawRun } })

    const api = createFeedsApi(http, { basePath: '/feeds/' })
    const run = await api.dryRun('protek_existencias_diaria', { artifact_id: 'art-123' })

    expect(http.post).toHaveBeenCalledWith('/feeds/protek_existencias_diaria/dry-run', { artifact_id: 'art-123' })
    expect(run.started_at).toBeUndefined()
    expect(run.finished_at).toBeUndefined()
    expect(run.plan?.headers).toEqual([])
    expect(run.plan?.issues).toEqual([])
    expect(run.plan?.sink_plan?.changes).toEqual([])
    expect(run.plan?.sink_plan?.unknown_skus).toEqual([])
    expect(run.plan?.guards?.breaches).toEqual([])
  })

  it('sends multipart FormData when dryRun or previewColumns receives a File/Blob', async () => {
    const http = mockHttp()
    const run: FeedRun = {
      id: 'run-2',
      org: 'org-1',
      feed_key: 'protek',
      state: 'dry_run',
      dry_run: true,
      created_at: '2026-12-02T10:00:00Z',
    }
    http.post
      .mockResolvedValueOnce({ data: run })
      .mockResolvedValueOnce({
        data: {
          data: {
            name: 'lista.csv',
            format: 'csv',
            headers: ['CODIGO', 'Existencia CDMX'],
            rows: [['U4204', 0], ['UD1003003', '#N/D']],
            total_rows: 5105,
          },
        },
      })

    const api = createFeedsApi(http)
    const blob = new Blob(['CODIGO,Existencia CDMX\nU4204,0\n'], { type: 'text/csv' })
    await api.dryRun('protek', { file: blob, filename: 'lista.csv', overrides: { decimal: 'dot' } })
    const [dryUrl, dryBody] = http.post.mock.calls[0]!
    expect(dryUrl).toBe('/api/feeds/protek/dry-run')
    expect(dryBody).toBeInstanceOf(FormData)
    expect((dryBody as FormData).get('overrides')).toBe('{"decimal":"dot"}')

    const preview = await api.previewColumns('protek', { file: blob, filename: 'lista.csv', max_rows: 20 })
    const [prevUrl, prevBody] = http.post.mock.calls[1]!
    expect(prevUrl).toBe('/api/feeds/protek/preview-columns')
    expect(prevBody).toBeInstanceOf(FormData)
    expect((prevBody as FormData).get('max_rows')).toBe('20')
    expect(preview.rows).toEqual([
      ['U4204', '0'],
      ['UD1003003', '#N/D'],
    ])
  })

  it('lists runs with query filters, gets run by id, starts run, and decides review', async () => {
    const http = mockHttp()
    const run: FeedRun = {
      id: 'run-9',
      org: 'org-1',
      feed_key: 'protek',
      state: 'applied',
      dry_run: false,
      created_at: '2026-12-02T10:00:00Z',
    }
    http.get.mockResolvedValueOnce({ data: { data: [run] } }).mockResolvedValueOnce({ data: { data: run } })
    http.post.mockResolvedValueOnce({ data: { data: run } }).mockResolvedValueOnce({ data: { data: run } })

    const api = createFeedsApi(http)
    expect(await api.listRuns('protek', { limit: 10, offset: 5, state: 'review' })).toEqual([run])
    expect(http.get).toHaveBeenCalledWith('/api/feeds/protek/runs?limit=10&offset=5&state=review')

    expect(await api.getRun('run-9')).toEqual(run)
    expect(http.get).toHaveBeenCalledWith('/api/feeds/runs/run-9')

    expect(await api.startRun('protek', { artifact_id: 'a-1', force: true })).toEqual(run)
    expect(http.post).toHaveBeenCalledWith('/api/feeds/protek/runs', { artifact_id: 'a-1', force: true })

    expect(await api.decideRun('run-9', { approve: true, plan_hash: 'plan-1', reason: 'ok' })).toEqual(run)
    expect(http.post).toHaveBeenCalledWith('/api/feeds/runs/run-9/decide', { approve: true, plan_hash: 'plan-1', reason: 'ok' })
  })

  it('extracts error messages and status codes', () => {
    const err = { response: { status: 403, data: { message: 'forbidden: feeds.review required' } } }
    expect(apiErrorStatus(err)).toBe(403)
    expect(apiErrorMessage(err, 'fallback')).toBe('forbidden: feeds.review required')
    expect(apiErrorMessage({}, 'fallback')).toBe('fallback')
  })

  it('reverses a run with optional notes and normalizes the returned reversal', async () => {
    const http = mockHttp()
    const run = {
      id: 'run/1', org: 'org-1', feed_key: 'stock', state: 'applied', dry_run: false,
      created_at: '2026-12-02T10:00:00Z',
      reversal: {
        state: 'completed', actor: 'actor-1', notes: 'correction',
        started_at: '2026-12-02T11:00:00Z', finished_at: '0001-01-01T00:00:00Z',
        result: { applied: 2, skipped: 0, ref_ids: null },
      },
    }
    http.post.mockResolvedValueOnce({ data: { success: true, data: run } }).mockResolvedValueOnce({ data: run })
    const api = createFeedsApi(http, { basePath: '/feeds/' })
    const reversed = await api.reverseRun('run/1', { notes: 'correction' })
    expect(http.post).toHaveBeenNthCalledWith(1, '/feeds/runs/run%2F1/reverse', { notes: 'correction' })
    expect(reversed.reversal).toEqual({ ...run.reversal, finished_at: undefined, result: { applied: 2, skipped: 0, ref_ids: [] } })
    await api.reverseRun('run/1')
    expect(http.post).toHaveBeenNthCalledWith(2, '/feeds/runs/run%2F1/reverse', {})
  })

  it('propagates reversal errors from the HTTP client', async () => {
    const http = mockHttp()
    const error = { response: { status: 409, data: { message: 'conflict' } } }
    http.post.mockRejectedValueOnce(error)
    await expect(createFeedsApi(http).reverseRun('run-1')).rejects.toBe(error)
  })
})
