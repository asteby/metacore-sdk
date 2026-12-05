import { IWORK_STORED_ZIP_LIMITS, type IWorkIwaComponent, type IWorkStoredZipErrorCode } from './iwork-stored-zip'
import type { IWorkGraphErrorCode, IWorkTableInspection } from './iwork-graph'

export type IWorkWorkerErrorCode = IWorkStoredZipErrorCode | IWorkGraphErrorCode | 'unsupported' | 'invalid_file' | 'invalid_options' | 'aborted' | 'timeout' | 'failed'

export class IWorkWorkerError extends Error {
  constructor(public readonly code: IWorkWorkerErrorCode) {
    super(code)
    this.name = 'IWorkWorkerError'
  }
}

export interface IWorkWorkerOptions {
  signal?: AbortSignal
  /** Default 15 seconds; may be lowered or raised up to 30 seconds. */
  timeoutMs?: number
}

const workerCodes = new Set<IWorkWorkerErrorCode>(['invalid_zip', 'unsupported_zip', 'limit_exceeded', 'invalid_iwa', 'decode_failed', 'invalid_graph', 'unsupported_variant', 'unsupported_cell_metadata'])

/**
 * Extract flat, stored-only iWork IWA components in a dedicated browser Worker.
 * Cancellation or timeout terminates the Worker. The host/bundler must serve
 * the emitted `iwork-stored-zip.worker.js` and its ESM imports alongside this
 * module. No parser or launcher integration is implied by this operation.
 */
export function extractStoredIWorkIwaInWorker(file: Blob, options: IWorkWorkerOptions = {}): Promise<IWorkIwaComponent[]> {
  return runIWorkWorker(file, options, () => new Worker(new URL('./iwork-stored-zip.worker.js', import.meta.url), { type: 'module' }), 'components')
}

/** Extract the supported bounded DEFLATE and nested ZIP layouts in a Worker. */
export function extractBoundedIWorkIwaInWorker(file: Blob, options: IWorkWorkerOptions = {}): Promise<IWorkIwaComponent[]> {
  return runIWorkWorker(file, options, () => new Worker(new URL('./iwork-zip.worker.js', import.meta.url), { type: 'module' }), 'components')
}

/** Inspect validated table metadata only. This does not expose or import cells. */
export function inspectIWorkTablesInWorker(file: Blob, options: IWorkWorkerOptions = {}): Promise<IWorkTableInspection> {
  return runIWorkWorker(file, options, () => new Worker(new URL('./iwork-inspect.worker.js', import.meta.url), { type: 'module' }), 'inspection')
}

function runIWorkWorker<T>(file: Blob, options: IWorkWorkerOptions, createWorker: () => Worker, resultKey: 'components' | 'inspection'): Promise<T> {
  return new Promise((resolve, reject) => {
    const fail = (code: IWorkWorkerErrorCode) => reject(new IWorkWorkerError(code))
    if (options.signal?.aborted) return fail('aborted')
    if (typeof Blob === 'undefined' || !(file instanceof Blob) || !Number.isSafeInteger(file.size) || file.size <= 0) return fail('invalid_file')
    if (file.size > IWORK_STORED_ZIP_LIMITS.inputBytes) return fail('limit_exceeded')
    const timeoutMs = options.timeoutMs ?? 15_000
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30_000) return fail('invalid_options')
    if (typeof Worker === 'undefined') return fail('unsupported')
    let worker: Worker
    try {
      worker = createWorker()
    } catch { return fail('unsupported') }
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = (result: { value: T } | { code: IWorkWorkerErrorCode }) => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      options.signal?.removeEventListener('abort', onAbort)
      worker.terminate()
      if ('code' in result) fail(result.code)
      else resolve(result.value)
    }
    const onAbort = () => finish({ code: 'aborted' })
    options.signal?.addEventListener('abort', onAbort, { once: true })
    timer = setTimeout(() => finish({ code: 'timeout' }), timeoutMs)
    worker.onerror = () => finish({ code: 'failed' })
    worker.onmessageerror = () => finish({ code: 'failed' })
    worker.onmessage = (event: MessageEvent<unknown>) => {
      const response = event.data as { ok?: unknown; components?: unknown; inspection?: unknown; code?: unknown } | null
      const value = response?.[resultKey]
      const valid = resultKey === 'components' ? Array.isArray(value) : !!value && typeof value === 'object' && Array.isArray((value as IWorkTableInspection).sheets)
      if (response?.ok === true && valid) finish({ value: value as T })
      else if (response?.ok === false && typeof response.code === 'string' && workerCodes.has(response.code as IWorkWorkerErrorCode)) finish({ code: response.code as IWorkWorkerErrorCode })
      else finish({ code: 'failed' })
    }
    if (options.signal?.aborted) return onAbort()
    try { worker.postMessage(file) } catch { finish({ code: 'failed' }) }
  })
}
