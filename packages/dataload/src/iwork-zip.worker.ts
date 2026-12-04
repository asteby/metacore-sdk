import { extractBoundedIWorkIwa, IWORK_ZIP_LIMITS, IWorkZipError } from './iwork-zip'

// Dedicated module Worker; it never posts filenames or raw exceptions in errors.
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<unknown>) => void) | null
  postMessage: (message: unknown, transfer?: Transferable[]) => void
}
scope.onmessage = async (event) => {
  try {
    if (!(event.data instanceof Blob) || event.data.size <= 0 || event.data.size > IWORK_ZIP_LIMITS.inputBytes) {
      scope.postMessage({ ok: false, code: 'limit_exceeded' })
      return
    }
    const input = new Uint8Array(await event.data.arrayBuffer())
    if (input.length !== event.data.size) throw new IWorkZipError('decode_failed')
    const components = extractBoundedIWorkIwa(input)
    scope.postMessage({ ok: true, components }, components.map((component) => component.data.buffer as ArrayBuffer))
  } catch (error) {
    scope.postMessage({ ok: false, code: error instanceof IWorkZipError ? error.code : 'decode_failed' })
  }
}
