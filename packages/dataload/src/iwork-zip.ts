import { IWorkSnappyDecoder, IWorkSnappyError, type IWorkSnappyOptions } from './iwork-snappy'
import { inflateIWorkDeflate, IWorkInflateError, IWORK_DEFLATE_LIMITS } from './iwork-deflate'
import type { IWorkIwaComponent } from './iwork-stored-zip'

export const IWORK_ZIP_LIMITS = Object.freeze({
  inputBytes: 16 * 1024 * 1024,
  entryBytes: 16 * 1024 * 1024,
  totalExpandedBytes: 32 * 1024 * 1024,
  entries: 1024,
})
export interface IWorkZipOptions {
  maxEntryBytes?: number
  maxTotalExpandedBytes?: number
  maxEntries?: number
  snappy?: IWorkSnappyOptions
}
export type IWorkZipErrorCode = 'invalid_zip' | 'unsupported_zip' | 'limit_exceeded' | 'invalid_iwa' | 'decode_failed'
export class IWorkZipError extends Error {
  constructor(public readonly code: IWorkZipErrorCode) {
    super(code)
    this.name = 'IWorkZipError'
  }
}
const invalid = (): never => { throw new IWorkZipError('invalid_zip') }
const unsupported = (): never => { throw new IWorkZipError('unsupported_zip') }
const exceeded = (): never => { throw new IWorkZipError('limit_exceeded') }
function limit(value: number | undefined, maximum: number): number {
  if (value === undefined) return maximum
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) return exceeded()
  return value
}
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
interface Entry { path: string; start: number; end: number; local: number; crc: number; method: number; expanded: number }
interface Budget { entries: number; expanded: number; maxEntries: number; maxEntry: number; maxExpanded: number }

/** Validate the complete ZIP directory and local ranges before expansion. */
function directory(bytes: Uint8Array, budget: Budget): Entry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const has = (p: number, n: number) => p >= 0 && n >= 0 && p <= bytes.length - n
  const u16 = (p: number) => view.getUint16(p, true)
  const u32 = (p: number) => view.getUint32(p, true)
  if (!has(0, 22) || u32(0) !== 0x04034b50) return invalid()
  let end = -1
  for (let p = bytes.length - 22, min = Math.max(0, bytes.length - 65557); p >= min; p--) {
    if (u32(p) === 0x06054b50 && p + 22 + u16(p + 20) === bytes.length) { end = p; break }
  }
  if (end < 0) return invalid()
  if (u16(end + 4) !== 0 || u16(end + 6) !== 0) return unsupported()
  const count = u16(end + 10), size = u32(end + 12), offset = u32(end + 16)
  if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff) return unsupported()
  if (!count || count !== u16(end + 8) || offset + size !== end) return invalid()
  if (count > budget.maxEntries - budget.entries) return exceeded()
  budget.entries += count
  const entries: Entry[] = []
  const paths = new Set<string>()
  const utf8 = new TextDecoder('utf-8', { fatal: true })
  let pos = offset
  for (let i = 0; i < count; i++) {
    if (!has(pos, 46) || u32(pos) !== 0x02014b50) return invalid()
    const flags = u16(pos + 8), method = u16(pos + 10), crc = u32(pos + 16)
    const compressed = u32(pos + 20), expanded = u32(pos + 24)
    const nameLength = u16(pos + 28), extraLength = u16(pos + 30), commentLength = u16(pos + 32)
    const local = u32(pos + 42), next = pos + 46 + nameLength + extraLength + commentLength
    if (!nameLength || next > end || !has(pos, next - pos)) return invalid()
    // DEFLATE permits compression-hint bits 1 and 2; data descriptors,
    // encryption and other unsupported general-purpose flags remain rejected.
    const allowedFlags = method === 8 ? 0x806 : 0x800
    if ((flags & ~allowedFlags) !== 0 || (method !== 0 && method !== 8) || u16(pos + 34) !== 0) return unsupported()
    if (compressed === 0xffffffff || expanded === 0xffffffff || local === 0xffffffff) return unsupported()
    if (expanded > budget.maxEntry || compressed > IWORK_DEFLATE_LIMITS.inputBytes) return exceeded()
    if (method === 0 && compressed !== expanded) return invalid()
    if (!has(local, 30) || local >= offset || u32(local) !== 0x04034b50) return invalid()
    const localName = u16(local + 26), localExtra = u16(local + 28)
    const start = local + 30 + localName + localExtra
    if (localName !== nameLength || start > offset || compressed > offset - start) return invalid()
    if (u16(local + 6) !== flags || u16(local + 8) !== method || u32(local + 14) !== crc || u32(local + 18) !== compressed || u32(local + 22) !== expanded) return invalid()
    for (let n = 0; n < nameLength; n++) if (bytes[local + 30 + n] !== bytes[pos + 46 + n]) return invalid()
    const path = utf8.decode(bytes.subarray(pos + 46, pos + 46 + nameLength))
    const segments = path.split('/')
    if (path.startsWith('/') || path.includes('\\') || path.includes(':') || /[\u0000-\u001f\u007f]/.test(path) || segments.some((s, i) => s === '.' || s === '..' || (s === '' && i !== segments.length - 1))) return invalid()
    const key = path.normalize('NFC').toLowerCase()
    if (paths.has(key)) return invalid()
    paths.add(key)
    if (key.endsWith('.iwph')) return unsupported()
    entries.push({ path, start, end: start + compressed, local, crc, method, expanded })
    pos = next
  }
  if (pos !== end) return invalid()
  const physical = [...entries].sort((a, b) => a.local - b.local)
  let previousEnd = 0
  for (const entry of physical) {
    if (entry.local < previousEnd) return invalid()
    previousEnd = entry.end
  }
  return entries
}

