import { readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { extractStoredIWorkIwa } from './iwork-stored-zip'
import { extractBoundedIWorkIwa, IWorkZipError } from './iwork-zip'

function crc(data: Uint8Array): number {
  let c = 0xffffffff
  for (const b of data) { c ^= b; for (let n = 0; n < 8; n++) c = (c & 1) ? (c >>> 1) ^ 0xedb88320 : c >>> 1 }
  return (c ^ 0xffffffff) >>> 0
}
interface Entry { name: string; data: Buffer; deflate?: boolean; declared?: number; flags?: number }
function zip(entries: Entry[]): Buffer {
  const locals: Buffer[] = [], central: Buffer[] = []
  let offset = 0
  for (const e of entries) {
    const name = Buffer.from(e.name), payload = e.deflate ? deflateRawSync(e.data) : e.data
    const size = e.declared ?? e.data.length, method = e.deflate ? 8 : 0, sum = crc(e.data)
    const local = Buffer.alloc(30), dir = Buffer.alloc(46)
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(e.flags ?? 0, 6); local.writeUInt16LE(method, 8)
    local.writeUInt32LE(sum, 14); local.writeUInt32LE(payload.length, 18); local.writeUInt32LE(size, 22); local.writeUInt16LE(name.length, 26)
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(e.flags ?? 0, 8); dir.writeUInt16LE(method, 10)
    dir.writeUInt32LE(sum, 16); dir.writeUInt32LE(payload.length, 20); dir.writeUInt32LE(size, 24); dir.writeUInt16LE(name.length, 28); dir.writeUInt32LE(offset, 42)
    locals.push(local, name, payload); central.push(dir, name); offset += 30 + name.length + payload.length
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}
const iwa = Buffer.from([0, 5, 0, 0, 3, 8, 97, 98, 99])
const flat = (deflate = false): Entry[] => [{ name: 'Index/Document.iwa', data: iwa, deflate }, { name: 'Index/Tables/Tile.iwa', data: iwa, deflate }]
const inner = (deflate = true) => zip([{ name: 'Document.iwa', data: iwa, deflate }, { name: 'Tables/Tile.iwa', data: iwa, deflate }])
const directoryStart = (bytes: Buffer) => bytes.readUInt32LE(bytes.length - 6)
const secondEntry = (bytes: Buffer) => {
  const p = directoryStart(bytes)
  return p + 46 + bytes.readUInt16LE(p + 28) + bytes.readUInt16LE(p + 30) + bytes.readUInt16LE(p + 32)
}

describe('bounded iWork ZIP with DEFLATE and Index.zip', () => {
  it('matches the existing stored extractor on the synthetic fixture', () => {
    const bytes = readFileSync(new URL('./__fixtures__/iwork/synthetic.numbers', import.meta.url))
    const a = extractStoredIWorkIwa(bytes), b = extractBoundedIWorkIwa(bytes)
    expect(b).toHaveLength(54)
    expect(b).toEqual(a)
  })

  it('extracts flat DEFLATE and one nested Index.zip with a shared budget', () => {
    const flatResult = extractBoundedIWorkIwa(zip(flat(true)))
    const withHints = flat(true).map((entry) => ({ ...entry, flags: 6 }))
    expect(extractBoundedIWorkIwa(zip(withHints))).toEqual(flatResult)
    const nested = zip([{ name: 'Index.zip', data: inner(), deflate: true }])
    const nestedResult = extractBoundedIWorkIwa(nested)
    expect(flatResult).toEqual(nestedResult)
    expect(flatResult).toHaveLength(2)
    expect(flatResult.every((x) => Buffer.from(x.data).equals(Buffer.from('abc')))).toBe(true)
    expect(() => extractBoundedIWorkIwa(nested, { maxEntries: 2 })).toThrow('limit_exceeded')
    expect(() => extractBoundedIWorkIwa(nested, { maxTotalExpandedBytes: inner().length + 17 })).toThrow('limit_exceeded')
    expect(() => extractBoundedIWorkIwa(nested, { snappy: { maxTotalOutputBytes: 5 } })).toThrow('limit_exceeded')
  })

  it('handles a single wrapper directory or an embedded Numbers ZIP', () => {
    const expected = extractBoundedIWorkIwa(zip(flat(true)))
    const wrapped = zip(flat(true).map((entry) => ({ ...entry, name: `Example.numbers/${entry.name}` })))
    expect(extractBoundedIWorkIwa(wrapped)).toEqual(expected)
    const embedded = zip([{ name: 'Example.numbers', data: zip([{ name: 'Index.zip', data: inner(true), deflate: true }]), deflate: true }])
    expect(extractBoundedIWorkIwa(embedded)).toEqual(expected)
    expect(() => extractBoundedIWorkIwa(embedded, { maxEntries: 3 })).toThrow('limit_exceeded')
    expect(() => extractBoundedIWorkIwa(zip([{ name: 'one.numbers', data: zip(flat()) }, { name: 'two.numbers', data: zip(flat()) }]))).toThrow('unsupported_zip')
  })

  it('rejects a DEFLATE bomb when its declared size is forged small', () => {
    const bomb = { name: 'metadata.bin', data: Buffer.alloc(1024 * 1024), deflate: true, declared: 1 }
    const file = zip([...flat(), bomb])
    expect(file.length).toBeLessThan(4096)
    expect(() => extractBoundedIWorkIwa(file)).toThrow('limit_exceeded')
  })

  it('counts both the nested ZIP and its expanded entries', () => {
    const innerBomb = zip([{ name: 'Document.iwa', data: iwa }, { name: 'Tables/Tile.iwa', data: iwa }, { name: 'pad', data: Buffer.alloc(512 * 1024), deflate: true }])
    const file = zip([{ name: 'Index.zip', data: innerBomb, deflate: true }])
    expect(() => extractBoundedIWorkIwa(file, { maxTotalExpandedBytes: 4096 })).toThrow('limit_exceeded')
  })

  it('fails closed on ambiguous or unsupported nesting and canonical duplicates', () => {
    const a = zip([{ name: 'Index.zip', data: inner() }, ...flat()])
    expect(() => extractBoundedIWorkIwa(a)).toThrow('unsupported_zip')
    const b = zip([{ name: 'Index.zip', data: zip([{ name: 'Other.zip', data: inner() }, { name: 'Document.iwa', data: iwa }]) }])
    expect(() => extractBoundedIWorkIwa(b)).toThrow('unsupported_zip')
    const c = zip([{ name: 'Index.zip', data: zip([{ name: 'Document.iwa', data: iwa }, { name: 'Index/Document.iwa', data: iwa }, { name: 'Tables/Tile.iwa', data: iwa }]) }])
    expect(() => extractBoundedIWorkIwa(c)).toThrow('invalid_zip')
  })

  it('rejects corruption and never reports file contents in errors', () => {
    const bytes = zip(flat(true))
    bytes[30 + Buffer.byteLength('Index/Document.iwa')] ^= 1
    try { extractBoundedIWorkIwa(bytes) } catch (error) {
      expect(error).toBeInstanceOf(IWorkZipError)
      expect(String(error)).not.toContain('Document')
      expect(JSON.stringify(error)).not.toContain('Document')
      return
    }
    throw new Error('expected rejection')
  })

  it('rejects traversal, duplicate names, unsupported flags and ZIP64', () => {
    for (const path of ['../private', '/private', 'C:/private', 'index/document.iwa']) {
      expect(() => extractBoundedIWorkIwa(zip([...flat(), { name: path, data: Buffer.alloc(0) }]))).toThrow('invalid_zip')
    }
    const flagged = zip(flat())
    flagged.writeUInt16LE(1, directoryStart(flagged) + 8)
    expect(() => extractBoundedIWorkIwa(flagged)).toThrow('unsupported_zip')
    const zip64 = zip(flat())
    zip64.writeUInt16LE(0xffff, zip64.length - 12)
    expect(() => extractBoundedIWorkIwa(zip64)).toThrow('unsupported_zip')
  })

  it('rejects overlapping local records before decompressing', () => {
    const embedded = zip([{ name: 'x', data: Buffer.from([1, 2, 3]) }])
    const local = embedded.subarray(0, directoryStart(embedded))
    const bytes = zip([{ name: 'outer.bin', data: local }, { name: 'x', data: Buffer.from([1, 2, 3]) }, ...flat()])
    bytes.writeUInt32LE(30 + Buffer.byteLength('outer.bin'), secondEntry(bytes) + 42)
    expect(() => extractBoundedIWorkIwa(bytes)).toThrow('invalid_zip')
  })
})
