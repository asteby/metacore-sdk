import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { IWORK_SNAPPY_LIMITS, IWorkSnappyDecoder, IWorkSnappyError } from './iwork-snappy'

function frame(block: number[]): Uint8Array {
  return Uint8Array.from([0, block.length & 255, (block.length >>> 8) & 255, (block.length >>> 16) & 255, ...block])
}
function combine(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let pos = 0
  for (const p of parts) { out.set(p, pos); pos += p.length }
  return out
}
const text = (data: Uint8Array) => new TextDecoder().decode(data)
const abc = frame([3, 8, 97, 98, 99])

/** Test-only ZIP extraction for the known, stored synthetic fixture. */
function syntheticIwa(): Uint8Array[] {
  const bytes = readFileSync(new URL('./__fixtures__/iwork/synthetic.numbers', import.meta.url))
  let end = bytes.length - 22
  while (end >= 0 && bytes.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Error('invalid fixture')
  const count = bytes.readUInt16LE(end + 10)
  let p = bytes.readUInt32LE(end + 16)
  const out: Uint8Array[] = []
  for (let i = 0; i < count; i++) {
    if (bytes.readUInt32LE(p) !== 0x02014b50 || bytes.readUInt16LE(p + 10) !== 0) throw new Error('invalid fixture')
    const nameLength = bytes.readUInt16LE(p + 28), extraLength = bytes.readUInt16LE(p + 30), commentLength = bytes.readUInt16LE(p + 32)
    const name = bytes.subarray(p + 46, p + 46 + nameLength).toString('utf8')
    const offset = bytes.readUInt32LE(p + 42)
    const size = bytes.readUInt32LE(p + 20)
    const start = offset + 30 + bytes.readUInt16LE(offset + 26) + bytes.readUInt16LE(offset + 28)
    if (name.endsWith('.iwa')) out.push(bytes.subarray(start, start + size))
    p += 46 + nameLength + extraLength + commentLength
  }
  return out
}

describe('bounded iWork Snappy decoder', () => {
  it('decodes all three copy forms, including overlapping copies', () => {
    for (const copy of [[13, 3], [26, 3, 0], [27, 3, 0, 0, 0]]) {
      const data = frame([10, 8, 97, 98, 99, ...copy])
      expect(text(new IWorkSnappyDecoder().decode(data))).toBe('abcabcabca')
    }
  })

  it('decodes extended literals and multiple independent blocks', () => {
    const literal = frame([61, 240, 60, ...new Array(61).fill(120)])
    const result = new IWorkSnappyDecoder().decode(combine(abc, literal, frame([0])))
    expect(text(result)).toBe('abc' + 'x'.repeat(61))
  })

  it('matches the independent decoder for every IWA in the synthetic file', () => {
    const hash = createHash('sha256')
    const decoder = new IWorkSnappyDecoder()
    const files = syntheticIwa()
    let bytes = 0
    for (const file of files) { const output = decoder.decode(file); bytes += output.length; hash.update(output) }
    expect(files).toHaveLength(54)
    expect(bytes).toBe(387078)
    expect(hash.digest('hex')).toBe('cbadc9fb54cb3831c54035fd8d647707d94bda6ef5182bbfe6585d2bca5306b9')
  })

  it('rejects oversized declarations and input before allocating expanded output', () => {
    const decoder = new IWorkSnappyDecoder()
    expect(() => decoder.decode(frame([0x80, 0x80, 0x80, 0x04]))).toThrow('limit_exceeded')
    expect(() => new IWorkSnappyDecoder({ maxInputBytes: 4 }).decode(abc)).toThrow('limit_exceeded')
    expect(() => new IWorkSnappyDecoder({ maxBlockOutputBytes: IWORK_SNAPPY_LIMITS.blockOutputBytes + 1 })).toThrow('limit_exceeded')
    expect(() => new IWorkSnappyDecoder({ maxOutputBytes: NaN })).toThrow('limit_exceeded')
  })

  it('checks actual data and does not trust a small declared output', () => {
    const bad = [
      [], [1], [0, 0, 0, 0],                 // framing and missing block header
      [0, 2, 0, 0, 0x80, 0x80],              // truncated varint
      [0, 5, 0, 0, 0xff, 0xff, 0xff, 0xff, 0x1f], // varint overflow
      [0, 3, 0, 0, 1, 4, 97],                // literal exceeds declared output
      [0, 3, 0, 0, 1, 8, 97],                // truncated literal
      [0, 3, 0, 0, 4, 1, 0],                 // zero offset
      [0, 3, 0, 0, 4, 1, 1],                 // copy before start
      [0, 3, 0, 0, 2, 0, 97],                // output shorter than declared
      [1, 1, 0, 0, 0],                       // unsupported frame type
    ]
    for (const bytes of bad) expect(() => new IWorkSnappyDecoder().decode(Uint8Array.from(bytes))).toThrow('invalid_stream')
    // A back-reference cannot use the preceding frame as history.
    expect(() => new IWorkSnappyDecoder().decode(combine(abc, frame([4, 1, 3])))).toThrow('invalid_stream')
  })

  it('enforces cumulative input, output and chunk budgets across separate files', () => {
    const byOutput = new IWorkSnappyDecoder({ maxTotalOutputBytes: 5 })
    expect(text(byOutput.decode(abc))).toBe('abc')
    expect(() => byOutput.decode(abc)).toThrow('limit_exceeded')
    expect(() => byOutput.decode(abc)).toThrow('invalid_stream') // poisoned after any failure
    const byInput = new IWorkSnappyDecoder({ maxTotalInputBytes: abc.length + 1 })
    byInput.decode(abc)
    expect(() => byInput.decode(abc)).toThrow('limit_exceeded')
    const byBlocks = new IWorkSnappyDecoder({ maxTotalBlocks: 1 })
    byBlocks.decode(abc)
    expect(() => byBlocks.decode(frame([0]))).toThrow('limit_exceeded')
  })

  it('keeps error messages fixed and contains no source data', () => {
    const decoder = new IWorkSnappyDecoder()
    try { decoder.decode(new TextEncoder().encode('private-content')) } catch (error) {
      expect(error).toBeInstanceOf(IWorkSnappyError)
      expect(String(error)).toBe('IWorkSnappyError: invalid_stream')
      expect(JSON.stringify(error)).not.toContain('private-content')
      return
    }
    throw new Error('expected rejection')
  })
})
