import { IWorkSnappyDecoder, IWorkSnappyError, type IWorkSnappyOptions } from './iwork-snappy'

/** This restricted extractor supports flat ZIPs containing only STORE entries. */
export const IWORK_STORED_ZIP_LIMITS = Object.freeze({ inputBytes: 16 * 1024 * 1024, entries: 1024 })
export type IWorkStoredZipErrorCode = 'invalid_zip' | 'unsupported_zip' | 'limit_exceeded' | 'invalid_iwa' | 'decode_failed'

export class IWorkStoredZipError extends Error {
  constructor(public readonly code: IWorkStoredZipErrorCode) {
    super(code)
    this.name = 'IWorkStoredZipError'
  }
}

export interface IWorkIwaComponent {
  /** Archive path; treat it as private data. */
  path: string
  /** Decompressed IWA stream, still untrusted and not parsed. */
  data: Uint8Array
}

const invalid = (): never => { throw new IWorkStoredZipError('invalid_zip') }
const unsupported = (): never => { throw new IWorkStoredZipError('unsupported_zip') }
const exceeded = (): never => { throw new IWorkStoredZipError('limit_exceeded') }

const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let bit = 0; bit < 8; bit++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
  crcTable[n] = c >>> 0
}
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/**
 * Check and decode IWA components from a *flat, stored-only* ZIP. It rejects
 * nested archives, DEFLATE, encryption, ZIP64 records and data descriptors.
 * Input is copied once, then directory/local consistency, duplicate paths,
 * non-overlap and CRCs are checked before any IWA expansion. Snappy budgets
 * are shared by all components. Errors contain fixed codes and no filenames.
 *
 * This does not parse or validate IWA/protobuf or cells, and is not wired to
 * the launcher. Do not use a successful result to feed an unbounded parser.
 */
export function extractStoredIWorkIwa(input: Uint8Array, options: IWorkSnappyOptions = {}): IWorkIwaComponent[] {
  try {
    if (input.byteLength > IWORK_STORED_ZIP_LIMITS.inputBytes) return exceeded()
    if (input.byteLength < 22) return invalid()
    const bytes = new Uint8Array(input.byteLength)
    bytes.set(input)
    const view = new DataView(bytes.buffer)
    const has = (p: number, n: number) => p >= 0 && n >= 0 && p <= bytes.length - n
    const u16 = (p: number) => view.getUint16(p, true)
    const u32 = (p: number) => view.getUint32(p, true)
    if (u32(0) !== 0x04034b50) return invalid()
    let end = -1
    for (let p = bytes.length - 22, min = Math.max(0, bytes.length - 65557); p >= min; p--) {
      if (u32(p) === 0x06054b50 && p + 22 + u16(p + 20) === bytes.length) { end = p; break }
    }
    if (end < 0) return invalid()
    if (u16(end + 4) !== 0 || u16(end + 6) !== 0) return unsupported()
    const count = u16(end + 10), size = u32(end + 12), directory = u32(end + 16)
    if (count === 0xffff || size === 0xffffffff || directory === 0xffffffff) return unsupported()
    if (!count || count !== u16(end + 8) || directory + size !== end) return invalid()
    if (count > IWORK_STORED_ZIP_LIMITS.entries) return exceeded()
    const paths = new Set<string>()
    const entries: { path: string; start: number; end: number; local: number; crc: number }[] = []
    const decoder = new TextDecoder('utf-8', { fatal: true })
    let pos = directory
    let document = false
    let tables = false
    for (let i = 0; i < count; i++) {
      if (!has(pos, 46) || u32(pos) !== 0x02014b50) return invalid()
      const flags = u16(pos + 8), method = u16(pos + 10), crc = u32(pos + 16)
      const compressed = u32(pos + 20), expanded = u32(pos + 24)
      const nameLength = u16(pos + 28), extraLength = u16(pos + 30), commentLength = u16(pos + 32)
      const local = u32(pos + 42), next = pos + 46 + nameLength + extraLength + commentLength
      if (!nameLength || next > end || !has(pos, next - pos)) return invalid()
      if ((flags & ~0x800) !== 0 || method !== 0 || u16(pos + 34) !== 0) return unsupported()
      if (compressed === 0xffffffff || expanded === 0xffffffff || local === 0xffffffff) return unsupported()
      if (compressed !== expanded) return invalid()
      if (!has(local, 30) || local >= directory || u32(local) !== 0x04034b50) return invalid()
      const localName = u16(local + 26), localExtra = u16(local + 28)
      const start = local + 30 + localName + localExtra
      if (localName !== nameLength || start > directory || compressed > directory - start) return invalid()
      if (u16(local + 6) !== flags || u16(local + 8) !== method || u32(local + 14) !== crc || u32(local + 18) !== compressed || u32(local + 22) !== expanded) return invalid()
      for (let n = 0; n < nameLength; n++) if (bytes[local + 30 + n] !== bytes[pos + 46 + n]) return invalid()
      const path = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLength))
      const segments = path.split('/')
      if (path.startsWith('/') || path.includes('\\') || path.includes(':') || /[\u0000-\u001f\u007f]/.test(path) || segments.some((s, index) => s === '.' || s === '..' || (s === '' && index !== segments.length - 1))) return invalid()
      const key = path.normalize('NFC').toLowerCase()
      if (paths.has(key)) return invalid()
      paths.add(key)
      if (key.endsWith('.zip') || key.endsWith('.numbers') || key.endsWith('.iwph')) return unsupported()
      if (path === 'Index/Document.iwa') document = true
      if (path.startsWith('Index/Tables/') && path.endsWith('.iwa')) tables = true
      entries.push({ path, start, end: start + compressed, local, crc })
      pos = next
    }
    if (pos !== end) return invalid()
    if (!document || !tables) return unsupported()
    const physical = [...entries].sort((a, b) => a.local - b.local)
    let previousEnd = 0
    for (const entry of physical) {
      if (entry.local < previousEnd) return invalid()
      previousEnd = entry.end
      if (crc32(bytes.subarray(entry.start, entry.end)) !== entry.crc) return invalid()
    }
    const snappy = new IWorkSnappyDecoder(options)
    const output: IWorkIwaComponent[] = []
    for (const entry of entries) if (entry.path.startsWith('Index/') && entry.path.endsWith('.iwa')) {
      output.push({ path: entry.path, data: snappy.decode(bytes.subarray(entry.start, entry.end)) })
    }
    return output
  } catch (error) {
    if (error instanceof IWorkStoredZipError) throw error
    if (error instanceof IWorkSnappyError) throw new IWorkStoredZipError(error.code === 'limit_exceeded' ? 'limit_exceeded' : 'invalid_iwa')
    throw new IWorkStoredZipError('decode_failed')
  }
}
