// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { FeedsApi } from './api'
import {
  useColumnPreview,
  useDecideFeedRun,
  useDryRun,
  useFeed,
  useFeedRun,
  useFeedRuns,
  useFeeds,
  useSaveFeed,
  useStartFeedRun,
} from './hooks'
import type { ColumnPreview, FeedRun, FeedSpec } from './types'

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
}

const SAMPLE_FEED: FeedSpec = {
  key: 'protek_existencias_diaria',
  label: 'Existencias diarias',
  captor: { kind: 'upload', format: 'csv' },
  profile: { ref: 'preset:lista-existencias-2-bodegas@1' },
  sink: { kind: 'inventory.stock_snapshot', mode: 'snapshot', missing_sku: 'ignore' },
}

const SAMPLE_RUN: FeedRun = {
  id: 'run-42',
  org: 'org-1',
  feed_key: 'protek_existencias_diaria',
  state: 'review',
  dry_run: true,
  created_at: '2026-12-02T10:00:00Z',
}

const SAMPLE_PREVIEW: ColumnPreview = {
  name: 'lista.csv',
  format: 'csv',
  headers: ['CODIGO', 'DESCRIPCION', 'Existencia CDMX', 'EXISTENCIA EDO MEX'],
  rows: [['U4204', 'FILTRO AIRE', '0', '31']],
  total_rows: 5105,
}

function makeFakeApi(): FeedsApi {
  return {
    list: vi.fn(async () => [SAMPLE_FEED]),
    get: vi.fn(async () => SAMPLE_FEED),
    save: vi.fn(async (spec) => spec),
    saveAll: vi.fn(async (specs) => specs),
    dryRun: vi.fn(async () => SAMPLE_RUN),
    startRun: vi.fn(async () => ({ ...SAMPLE_RUN, dry_run: false, state: 'applied' })),
    listRuns: vi.fn(async () => [SAMPLE_RUN]),
    getRun: vi.fn(async () => SAMPLE_RUN),
    decideRun: vi.fn(async (_id, input) => ({
      ...SAMPLE_RUN,
      state: input.approve ? 'applied' : 'rejected',
    })),
    previewColumns: vi.fn(async () => SAMPLE_PREVIEW),
  }
}

describe('feeds React hooks', () => {
  it('useFeeds and useFeed load feed definitions', async () => {
    const api = makeFakeApi()
    const wrapper = createWrapper()

    const listHook = renderHook(() => useFeeds(api), { wrapper })
    await waitFor(() => expect(listHook.result.current.isSuccess).toBe(true))
    expect(listHook.result.current.data).toEqual([SAMPLE_FEED])

    const detailHook = renderHook(() => useFeed(api, 'protek_existencias_diaria'), { wrapper })
    await waitFor(() => expect(detailHook.result.current.isSuccess).toBe(true))
    expect(detailHook.result.current.data?.key).toBe('protek_existencias_diaria')
  })

  it('isolates identical feed queries and mutation writes by organization', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    )
    const a = makeFakeApi()
    const b = makeFakeApi()
    vi.mocked(b.list).mockResolvedValue([{ ...SAMPLE_FEED, label: 'Other organization' }])
    const first = renderHook(() => useFeeds(a, { cacheScope: 'org-a' }), { wrapper })
    const second = renderHook(() => useFeeds(b, { cacheScope: 'org-b' }), { wrapper })
    await waitFor(() => expect(second.result.current.data?.[0]?.label).toBe('Other organization'))
    expect(first.result.current.data?.[0]?.label).toBe(SAMPLE_FEED.label)
    const save = renderHook(() => useSaveFeed(a, { cacheScope: 'org-a' }), { wrapper })
    await act(async () => { await save.result.current.mutateAsync(SAMPLE_FEED) })
    expect(qc.getQueryData(['feeds', 'detail', SAMPLE_FEED.key, { cacheScope: 'org-b' }])).toBeUndefined()
    expect(qc.getQueryData(['feeds', 'detail', SAMPLE_FEED.key, { cacheScope: 'org-a' }])).toEqual(SAMPLE_FEED)
  })

  it('useSaveFeed saves a spec and updates cache', async () => {
    const api = makeFakeApi()
    const wrapper = createWrapper()
    const { result } = renderHook(() => useSaveFeed(api), { wrapper })

    await act(async () => {
      const saved = await result.current.mutateAsync(SAMPLE_FEED)
      expect(saved.key).toBe('protek_existencias_diaria')
    })
    expect(api.save).toHaveBeenCalledWith(SAMPLE_FEED)
  })

  it('useFeedRun and useFeedRuns load run details and history', async () => {
    const api = makeFakeApi()
    const wrapper = createWrapper()

    const runHook = renderHook(() => useFeedRun(api, 'run-42', { pollIntervalMs: false }), { wrapper })
    await waitFor(() => expect(runHook.result.current.isSuccess).toBe(true))
    expect(runHook.result.current.data?.id).toBe('run-42')

    const runsHook = renderHook(() => useFeedRuns(api, 'protek_existencias_diaria', { limit: 20 }), { wrapper })
    await waitFor(() => expect(runsHook.result.current.isSuccess).toBe(true))
    expect(runsHook.result.current.data).toHaveLength(1)
  })

  it('useDryRun, useStartFeedRun, useDecideFeedRun, and useColumnPreview invoke API', async () => {
    const api = makeFakeApi()
    const wrapper = createWrapper()

    const dryHook = renderHook(() => useDryRun(api, 'protek_existencias_diaria'), { wrapper })
    await act(async () => {
      const res = await dryHook.result.current.mutateAsync({ artifact_id: 'art-1' })
      expect(res.dry_run).toBe(true)
    })

    const startHook = renderHook(() => useStartFeedRun(api, 'protek_existencias_diaria'), { wrapper })
    await act(async () => {
      const res = await startHook.result.current.mutateAsync({ artifact_id: 'art-1' })
      expect(res.state).toBe('applied')
    })

    const decideHook = renderHook(() => useDecideFeedRun(api), { wrapper })
    await act(async () => {
      const res = await decideHook.result.current.mutateAsync({
        id: 'run-42',
        decision: { approve: false, reason: 'archivo viejo' },
      })
      expect(res.state).toBe('rejected')
    })

    const previewHook = renderHook(() => useColumnPreview(api, 'protek_existencias_diaria'), { wrapper })
    await act(async () => {
      const res = await previewHook.result.current.mutateAsync({ artifact_id: 'art-1', max_rows: 20 })
      expect(res.headers).toContain('CODIGO')
      expect(res.total_rows).toBe(5105)
    })
  })
})
