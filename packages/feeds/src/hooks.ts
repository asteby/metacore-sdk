import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FeedsApi } from './api'
import {
  isTerminalRunState,
  type ColumnPreview,
  type DecideRunInput,
  type DryRunInput,
  type FeedRun,
  type FeedSpec,
  type ListRunsQuery,
  type PreviewColumnsInput,
  type StartRunInput,
} from './types'

export const feedsKeys = {
  all: ['feeds'] as const,
  list: ['feeds', 'list'] as const,
  detail: (key: string) => ['feeds', 'detail', key] as const,
  runs: (key: string, q: ListRunsQuery = {}) => ['feeds', 'runs', key, q] as const,
  run: (id: string) => ['feeds', 'run', id] as const,
}

export interface FeedsCacheOptions {
  /** Stable organization (and, when needed, user) identifier for a shared QueryClient. */
  cacheScope?: string
}

function scoped(key: readonly unknown[], scope?: string): readonly unknown[] {
  return scope === undefined ? key : [...key, { cacheScope: scope }]
}

export interface UseFeedsOptions extends FeedsCacheOptions {
  enabled?: boolean
  staleTime?: number
}

/** Lists all feeds configured for the active organization (`GET /api/feeds`). */
export function useFeeds(api: FeedsApi, opts: UseFeedsOptions = {}) {
  return useQuery({
    queryKey: scoped(feedsKeys.list, opts.cacheScope),
    queryFn: () => api.list(),
    staleTime: opts.staleTime ?? 30_000,
    enabled: opts.enabled ?? true,
  })
}

/** Fetches a single feed definition by key (`GET /api/feeds/{key}`). */
export function useFeed(api: FeedsApi, key: string | undefined, opts: UseFeedsOptions = {}) {
  return useQuery({
    queryKey: scoped(feedsKeys.detail(key ?? ''), opts.cacheScope),
    queryFn: () => api.get(key!),
    staleTime: opts.staleTime ?? 30_000,
    enabled: Boolean(key) && (opts.enabled ?? true),
  })
}

/** Saves a feed definition (`PUT /api/feeds`) and invalidates the feeds list/detail cache. */
export function useSaveFeed(api: FeedsApi, opts: FeedsCacheOptions = {}) {
  const qc = useQueryClient()
  return useMutation<FeedSpec, Error, FeedSpec>({
    mutationFn: (spec) => api.save(spec),
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: scoped(feedsKeys.list, opts.cacheScope) })
      qc.setQueryData(scoped(feedsKeys.detail(saved.key), opts.cacheScope), saved)
    },
  })
}

/** Lists historical runs for a feed (`GET /api/feeds/{key}/runs`). */
export function useFeedRuns(
  api: FeedsApi,
  key: string | undefined,
  query: ListRunsQuery = {},
  opts: UseFeedsOptions = {},
) {
  return useQuery({
    queryKey: scoped(feedsKeys.runs(key ?? '', query), opts.cacheScope),
    queryFn: () => api.listRuns(key!, query),
    staleTime: opts.staleTime ?? 10_000,
    enabled: Boolean(key) && (opts.enabled ?? true),
  })
}

export interface UseFeedRunOptions extends FeedsCacheOptions {
  enabled?: boolean
  /** Polling interval in ms while the run is pending/running. Defaults to 2000ms. Set `false` to disable. */
  pollIntervalMs?: number | false
}

/**
 * Fetches a single feed run by id (`GET /api/feeds/runs/{id}`), automatically
 * polling while the run is non-terminal (`pending` or `running`).
 */
export function useFeedRun(api: FeedsApi, runId: string | undefined, opts: UseFeedRunOptions = {}) {
  const pollMs = opts.pollIntervalMs === undefined ? 2000 : opts.pollIntervalMs
  return useQuery<FeedRun>({
    queryKey: scoped(feedsKeys.run(runId ?? ''), opts.cacheScope),
    queryFn: () => api.getRun(runId!),
    enabled: Boolean(runId) && (opts.enabled ?? true),
    refetchInterval: (query) => {
      if (pollMs === false) return false
      const state = query.state.data?.state
      return isTerminalRunState(state) ? false : pollMs
    },
  })
}

/** Triggers a new run for a feed (`POST /api/feeds/{key}/runs`). */
export function useStartFeedRun(api: FeedsApi, key: string, opts: FeedsCacheOptions = {}) {
  const qc = useQueryClient()
  return useMutation<FeedRun, Error, StartRunInput | undefined>({
    mutationFn: (input) => api.startRun(key, input),
    onSuccess: (run) => {
      qc.setQueryData(scoped(feedsKeys.run(run.id), opts.cacheScope), run)
      void qc.invalidateQueries({ queryKey: ['feeds', 'runs', key], predicate: (q) => opts.cacheScope === undefined || (q.queryKey.at(-1) as { cacheScope?: string })?.cacheScope === opts.cacheScope })
    },
  })
}

/** Approves or rejects a run held in `review` (`POST /api/feeds/runs/{id}/decide`). */
export function useDecideFeedRun(api: FeedsApi, opts: FeedsCacheOptions = {}) {
  const qc = useQueryClient()
  return useMutation<FeedRun, Error, { id: string; decision: DecideRunInput }>({
    mutationFn: ({ id, decision }) => api.decideRun(id, decision),
    onSuccess: (run) => {
      qc.setQueryData(scoped(feedsKeys.run(run.id), opts.cacheScope), run)
      void qc.invalidateQueries({ queryKey: ['feeds', 'runs', run.feed_key], predicate: (q) => opts.cacheScope === undefined || (q.queryKey.at(-1) as { cacheScope?: string })?.cacheScope === opts.cacheScope })
    },
  })
}

/** Runs a dry-run simulation (`POST /api/feeds/{key}/dry-run`) without modifying inventory. */
export function useDryRun(api: FeedsApi, key: string, opts: FeedsCacheOptions = {}) {
  const qc = useQueryClient()
  return useMutation<FeedRun, Error, DryRunInput>({
    mutationFn: (input) => api.dryRun(key, input),
    onSuccess: (run) => {
      if (run.id) {
        qc.setQueryData(scoped(feedsKeys.run(run.id), opts.cacheScope), run)
      }
    },
  })
}

/** Detects file headers and sample rows (`POST /api/feeds/{key}/preview-columns`). */
export function useColumnPreview(api: FeedsApi, key: string) {
  return useMutation<ColumnPreview, Error, PreviewColumnsInput>({
    mutationFn: (input) => api.previewColumns(key, input),
  })
}
