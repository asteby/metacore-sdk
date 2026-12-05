import { IWORK_ZIP_LIMITS } from './iwork-zip'
import { prepareIWorkPreview, type IWorkPreviewSelection } from './iwork-preview'
import type { IWorkImportProfile } from './iwork-rows'

const scope = globalThis as unknown as { onmessage: ((event: MessageEvent<unknown>) => void) | null; postMessage: (message: unknown) => void }
scope.onmessage = async (event) => {
  try {
    const request = event.data as { file?: unknown; selection?: IWorkPreviewSelection; profile?: IWorkImportProfile } | null
    const file = request?.file
    if (!(file instanceof Blob) || !Number.isSafeInteger(file.size) || file.size < 1 || file.size > IWORK_ZIP_LIMITS.inputBytes || !request?.selection || !request.profile) throw new Error('invalid')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (bytes.length !== file.size) throw new Error('invalid')
    scope.postMessage({ ok: true, result: prepareIWorkPreview(bytes, request.selection, request.profile) })
  } catch {
    // Never forward private values, file names, parser causes or error strings.
    scope.postMessage({ ok: false })
  }
}
