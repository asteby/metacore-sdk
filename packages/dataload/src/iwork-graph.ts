/**
 * Experimental, fail-closed integrity scan for the measured Numbers v5 subset.
 * Format field layouts are informed by cupertino-files 0.7.0 (MIT); see
 * THIRD-PARTY-NOTICES.md. This scanner does not expose cell contents and is
 * not a complete Numbers parser or an authorization to import.
 */
import type { IWorkIwaComponent } from './iwork-stored-zip'

/** Version of the measured, deliberately restricted v5 integrity subset. */
export const IWORK_GRAPH_REVISION = 'cupertino-files-0.7.0-v5-integrity-3'
export const IWORK_GRAPH_LIMITS = Object.freeze({
  componentBytes: 16 * 1024 * 1024,
  components: 1024,
  objects: 10000,
  fields: 200000,
  parsedBytes: 64 * 1024 * 1024,
  sheets: 100,
  tables: 256,
  rows: 100000,
  columns: 1000,
  offsetSlotsPerRow: 4096,
  records: 250000,
})
export type IWorkGraphErrorCode = 'invalid_graph' | 'unsupported_variant' | 'limit_exceeded' | 'selection_required' | 'invalid_selection' | 'empty_selection'
export class IWorkGraphError extends Error {
  constructor(public readonly code: IWorkGraphErrorCode) { super(code); this.name = 'IWorkGraphError' }
}
const invalid = (): never => { throw new IWorkGraphError('invalid_graph') }
const unsupported = (): never => { throw new IWorkGraphError('unsupported_variant') }
const exceeded = (): never => { throw new IWorkGraphError('limit_exceeded') }

type WireValue = bigint | Uint8Array
interface Field { no: number; wire: number; value: WireValue }
type Message = Field[]
interface ObjectInfo { id: bigint; type: number; payload: Uint8Array; payloadCount: number; merge: boolean; parsed?: Message }
interface Budget { fields: number; bytes: number; records: number; rows: number; tables: number }

