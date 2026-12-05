import { extractBoundedIWorkIwa, IWORK_ZIP_LIMITS, IWorkZipError } from './iwork-zip'
import { inspectIWorkTables, IWorkGraphError } from './iwork-graph'

// Dedicated module Worker; errors contain fixed codes, never raw exceptions.
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<unknown>) => void) | null
  postMessage: (message: unknown) => void
}
scope.onmessage = async (event) => {
  try {
    if (!(event.data instanceof Blob) || event.data.size <= 0 || event.data.size > IWORK_ZIP_LIMITS.inputBytes) {
      scope.postMessage({ ok: false, code: 'limit_exceeded' })
      return
    }
    const input = new Uint8Array(await event.data.arrayBuffer())
    if (input.length !== event.data.size) throw new IWorkZipError('decode_failed')
    const inspection = inspectIWorkTables(extractBoundedIWorkIwa(input))
    scope.postMessage({ ok: true, inspection })
  } catch (error) {
    scope.postMessage({ ok: false, code: error instanceof IWorkZipError || error instanceof IWorkGraphError ? error.code : 'decode_failed' })
  }
}
