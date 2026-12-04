import { extractStoredIWorkIwa, IWORK_STORED_ZIP_LIMITS, IWorkStoredZipError } from './iwork-stored-zip'

// Dedicated module Worker; it never posts filenames or raw exceptions in errors.
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<unknown>) => void) | null
  postMessage: (message: unknown, transfer?: Transferable[]) => void
}
scope.onmessage = async (event) => {
  try {
    if (!(event.data instanceof Blob) || event.data.size <= 0 || event.data.size > IWORK_STORED_ZIP_LIMITS.inputBytes) {
      scope.postMessage({ ok: false, code: 'limit_exceeded' })
      return
    }
    const input = new Uint8Array(await event.data.arrayBuffer())
    if (input.length !== event.data.size) throw new IWorkStoredZipError('decode_failed')
    const components = extractStoredIWorkIwa(input)
    const transfer = components.map((component) => component.data.buffer as ArrayBuffer)
    scope.postMessage({ ok: true, components }, transfer)
  } catch (error) {
    scope.postMessage({ ok: false, code: error instanceof IWorkStoredZipError ? error.code : 'decode_failed' })
  }
}
