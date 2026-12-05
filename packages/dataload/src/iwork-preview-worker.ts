import { IWORK_STORED_ZIP_LIMITS } from './iwork-stored-zip'
import { IWorkWorkerError, type IWorkWorkerOptions } from './iwork-stored-zip-worker'
import type { IWorkImportProfile } from './iwork-rows'
import type { IWorkPreviewResult, IWorkPreviewSelection } from './iwork-preview'

/** Runs the restricted preview reader in a cancellable, time-limited Worker. */
export function prepareIWorkPreviewInWorker(file: Blob, selection: IWorkPreviewSelection, profile: IWorkImportProfile, options: IWorkWorkerOptions = {}): Promise<IWorkPreviewResult> {
  return new Promise((resolve, reject) => {
    const fail = (code: 'aborted' | 'timeout' | 'failed' | 'unsupported' | 'invalid_file' | 'limit_exceeded' | 'invalid_options') => reject(new IWorkWorkerError(code))
    if (options.signal?.aborted) return fail('aborted')
    if (typeof Blob === 'undefined' || !(file instanceof Blob) || !Number.isSafeInteger(file.size) || file.size < 1) return fail('invalid_file')
    if (file.size > IWORK_STORED_ZIP_LIMITS.inputBytes) return fail('limit_exceeded')
    const timeout = options.timeoutMs ?? 15_000
    if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 30_000) return fail('invalid_options')
    if (typeof Worker === 'undefined') return fail('unsupported')
    let worker: Worker
    try { worker = new Worker(new URL('./iwork-preview.worker.js', import.meta.url), { type: 'module' }) } catch { return fail('unsupported') }
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = (result: { value: IWorkPreviewResult } | { code: 'aborted' | 'timeout' | 'failed' }) => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      options.signal?.removeEventListener('abort', abort)
      worker.terminate()
      if ('code' in result) fail(result.code); else resolve(result.value)
    }
    const abort = () => finish({ code: 'aborted' })
    options.signal?.addEventListener('abort', abort, { once: true })
    timer = setTimeout(() => finish({ code: 'timeout' }), timeout)
    worker.onerror = worker.onmessageerror = () => finish({ code: 'failed' })
    worker.onmessage = (event: MessageEvent<unknown>) => {
      const response = event.data as { ok?: unknown; result?: Partial<IWorkPreviewResult> } | null
      const result = response?.result
      if (response?.ok === true && result && typeof result.json === 'string' && Array.isArray(result.rows) && Array.isArray(result.headers) && Array.isArray(result.sourceColumns) && Array.isArray(result.originalRows) && Array.isArray(result.sourceKinds)) finish({ value: result as IWorkPreviewResult })
      else finish({ code: 'failed' })
    }
    if (options.signal?.aborted) return abort()
    try { worker.postMessage({ file, selection, profile }) } catch { finish({ code: 'failed' }) }
  })
}
