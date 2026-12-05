import type { DataloadApi } from './api'
import type { DataloadHttpClient, DataloadRun } from './types'

/** A reviewed run belongs to the authenticated actor and organization. */
export interface ReviewedRun {
  organizationId: string
  actorId: string
  planId: string
  entity: string
  planHash: string
  state: 'prepared' | 'queued' | 'running' | 'completed' | 'blocked'
  completed: number
  total: number
  /** The last page may have committed; the server must reconcile its receipt. */
  outcomeUnknown: boolean
  lastCode?: string
  createdAt: string
  updatedAt: string
}

export interface ReviewedHistoryApi {
  /** The current actor's reviewed runs, including runs whose plan was purged. */
  history(limit?: number): Promise<ReviewedRun[]>
  status(planId: string): Promise<ReviewedRun>
}

type Envelope<T> = { data: T }
const unwrap = <T>(response: { data?: unknown }): T => (response.data as Envelope<T>).data

/** Opt-in: requires a host with reviewed routes and the actor's dataload_run permission. */
export function createReviewedHistoryApi(http: DataloadHttpClient, opts: { basePath?: string } = {}): ReviewedHistoryApi {
  const base = (opts.basePath ?? '/dataload').replace(/\/$/, '')
  return {
    history: async (limit = 50) => unwrap<ReviewedRun[] | null>(await http.get(`${base}/reviewed/plans?limit=${historyLimit(limit)}`)) ?? [],
    status: async (planId) => unwrap<ReviewedRun>(await http.get(`${base}/reviewed/plans/${encodeURIComponent(planId)}`)),
  }
}

export type DataloadHistoryItem =
  | { kind: 'run'; run: DataloadRun }
  | { kind: 'reviewed'; run: ReviewedRun }

function historyLimit(limit: number): number {
  if (!Number.isFinite(limit) || limit <= 0) return 50
  return Math.max(1, Math.min(Math.floor(limit), 200))
}

/**
 * Merge the newest entries from both APIs without disguising a reviewed plan as
 * a legacy run. Fails if either request is denied or unsupported; no history
 * is silently dropped. The legacy list may include other actors in the org,
 * while reviewed history is limited to the current actor by the host.
 */
export async function listDataloadHistory(api: Pick<DataloadApi, 'runs'>, reviewed: ReviewedHistoryApi, limit = 50): Promise<DataloadHistoryItem[]> {
  const n = historyLimit(limit)
  const [ordinary, conditional] = await Promise.all([api.runs(n), reviewed.history(n)])
  const items: DataloadHistoryItem[] = [
    ...ordinary.map((run): DataloadHistoryItem => ({ kind: 'run', run })),
    ...conditional.map((run): DataloadHistoryItem => ({ kind: 'reviewed', run })),
  ]
  if (items.some((item) => !Number.isFinite(Date.parse(item.run.createdAt)))) throw new Error('Invalid dataload history timestamp')
  return items.sort((a, b) => {
    const left = Date.parse(a.run.createdAt)
    const right = Date.parse(b.run.createdAt)
    const key = (x: DataloadHistoryItem) => `${x.kind}:${x.kind === 'run' ? x.run.id : x.run.planId}`
    return right - left || key(a).localeCompare(key(b))
  }).slice(0, n)
}
