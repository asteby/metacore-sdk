import { deflateRawSync, inflateRawSync, constants } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { inflateIWorkDeflate, IWORK_DEFLATE_LIMITS, IWorkInflateError } from './iwork-deflate'

function data(length: number, kind: number): Buffer {
  let seed = 1234567
  return Buffer.from(Array.from({ length }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return kind === 0 ? 0 : kind === 1 ? i % 17 : seed >>> 24
  }))
}

describe('bounded raw DEFLATE', () => {
  it('matches Node zlib for stored, fixed and dynamic streams', () => {
    for (const length of [0, 1, 61, 255, 4096, 65537]) {
      for (const kind of [0, 1, 2]) {
        const input = data(length, kind)
        for (const opts of [{ level: 0 }, { level: 6, strategy: constants.Z_FIXED }, { level: 9 }, { level: 6, strategy: constants.Z_HUFFMAN_ONLY }]) {
          const compressed = deflateRawSync(input, opts)
          expect(Buffer.from(inflateIWorkDeflate(compressed, input.length))).toEqual(input)
        }
      }
    }
  })

  it('stops actual expansion at the configured limit, independent of metadata', () => {
    const compressed = deflateRawSync(Buffer.alloc(1024 * 1024))
    expect(compressed.length).toBeLessThan(4096)
    expect(() => inflateIWorkDeflate(compressed, 1024)).toThrow('limit_exceeded')
    expect(() => inflateIWorkDeflate(compressed, IWORK_DEFLATE_LIMITS.outputBytes + 1)).toThrow('limit_exceeded')
    expect(() => inflateIWorkDeflate(new Uint8Array(IWORK_DEFLATE_LIMITS.inputBytes + 1), 1)).toThrow('limit_exceeded')
    expect(() => inflateIWorkDeflate(compressed, NaN)).toThrow('limit_exceeded')
  })

  it('rejects malformed, truncated and trailing compressed data without leaking content', () => {
    const compressed = deflateRawSync(Buffer.from('private-content'))
    for (const broken of [Buffer.alloc(0), compressed.subarray(0, -1), Buffer.from([7]), Buffer.concat([compressed, Buffer.from([0])])]) {
      try { inflateIWorkDeflate(broken, 100) } catch (error) {
        expect(error).toBeInstanceOf(IWorkInflateError)
        expect(String(error)).toBe('IWorkInflateError: invalid_stream')
        expect(JSON.stringify(error)).not.toContain('private-content')
        continue
      }
      throw new Error('expected rejection')
    }
  })

  it('returns only fixed errors for malformed streams', () => {
    const compressed = deflateRawSync(data(400, 1))
    let seed = 0x729a95f1
    for (let i = 0; i < 200; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const changed = Buffer.from(compressed)
      changed[seed % changed.length] ^= 1 << (seed >>> 29)
      try { inflateIWorkDeflate(changed, 800) } catch (error) { expect(error).toBeInstanceOf(IWorkInflateError) }
    }
  })

  it('agrees with zlib when deterministic mutations happen to remain valid', () => {
    const compressed = deflateRawSync(data(400, 1))
    let seed = 0x9bce5317
    for (let i = 0; i < 300; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const changed = Buffer.from(compressed)
      changed[seed % changed.length] ^= 1 << (seed >>> 29)
      let actual: Uint8Array
      try { actual = inflateIWorkDeflate(changed, 800) } catch { continue }
      // An accepted stream must decode identically to an independent decoder.
      expect(Buffer.from(actual)).toEqual(inflateRawSync(changed, { maxOutputLength: 800 }))
    }
  })
})
