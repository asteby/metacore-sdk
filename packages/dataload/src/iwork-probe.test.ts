import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { IWORK_MAX_FILE_BYTES, IWorkProbeError, probeIWorkBytes, probeIWorkFile } from './iwork-probe'

const fixture = () => new Uint8Array(readFileSync(new URL('./__fixtures__/iwork/synthetic.numbers', import.meta.url)))
const directoryOffset = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let p = bytes.length - 22; p >= 0; p--) {
    if (view.getUint32(p, true) === 0x06054b50 && p + 22 + view.getUint16(p + 20, true) === bytes.length) return view.getUint32(p + 16, true)
  }
  throw new Error('bad test fixture')
}

describe('iWork ZIP probe (no decompression)', () => {
  it('recognizes the synthetic Numbers container by its structure, not its name', async () => {
    const bytes = fixture()
    expect(probeIWorkBytes(bytes)).toMatchObject({ kind: 'numbers-candidate', entries: 60 })
    const file = new Blob([bytes])
    expect(await probeIWorkFile(file)).toEqual(probeIWorkBytes(bytes))
  })

  it('rejects oversized files before reading them', async () => {
    const arrayBuffer = vi.fn()
    await expect(probeIWorkFile({ size: IWORK_MAX_FILE_BYTES + 1, arrayBuffer })).rejects.toMatchObject({ code: 'too_large' })
    expect(arrayBuffer).not.toHaveBeenCalled()
  })

  it('does not leak a file-read exception', async () => {
    const file = { size: 1, arrayBuffer: async (): Promise<ArrayBuffer> => { throw new Error('private-content') } }
    const err = await probeIWorkFile(file).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(IWorkProbeError)
    expect(String(err)).toBe('IWorkProbeError: read_failed')
    expect(JSON.stringify(err)).not.toContain('private-content')
  })

  it('rejects non-ZIP and truncated containers without echoing content', () => {
    expect(() => probeIWorkBytes(new TextEncoder().encode('private-content'))).toThrow('invalid_zip')
    expect(() => probeIWorkBytes(fixture().slice(0, 100))).toThrow('invalid_zip')
  })

  it('rejects encrypted entries and excessive declared expansion', () => {
    const encrypted = fixture()
    const e = new DataView(encrypted.buffer)
    e.setUint16(directoryOffset(encrypted) + 8, 1, true)
    expect(() => probeIWorkBytes(encrypted)).toThrow('unsupported_container')
    const oversized = fixture()
    const v = new DataView(oversized.buffer)
    v.setUint32(directoryOffset(oversized) + 24, 129 * 1024 * 1024, true)
    expect(() => probeIWorkBytes(oversized)).toThrow('limits_exceeded')
  })

  it('rejects ZIPs lacking the required Numbers entries', () => {
    const bytes = fixture()
    const needle = new TextEncoder().encode('Index/Document.iwa')
    for (let i = 0; i <= bytes.length - needle.length; i++) {
      if (needle.every((byte, j) => bytes[i + j] === byte)) bytes[i] = 'X'.charCodeAt(0)
    }
    expect(() => probeIWorkBytes(bytes)).toThrow('unsupported_container')
  })
})