function readVarint(bytes: Uint8Array, from: number): { value: bigint; next: number } {
  let value = 0n
  for (let i = 0; i < 10; i++) {
    if (from + i >= bytes.length) return invalid()
    const b = bytes[from + i]!
    if (i === 9 && (b & 0xfe) !== 0) return invalid()
    value |= BigInt(b & 0x7f) << BigInt(7 * i)
    if (!(b & 0x80)) return { value, next: from + i + 1 }
  }
  return invalid()
}
function safeNumber(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) return invalid()
  return Number(value)
}
function message(bytes: Uint8Array, budget: Budget): Message {
  budget.bytes += bytes.length
  if (budget.bytes > IWORK_GRAPH_LIMITS.parsedBytes) return exceeded()
  const result: Field[] = []
  let pos = 0
  while (pos < bytes.length) {
    if (++budget.fields > IWORK_GRAPH_LIMITS.fields) return exceeded()
    const key = readVarint(bytes, pos); pos = key.next
    const no = safeNumber(key.value >> 3n), wire = Number(key.value & 7n)
    if (!no || no > 0x1fffffff) return invalid()
    if (wire === 0) {
      const v = readVarint(bytes, pos); pos = v.next
      result.push({ no, wire, value: v.value })
    } else if (wire === 1 || wire === 5) {
      const width = wire === 1 ? 8 : 4
      if (pos + width > bytes.length) return invalid()
      result.push({ no, wire, value: bytes.subarray(pos, pos + width) }); pos += width
    } else if (wire === 2) {
      const len = readVarint(bytes, pos); pos = len.next
      const size = safeNumber(len.value)
      if (size > bytes.length - pos) return invalid()
      result.push({ no, wire, value: bytes.subarray(pos, pos + size) }); pos += size
    } else return unsupported()
  }
  return result
}
function fields(m: Message, no: number, wire: number): Field[] {
  const found = m.filter((f) => f.no === no)
  if (found.some((f) => f.wire !== wire)) return invalid()
  return found
}
function uint(m: Message, no: number, required = false): bigint | undefined {
  const found = fields(m, no, 0)
  if (found.length > 1 || (required && !found.length)) return invalid()
  return found[0]?.value as bigint | undefined
}
function blob(m: Message, no: number, required = false): Uint8Array | undefined {
  const found = fields(m, no, 2)
  if (found.length > 1 || (required && !found.length)) return invalid()
  return found[0]?.value as Uint8Array | undefined
}
function child(m: Message, no: number, budget: Budget, required = false): Message | undefined {
  const value = blob(m, no, required)
  return value === undefined ? undefined : message(value, budget)
}
function children(m: Message, no: number, budget: Budget): Message[] {
  return fields(m, no, 2).map((f) => message(f.value as Uint8Array, budget))
}
function requiredNum(m: Message, no: number): number { return safeNumber(uint(m, no, true)!) }
function optionalNum(m: Message, no: number, fallback: number): number {
  const value = uint(m, no)
  return value === undefined ? fallback : safeNumber(value)
}
function ref(m: Message | undefined, budget: Budget): bigint {
  if (!m) return invalid()
  const id = uint(m, 1, true)!
  if (!id) return invalid()
  return id
}
function exactDecimal(data: Uint8Array): number | undefined {
  if (data.length !== 16) return undefined
  let mantissa = BigInt(data[14]! & 1)
  for (let i = 13; i >= 0; i--) mantissa = mantissa * 256n + BigInt(data[i]!)
  const biased = ((data[15]! & 0x7f) << 7) | (data[14]! >> 1)
  // Values outside the finite exponent range and non-canonical significands
  // are not part of the measured finite Decimal128 subset, even for zero.
  if (biased > 0x2fff || mantissa >= 10n ** 34n) return undefined
  let exponent = biased - 6176
  const negative = (data[15]! & 0x80) !== 0
  if (mantissa === 0n) return negative ? undefined : 0
  while (mantissa % 10n === 0n) { mantissa /= 10n; exponent++ }
  const number = Number(`${negative ? '-' : ''}${mantissa}e${exponent}`)
  if (!Number.isFinite(number) || number === 0) return undefined
  const [digits, exp] = number.toString().toLowerCase().split('e')
  const sign = digits!.startsWith('-')
  const [whole, fraction = ''] = (sign ? digits!.slice(1) : digits!).split('.')
  let decoded = BigInt(whole! + fraction)
  let power = Number(exp ?? 0) - fraction.length
  while (decoded % 10n === 0n) { decoded /= 10n; power++ }
  return sign === negative && decoded === mantissa && power === exponent ? number : undefined
}
const WIDTHS = [16, 8, 8, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] as const

export interface IWorkGraphSummary { sheets: number; tables: number; tiles: number; rows: number; records: number; nonemptyCells: number }
export interface IWorkTableDescriptor { id: string; name?: string; rows: number; columns: number }
export interface IWorkSheetDescriptor { id: string; name?: string; tables: IWorkTableDescriptor[] }
export interface IWorkTableInspection { summary: IWorkGraphSummary; sheets: IWorkSheetDescriptor[] }
export interface IWorkTableSelection { sheetId?: string; tableId?: string }

/** Select only by opaque IDs; ambiguity never defaults to the first table. */
export function selectIWorkTable(inspection: IWorkTableInspection, selection: IWorkTableSelection = {}): { sheet: IWorkSheetDescriptor; table: IWorkTableDescriptor } {
  const sheets = inspection.sheets
  if (!sheets.length) throw new IWorkGraphError('empty_selection')
  if (selection.sheetId === undefined && sheets.length !== 1) throw new IWorkGraphError('selection_required')
  const sheet = selection.sheetId !== undefined ? sheets.find((s) => s.id === selection.sheetId) : sheets[0]
  if (!sheet) throw new IWorkGraphError('invalid_selection')
  if (!sheet.tables.length) throw new IWorkGraphError('empty_selection')
  if (selection.tableId === undefined && sheet.tables.length !== 1) throw new IWorkGraphError('selection_required')
  const table = selection.tableId !== undefined ? sheet.tables.find((t) => t.id === selection.tableId) : sheet.tables[0]
  if (!table) throw new IWorkGraphError('invalid_selection')
  return { sheet, table }
}

/**
 * Check sheet/table references and measured v5 tile, row and cell-record
 * invariants. Rejects unvalidated types, formulas, errors and lossy decimals.
 * Does not return cells or validate merges, categories or all object types.
 */
type PhysicalCell = { row: number; column: number; value: string | number | null }
type PhysicalTable = { cells: PhysicalCell[] }

