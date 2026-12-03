import type {
  Breach,
  ColumnPreview,
  DecideRunInput,
  DryRunInput,
  FeedRun,
  FeedSpec,
  FeedsHttpClient,
  GuardResult,
  ListRunsQuery,
  PreviewColumnsInput,
  ReverseRunInput,
  RunPlan,
  SinkPlan,
  StartRunInput,
} from './types'

type Envelope<T> = { success?: boolean; data: T; message?: string }

function unwrap<T>(res: { data?: unknown }): T {
  const body = res.data as Envelope<T> | T
  if (body && typeof body === 'object' && 'data' in body && (body as Envelope<T>).data !== undefined) {
    return (body as Envelope<T>).data
  }
  return body as T
}

const nz = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])

function listResponse<T>(value: unknown): T[] {
  if (value == null) return []
  if (!Array.isArray(value)) throw new Error('Invalid feeds list response')
  return value as T[]
}

function cleanZeroTime(iso: string | undefined): string | undefined {
  if (!iso || iso.startsWith('0001-01-01')) return undefined
  return iso
}

export function normalizeGuardResult(g: GuardResult | undefined): GuardResult | undefined {
  if (!g) return undefined
  return {
    ...g,
    breaches: nz<Breach>(g.breaches),
  }
}

export function normalizeSinkPlan(sp: SinkPlan | undefined): SinkPlan | undefined {
  if (!sp) return undefined
  return {
    ...sp,
    unknown_skus: nz(sp.unknown_skus),
    missing_skus: nz(sp.missing_skus),
    changes: nz(sp.changes),
  }
}

/** The kernel serializes nil Go slices as null; the UI wants arrays. */
export function normalizeRunPlan(p: RunPlan | undefined): RunPlan | undefined {
  if (!p) return undefined
  return {
    ...p,
    headers: nz(p.headers),
    issues: nz(p.issues),
    ...(p.sink_plan ? { sink_plan: normalizeSinkPlan(p.sink_plan) } : {}),
    ...(p.guards ? { guards: normalizeGuardResult(p.guards) } : {}),
  }
}

export function normalizeFeedRun(r: FeedRun): FeedRun {
  const startedAt = cleanZeroTime(r.started_at)
  const finishedAt = cleanZeroTime(r.finished_at)
  const artifactAt = cleanZeroTime(r.artifact_at)
  return {
    ...r,
    ...(startedAt ? { started_at: startedAt } : { started_at: undefined }),
    ...(finishedAt ? { finished_at: finishedAt } : { finished_at: undefined }),
    ...(artifactAt ? { artifact_at: artifactAt } : { artifact_at: undefined }),
    ...(r.plan ? { plan: normalizeRunPlan(r.plan) } : {}),
    ...(r.result ? { result: { ...r.result, ref_ids: nz(r.result.ref_ids) } } : {}),
    ...(r.reversal ? {
      reversal: {
        ...r.reversal,
        finished_at: cleanZeroTime(r.reversal.finished_at),
        ...(r.reversal.result ? { result: { ...r.reversal.result, ref_ids: nz(r.reversal.result.ref_ids) } } : {}),
      },
    } : {}),
  }
}

export function normalizeColumnPreview(p: ColumnPreview): ColumnPreview {
  const headers = nz(p.headers)
  return {
    ...p,
    headers,
    // The kernel preview returns objects keyed by header; some hosts return
    // arrays instead. Preserve header order for both response shapes.
    rows: nz(p.rows).map((row) => {
      const values: unknown[] = Array.isArray(row)
        ? row
        : headers.map((header) => (row as unknown as Record<string, unknown>)?.[header])
      return values.map((cell) => (cell == null ? '' : String(cell)))
    }),
  }
}

export function runsQueryString(q: ListRunsQuery = {}): string {
  const params = new URLSearchParams()
  if (q.limit != null) params.set('limit', String(q.limit))
  if (q.offset != null) params.set('offset', String(q.offset))
  if (q.state) params.set('state', q.state)
  const s = params.toString()
  return s ? `?${s}` : ''
}

function buildMultipart(
  file: File | Blob,
  filename?: string,
  extra?: Record<string, string | undefined>,
): FormData {
  const fd = new FormData()
  const name = filename ?? (typeof File !== 'undefined' && file instanceof File ? file.name : 'upload')
  fd.append('file', file, name)
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined) fd.append(k, v)
    }
  }
  return fd
}