function readEntry(bytes: Uint8Array, entry: Entry, budget: Budget): Uint8Array {
  if (entry.expanded > budget.maxExpanded - budget.expanded) return exceeded()
  const raw = bytes.subarray(entry.start, entry.end)
  // A forged small ZIP size is also an actual output cap. It is verified again
  // after inflation; it is never an allocation request or a trusted budget.
  const decoded = entry.method === 0 ? raw : inflateIWorkDeflate(raw, Math.min(entry.expanded, budget.maxExpanded - budget.expanded))
  if (decoded.length !== entry.expanded || crc32(decoded) !== entry.crc) return invalid()
  budget.expanded += decoded.length
  return decoded
}

interface EncodedIwa { path: string; bytes: Uint8Array }

/** A single optional .numbers wrapper folder, with no unrelated siblings. */
function logicalEntries(entries: Entry[]): Entry[] {
  const roots = new Set<string>()
  for (const entry of entries) {
    const slash = entry.path.indexOf('/')
    if (slash >= 0 && entry.path.slice(0, slash).toLowerCase().endsWith('.numbers')) roots.add(entry.path.slice(0, slash + 1))
  }
  if (!roots.size) return entries
  if (roots.size !== 1) return unsupported()
  const prefix = [...roots][0]!
  if (entries.some((entry) => !entry.path.startsWith(prefix))) return unsupported()
  return entries.map((entry) => ({ ...entry, path: entry.path.slice(prefix.length) }))
}

