/**
 * A deliberately non-decoding probe for Numbers ZIP containers.
 * Passing this probe does not establish that a file is safe to decompress.
 */
export const IWORK_MAX_FILE_BYTES = 16 * 1024 * 1024
const MAX_ENTRIES = 4096
const MAX_DECLARED_BYTES = 128 * 1024 * 1024

export type IWorkProbeErrorCode = 'too_large' | 'invalid_zip' | 'limits_exceeded' | 'unsupported_container' | 'read_failed'

/** Error messages and properties never include file names or content. */
export class IWorkProbeError extends Error {
  constructor(public readonly code: IWorkProbeErrorCode) {
    super(code)
    this.name = 'IWorkProbeError'
  }
}

export interface IWorkProbeResult {
  /** A structural hint only. The binary payload has not been read or validated. */
  kind: 'numbers-candidate'
  entries: number
  declaredUncompressedBytes: number
}

/**
 * Check the file size before buffering and inspect the ZIP central directory.
 * This function never inflates any entries or parses sheet or cell data. The
 * declared sizes are attacker-controlled; this is not a decompression guard.
 * Wrapped archives, ZIP64, multi-disk ZIPs and encrypted entries are unsupported.
 */
export async function probeIWorkFile(file: Pick<Blob, 'size' | 'arrayBuffer'>): Promise<IWorkProbeResult> {
  if (!Number.isSafeInteger(file.size) || file.size < 0 || file.size > IWORK_MAX_FILE_BYTES) throw new IWorkProbeError('too_large')
  let data: Uint8Array
  try {
    data = new Uint8Array(await file.arrayBuffer())
  } catch {
    throw new IWorkProbeError('read_failed')
  }
  if (data.length !== file.size) throw new IWorkProbeError('read_failed')
  return probeIWorkBytes(data)
}

/** Synchronous probe for bytes already in memory. Does not decompress anything. */
export function probeIWorkBytes(data: Uint8Array): IWorkProbeResult {
  const fail = (code: IWorkProbeErrorCode): never => { throw new IWorkProbeError(code) }
  if (data.length > IWORK_MAX_FILE_BYTES) return fail('too_large')
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const has = (pos: number, len: number) => pos >= 0 && len >= 0 && pos <= data.length - len
  const u16 = (pos: number) => view.getUint16(pos, true)
  const u32 = (pos: number) => view.getUint32(pos, true)
  if (!has(0, 22) || u32(0) !== 0x04034b50) return fail('invalid_zip')
  let end = -1
  for (let p = data.length - 22, min = Math.max(0, data.length - 65557); p >= min; p--) {
    if (u32(p) === 0x06054b50 && has(p, 22) && p + 22 + u16(p + 20) === data.length) { end = p; break }
  }
  if (end < 0 || u16(end + 4) !== 0 || u16(end + 6) !== 0) return fail('invalid_zip')
  const count = u16(end + 10), directorySize = u32(end + 12), directoryOffset = u32(end + 16)
  if (count === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) return fail('unsupported_container')
  if (count !== u16(end + 8) || count === 0 || directoryOffset + directorySize !== end) return fail('invalid_zip')
  if (count > MAX_ENTRIES) return fail('limits_exceeded')
  let pos = directoryOffset, total = 0, doc = false, tables = false
  const decoder = new TextDecoder('utf-8', { fatal: true })
  try {
    for (let i = 0; i < count; i++) {
      if (!has(pos, 46) || u32(pos) !== 0x02014b50) return fail('invalid_zip')
      const flags = u16(pos + 8), method = u16(pos + 10), compressed = u32(pos + 20), size = u32(pos + 24)
      const nameLen = u16(pos + 28), extraLen = u16(pos + 30), commentLen = u16(pos + 32), local = u32(pos + 42)
      const next = pos + 46 + nameLen + extraLen + commentLen
      if (!nameLen || next > end || !has(pos, next - pos)) return fail('invalid_zip')
      if ((flags & 1) || (method !== 0 && method !== 8) || size === 0xffffffff || compressed === 0xffffffff || local === 0xffffffff || u16(pos + 34) !== 0) return fail('unsupported_container')
      if (!has(local, 30) || local >= directoryOffset || u32(local) !== 0x04034b50) return fail('invalid_zip')
      const localNameLen = u16(local + 26), localExtraLen = u16(local + 28)
      const start = local + 30 + localNameLen + localExtraLen
      if (start + compressed > directoryOffset || localNameLen !== nameLen || u16(local + 6) !== flags || u16(local + 8) !== method) return fail('invalid_zip')
      for (let n = 0; n < nameLen; n++) if (data[local + 30 + n] !== data[pos + 46 + n]) return fail('invalid_zip')
      total += size
      if (total > MAX_DECLARED_BYTES) return fail('limits_exceeded')
      const name = decoder.decode(data.subarray(pos + 46, pos + 46 + nameLen))
      if (name === 'Index/Document.iwa') doc = true
      if (name.startsWith('Index/Tables/') && name.endsWith('.iwa')) tables = true
      pos = next
    }
  } catch (error) {
    if (error instanceof IWorkProbeError) throw error
    return fail('invalid_zip')
  }
  if (pos !== end) return fail('invalid_zip')
  if (!doc || !tables) return fail('unsupported_container')
  return { kind: 'numbers-candidate', entries: count, declaredUncompressedBytes: total }
}
