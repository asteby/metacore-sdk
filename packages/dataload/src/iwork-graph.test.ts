import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { extractBoundedIWorkIwa } from './iwork-zip'
import { IWorkGraphError, IWORK_GRAPH_LIMITS, inspectIWorkTables, readIWorkMergesForResearch, readIWorkPhysicalCellsForResearch, readIWorkProjectedForResearch, selectIWorkTable, validateIWorkCellCombinations, validateIWorkFormats, validateIWorkMerges, validateIWorkProjectedCellCombinations, validateIWorkTableGraph } from './iwork-graph'
import type { IWorkIwaComponent } from './iwork-stored-zip'

const bytes = (...parts: Uint8Array[]) => Buffer.concat(parts.map((part) => Buffer.from(part)))
function v(value: number | bigint): Buffer {
  let n = BigInt(value); const out: number[] = []
  do { const byte = Number(n & 127n); n >>= 7n; out.push(byte | (n ? 128 : 0)) } while (n)
  return Buffer.from(out)
}
const num = (field: number, value: number | bigint) => bytes(v(field * 8), v(value))
const bin = (field: number, value: Uint8Array) => bytes(v(field * 8 + 2), v(value.length), value)
const fixed32 = (field: number) => bytes(v(field * 8 + 5), Buffer.alloc(4))
const ref = (id: number) => num(1, id)
function object(id: number, type: number, payload: Buffer): Buffer {
  const info = bytes(num(1, id), bin(2, bytes(num(1, type), num(3, payload.length))))
  return bytes(v(info.length), info, payload)
}
function decimal(value: bigint): Buffer {
  const out = Buffer.alloc(16); let mantissa = value
  for (let i = 0; i < 14; i++) { out[i] = Number(mantissa & 255n); mantissa >>= 8n }
  const biased = 6176
  out[14] = Number(mantissa & 1n) | ((biased & 127) << 1); out[15] = biased >> 7
  return out
}
function record(type: number, flags: number, value: Buffer): Buffer {
  const header = Buffer.alloc(12); header[0] = 5; header[1] = type; header.writeUInt32LE(flags, 8)
  return bytes(header, value)
}
interface Options { semantics?: 'ok' | 'category' | 'filter' | 'hidden' | 'hiddenHeader' | 'headerCount' | 'pivot' | 'unknown' | 'missing' | 'rowVersion' | 'tileVersion' | 'tree' | 'uidSize' | 'uidInverse' | 'uidDuplicate' | 'uidPacked' | 'legacyValue' | 'legacyMissing' | 'legacyOffset'; missingTile?: boolean; missingString?: boolean; unusedString?: boolean; reusedTile?: boolean; mergeSupport?: boolean; badCount?: boolean; badTileCount?: boolean; badRows?: boolean; tooManyRows?: boolean; tooManyColumns?: boolean; badOffset?: boolean; cellType?: number; number?: bigint; numberSuggest?: number; textSuggest?: number; textValue?: string; truncateSuggestion?: boolean; specialDecimal?: boolean; negativeZero?: boolean; formula?: boolean; duplicate?: boolean; badUtf8?: boolean; format?: 'ok' | 'missing' | 'unknown' | 'wrong' | 'duplicate' | 'combo' | 'suggest' | 'reserved' }
function tiny(options: Options = {}): IWorkIwaComponent[] {
  const textParts = options.format ? (options.format === 'combo' || options.format === 'suggest' || options.textSuggest !== undefined ? [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0] : [1, 0, 0, 0, 1, 0, 0, 0]) : [1, 0, 0, 0]
  const text = record(3, options.format ? (options.format === 'combo' ? 0x22008 : options.format === 'suggest' || options.textSuggest !== undefined ? 0x21008 : 0x20008) : 8, Buffer.from(textParts))
  if (options.textSuggest !== undefined) text.writeUInt32LE(options.textSuggest, 16)
  if (options.format === 'reserved') text[2] = 1
  const decimalValue = decimal(options.number ?? 0n)
  if (options.specialDecimal) decimalValue[15] = 0x7f
  if (options.negativeZero) decimalValue[15] = decimalValue[15]! | 0x80
  const suggestionBytes = Buffer.alloc(4)
  if (options.numberSuggest !== undefined) suggestionBytes.writeUInt32LE(options.numberSuggest)
  let numberValue = record(options.cellType ?? 2, options.formula ? 0x201 : options.format ? (options.numberSuggest !== undefined ? 0x3001 : 0x2001) : 1, options.formula ? bytes(decimalValue, Buffer.alloc(4)) : options.format ? bytes(decimalValue, ...(options.numberSuggest !== undefined ? [suggestionBytes] : []), Buffer.from([2, 0, 0, 0])) : decimalValue)
  if (options.truncateSuggestion) numberValue = numberValue.subarray(0, numberValue.length - 1)
  const cellData = options.unusedString ? numberValue : bytes(text, numberValue)
  const offsets = Buffer.alloc(options.unusedString ? 2 : 4); offsets.writeUInt16LE(options.badOffset ? 1 : 0, 0)
  if (!options.unusedString) offsets.writeUInt16LE(text.length, 2)
  const legacy = Buffer.alloc(24); legacy[0] = 4; legacy[12] = 4
  const legacyOffsets = Buffer.from([0, 0, 12, 0])
  if (options.semantics === 'legacyValue') legacy[1] = 3
  if (options.semantics === 'legacyMissing') legacyOffsets.writeUInt16LE(0xffff, 2)
  if (options.semantics === 'legacyOffset') legacyOffsets.writeUInt16LE(11, 2)
  const row = bytes(num(1, 0), num(2, options.badCount ? 1 : options.unusedString ? 1 : 2), ...(options.semantics ? [bin(3, legacy), bin(4, legacyOffsets), num(5, options.semantics === 'rowVersion' ? 4 : 5)] : []), bin(6, cellData), bin(7, offsets))
  const tile = bytes(num(3, options.badTileCount ? 1 : 0), num(4, 1), bin(5, row), ...(options.semantics ? [num(6, options.semantics === 'tileVersion' ? 4 : 5), num(7, 1)] : []))
  const tileEntry = bytes(num(1, 0), bin(2, ref(5)))
  const store = bytes(bin(3, bytes(bin(1, tileEntry), ...(options.reusedTile ? [bin(1, bytes(num(1, 1), bin(2, ref(5))))] : []), num(2, options.reusedTile ? 1 : 256))), bin(4, ref(6)), ...(options.format ? [bin(22, ref(7))] : []), ...(options.semantics ? [bin(1, bytes(num(1, 1), bin(2, ref(14)))), bin(2, ref(15)), bin(9, bin(1, bytes(num(1, options.semantics === 'tree' ? 1 : 0), num(2, 0)))), bin(10, Buffer.alloc(0))] : []))
  const uid = bytes(num(1, 1), num(2, 2))
  const group = num(6, options.semantics === 'category' ? 1 : 0)
  const extent = (direction: number, id: number) => bytes(bin(1, uid), num(3, direction), num(6, 0), bin(8, ref(id)), ...(options.semantics === 'hidden' ? [num(10, 1)] : []))
  const semantics = options.semantics ? [num(9, 1), bin(44, num(1, 0)), bin(34, ref(8)), bin(35, ref(9)), bin(46, ref(16)), bin(70, bytes(bin(1, uid), bin(2, bytes(bin(1, uid), bin(2, extent(0, 10)), bin(3, extent(1, 11)))))), bin(81, bytes(bin(1, uid), bin(2, group))), bin(84, bin(1, uid)), bin(86, ref(12)), bin(93, bin(1, uid)), ...(options.semantics === 'pivot' ? [bin(85, ref(14))] : []), ...(options.semantics === 'unknown' ? [num(99, 1)] : [])] : []
  const model = bytes(...(options.mergeSupport ? [bin(1, Buffer.from('00112233-4455-6677-8899-aabbccddeeff'))] : []), bin(4, store), num(6, options.tooManyRows ? IWORK_GRAPH_LIMITS.rows + 1 : options.badRows || options.reusedTile ? 2 : 1), num(7, options.tooManyColumns ? IWORK_GRAPH_LIMITS.columns + 1 : 2), ...(options.mergeSupport ? [bin(47, bytes(bin(1, bytes(num(2, 1), num(3, 2), num(4, 3), num(5, 4))), bin(2, num(2, 1))))] : []), ...semantics)
  const listEntry = bytes(num(1, 1), bin(3, options.badUtf8 ? Buffer.from([0xff]) : Buffer.from(options.textValue ?? '00012')))
  const all = [
    object(1, 1, bin(1, ref(2))), object(2, 2, bin(2, ref(3))), object(3, 6000, bin(2, ref(4))),
    object(4, 6001, model), ...(options.missingTile ? [] : [object(5, 6002, tile)]),
    ...(options.missingString ? [] : [object(6, 6005, bin(3, listEntry))]),
  ]
  if (options.format && options.format !== 'missing') {
    const numberFormat = bytes(num(1, options.format === 'wrong' ? 257 : 256), num(2, 253), num(4, 0), num(5, 0), ...(options.format === 'unknown' ? [num(99, 1)] : []))
    const textEntry = bin(3, bytes(num(1, 1), bin(6, num(1, 260))))
    const numberEntry = bin(3, bytes(num(1, 2), bin(6, numberFormat)))
    all.push(object(7, 6005, bytes(textEntry, numberEntry, ...(options.format === 'duplicate' ? [numberEntry] : []))))
  }
  if (options.semantics) {
    const cfuid = bytes(num(2, 1), num(3, 2), num(4, 3), num(5, 4))
    const disabledFilter = bytes(num(1, 0), num(2, options.semantics === 'filter' ? 1 : 0), num(4, 0), num(5, 0))
    all.push(object(8, 6204, bytes(bin(1, cfuid), num(3, 0))), object(9, 6204, bytes(bin(1, cfuid), num(3, 0))), object(10, 6220, disabledFilter), object(11, 6220, disabledFilter), object(12, 6372, bin(1, ref(13))))
    if (options.semantics !== 'missing') all.push(object(13, 6373, group))
    const header = (index: number, count: number, hidden = 0) => bin(2, bytes(num(1, index), fixed32(2), num(3, hidden), num(4, count)))
    all.push(object(14, 6006, bytes(num(1, 1), header(0, options.semantics === 'headerCount' ? 1 : 2, options.semantics === 'hiddenHeader' ? 1 : 0))))
    all.push(object(15, 6006, bytes(num(1, 1), header(0, 1), header(1, 1))))
    const entry = (value: number) => bytes(num(1, value), num(2, 1))
    const uidMap = bytes(bin(1, entry(1)), ...(options.semantics === 'uidSize' ? [] : [bin(1, entry(options.semantics === 'uidDuplicate' ? 1 : 2))]), ...(options.semantics === 'uidPacked' ? [bin(2, bytes(v(0), v(1))), bin(3, bytes(v(0), v(1)))] : [num(2, 0), num(2, 1), num(3, 0), num(3, options.semantics === 'uidInverse' ? 0 : 1)]), bin(4, entry(1)), num(5, 0), num(6, 0))
    all.push(object(16, 6267, uidMap))
  }
  if (options.duplicate) all.push(object(5, 6002, tile))
  return [{ path: 'Index/Document.iwa', data: bytes(...all) }]
}
const fixture = (name: string) => extractBoundedIWorkIwa(readFileSync(new URL(`./__fixtures__/iwork/${name}`, import.meta.url)))

