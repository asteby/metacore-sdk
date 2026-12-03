/**
 * Types for @asteby/metacore-feeds.
 *
 * Canonical contract shapes (`FeedSpec`, `FeedRun`, `RunPlan`, `GuardResult`,
 * `Breach`, etc.) are generated from `schema/feeds-v1.schema.json` via
 * `pnpm --filter @asteby/metacore-feeds codegen` (matching the schema-sync
 * pattern used by @asteby/metacore-genui).
 */

export type {
  Breach,
  CaptorKind,
  ColumnPreview,
  FeedCaptor,
  FeedFormat,
  FeedGuards,
  FeedProfile,
  FeedRun,
  FeedSchedule,
  FeedSink,
  FeedSpec,
  FeedsV1Contract,
  GuardAction,
  GuardMetrics,
  GuardResult,
  MissingSKUPolicy,
  OnMissingPolicy,
  ReviewDecision,
  Reversal,
  RowIssue,
  RunPlan,
  RunState,
  SinkChange,
  SinkPlan,
  SinkResult,
} from './generated/feeds'

export { FEEDS_V1_SCHEMA } from './generated/feeds-schema'

import type { FeedSpec, RunState } from './generated/feeds'

/** Named authz actions from kernel `feeds` package (Section 3 of FEEDS-CONTRACT). */
export const FEED_AUTHZ_ACTIONS = {
  read: 'feeds.read',
  write: 'feeds.write',
  run: 'feeds.run',
  review: 'feeds.review',
} as const

export type FeedAuthzAction = (typeof FEED_AUTHZ_ACTIONS)[keyof typeof FEED_AUTHZ_ACTIONS]

/** Run states where execution will no longer transition automatically. */
export const TERMINAL_RUN_STATES: readonly RunState[] = [
  'dry_run',
  'review',
  'applied',
  'skipped',
  'stopped',
  'rejected',
  'failed',
] as const

export function isTerminalRunState(state: RunState | undefined): boolean {
  return state !== undefined && TERMINAL_RUN_STATES.includes(state)
}

/** Axios-like HTTP client accepted by `createFeedsApi`. */
export interface FeedsHttpRequestConfig {
  headers?: Record<string, string>
  signal?: AbortSignal
}

export interface FeedsHttpClient {
  get<T = unknown>(url: string, config?: FeedsHttpRequestConfig): Promise<{ data: T }>
  post<T = unknown>(url: string, body?: unknown, config?: FeedsHttpRequestConfig): Promise<{ data: T }>
  put<T = unknown>(url: string, body?: unknown, config?: FeedsHttpRequestConfig): Promise<{ data: T }>
}

/** Input for `POST /api/feeds/{key}/dry-run` (multipart file OR stored `artifact_id`). */
export type DryRunInput =
  | {
      file: File | Blob
      filename?: string
      overrides?: Record<string, unknown>
      spec?: Partial<FeedSpec>
    }
  | {
      artifact_id: string
      overrides?: Record<string, unknown>
      spec?: Partial<FeedSpec>
    }

/** Input for `POST /api/feeds/{key}/runs`. */
export interface StartRunInput {
  artifact_id?: string
  file?: File | Blob
  filename?: string
  force?: boolean
  overrides?: Record<string, unknown>
}

/** Input for `POST /api/feeds/{key}/preview-columns`. */
export type PreviewColumnsInput =
  | {
      file: File | Blob
      filename?: string
      max_rows?: number
    }
  | {
      artifact_id: string
      max_rows?: number
    }

/** Input for `POST /api/feeds/runs/{id}/decide`. */
export type DecideRunInput =
  | { approve: true; plan_hash: string; reason?: string }
  | { approve: false; plan_hash?: string; reason?: string }

/** Input for `POST /api/feeds/runs/{id}/reverse`. */
export interface ReverseRunInput {
  notes?: string
}

/** Query parameters for `GET /api/feeds/{key}/runs`. */
export interface ListRunsQuery {
  limit?: number
  offset?: number
  state?: RunState
}

/** Function compatible with i18next `t(key, vars)`. */
export type TranslateFn = (key: string, vars?: Record<string, string | number>) => string