/** One embedded .numbers ZIP and, within it, at most one Index.zip. */
function packageIwa(bytes: Uint8Array, budget: Budget, allowEmbedded: boolean): EncodedIwa[] {
  const outer = logicalEntries(directory(bytes, budget))
  const embedded = outer.filter((entry) => entry.path.toLowerCase().endsWith('.numbers'))
  const nested = outer.filter((entry) => entry.path.toLowerCase() === 'index.zip')
  const flat = outer.filter((entry) => entry.path.startsWith('Index/') && entry.path.endsWith('.iwa'))
  if (embedded.length > 1 || (embedded.length && (!allowEmbedded || nested.length || flat.length))) return unsupported()
  if (nested.length > 1 || (nested.length && flat.length)) return unsupported()
  let child: Uint8Array | undefined
  let embeddedChild: Uint8Array | undefined
  let components: EncodedIwa[] = []
  for (const entry of outer) {
    const key = entry.path.toLowerCase()
    if (key.endsWith('.zip') && key !== 'index.zip') return unsupported()
    if (key.endsWith('.iwa') && (!entry.path.startsWith('Index/') || !entry.path.endsWith('.iwa'))) return unsupported()
    const data = readEntry(bytes, entry, budget)
    if (key === 'index.zip') child = data
    else if (embedded.includes(entry)) embeddedChild = data
    else if (entry.path.startsWith('Index/') && entry.path.endsWith('.iwa')) components.push({ path: entry.path, bytes: data })
  }
  if (embeddedChild) return packageIwa(embeddedChild, budget, false)
  if (child) {
    components = []
    const childEntries = directory(child, budget)
    const canonical = new Set<string>()
    for (const entry of childEntries) {
      const key = entry.path.toLowerCase()
      if (key.endsWith('.zip') || key.endsWith('.numbers')) return unsupported()
      if (key.endsWith('.iwa') && !entry.path.endsWith('.iwa')) return unsupported()
      const data = readEntry(child, entry, budget)
      if (!entry.path.endsWith('.iwa')) continue
      const path = entry.path.startsWith('Index/') ? entry.path : `Index/${entry.path}`
      const normalized = path.normalize('NFC').toLowerCase()
      if (canonical.has(normalized)) return invalid()
      canonical.add(normalized)
      components.push({ path, bytes: data })
    }
  }
  if (!components.some((entry) => entry.path === 'Index/Document.iwa') || !components.some((entry) => entry.path.startsWith('Index/Tables/') && entry.path.endsWith('.iwa'))) return unsupported()
  return components
}

/**
 * Extract IWA streams from a flat Numbers ZIP, one containing Index.zip, a
 * single .numbers wrapper folder, or one embedded .numbers ZIP. STORE and
 * DEFLATE use shared limits across every ZIP level and separate shared Snappy
 * budgets. Multiple documents, extra nested archives, ZIP64, encryption and
 * data descriptors are unsupported. Results are untrusted IWA bytes, not a
 * cell parser or permission to import.
 */
export function extractBoundedIWorkIwa(input: Uint8Array, options: IWorkZipOptions = {}): IWorkIwaComponent[] {
  try {
    if (input.byteLength > IWORK_ZIP_LIMITS.inputBytes) return exceeded()
    const bytes = new Uint8Array(input.byteLength)
    bytes.set(input)
    const budget: Budget = {
      entries: 0, expanded: 0,
      maxEntries: limit(options.maxEntries, IWORK_ZIP_LIMITS.entries),
      maxEntry: limit(options.maxEntryBytes, IWORK_ZIP_LIMITS.entryBytes),
      maxExpanded: limit(options.maxTotalExpandedBytes, IWORK_ZIP_LIMITS.totalExpandedBytes),
    }
    const components = packageIwa(bytes, budget, true)
    const snappy = new IWorkSnappyDecoder(options.snappy)
    return components.map((entry) => ({ path: entry.path, data: snappy.decode(entry.bytes) }))
  } catch (error) {
    if (error instanceof IWorkZipError) throw error
    if (error instanceof IWorkSnappyError) throw new IWorkZipError(error.code === 'limit_exceeded' ? 'limit_exceeded' : 'invalid_iwa')
    if (error instanceof IWorkInflateError) throw new IWorkZipError(error.code === 'limit_exceeded' ? 'limit_exceeded' : 'invalid_zip')
    throw new IWorkZipError('decode_failed')
  }
}
