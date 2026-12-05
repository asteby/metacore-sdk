import { afterEach, describe, expect, it, vi } from 'vitest'
import { extractBoundedIWorkIwaInWorker, extractStoredIWorkIwaInWorker, inspectIWorkTablesInWorker } from './iwork-stored-zip-worker'
import { IWORK_STORED_ZIP_LIMITS } from './iwork-stored-zip'
import { prepareIWorkPreviewInWorker } from './iwork-preview-worker'

class FakeWorker {
  static last: FakeWorker
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null
  onerror: (() => void) | null = null
  onmessageerror: (() => void) | null = null
  terminate = vi.fn()
  postMessage = vi.fn()
  constructor(_url: URL, _options: WorkerOptions) { FakeWorker.last = this }
  respond(data: unknown) { this.onmessage?.({ data } as MessageEvent<unknown>) }
}
const file = () => new Blob(['test'])
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('stored iWork worker', () => {
  it('cancels the preview Worker and never exposes its errors', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const selection = { sheetId: '1', tableId: '2', columns: [0] }
    const profile = { requireUniqueIdentifiers: true, columns: [{ sourceHeader: 'SKU', role: 'identifier' as const }] }
    const controller = new AbortController()
    const pending = prepareIWorkPreviewInWorker(file(), selection, profile, { signal: controller.signal })
    const worker = FakeWorker.last
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'aborted' })
    expect(worker.terminate).toHaveBeenCalledOnce()
    const failed = prepareIWorkPreviewInWorker(file(), selection, profile)
    FakeWorker.last.respond({ ok: false, detail: 'private data' })
    const error = await failed.catch((e: unknown) => e)
    expect(String(error)).toBe('IWorkWorkerError: failed')
    expect(JSON.stringify(error)).not.toContain('private data')
  })
  it('returns components and terminates after success', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const pending = extractStoredIWorkIwaInWorker(file())
    const worker = FakeWorker.last
    const components = [{ path: 'Index/Document.iwa', data: new Uint8Array([1]) }]
    worker.respond({ ok: true, components })
    await expect(pending).resolves.toEqual(components)
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(worker.postMessage).toHaveBeenCalledOnce()
  })

  it('runs bounded DEFLATE extraction in its own cancellable Worker', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const controller = new AbortController()
    const pending = extractBoundedIWorkIwaInWorker(file(), { signal: controller.signal })
    const worker = FakeWorker.last
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'aborted' })
    expect(worker.terminate).toHaveBeenCalledOnce()
  })

  it('returns table metadata from the inspection Worker without cells', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const pending = inspectIWorkTablesInWorker(file())
    const inspection = { sheets: [], summary: { sheets: 0, tables: 0, tiles: 0, rows: 0, records: 0, nonemptyCells: 0 } }
    FakeWorker.last.respond({ ok: true, inspection })
    await expect(pending).resolves.toEqual(inspection)
    expect(FakeWorker.last.terminate).toHaveBeenCalledOnce()
  })

  it('propagates only the fixed graph error code from the inspection Worker', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const pending = inspectIWorkTablesInWorker(file())
    FakeWorker.last.respond({ ok: false, code: 'invalid_graph', detail: 'private-content' })
    const error = await pending.catch((e: unknown) => e)
    expect(String(error)).toBe('IWorkWorkerError: invalid_graph')
    expect(JSON.stringify(error)).not.toContain('private-content')
    expect(FakeWorker.last.terminate).toHaveBeenCalledOnce()
  })

  it('rejects oversized files and pre-aborted requests without starting a worker', async () => {
    const workerConstructor = vi.fn()
    vi.stubGlobal('Worker', workerConstructor)
    const oversized = new Blob([new Uint8Array(IWORK_STORED_ZIP_LIMITS.inputBytes + 1)])
    await expect(extractStoredIWorkIwaInWorker(oversized)).rejects.toMatchObject({ code: 'limit_exceeded' })
    const ctrl = new AbortController(); ctrl.abort()
    await expect(extractStoredIWorkIwaInWorker(file(), { signal: ctrl.signal })).rejects.toMatchObject({ code: 'aborted' })
    expect(workerConstructor).not.toHaveBeenCalled()
  })

  it('terminates on cancellation and timeout', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const ctrl = new AbortController()
    const aborting = extractStoredIWorkIwaInWorker(file(), { signal: ctrl.signal })
    const first = FakeWorker.last
    ctrl.abort()
    await expect(aborting).rejects.toMatchObject({ code: 'aborted' })
    expect(first.terminate).toHaveBeenCalledOnce()
    vi.useFakeTimers()
    const timing = extractStoredIWorkIwaInWorker(file(), { timeoutMs: 5 })
    const assertion = expect(timing).rejects.toMatchObject({ code: 'timeout' })
    const second = FakeWorker.last
    await vi.advanceTimersByTimeAsync(5)
    await assertion
    expect(second.terminate).toHaveBeenCalledOnce()
  })

  it('sanitizes worker errors and handles absent Workers', async () => {
    vi.stubGlobal('Worker', undefined)
    await expect(extractStoredIWorkIwaInWorker(file())).rejects.toMatchObject({ code: 'unsupported' })
    vi.stubGlobal('Worker', FakeWorker)
    const pending = extractStoredIWorkIwaInWorker(file())
    FakeWorker.last.respond({ ok: false, code: 'private-content' })
    const error = await pending.catch((e: unknown) => e)
    expect(String(error)).toBe('IWorkWorkerError: failed')
    expect(JSON.stringify(error)).not.toContain('private-content')
    expect(FakeWorker.last.terminate).toHaveBeenCalledOnce()
  })
})