function tinyMerge(mode: 'ok' | 'cross' | 'header' | 'covered' | 'relative' | 'bad_function' | 'duplicate' | 'unknown' | 'region' = 'ok'): IWorkIwaComponent[] {
  const uuid = '00112233-4455-6677-8899-aabbccddeeff'
  const raw = Buffer.from(uuid.replaceAll('-', ''), 'hex')
  const uid = bytes(...[0, 1, 2, 3].map((i) => num(i + 2, raw.readUInt32LE(i * 4) + (mode === 'cross' && i === 0 ? 1 : 0))))
  const ownerUid = bytes(...[0, 1, 2, 3].map((i) => num(i + 2, raw.readUInt32LE(i * 4))))
  const rowStart = mode === 'header' ? 0 : 1
  const tract = bytes(bin(mode === 'relative' ? 1 : 3, num(1, 0)), bin(4, bytes(num(1, rowStart), num(2, rowStart + 1))), num(5, 1))
  const node = bytes(num(1, 67), bin(28, bin(1, uid)), bin(33, bytes(...[1, 2, 3, 4].map((i) => num(i, 1)))), bin(40, tract), ...(mode === 'unknown' ? [num(41, 1)] : []))
  const fn = bytes(num(1, 16), num(2, mode === 'bad_function' ? 169 : 168), num(3, 1))
  const pair = bin(3, bytes(num(1, 1), bin(2, bin(1, bytes(bin(1, node), bin(1, fn))))))
  const owner = bytes(bin(1, ownerUid), bin(2, bytes(num(2, 2), pair, ...(mode === 'duplicate' ? [pair] : []))))
  const cell = record(3, 8, Buffer.from([1, 0, 0, 0]))
  const rows = [0, 1, 2].map((row) => {
    const offsets = Buffer.from([255, 255, 255, 255]); offsets.writeUInt16LE(0, row === 2 && mode !== 'covered' ? 2 : 0)
    return bin(5, bytes(num(1, row), num(2, 1), bin(6, cell), bin(7, offsets)))
  })
  const tile = bytes(num(3, 0), num(4, 3), ...rows)
  const storage = bytes(bin(1, bytes(num(1, 0), bin(2, ref(5)))), num(2, 256))
  const ds = bytes(bin(3, storage), bin(4, ref(6)), ...(mode === 'region' ? [bin(13, ref(7))] : []))
  const model = bytes(bin(1, Buffer.from(uuid)), bin(4, ds), num(6, 3), num(7, 2), bin(47, owner))
  return [{ path: 'Index/Document.iwa', data: bytes(
    object(1, 1, bin(1, ref(2))), object(2, 2, bin(2, ref(3))), object(3, 6000, bin(2, ref(4))),
    object(4, 6001, model), object(5, 6002, tile), object(6, 6005, bin(3, bytes(num(1, 1), bin(3, Buffer.from('synthetic'))))),
  ) }]
}