function scanIWorkTables(input: readonly IWorkIwaComponent[], physical?: Map<string, PhysicalTable>): IWorkTableInspection {
  try {
    if (input.length > IWORK_GRAPH_LIMITS.components) return exceeded()
    const budget: Budget = { fields: 0, bytes: 0, records: 0, rows: 0, tables: 0 }
    const objects = new Map<bigint, ObjectInfo>()
    const componentPaths = new Set<string>()
    let totalBytes = 0
    for (const component of input) {
      if (typeof component.path === 'string' && component.path.length > 4096) return exceeded()
      if (typeof component.path !== 'string' || !component.path.startsWith('Index/') || !component.path.endsWith('.iwa') || component.path.includes('\\') || component.path.includes(':') || /[\u0000-\u001f\u007f]/.test(component.path) || component.path.split('/').some((part) => !part || part === '.' || part === '..')) return invalid()
      const normalized = component.path.normalize('NFC').toLowerCase()
      if (componentPaths.has(normalized)) return invalid()
      componentPaths.add(normalized)
      totalBytes += component.data.byteLength
      if (totalBytes > IWORK_GRAPH_LIMITS.componentBytes) return exceeded()
      const data = new Uint8Array(component.data.byteLength); data.set(component.data)
      let pos = 0
      while (pos < data.length) {
        if (objects.size >= IWORK_GRAPH_LIMITS.objects) return exceeded()
        const length = readVarint(data, pos); pos = length.next
        const n = safeNumber(length.value)
        if (n > data.length - pos) return invalid()
        const info = message(data.subarray(pos, pos + n), budget); pos += n
        const id = uint(info, 1, true)!
        if (!id || objects.has(id)) return invalid()
        const infos = children(info, 2, budget)
        if (!infos.length) return invalid()
        let firstType = 0, relevant = false, payload = new Uint8Array(0)
        for (let i = 0; i < infos.length; i++) {
          const details = infos[i]!
          // A missing type or length must not silently become a zero-length
          // payload: that would let malformed archives shift object boundaries.
          const type = requiredNum(details, 1), size = requiredNum(details, 3)
          if ([1, 2, 6000, 6001, 6002, 6005].includes(type)) relevant = true
          if (size > data.length - pos) return invalid()
          if (i === 0) { firstType = type; payload = data.subarray(pos, pos + size) }
          pos += size
        }
        const merge = optionalNum(info, 3, 0) !== 0
        // A secondary payload or compatibility patch could carry another
        // sheet/table object; this subset cannot safely collapse it.
        if (relevant && (infos.length !== 1 || merge)) return unsupported()
        objects.set(id, { id, type: firstType, payload, payloadCount: infos.length, merge })
      }
    }
    const object = (id: bigint, type: number): Message => {
      const found = objects.get(id)
      if (!found) return invalid()
      if (found.type !== type || found.payloadCount !== 1 || found.merge) return unsupported()
      return found.parsed ?? (found.parsed = message(found.payload, budget))
    }
    const roots = [...objects.values()].filter((o) => o.type === 1)
    if (roots.length !== 1) return invalid()
    const root = object(roots[0]!.id, 1)
    const sheetRefs = children(root, 1, budget)
    if (!sheetRefs.length) return invalid()
    if (sheetRefs.length > IWORK_GRAPH_LIMITS.sheets) return exceeded()
    const uniqueSheets = new Set<bigint>(), uniqueTables = new Set<bigint>(), uniqueInfos = new Set<bigint>()
    const sheetDescriptors: IWorkSheetDescriptor[] = []
    const utf8 = new TextDecoder('utf-8', { fatal: true })
    const nameOf = (m: Message, no: number): string | undefined => {
      const raw = blob(m, no)
      if (raw === undefined) return undefined
      if (raw.length > 4096) return exceeded()
      return utf8.decode(raw)
    }
    let tileCount = 0, nonempty = 0
    for (const sheetRef of sheetRefs) {
      const sheetId = ref(sheetRef, budget)
      if (uniqueSheets.has(sheetId)) return invalid()
      uniqueSheets.add(sheetId)
      const sheet = object(sheetId, 2)
      const sheetDescriptor: IWorkSheetDescriptor = { id: sheetId.toString(), name: nameOf(sheet, 1), tables: [] }
      sheetDescriptors.push(sheetDescriptor)
      for (const drawableRef of children(sheet, 2, budget)) {
        const drawableId = ref(drawableRef, budget)
        const drawable = objects.get(drawableId)
        if (!drawable) return invalid()
        if (drawable.type !== 6000) return unsupported()
        if (uniqueInfos.has(drawableId)) return invalid()
        uniqueInfos.add(drawableId)
        const info = object(drawableId, 6000)
        const modelId = ref(child(info, 2, budget, true), budget)
        if (uniqueTables.has(modelId)) return invalid()
        uniqueTables.add(modelId)
        if (++budget.tables > IWORK_GRAPH_LIMITS.tables) return exceeded()
        const model = object(modelId, 6001)
        const rowCount = requiredNum(model, 6), columns = requiredNum(model, 7)
        if (rowCount > IWORK_GRAPH_LIMITS.rows || columns > IWORK_GRAPH_LIMITS.columns) return exceeded()
        sheetDescriptor.tables.push({ id: modelId.toString(), name: nameOf(model, 8), rows: rowCount, columns })
        const physicalTable = physical ? { cells: [] as PhysicalCell[] } : undefined
        if (physicalTable) physical!.set(modelId.toString(), physicalTable)
        const ds = child(model, 4, budget, true)!
        const storage = child(ds, 3, budget, true)!
        const tileSize = optionalNum(storage, 2, 256)
        if (tileSize < 1 || tileSize > 4096) return unsupported()
        const tileEntries = children(storage, 1, budget)
        if (tileEntries.length > 4096) return exceeded()
        const stringRef = child(ds, 4, budget)
        let strings: Map<number, string> | undefined
        const getStrings = () => {
          if (strings) return strings
          const list = object(ref(stringRef, budget), 6005)
          strings = new Map<number, string>()
          const decoder = new TextDecoder('utf-8', { fatal: true })
          for (const entry of children(list, 3, budget)) {
            const key = requiredNum(entry, 1), value = blob(entry, 3, true)!
            if (strings.has(key)) return invalid()
            strings.set(key, decoder.decode(value))
          }
          return strings
        }
        // A declared reference is part of the graph even when no cell happens
        // to use it. Do not let a missing component masquerade as an empty list.
        if (stringRef) getStrings()
        const seenRows = new Set<number>(), seenTiles = new Set<number>(), seenTileObjects = new Set<bigint>()
        for (const tileEntry of tileEntries) {
          const tileId = requiredNum(tileEntry, 1)
          if (seenTiles.has(tileId)) return invalid()
          seenTiles.add(tileId)
          const tileObjectId = ref(child(tileEntry, 2, budget, true), budget)
          if (seenTileObjects.has(tileObjectId)) return invalid()
          seenTileObjects.add(tileObjectId)
          const tile = object(tileObjectId, 6002)
          tileCount++
          // In the measured v5 files this field is zero even for populated
          // tiles. Do not interpret it as a cell count or guess other variants.
          if (requiredNum(tile, 3) !== 0) return unsupported()
          const rowInfos = children(tile, 5, budget)
          if (requiredNum(tile, 4) !== rowInfos.length) return invalid()
          for (const row of rowInfos) {
            if (++budget.rows > IWORK_GRAPH_LIMITS.rows) return exceeded()
            const rowInTile = requiredNum(row, 1), rowIndex = tileId * tileSize + rowInTile
            if (rowInTile >= tileSize || rowIndex >= rowCount || seenRows.has(rowIndex)) return invalid()
            seenRows.add(rowIndex)
            const expected = requiredNum(row, 2)
            const storageBytes = blob(row, 6, true)!, offsets = blob(row, 7, true)!
            const scaleFlag = optionalNum(row, 8, 0)
            if (scaleFlag !== 0 && scaleFlag !== 1) return invalid()
            const scale = scaleFlag ? 4 : 1
            if (offsets.length % 2) return invalid()
            if (offsets.length / 2 > IWORK_GRAPH_LIMITS.offsetSlotsPerRow) return exceeded()
            const starts: number[] = [], cellColumns: number[] = []
            for (let col = 0; col < offsets.length / 2; col++) {
              const offset = offsets[col * 2]! + offsets[col * 2 + 1]! * 256
              if (offset >= 0x8000) { if (offset !== 0xffff) return unsupported(); continue }
              if (col >= columns) return invalid()
              starts.push(offset * scale)
              if (physicalTable) cellColumns.push(col)
            }
            if (starts.length !== expected || (starts.length === 0 && storageBytes.length !== 0) || (starts.length && starts[0] !== 0)) return invalid()
            budget.records += starts.length
            if (budget.records > IWORK_GRAPH_LIMITS.records) return exceeded()
            for (let i = 0; i < starts.length; i++) {
              const start = starts[i]!, end = starts[i + 1] ?? storageBytes.length
              if (start >= end || end > storageBytes.length || end - start < 12) return invalid()
              const record = storageBytes.subarray(start, end)
              if (record[0] !== 5) return unsupported()
              const type = record[1]!, view = new DataView(record.buffer, record.byteOffset, record.byteLength), flags = view.getUint32(8, true)
              if ((flags & ~0x1fffff) !== 0 || (flags & 0xe00) !== 0) return unsupported()
              if (type !== 0 && type !== 2 && type !== 3) return unsupported()
              const valueFlags = flags & 0x1f
              if ((type === 0 && valueFlags !== 0) || (type === 2 && valueFlags !== 1) || (type === 3 && valueFlags !== 8)) return unsupported()
              let pos = 12, stringId: number | undefined, decimal: Uint8Array | undefined
              for (let bit = 0; bit < WIDTHS.length; bit++) if (flags & (1 << bit)) {
                const size = WIDTHS[bit]!
                if (pos + size > record.length) return invalid()
                if (bit === 0) decimal = record.subarray(pos, pos + size)
                if (bit === 3) stringId = view.getUint32(pos, true)
                pos += size
              }
              if (pos !== record.length) return unsupported()
              const numberValue = type === 2 && decimal ? exactDecimal(decimal) : undefined
              if (type === 2 && numberValue === undefined) return unsupported()
              if (type === 3 && (stringId === undefined || !getStrings().has(stringId))) return invalid()
              if (physicalTable) {
                const value = type === 0 ? null : type === 2 ? numberValue! : getStrings().get(stringId!)!
                physicalTable.cells.push({ row: rowIndex, column: cellColumns[i]!, value })
              }
              if (type !== 0) nonempty++
            }
          }
        }
        if (seenRows.size !== rowCount) return invalid()
      }
    }
    // Never silently omit unattached sheet or table objects. Some valid older
    // files contain such objects; this deliberately limited scanner rejects them.
    for (const candidate of objects.values()) {
      if (candidate.type === 2 && !uniqueSheets.has(candidate.id)) return unsupported()
      if (candidate.type === 6000 && !uniqueInfos.has(candidate.id)) return unsupported()
      if (candidate.type === 6001 && !uniqueTables.has(candidate.id)) return unsupported()
    }
    return { summary: { sheets: uniqueSheets.size, tables: uniqueTables.size, tiles: tileCount, rows: budget.rows, records: budget.records, nonemptyCells: nonempty }, sheets: sheetDescriptors }
  } catch (error) {
    if (error instanceof IWorkGraphError) throw error
    throw new IWorkGraphError('invalid_graph')
  }
}

export function inspectIWorkTables(input: readonly IWorkIwaComponent[]): IWorkTableInspection {
  return scanIWorkTables(input)
}

/**
 * Research-only physical records, not displayed cell values or import rows.
 * Merges, categories and number formats are NOT interpreted. This is kept out
 * of the package's public exports and must not be used by the launcher.
 */
export function readIWorkPhysicalCellsForResearch(input: readonly IWorkIwaComponent[], selection: IWorkTableSelection = {}): { table: IWorkTableDescriptor; cells: PhysicalCell[] } {
  const physical = new Map<string, PhysicalTable>()
  const inspection = scanIWorkTables(input, physical)
  const { table } = selectIWorkTable(inspection, selection)
  const found = physical.get(table.id)
  if (!found) return invalid()
  return { table, cells: found.cells }
}

/** Count-only form; neither result authorizes importing cell data. */
export function validateIWorkTableGraph(input: readonly IWorkIwaComponent[]): IWorkGraphSummary {
  return inspectIWorkTables(input).summary
}