export interface FeedsApi {
  /** `GET /api/feeds` — list all feeds configured for the active organization. */
  list(): Promise<FeedSpec[]>
  /** Find a feed by key in the organization-scoped list. */
  get(key: string): Promise<FeedSpec>
  /** `PUT /api/feeds` — create or update a feed definition. */
  save(spec: FeedSpec): Promise<FeedSpec>
  /** Sends an array to `PUT /api/feeds`. Requires a server supporting atomic bulk writes. */
  saveAll(specs: FeedSpec[]): Promise<FeedSpec[]>
  /** `POST /api/feeds/{key}/dry-run`. OPS executes the saved feed and requires a file for upload captors;
   * spec, overrides and artifact_id require a host that explicitly supports them. */
  dryRun(key: string, input: DryRunInput): Promise<FeedRun>
  /** `POST /api/feeds/{key}/runs` — trigger an actual feed run. */
  startRun(key: string, input?: StartRunInput): Promise<FeedRun>
  /** `GET /api/feeds/{key}/runs` — list historical runs for a feed (newest first). */
  listRuns(key: string, query?: ListRunsQuery): Promise<FeedRun[]>
  /** `GET /api/feeds/runs/{id}` — fetch full run details (plan, diff, guards, result). */
  getRun(id: string): Promise<FeedRun>
  /** `POST /api/feeds/runs/{id}/decide` — approve or reject a run held in `review`. */
  decideRun(id: string, input: DecideRunInput): Promise<FeedRun>
  /** `POST /api/feeds/runs/{id}/reverse` — reverse an applied run. */
  reverseRun(id: string, input?: ReverseRunInput): Promise<FeedRun>
  /** `POST /api/feeds/{key}/preview-columns` — detect headers + first 20 rows from a file. */
  previewColumns(key: string, input: PreviewColumnsInput): Promise<ColumnPreview>
}

export interface FeedsClient {
  feeds: FeedsApi
}

export interface CreateFeedsApiOptions {
  /** Base path for feed endpoints. Defaults to `'/api/feeds'`. */
  basePath?: string
}

export function createFeedsApi(http: FeedsHttpClient, opts: CreateFeedsApiOptions = {}): FeedsApi {
  const base = (opts.basePath ?? '/api/feeds').replace(/\/$/, '')
  const enc = (v: string) => encodeURIComponent(v)

  return {
    list: async () => listResponse<FeedSpec>(unwrap(await http.get(base))),

    get: async (key) => {
      const feeds = listResponse<FeedSpec>(unwrap(await http.get(base)))
      const found = feeds.find((feed) => feed.key === key)
      if (!found) throw new Error(`Feed not found: ${key}`)
      return found
    },

    save: async (spec) => unwrap<FeedSpec>(await http.put(base, spec)),

    saveAll: async (specs) => unwrap<FeedSpec[]>(await http.put(base, specs)),

    dryRun: async (key, input) => {
      if ('file' in input) {
        const fd = buildMultipart(input.file, input.filename, {
          overrides: input.overrides ? JSON.stringify(input.overrides) : undefined,
          spec: input.spec ? JSON.stringify(input.spec) : undefined,
        })
        return normalizeFeedRun(unwrap<FeedRun>(await http.post(`${base}/${enc(key)}/dry-run`, fd)))
      }
      return normalizeFeedRun(unwrap<FeedRun>(await http.post(`${base}/${enc(key)}/dry-run`, input)))
    },

    startRun: async (key, input = {}) => {
      if (input.file) {
        const fd = buildMultipart(input.file, input.filename, {
          force: input.force ? 'true' : undefined,
          overrides: input.overrides ? JSON.stringify(input.overrides) : undefined,
        })
        return normalizeFeedRun(unwrap<FeedRun>(await http.post(`${base}/${enc(key)}/runs`, fd)))
      }
      return normalizeFeedRun(unwrap<FeedRun>(await http.post(`${base}/${enc(key)}/runs`, input)))
    },

    listRuns: async (key, query) =>
      listResponse<FeedRun>(unwrap(await http.get(`${base}/${enc(key)}/runs${runsQueryString(query)}`))).map(
        normalizeFeedRun,
      ),

    getRun: async (id) => normalizeFeedRun(unwrap<FeedRun>(await http.get(`${base}/runs/${enc(id)}`))),

    decideRun: async (id, input) =>
      normalizeFeedRun(unwrap<FeedRun>(await http.post(`${base}/runs/${enc(id)}/decide`, input))),

    reverseRun: async (id, input = {}) =>
      normalizeFeedRun(unwrap<FeedRun>(await http.post(`${base}/runs/${enc(id)}/reverse`, input))),

    previewColumns: async (key, input) => {
      if ('file' in input) {
        const fd = buildMultipart(input.file, input.filename, {
          max_rows: input.max_rows != null ? String(input.max_rows) : undefined,
        })
        return normalizeColumnPreview(
          unwrap<ColumnPreview>(await http.post(`${base}/${enc(key)}/preview-columns`, fd)),
        )
      }
      return normalizeColumnPreview(
        unwrap<ColumnPreview>(await http.post(`${base}/${enc(key)}/preview-columns`, input)),
      )
    },
  }
}

/** Convenience wrapper exposing the `feeds.*` namespace (`client.feeds.list()`, etc.). */
export function createFeedsClient(http: FeedsHttpClient, opts: CreateFeedsApiOptions = {}): FeedsClient {
  return { feeds: createFeedsApi(http, opts) }
}

/** Extracts the server error message from an axios-like error. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { message?: string; error?: string } }; message?: string }
  return e?.response?.data?.message || e?.response?.data?.error || e?.message || fallback
}

/** Extracts the HTTP status code from an axios-like error, if present. */
export function apiErrorStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } })?.response?.status
}