/** Test-only: reconstruct the stored synthetic ZIP after removing one IWA. */
function encodedSyntheticEntries(): { path: string; data: Buffer }[] {
  const zip = readFileSync(new URL('./__fixtures__/iwork/synthetic.numbers', import.meta.url))
  let end = zip.length - 22
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Error('invalid synthetic fixture')
  let pos = zip.readUInt32LE(end + 16)
  const count = zip.readUInt16LE(end + 10), entries: { path: string; data: Buffer }[] = []
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(pos) !== 0x02014b50 || zip.readUInt16LE(pos + 10) !== 0) throw new Error('invalid synthetic fixture')
    const nameLength = zip.readUInt16LE(pos + 28), extra = zip.readUInt16LE(pos + 30), comment = zip.readUInt16LE(pos + 32)
    const path = zip.subarray(pos + 46, pos + 46 + nameLength).toString('utf8')
    const local = zip.readUInt32LE(pos + 42), size = zip.readUInt32LE(pos + 20)
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    if (path.endsWith('.iwa')) entries.push({ path, data: zip.subarray(start, start + size) })
    pos += 46 + nameLength + extra + comment
  }
  return entries
}
function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}
function storedZip(entries: { path: string; data: Buffer }[]): Buffer {
  const localParts: Buffer[] = [], centralParts: Buffer[] = []
  let offset = 0
  for (const entry of entries) {
    const name = Buffer.from(entry.path), data = entry.data, crc = crc32(data)
    const local = Buffer.alloc(30), central = Buffer.alloc(46)
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26)
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42)
    localParts.push(local, name, data); centralParts.push(central, name); offset += local.length + name.length + data.length
  }
  const directory = Buffer.concat(centralParts), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16)
  return Buffer.concat([...localParts, directory, end])
}

