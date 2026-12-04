import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { extractStoredIWorkIwa, IWORK_STORED_ZIP_LIMITS, IWorkStoredZipError } from './iwork-stored-zip'

function crc(data: Uint8Array): number {
  let c = 0xffffffff
  for (const b of data) {
    c ^= b
    for (let n = 0; n < 8; n++) c = (c & 1) ? (c >>> 1) ^ 0xedb88320 : c >>> 1
  }
  return (c ^ 0xffffffff) >>> 0
}
interface Entry { name: string; data: Buffer; method?: number; flags?: number }
function zip(entries: Entry[]): Buffer {
  const locals: Buffer[] = [], central: Buffer[] = []
  let offset = 0
  for (const entry of entries) {
    const name = Buffer.from(entry.name), data = entry.data, sum = crc(data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4)
    local.writeUInt16LE(entry.flags ?? 0, 6); local.writeUInt16LE(entry.method ?? 0, 8)
    local.writeUInt32LE(sum, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26)
    const directory = Buffer.alloc(46)
    directory.writeUInt32LE(0x02014b50, 0); directory.writeUInt16LE(20, 4); directory.writeUInt16LE(20, 6)
    directory.writeUInt16LE(entry.flags ?? 0, 8); directory.writeUInt16LE(entry.method ?? 0, 10)
    directory.writeUInt32LE(sum, 16); directory.writeUInt32LE(data.length, 20); directory.writeUInt32LE(data.length, 24); directory.writeUInt16LE(name.length, 28); directory.writeUInt32LE(offset, 42)
    locals.push(local, name, data); central.push(directory, name)
    offset += local.length + name.length + data.length
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}
const iwa = Buffer.from([0, 5, 0, 0, 3, 8, 97, 98, 99])
const entries = (): Entry[] => [
  { name: 'Index/Document.iwa', data: iwa },
  { name: 'Index/Tables/Tile.iwa', data: iwa },
]
const synthetic = () => readFileSync(new URL('./__fixtures__/iwork/synthetic.numbers', import.meta.url))
const centralStart = (b: Buffer) => b.readUInt32LE(b.length - 6)
const secondCentral = (b: Buffer) => { const p = centralStart(b); return p + 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32) }

