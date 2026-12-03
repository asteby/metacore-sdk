/* eslint-disable */
// GENERADO por packages/feeds/scripts/codegen.mjs desde schema/feeds-v1.schema.json.
// No editar a mano: corre `pnpm --filter @asteby/metacore-feeds codegen`.
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "CaptorKind".
 */
export type CaptorKind = 'upload' | 'email_inbox' | 'http_pull' | 'sftp_pull' | 'drive_pull'
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "FeedFormat".
 */
export type FeedFormat = 'auto' | 'csv' | 'xlsx' | 'numbers'
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "MissingSKUPolicy".
 */
export type MissingSKUPolicy = 'ignore' | 'zero'
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "GuardAction".
 */
export type GuardAction = 'review' | 'stop' | 'apply'
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "OnMissingPolicy".
 */
export type OnMissingPolicy = 'notify' | 'ignore' | 'fail'
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "RunState".
 */
export type RunState =
  'dry_run' | 'pending' | 'running' | 'review' | 'applied' | 'skipped' | 'stopped' | 'rejected' | 'failed'

/**
 * Metacore Feeds v1 contract aligned with metacore-kernel/manifest/v3 (FeedSpec) and metacore-kernel/feeds (FeedRun, RunPlan, GuardResult, Breach).
 */
export interface FeedsV1Contract {
  spec?: FeedSpec
  run?: FeedRun
  plan?: RunPlan
  guards?: GuardResult
  breach?: Breach
  columnPreview?: ColumnPreview
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "FeedSpec".
 */
export interface FeedSpec {
  key: string
  label?: string
  captor: FeedCaptor
  profile: FeedProfile
  sink: FeedSink
  guards?: FeedGuards
  schedule?: FeedSchedule
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "FeedCaptor".
 */
export interface FeedCaptor {
  kind: CaptorKind
  match?: string
  format?: FeedFormat
  connector_ref?: string
  config?: {
    [k: string]: unknown
  }
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "FeedProfile".
 */
export interface FeedProfile {
  ref: string
  overrides?: {
    [k: string]: unknown
  }
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "FeedSink".
 */
export interface FeedSink {
  kind: string
  mode?: string
  missing_sku?: MissingSKUPolicy
  reason?: string
  warehouses?: {
    [k: string]: string
  }
  config?: {
    [k: string]: unknown
  }
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "FeedGuards".
 */
export interface FeedGuards {
  max_changed_pct?: number
  max_unknown_sku_pct?: number
  max_error_cell_pct?: number
  on_breach?: GuardAction
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "FeedSchedule".
 */
export interface FeedSchedule {
  cron: string
  tz?: string
  on_missing?: OnMissingPolicy
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "FeedRun".
 */
export interface FeedRun {
  id: string
  org: string
  feed_key: string
  actor?: string
  state: RunState
  dry_run: boolean
  idempotency_key?: string
  fingerprint?: string
  profile_hash?: string
  artifact_name?: string
  artifact_at?: string
  replay_of?: string
  plan?: RunPlan
  result?: SinkResult
  reversal?: Reversal
  decision?: ReviewDecision
  error?: string
  error_code?: string
  error_params?: {
    [k: string]: unknown
  }
  created_at: string
  started_at?: string
  finished_at?: string
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "RunPlan".
 */
export interface RunPlan {
  profile: string
  profile_version?: string
  profile_hash?: string
  overrides_hash?: string
  input_hash?: string
  headers?: string[]
  row_count: number
  valid_rows: number
  invalid_rows: number
  duplicate_rows: number
  issues?: RowIssue[]
  sink_plan?: SinkPlan
  guards?: GuardResult
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "RowIssue".
 */
export interface RowIssue {
  row: number
  column?: string
  code: string
  message: string
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "SinkPlan".
 */
export interface SinkPlan {
  kind: string
  total_rows: number
  changed_rows: number
  unchanged_rows: number
  unknown_skus?: string[]
  missing_skus?: string[]
  changes?: SinkChange[]
  summary?: {
    [k: string]: unknown
  }
  plan_hash?: string
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "SinkChange".
 */
export interface SinkChange {
  key: string
  action: string
  warehouse?: string
  field?: string
  old?: unknown
  new?: unknown
  delta?: number
  reason?: string
  meta?: {
    [k: string]: unknown
  }
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "GuardResult".
 */
export interface GuardResult {
  passed: boolean
  action: GuardAction
  metrics: GuardMetrics
  breaches?: Breach[]
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "GuardMetrics".
 */
export interface GuardMetrics {
  total_rows: number
  changed_rows: number
  unknown_sku_rows: number
  error_cell_rows: number
  changed_pct: number
  unknown_sku_pct: number
  error_cell_pct: number
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "Breach".
 */
export interface Breach {
  code: string
  guard: string
  actual: number
  limit: number
  message?: string
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "SinkResult".
 */
export interface SinkResult {
  applied: number
  skipped: number
  failed?: number
  ref_ids?: string[]
  summary?: {
    [k: string]: unknown
  }
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "Reversal".
 */
export interface Reversal {
  state: string
  actor?: string
  notes?: string
  started_at: string
  finished_at?: string
  result?: SinkResult
  error?: string
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "ReviewDecision".
 */
export interface ReviewDecision {
  approve: boolean
  actor?: string
  reason?: string
  decided_at?: string
}
/**
 * This interface was referenced by `FeedsV1Contract`'s JSON-Schema
 * via the `definition` "ColumnPreview".
 */
export interface ColumnPreview {
  name?: string
  format?: FeedFormat
  headers: string[]
  rows: string[][]
  total_rows?: number
}