describe('experimental bounded Numbers graph scan', () => {
  it('projects only selected cells after rejecting active or unknown table semantics', () => {
    const base: Options = { semantics: 'ok', format: 'ok', mergeSupport: true }
    const selection = { sheetId: '2', tableId: '4', columns: [0] }
    expect(readIWorkProjectedForResearch(tiny(base), selection).cells).toEqual([{ row: 0, column: 0, value: '00012' }])
    expect(readIWorkProjectedForResearch(tiny({ ...base, semantics: 'uidPacked' }), selection).cells).toEqual([{ row: 0, column: 0, value: '00012' }])
    for (const mode of ['category', 'filter', 'hidden', 'hiddenHeader', 'headerCount', 'pivot', 'unknown', 'missing', 'rowVersion', 'tileVersion', 'tree', 'uidSize', 'uidInverse', 'uidDuplicate', 'legacyValue', 'legacyMissing', 'legacyOffset'] as const) {
      expect(() => readIWorkProjectedForResearch(tiny({ ...base, semantics: mode }), selection)).toThrow(IWorkGraphError)
    }
    expect(() => readIWorkProjectedForResearch(tiny({ ...base, format: 'reserved' }), selection)).toThrow('unsupported_cell_metadata')
    expect(readIWorkProjectedForResearch(tiny({ ...base, format: 'reserved' }), { ...selection, columns: [1] }).cells).toEqual([{ row: 0, column: 1, value: 0 }])
  })

  it('keeps the synthetic multi-table fixture closed when its cell metadata is unvalidated', () => {
    const components = fixture('synthetic-rows-multitable.numbers')
    const sheet = inspectIWorkTables(components).sheets[0]!
    expect(sheet.tables).toHaveLength(2)
    for (const table of sheet.tables) {
      expect(() => readIWorkProjectedForResearch(components, { sheetId: sheet.id, tableId: table.id, columns: [0] })).toThrow('unsupported_cell_metadata')
    }
  })
  it('validates the multi-sheet and multi-table synthetic fixtures', () => {
    expect(validateIWorkTableGraph(fixture('synthetic.numbers'))).toEqual({ sheets: 3, tables: 3, tiles: 3, rows: 36, records: 288, nonemptyCells: 18 })
    expect(validateIWorkTableGraph(fixture('synthetic-multitable.numbers'))).toEqual({ sheets: 3, tables: 4, tiles: 4, rows: 46, records: 338, nonemptyCells: 20 })
  })

  it('requires an explicit sheet and table when the fixture is ambiguous', () => {
    const inspection = inspectIWorkTables(fixture('synthetic-multitable.numbers'))
    const sheet = inspection.sheets.find((s) => s.tables.length === 2)!
    expect(sheet).toBeDefined()
    expect(() => selectIWorkTable(inspection)).toThrow('selection_required')
    expect(() => selectIWorkTable(inspection, { sheetId: sheet.id })).toThrow('selection_required')
    expect(() => selectIWorkTable(inspection, { sheetId: sheet.id, tableId: 'unknown' })).toThrow('invalid_selection')
    expect(selectIWorkTable(inspection, { sheetId: sheet.id, tableId: sheet.tables[1]!.id }).table.id).toBe(sheet.tables[1]!.id)
  })

  it('reads validated physical records for research only, without defaulting an ambiguous selection', () => {
    const components = fixture('synthetic-multitable.numbers')
    const inspection = inspectIWorkTables(components)
    expect(() => readIWorkPhysicalCellsForResearch(components)).toThrow('selection_required')
    const values: (string | number | null)[] = []
    for (const sheet of inspection.sheets) for (const table of sheet.tables) {
      const result = readIWorkPhysicalCellsForResearch(components, { sheetId: sheet.id, tableId: table.id })
      expect(result.table.id).toBe(table.id)
      expect(result.cells.every((c) => c.row < table.rows && c.column < table.columns)).toBe(true)
      values.push(...result.cells.map((c) => c.value))
    }
    expect(values).toEqual(expect.arrayContaining(['00012', 456, '#N/D', 0, null]))
    expect(readIWorkPhysicalCellsForResearch(tiny()).cells.map((c) => c.value)).toEqual(['00012', 0])
    for (const options of [{ missingTile: true }, { cellType: 8 }, { formula: true }, { number: 9007199254740993n }]) {
      expect(() => readIWorkPhysicalCellsForResearch(tiny(options))).toThrow(IWorkGraphError)
    }
  })

  it('rejects missing referenced tiles, including the two that caused partial reads', () => {
    const components = encodedSyntheticEntries()
    let candidates = 0, rejected = 0
    for (const entry of components) if (/\/Tile[^/]*\.iwa$/.test(entry.path)) {
      candidates++
      try { validateIWorkTableGraph(extractBoundedIWorkIwa(storedZip(components.filter((component) => component !== entry)))) } catch (error) {
        expect(error).toBeInstanceOf(IWorkGraphError)
        expect(String(error)).toBe('IWorkGraphError: invalid_graph')
        rejected++
      }
    }
    expect(candidates).toBe(7)
    expect(rejected).toBe(3)
  })

  it('validates row counts, references, offsets, and exact numeric representation', () => {
    expect(validateIWorkTableGraph(tiny())).toEqual({ sheets: 1, tables: 1, tiles: 1, rows: 1, records: 2, nonemptyCells: 2 })
    for (const options of [{ missingTile: true }, { missingString: true }, { badCount: true }, { badRows: true }, { badOffset: true }, { duplicate: true }, { badUtf8: true }]) {
      expect(() => validateIWorkTableGraph(tiny(options))).toThrow('invalid_graph')
    }
  })

  it('rejects unused broken string references and reused tile objects', () => {
    expect(validateIWorkTableGraph(tiny({ unusedString: true })).nonemptyCells).toBe(1)
    expect(() => validateIWorkTableGraph(tiny({ unusedString: true, missingString: true }))).toThrow('invalid_graph')
    expect(() => validateIWorkTableGraph(tiny({ reusedTile: true }))).toThrow('invalid_graph')
  })

  it('fails closed for error cells, formula records and lossy decimal values', () => {
    for (const options of [{ cellType: 8 }, { formula: true }, { number: 9007199254740993n }, { number: 10n ** 34n }, { specialDecimal: true }, { negativeZero: true }, { cellType: 5 }, { badTileCount: true }]) {
      expect(() => validateIWorkTableGraph(tiny(options))).toThrow('unsupported_variant')
    }
  })

  it('validates referenced wire-level text and automatic-decimal format descriptors', () => {
    expect(validateIWorkFormats(tiny({ format: 'ok' })).nonemptyCells).toBe(2)
    for (const mode of ['missing', 'unknown', 'wrong', 'duplicate', 'combo'] as const) {
      expect(() => validateIWorkFormats(tiny({ format: mode }))).toThrow(IWorkGraphError)
    }
    expect(() => validateIWorkFormats(tiny())).toThrow('unsupported_variant')
    expect(validateIWorkFormats(fixture('synthetic-rows-multitable.numbers')).tables).toBe(2)
  })

  it('rejects unvalidated cell metadata combinations with a fixed code', () => {
    expect(validateIWorkCellCombinations(tiny({ format: 'ok' })).nonemptyCells).toBe(2)
    expect(validateIWorkFormats(tiny({ format: 'suggest' })).nonemptyCells).toBe(2)
    expect(validateIWorkFormats(tiny({ format: 'reserved' })).nonemptyCells).toBe(2)
    for (const format of ['suggest', 'reserved'] as const) {
      expect(() => validateIWorkCellCombinations(tiny({ format }))).toThrow('unsupported_cell_metadata')
    }
    expect(() => validateIWorkCellCombinations(fixture('synthetic-rows-multitable.numbers'))).toThrow('unsupported_cell_metadata')
  })

  it('accepts measured numeric and text suggestion ids but fails closed for others', () => {
    expect(validateIWorkCellCombinations(tiny({ format: 'ok', numberSuggest: 1, textSuggest: 5 })).nonemptyCells).toBe(2)
    expect(readIWorkPhysicalCellsForResearch(tiny({ format: 'ok', numberSuggest: 1, textSuggest: 5 })).cells)
      .toEqual(readIWorkPhysicalCellsForResearch(tiny({ format: 'ok' })).cells)
    for (const numberSuggest of [0, 2, 0x7fffffff, 0xffffffff]) {
      expect(() => validateIWorkCellCombinations(tiny({ format: 'ok', numberSuggest }))).toThrow('unsupported_cell_metadata')
    }
    for (const textSuggest of [0, 1, 3, 4, 6, 0xffffffff]) {
      expect(() => validateIWorkCellCombinations(tiny({ format: 'ok', textSuggest }))).toThrow('unsupported_cell_metadata')
    }
    expect(() => validateIWorkCellCombinations(tiny({ format: 'suggest', numberSuggest: 1 }))).toThrow('unsupported_cell_metadata')
    expect(() => validateIWorkCellCombinations(tiny({ format: 'reserved', numberSuggest: 1, textSuggest: 5 }))).toThrow('unsupported_cell_metadata')
    expect(() => validateIWorkCellCombinations(tiny({ format: 'ok', numberSuggest: 1, textSuggest: 5, truncateSuggestion: true }))).toThrow('invalid_graph')
  })

  it('treats a missing marker as text and never uses it to excuse unsupported metadata', () => {
    const ordinary = tiny({ format: 'ok', textSuggest: 5, numberSuggest: 1, textValue: '#N/D' })
    expect(validateIWorkCellCombinations(ordinary).nonemptyCells).toBe(2)
    expect(readIWorkPhysicalCellsForResearch(ordinary).cells.map((cell) => cell.value)).toEqual(['#N/D', 0])
    const reserved = tiny({ format: 'reserved', textSuggest: 5, numberSuggest: 1, textValue: '#N/D' })
    expect(readIWorkPhysicalCellsForResearch(reserved).cells.map((cell) => cell.value)).toEqual(['#N/D', 0])
    expect(() => validateIWorkCellCombinations(reserved)).toThrow('unsupported_cell_metadata')
    expect(() => validateIWorkCellCombinations(tiny({ format: 'ok', textValue: '#N/D', cellType: 8 }))).toThrow('unsupported_variant')
  })

  it('validates explicit projected columns while retaining whole-graph structural checks', () => {
    const input = tiny({ format: 'reserved', numberSuggest: 1, textSuggest: 5, mergeSupport: true })
    const chosen = { sheetId: '2', tableId: '4', columns: [1] }
    expect(() => validateIWorkCellCombinations(input)).toThrow('unsupported_cell_metadata')
    expect(validateIWorkProjectedCellCombinations(input, chosen).selectedColumns).toBe(1)
    expect(() => validateIWorkProjectedCellCombinations(input, { ...chosen, columns: [0] })).toThrow('unsupported_cell_metadata')
    expect(() => validateIWorkProjectedCellCombinations(input, { ...chosen, columns: [0, 1] })).toThrow('unsupported_cell_metadata')
    expect(() => validateIWorkProjectedCellCombinations(tiny({ format: 'reserved', missingString: true, mergeSupport: true }), chosen)).toThrow('invalid_graph')
    expect(() => validateIWorkProjectedCellCombinations(tiny({ format: 'reserved', badCount: true, mergeSupport: true }), chosen)).toThrow('invalid_graph')
    expect(() => validateIWorkProjectedCellCombinations(tiny({ format: 'reserved', badOffset: true, mergeSupport: true }), chosen)).toThrow('invalid_graph')
    expect(() => validateIWorkProjectedCellCombinations(tiny({ format: 'wrong', mergeSupport: true }), chosen)).toThrow('unsupported_variant')
    expect(validateIWorkProjectedCellCombinations(tiny({ format: 'wrong', mergeSupport: true }), { ...chosen, columns: [0] }).selectedColumns).toBe(1)
    expect(() => validateIWorkProjectedCellCombinations(tiny({ format: 'ok', textSuggest: 2, mergeSupport: true }), { ...chosen, columns: [0] })).toThrow('unsupported_cell_metadata')
    expect(() => validateIWorkProjectedCellCombinations(tiny({ format: 'ok', cellType: 8, mergeSupport: true }), { ...chosen, columns: [0] })).toThrow('unsupported_variant')
    expect(() => validateIWorkProjectedCellCombinations(tiny({ format: 'reserved' }), chosen)).toThrow('invalid_graph')
    for (const columns of [[], [1, 1], [-1], [2], [NaN]]) {
      expect(() => validateIWorkProjectedCellCombinations(input, { ...chosen, columns })).toThrow('invalid_selection')
    }
    expect(() => validateIWorkProjectedCellCombinations(input, { ...chosen, tableId: 'unknown' })).toThrow('invalid_selection')
  })

  it('decodes and validates merge formulas, table identities and covered cells', () => {
    expect(validateIWorkMerges(tinyMerge())).toEqual({ tables: 1, merges: 1 })
    expect(readIWorkMergesForResearch(tinyMerge())).toEqual([{ row: 1, column: 0, rowCount: 2, columnCount: 1 }])
    for (const mode of ['cross', 'header', 'covered', 'relative', 'bad_function', 'duplicate', 'unknown', 'region'] as const) {
      expect(() => validateIWorkMerges(tinyMerge(mode))).toThrow(IWorkGraphError)
    }
    expect(validateIWorkMerges(fixture('synthetic-rows-multitable.numbers'))).toEqual({ tables: 2, merges: 1 })
  })

  it('bounds inputs and sanitizes malformed errors', () => {
    const entry = tiny()[0]!
    expect(() => validateIWorkTableGraph(new Array(IWORK_GRAPH_LIMITS.components + 1).fill(entry))).toThrow('limit_exceeded')
    expect(() => validateIWorkTableGraph([{ path: `Index/${'x'.repeat(4096)}.iwa`, data: new Uint8Array() }])).toThrow('limit_exceeded')
    expect(() => validateIWorkTableGraph([entry, { path: 'Index/Document.iwa', data: new Uint8Array() }])).toThrow('invalid_graph')
    expect(() => validateIWorkTableGraph(tiny({ tooManyRows: true }))).toThrow('limit_exceeded')
    expect(() => validateIWorkTableGraph(tiny({ tooManyColumns: true }))).toThrow('limit_exceeded')
    const oversizedInfo = Buffer.alloc((IWORK_GRAPH_LIMITS.fields + 1) * 2)
    for (let i = 0; i < oversizedInfo.length; i += 2) { oversizedInfo[i] = 8; oversizedInfo[i + 1] = 1 }
    expect(() => validateIWorkTableGraph([{ path: 'Index/Document.iwa', data: bytes(v(oversizedInfo.length), oversizedInfo) }])).toThrow('limit_exceeded')
    const noLength = bytes(num(1, 1), bin(2, num(1, 1)))
    expect(() => validateIWorkTableGraph([{ path: 'Index/Document.iwa', data: bytes(v(noLength.length), noLength) }])).toThrow('invalid_graph')
    const hiddenTable = bytes(num(1, 9), bin(2, bytes(num(1, 999), num(3, 0))), bin(2, bytes(num(1, 6000), num(3, 0))))
    expect(() => validateIWorkTableGraph([{ path: 'Index/Document.iwa', data: bytes(v(hiddenTable.length), hiddenTable) }])).toThrow('unsupported_variant')
    try { validateIWorkTableGraph([{ path: 'private-path', data: Buffer.from('private-content') }]) } catch (error) {
      expect(error).toBeInstanceOf(IWorkGraphError)
      expect(JSON.stringify(error)).not.toContain('private')
      return
    }
    throw new Error('expected rejection')
  })
})