describe('restricted iWork STORE ZIP extraction', () => {
  it('extracts all synthetic IWA streams with the same reference digest', () => {
    const parts = extractStoredIWorkIwa(synthetic())
    const hash = createHash('sha256')
    let length = 0
    for (const part of parts) { hash.update(part.data); length += part.data.length }
    expect(parts).toHaveLength(54)
    expect(length).toBe(387078)
    expect(hash.digest('hex')).toBe('cbadc9fb54cb3831c54035fd8d647707d94bda6ef5182bbfe6585d2bca5306b9')
  })

  it('reads stored components and validates CRC before decoding', () => {
    const bytes = zip(entries())
    const out = extractStoredIWorkIwa(bytes)
    expect(out).toHaveLength(2)
    expect(out.every((x) => Buffer.from(x.data).equals(Buffer.from('abc')))).toBe(true)
    const altered = Buffer.from(bytes)
    altered[30 + Buffer.byteLength('Index/Document.iwa') + 4] ^= 1
    expect(() => extractStoredIWorkIwa(altered)).toThrow('invalid_zip')
  })

  it('rejects compression, encryption, descriptors, nested archives and missing signatures', () => {
    for (const item of [
      [...entries(), { name: 'attachment', data: Buffer.alloc(0), method: 8 }],
      [...entries(), { name: 'attachment', data: Buffer.alloc(0), flags: 1 }],
      [...entries(), { name: 'attachment', data: Buffer.alloc(0), flags: 8 }],
      [...entries(), { name: 'Index.zip', data: Buffer.alloc(0) }],
      [{ name: 'Other/Document.iwa', data: iwa }],
    ]) expect(() => extractStoredIWorkIwa(zip(item))).toThrow('unsupported_zip')
  })

  it('rejects traversal, absolute paths, duplicate and case-colliding names', () => {
    for (const item of [
      [...entries(), { name: '../private', data: Buffer.alloc(0) }],
      [...entries(), { name: '/private', data: Buffer.alloc(0) }],
      [...entries(), { name: 'C:/private', data: Buffer.alloc(0) }],
      [...entries(), { name: 'Index/Document.iwa', data: iwa }],
      [...entries(), { name: 'index/document.iwa', data: iwa }],
    ]) expect(() => extractStoredIWorkIwa(zip(item))).toThrow('invalid_zip')
  })

  it('rejects local/central disagreement, truncation and ZIP64 markers', () => {
    const source = zip(entries())
    const mismatch = Buffer.from(source); mismatch.writeUInt32LE(1, centralStart(mismatch) + 24)
    expect(() => extractStoredIWorkIwa(mismatch)).toThrow('invalid_zip')
    expect(() => extractStoredIWorkIwa(source.subarray(0, source.length - 5))).toThrow('invalid_zip')
    const zip64 = Buffer.from(source); zip64.writeUInt16LE(0xffff, zip64.length - 12)
    expect(() => extractStoredIWorkIwa(zip64)).toThrow('unsupported_zip')
  })

  it('rejects overlapping local records even when each header matches', () => {
    const embeddedArchive = zip([{ name: 'x', data: Buffer.from([1, 2, 3]) }])
    const embeddedLocal = embeddedArchive.subarray(0, centralStart(embeddedArchive))
    const bytes = zip([{ name: 'outer.bin', data: embeddedLocal }, { name: 'x', data: Buffer.from([1, 2, 3]) }, ...entries()])
    bytes.writeUInt32LE(30 + Buffer.byteLength('outer.bin'), secondCentral(bytes) + 42)
    expect(() => extractStoredIWorkIwa(bytes)).toThrow('invalid_zip')
  })

  it('returns only sanitized errors for deterministic malformed archives', () => {
    const source = zip(entries())
    let seed = 0x12345678
    for (let i = 0; i < 256; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const mutated = Buffer.from(source)
      mutated[seed % mutated.length] ^= 1 << (seed >>> 29)
      try { extractStoredIWorkIwa(mutated) } catch (error) {
        expect(error).toBeInstanceOf(IWorkStoredZipError)
        expect(String(error)).not.toContain('Document')
      }
    }
  })

  it('applies ZIP and Snappy budgets without exposing names', () => {
    expect(() => extractStoredIWorkIwa(new Uint8Array(IWORK_STORED_ZIP_LIMITS.inputBytes + 1))).toThrow('limit_exceeded')
    expect(() => extractStoredIWorkIwa(zip(entries()), { maxTotalOutputBytes: 5 })).toThrow('limit_exceeded')
    const corruptIwa = zip([{ name: 'Index/Document.iwa', data: Buffer.from([0, 1, 0, 0, 0x80]) }, entries()[1]!])
    expect(() => extractStoredIWorkIwa(corruptIwa)).toThrow('invalid_iwa')
    const tooMany = zip(entries())
    tooMany.writeUInt16LE(IWORK_STORED_ZIP_LIMITS.entries + 1, tooMany.length - 14)
    tooMany.writeUInt16LE(IWORK_STORED_ZIP_LIMITS.entries + 1, tooMany.length - 12)
    expect(() => extractStoredIWorkIwa(tooMany)).toThrow('limit_exceeded')
    const malicious = Buffer.from([0, 4, 0, 0, 0x80, 0x80, 0x80, 0x04])
    const bytes = zip([{ name: 'Index/Document.iwa', data: malicious }, entries()[1]!])
    try { extractStoredIWorkIwa(bytes) } catch (error) {
      expect(String(error)).toBe('IWorkStoredZipError: limit_exceeded')
      expect(JSON.stringify(error)).not.toContain('Document')
      return
    }
    throw new Error('expected rejection')
  })
})
