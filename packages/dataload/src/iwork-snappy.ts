/** Bounded decoder for Apple's Snappy-framed IWA streams. It does not parse ZIP or Numbers. */
export const IWORK_SNAPPY_LIMITS = Object.freeze({
  inputBytes: 16 * 1024 * 1024,
  totalInputBytes: 32 * 1024 * 1024,
  outputBytes: 16 * 1024 * 1024,
  totalOutputBytes: 64 * 1024 * 1024,
  blockOutputBytes: 64 * 1024,
  totalBlocks: 8192,
})

export type IWorkSnappyErrorCode = 'invalid_stream' | 'limit_exceeded' | 'decode_failed'

/** Only fixed codes are exposed; never include archive names, contents, or a cause. */
export class IWorkSnappyError extends Error {
  constructor(public readonly code: IWorkSnappyErrorCode) {
    super(code)
    this.name = 'IWorkSnappyError'
  }
}

/** Limits may be lowered for a host, but cannot exceed the hard ceilings. */
export interface IWorkSnappyOptions {
  maxInputBytes?: number
  maxTotalInputBytes?: number
  maxOutputBytes?: number
  maxTotalOutputBytes?: number
  maxBlockOutputBytes?: number
  maxTotalBlocks?: number
}

interface Frame {
  start: number
  end: number
  outputLength: number
}

const invalid = (): never => { throw new IWorkSnappyError('invalid_stream') }
const exceeded = (): never => { throw new IWorkSnappyError('limit_exceeded') }

function limit(value: number | undefined, max: number): number {
  if (value === undefined) return max
  if (!Number.isSafeInteger(value) || value < 1 || value > max) return exceeded()
  return value
}

/**
 * Validate a complete Snappy block, optionally materializing it. Copy offsets
 * are relative to this block, so frame boundaries cannot share history.
 */
function block(data: Uint8Array, frame: Frame, output?: Uint8Array, base = 0): void {
  let pos = frame.start
  let produced = 0
  while (pos < frame.end) {
    const tag = data[pos++]!
    const kind = tag & 3
    let length: number
    if (kind === 0) {
      const encoded = tag >>> 2
      if (encoded < 60) {
        length = encoded + 1
      } else {
        const count = encoded - 59
        if (pos + count > frame.end) return invalid()
        let n = 0
        for (let i = 0; i < count; i++) n += data[pos + i]! * 2 ** (8 * i)
        pos += count
        length = n + 1
      }
      if (length > frame.end - pos || length > frame.outputLength - produced) return invalid()
      if (output) output.set(data.subarray(pos, pos + length), base + produced)
      pos += length
      produced += length
      continue
    }
    let offset: number
    if (kind === 1) {
      length = 4 + ((tag >>> 2) & 7)
      if (pos >= frame.end) return invalid()
      offset = ((tag & 0xe0) << 3) + data[pos++]!
    } else {
      length = 1 + (tag >>> 2)
      const width = kind === 2 ? 2 : 4
      if (pos + width > frame.end) return invalid()
      offset = 0
      for (let i = 0; i < width; i++) offset += data[pos + i]! * 2 ** (8 * i)
      pos += width
    }
    if (offset === 0 || offset > produced || length > frame.outputLength - produced) return invalid()
    if (output) {
      // A Snappy copy may overlap its own output.
      for (let i = 0; i < length; i++) output[base + produced + i] = output[base + produced + i - offset]!
    }
    produced += length
  }
  if (produced !== frame.outputLength) return invalid()
}

/**
 * One instance represents one archive: share it across all its IWA entries so
 * the cumulative output and block ceilings apply to the entire archive.
 * Neither this decoder nor its successful result validates the ZIP container,
 * IWA protobuf records, cells, parser behavior, or browser resource isolation.
 */
export class IWorkSnappyDecoder {
  private readonly maxInputBytes: number
  private readonly maxTotalInputBytes: number
  private readonly maxOutputBytes: number
  private readonly maxTotalOutputBytes: number
  private readonly maxBlockOutputBytes: number
  private readonly maxTotalBlocks: number
  private usedBytes = 0
  private usedInputBytes = 0
  private usedBlocks = 0
  private failed = false

  constructor(options: IWorkSnappyOptions = {}) {
    this.maxInputBytes = limit(options.maxInputBytes, IWORK_SNAPPY_LIMITS.inputBytes)
    this.maxTotalInputBytes = limit(options.maxTotalInputBytes, IWORK_SNAPPY_LIMITS.totalInputBytes)
    this.maxOutputBytes = limit(options.maxOutputBytes, IWORK_SNAPPY_LIMITS.outputBytes)
    this.maxTotalOutputBytes = limit(options.maxTotalOutputBytes, IWORK_SNAPPY_LIMITS.totalOutputBytes)
    this.maxBlockOutputBytes = limit(options.maxBlockOutputBytes, IWORK_SNAPPY_LIMITS.blockOutputBytes)
    this.maxTotalBlocks = limit(options.maxTotalBlocks, IWORK_SNAPPY_LIMITS.totalBlocks)
  }

  decode(input: Uint8Array): Uint8Array {
    try {
      if (this.failed) return invalid()
      if (input.byteLength > this.maxInputBytes) return exceeded()
      if (input.byteLength > this.maxTotalInputBytes - this.usedInputBytes) return exceeded()
      if (input.byteLength === 0) return invalid()
      // Snapshot before validation: a shared/mutable caller buffer must not
      // change between the validation and decoding passes.
      const data = new Uint8Array(input.byteLength)
      data.set(input)
      const frames: Frame[] = []
      let pos = 0
      let total = 0
      while (pos < data.length) {
        if (data.length - pos < 4 || data[pos] !== 0) return invalid()
        const length = data[pos + 1]! + data[pos + 2]! * 256 + data[pos + 3]! * 65536
        pos += 4
        if (length > data.length - pos || length === 0) return invalid()
        const end = pos + length
        let declared = 0
        let shift = 0
        let complete = false
        for (let i = 0; i < 5 && pos < end; i++) {
          const b = data[pos++]!
          declared += (b & 0x7f) * 2 ** shift
          if (declared > 0xffffffff) return invalid()
          if ((b & 0x80) === 0) { complete = true; break }
          shift += 7
        }
        if (!complete) return invalid()
        if (declared > this.maxBlockOutputBytes) return exceeded()
        total += declared
        if (total > this.maxOutputBytes || total > this.maxTotalOutputBytes - this.usedBytes) return exceeded()
        if (frames.length >= this.maxTotalBlocks - this.usedBlocks) return exceeded()
        const frame = { start: pos, end, outputLength: declared }
        block(data, frame)
        frames.push(frame)
        pos = end
      }
      const output = new Uint8Array(total)
      let base = 0
      for (const frame of frames) {
        block(data, frame, output, base)
        base += frame.outputLength
      }
      this.usedBytes += total
      this.usedInputBytes += data.byteLength
      this.usedBlocks += frames.length
      return output
    } catch (error) {
      // A failed archive is not safe to keep processing with this budget.
      this.failed = true
      if (error instanceof IWorkSnappyError) throw error
      throw new IWorkSnappyError('decode_failed')
    }
  }
}
