/**
 * Experimental, fail-closed integrity scan for the measured Numbers v5 subset.
 * Format field layouts are informed by cupertino-files 0.7.0 (MIT); see
 * THIRD-PARTY-NOTICES.md. This scanner does not expose cell contents and is
 * not a complete Numbers parser or an authorization to import.
 */
import type { IWorkIwaComponent } from './iwork-stored-zip'
import { validateIWorkMergeRanges, type IWorkMergeRange } from './iwork-rows'

/** Version of the measured, deliberately restricted v5 integrity subset. */
export const IWORK_GRAPH_REVISION = 'cupertino-files-0.7.0-v5-integrity-6'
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
export type IWorkGraphErrorCode = 'invalid_graph' | 'unsupported_variant' | 'unsupported_cell_metadata' | 'limit_exceeded' | 'selection_required' | 'invalid_selection' | 'empty_selection'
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
function only(m: Message, allowed: readonly number[]): void {
  if (m.some((field) => !allowed.includes(field.no))) return unsupported()
}
function uuidBytes(m: Message): Uint8Array {
  only(m, [2, 3, 4, 5])
  const bytes = new Uint8Array(16), view = new DataView(bytes.buffer)
  for (let i = 0; i < 4; i++) {
    const value = requiredNum(m, i + 2)
    if (value > 0xffffffff) return invalid()
    view.setUint32(i * 4, value, true)
  }
  return bytes
}
function decodeMergeRanges(model: Message, ds: Message, budget: Budget): IWorkMergeRange[] {
  // Other known merge encoding is deliberately rejected until supported.
  if (child(ds, 13, budget)) return unsupported()
  const owner = child(model, 47, budget, true)!
  only(owner, [1, 2])
  uuidBytes(child(owner, 1, budget, true)!)
  const store = child(owner, 2, budget, true)!
  only(store, [2, 3]); requiredNum(store, 2)
  const tableIdBytes = blob(model, 1, true)!
  const tableId = new TextDecoder('utf-8', { fatal: true }).decode(tableIdBytes).toLowerCase()
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(tableId)) return unsupported()
  const expectedId = tableId.replaceAll('-', '')
  const usedIndexes = new Set<number>(), ranges: IWorkMergeRange[] = []
  for (const pair of children(store, 3, budget)) {
    only(pair, [1, 2])
    const index = requiredNum(pair, 1)
    if (usedIndexes.has(index)) return invalid()
    usedIndexes.add(index)
    const formula = child(pair, 2, budget, true)!; only(formula, [1])
    const array = child(formula, 1, budget, true)!; only(array, [1])
    const nodes = children(array, 1, budget)
    if (nodes.length !== 2) return unsupported()
    const tractNodes = nodes.filter((n) => requiredNum(n, 1) === 67)
    const functionNodes = nodes.filter((n) => requiredNum(n, 1) === 16)
    if (tractNodes.length !== 1 || functionNodes.length !== 1) return unsupported()
    const fn = functionNodes[0]!; only(fn, [1, 2, 3])
    if (requiredNum(fn, 2) !== 168 || requiredNum(fn, 3) !== 1) return unsupported()
    const node = tractNodes[0]!; only(node, [1, 28, 33, 40])
    const cross = child(node, 28, budget, true)!; only(cross, [1])
    const uid = uuidBytes(child(cross, 1, budget, true)!)
    const hex = [...uid].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    if (hex !== expectedId) return unsupported()
    const sticky = child(node, 33, budget, true)!; only(sticky, [1, 2, 3, 4])
    if ([1, 2, 3, 4].some((i) => requiredNum(sticky, i) !== 1)) return unsupported()
    const tract = child(node, 40, budget, true)!; only(tract, [3, 4, 5])
    if (requiredNum(tract, 5) !== 1) return unsupported()
    const axis = (field: number): [number, number] => {
      const range = child(tract, field, budget, true)!; only(range, [1, 2])
      const start = requiredNum(range, 1), end = optionalNum(range, 2, start)
      if (end < start) return invalid()
      return [start, end - start + 1]
    }
    const [column, columnCount] = axis(3), [row, rowCount] = axis(4)
    ranges.push({ row, column, rowCount, columnCount })
  }
  return ranges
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
type Projection = { tableId: string; columns: ReadonlySet<number> }

function scanIWorkTables(input: readonly IWorkIwaComponent[], physical?: Map<string, PhysicalTable>, validateFormats = false, mergeTables?: Map<string, IWorkMergeRange[]>, validateCombinations = false, projection?: Projection, validateSemantics = false): IWorkTableInspection {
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
    // This restricted subset does not attempt to interpret hidden rows,
    // filters, categories, pivots or spills. Their known inactive encodings
    // must be present and internally consistent before releasing any cells.
    const validateTableSemantics = (model: Message): void => {
      only(model, [1,3,4,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,24,25,26,27,29,30,31,32,33,34,35,36,38,39,40,41,42,44,45,46,47,48,49,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,84,86,87,88,89,93])
      if (requiredNum(model, 9) !== 1 || [11,14,15,40,41,42].some((field) => optionalNum(model, field, 0) !== 0)) return unsupported()
      const sort = child(model, 44, budget, true)!; only(sort, [1])
      if (requiredNum(sort, 1) !== 0) return unsupported()
      const reference = (m: Message | undefined): bigint => { if (!m) return invalid(); only(m, [1]); return ref(m, budget) }
      const filter = (id: bigint): void => {
        const value = object(id, 6220); only(value, [1,2,4,5])
        requiredNum(value, 1)
        if (requiredNum(value, 2) !== 0 || optionalNum(value, 4, 0) !== 0 || optionalNum(value, 5, 0) !== 0) return unsupported()
      }
      const preFilter = child(model, 38, budget); if (preFilter) filter(reference(preFilter))
      for (const index of [34, 35]) {
        const hiddenFormula = object(reference(child(model, index, budget, true)), 6204)
        only(hiddenFormula, [1,3]); uuidBytes(child(hiddenFormula, 1, budget, true)!)
        if (requiredNum(hiddenFormula, 3) !== 0) return unsupported()
      }
      const hidden = child(model, 70, budget, true)!; only(hidden, [1,2]); child(hidden, 1, budget, true)
      const states = child(hidden, 2, budget, true)!; only(states, [1,2,3]); child(states, 1, budget, true)
      for (const [field, direction] of [[2,0],[3,1]] as const) {
        const extent = child(states, field, budget, true)!; only(extent, [1,3,6,8]); child(extent, 1, budget, true)
        if (requiredNum(extent, 3) !== direction || optionalNum(extent, 6, 0) !== 0) return unsupported()
        filter(reference(child(extent, 8, budget, true)))
      }
      const group = (m: Message): void => {
        only(m, [1,3,6,7,8,9,10,11,12,13,14,16,18])
        if (requiredNum(m, 6) !== 0) return unsupported()
      }
      const oldCategories = child(model, 81, budget, true)!; only(oldCategories, [1,2]); child(oldCategories, 1, budget, true)
      group(child(oldCategories, 2, budget, true)!)
      const owner = object(reference(child(model, 86, budget, true)), 6372); only(owner, [1])
      const groups = children(owner, 1, budget); if (groups.length !== 1) return unsupported()
      group(object(reference(groups[0]), 6373))
      for (const index of [84,93]) { const value = child(model, index, budget, true)!; only(value, [1]); child(value, 1, budget, true) }
      // Numbers renders at the UID map's dimensions. Missing, duplicate or
      // inconsistent forward/reverse indices can silently hide a row/column.
      const uids = object(reference(child(model, 46, budget, true)), 6267); only(uids, [1,2,3,4,5,6])
      const indices = (number: number): number[] => {
        const found = uids.filter((field) => field.no === number), result: number[] = []
        if (found.some((field) => field.wire !== 0 && field.wire !== 2) || new Set(found.map((field) => field.wire)).size > 1) return invalid()
        for (const field of found) {
          if (field.wire === 0) result.push(safeNumber(field.value as bigint))
          else {
            const data = field.value as Uint8Array
            let pos = 0
            while (pos < data.length) {
              if (result.length >= IWORK_GRAPH_LIMITS.rows) return exceeded()
              const next = readVarint(data, pos); result.push(safeNumber(next.value)); pos = next.next
            }
          }
          if (result.length > IWORK_GRAPH_LIMITS.rows) return exceeded()
        }
        return result
      }
      for (const [list, forward, reverse, count] of [[1,2,3,requiredNum(model, 7)],[4,5,6,requiredNum(model, 6)]] as const) {
        const entries = children(uids, list, budget), positions = indices(forward), slots = indices(reverse)
        if (entries.length !== count || positions.length !== count || slots.length !== count) return invalid()
        let previous: [bigint, bigint] | undefined
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i]!; only(entry, [1,2])
          const lower = uint(entry, 1, true)!, upper = uint(entry, 2, true)!
          if (previous && (upper < previous[1] || (upper === previous[1] && lower <= previous[0]))) return invalid()
          previous = [lower, upper]
          const position = positions[i]!
          if (position >= count || slots[position] !== i) return invalid()
        }
      }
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
        if (validateSemantics && projection?.tableId === modelId.toString()) validateTableSemantics(model)
        const rowCount = requiredNum(model, 6), columns = requiredNum(model, 7)
        if (rowCount > IWORK_GRAPH_LIMITS.rows || columns > IWORK_GRAPH_LIMITS.columns) return exceeded()
        sheetDescriptor.tables.push({ id: modelId.toString(), name: nameOf(model, 8), rows: rowCount, columns })
        const physicalTable = physical ? { cells: [] as PhysicalCell[] } : undefined
        if (physicalTable) physical!.set(modelId.toString(), physicalTable)
        const ds = child(model, 4, budget, true)!
        const strictTable = validateSemantics && projection?.tableId === modelId.toString()
        if (strictTable) only(ds, [1,2,3,4,5,6,7,8,9,10,11,12,14,16,17,18,19,20,21,22])
        let expectedRows: Map<number, number> | undefined, expectedColumns: Map<number, number> | undefined
        if (strictTable) {
          const reference = (m: Message | undefined): bigint => { if (!m) return invalid(); only(m, [1]); return ref(m, budget) }
          const headerStorage = child(ds, 1, budget, true)!; only(headerStorage, [1,2]); requiredNum(headerStorage, 1)
          const rowBuckets = children(headerStorage, 2, budget)
          if (!rowBuckets.length) return invalid()
          const readHeaders = (ids: bigint[], count: number): Map<number, number> => {
            const seen = new Map<number, number>(), buckets = new Set<bigint>()
            for (const id of ids) {
              if (buckets.has(id)) return invalid()
              buckets.add(id)
              const bucket = object(id, 6006); only(bucket, [1,2]); requiredNum(bucket, 1)
              for (const header of children(bucket, 2, budget)) {
                only(header, [1,2,3,4])
                const index = requiredNum(header, 1), size = fields(header, 2, 5), cellCount = requiredNum(header, 4)
                if (size.length !== 1 || index >= count || seen.has(index) || optionalNum(header, 3, 0) !== 0) return unsupported()
                seen.set(index, cellCount)
              }
            }
            if (seen.size !== count) return invalid()
            return seen
          }
          expectedRows = readHeaders(rowBuckets.map(reference), rowCount)
          expectedColumns = readHeaders([reference(child(ds, 2, budget, true))], columns)
        }
        const merges = mergeTables ? decodeMergeRanges(model, ds, budget) : undefined
        const storage = child(ds, 3, budget, true)!
        if (strictTable) only(storage, [1,2])
        const tileSize = optionalNum(storage, 2, 256)
        if (tileSize < 1 || tileSize > 4096) return unsupported()
        const tileEntries = children(storage, 1, budget)
        if (tileEntries.length > 4096) return exceeded()
        if (strictTable) {
          const tree = child(ds, 9, budget, true)!; only(tree, [1])
          const columnTree = child(ds, 10, budget, true)!; only(columnTree, [])
          const tileIds = new Set(tileEntries.map((entry) => requiredNum(entry, 1)))
          const seen = new Set<number>()
          for (const node of children(tree, 1, budget)) {
            only(node, [1,2])
            const key = requiredNum(node, 1), tileId = requiredNum(node, 2)
            if (!tileIds.has(tileId) || seen.has(tileId) || key !== tileId * tileSize) return unsupported()
            seen.add(tileId)
          }
          if (seen.size !== tileIds.size || tileIds.size !== tileEntries.length) return invalid()
        }
        const stringRef = child(ds, 4, budget)
        const formatRef = validateFormats ? child(ds, 22, budget) : undefined
        let formats: Map<number, Message> | undefined
        const getFormats = (): Map<number, Message> => {
          if (formats) return formats
          const list = object(ref(formatRef, budget), 6005)
          const entries = children(list, 3, budget)
          const result = new Map<number, Message>()
          const seen = new Set<number>()
          for (const entry of entries) {
            const key = requiredNum(entry, 1)
            if (seen.has(key)) return invalid()
            seen.add(key)
            const value = child(entry, 6, budget)
            if (value) result.set(key, value)
          }
          formats = result
          return result
        }
        if (formatRef) getFormats()
        const validateFormat = (type: number, id: number | undefined): void => {
          if (id === undefined) return unsupported()
          const format = getFormats().get(id)
          if (!format) return invalid()
          // These are the complete wire fields of the measured automatic
          // decimal and plain text formats. Unknown fields are not ignored.
          if (type === 3) {
            if (format.some((f) => f.no !== 1) || requiredNum(format, 1) !== 260) return unsupported()
          } else {
            if (format.some((f) => ![1, 2, 4, 5].includes(f.no)) || requiredNum(format, 1) !== 256 || requiredNum(format, 2) !== 253 || requiredNum(format, 4) !== 0 || requiredNum(format, 5) !== 0) return unsupported()
          }
        }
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
        const actualColumns = strictTable ? new Uint32Array(columns) : undefined
        for (const tileEntry of tileEntries) {
          if (strictTable) only(tileEntry, [1,2])
          const tileId = requiredNum(tileEntry, 1)
          if (seenTiles.has(tileId)) return invalid()
          seenTiles.add(tileId)
          const tileObjectId = ref(child(tileEntry, 2, budget, true), budget)
          if (seenTileObjects.has(tileObjectId)) return invalid()
          seenTileObjects.add(tileObjectId)
          const tile = object(tileObjectId, 6002)
          if (strictTable) {
            only(tile, [1,2,3,4,5,6,7,8])
            if (requiredNum(tile, 6) !== 5 || requiredNum(tile, 7) !== 1 || optionalNum(tile, 8, 0) > 1) return unsupported()
          }
          tileCount++
          // In the measured v5 files this field is zero even for populated
          // tiles. Do not interpret it as a cell count or guess other variants.
          if (requiredNum(tile, 3) !== 0) return unsupported()
          const rowInfos = children(tile, 5, budget)
          if (requiredNum(tile, 4) !== rowInfos.length) return invalid()
          for (const row of rowInfos) {
            if (strictTable) {
              only(row, [1,2,3,4,5,6,7,8])
              if (requiredNum(row, 5) !== 5) return unsupported()
            }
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
            if (strictTable) {
              // Measured v5 files carry pre-BNC placeholders, not old cell
              // values: one 12-byte v4 empty record per occupied slot. Reject
              // ambiguous legacy data rather than choosing a buffer by guess.
              const legacy = blob(row, 3, true)!, legacyOffsets = blob(row, 4, true)!
              if (legacyOffsets.length !== offsets.length) return unsupported()
              let next = 0
              for (let col = 0; col < offsets.length / 2; col++) {
                const old = legacyOffsets[col * 2]! + legacyOffsets[col * 2 + 1]! * 256
                const current = offsets[col * 2]! + offsets[col * 2 + 1]! * 256
                if ((old === 0xffff) !== (current === 0xffff)) return unsupported()
                if (old === 0xffff) continue
                if (old !== next || next + 12 > legacy.length || legacy[next] !== 4) return unsupported()
                for (let byte = next + 1; byte < next + 12; byte++) if (legacy[byte] !== 0) return unsupported()
                next += 12
              }
              if (next !== legacy.length) return unsupported()
            }
            const starts: number[] = [], cellColumns: number[] = []
            for (let col = 0; col < offsets.length / 2; col++) {
              const offset = offsets[col * 2]! + offsets[col * 2 + 1]! * 256
              if (offset >= 0x8000) { if (offset !== 0xffff) return unsupported(); continue }
              if (col >= columns) return invalid()
              starts.push(offset * scale)
              if (actualColumns) actualColumns[col] = actualColumns[col]! + 1
              if (physicalTable || projection) cellColumns.push(col)
            }
            if (starts.length !== expected || (starts.length === 0 && storageBytes.length !== 0) || (starts.length && starts[0] !== 0)) return invalid()
            if (expectedRows && expectedRows.get(rowIndex) !== expected) return invalid()
            budget.records += starts.length
            if (budget.records > IWORK_GRAPH_LIMITS.records) return exceeded()
            for (let i = 0; i < starts.length; i++) {
              const start = starts[i]!, end = starts[i + 1] ?? storageBytes.length
              if (start >= end || end > storageBytes.length || end - start < 12) return invalid()
              const record = storageBytes.subarray(start, end)
              if (record[0] !== 5) return unsupported()
              const type = record[1]!, view = new DataView(record.buffer, record.byteOffset, record.byteLength), flags = view.getUint32(8, true)
              const selected = !projection || (projection.tableId === modelId.toString() && projection.columns.has(cellColumns[i]!))
              if ((flags & ~0x1fffff) !== 0 || (flags & 0xe00) !== 0) return unsupported()
              if (type !== 0 && type !== 2 && type !== 3) return unsupported()
              const valueFlags = flags & 0x1f
              if ((type === 0 && valueFlags !== 0) || (type === 2 && valueFlags !== 1) || (type === 3 && valueFlags !== 8)) return unsupported()
              let pos = 12, stringId: number | undefined, decimal: Uint8Array | undefined, formatId: number | undefined, suggestId: number | undefined
              if (validateFormats && selected && type !== 0) {
                const formatFlags = flags & 0x7e000
                if (formatFlags !== (type === 2 ? 0x2000 : 0x20000)) return unsupported()
              }
              for (let bit = 0; bit < WIDTHS.length; bit++) if (flags & (1 << bit)) {
                const size = WIDTHS[bit]!
                if (pos + size > record.length) return invalid()
                if (bit === 0) decimal = record.subarray(pos, pos + size)
                if (bit === 3) stringId = view.getUint32(pos, true)
                if (bit === 12) suggestId = view.getUint32(pos, true)
                if ((type === 2 && bit === 13) || (type === 3 && bit === 17)) formatId = view.getUint32(pos, true)
                pos += size
              }
              if (pos !== record.length) return unsupported()
              if (validateCombinations && selected) {
                const acceptedFlags = type === 0 ? 0 : type === 2 ? 0x2001 : 0x20008
                // The measured v5 literal subset uses suggest_id=1 for
                // numbers and =5 for text. Other IDs, styles, and unvalidated
                // combinations remain rejected; this does not authorize import.
                const knownSuggestion = flags === (acceptedFlags | 0x1000) && ((type === 2 && suggestId === 1) || (type === 3 && suggestId === 5))
                const extras = view.getUint16(6, true), canonicalExtras = type === 0 ? 0 : type === 2 ? 1 : 0x80
                if ((flags !== acceptedFlags && !knownSuggestion) || record[2] || record[3] || record[4] || record[5] || (extras !== 0 && extras !== canonicalExtras)) {
                  throw new IWorkGraphError('unsupported_cell_metadata')
                }
              }
              const numberValue = type === 2 && decimal ? exactDecimal(decimal) : undefined
              if (type === 2 && numberValue === undefined) return unsupported()
              if (type === 3 && (stringId === undefined || !getStrings().has(stringId))) return invalid()
              if (validateFormats && selected && type !== 0) validateFormat(type, formatId)
              if (physicalTable) {
                const value = type === 0 ? null : type === 2 ? numberValue! : getStrings().get(stringId!)!
                physicalTable.cells.push({ row: rowIndex, column: cellColumns[i]!, value })
              }
              if (type !== 0) nonempty++
            }
          }
        }
        if (seenRows.size !== rowCount) return invalid()
        if (expectedColumns && actualColumns) for (let column = 0; column < columns; column++) if (expectedColumns.get(column) !== actualColumns[column]) return invalid()
        if (mergeTables && merges && physicalTable) {
          validateIWorkMergeRanges({ rows: rowCount, columns, cells: physicalTable.cells }, merges)
          mergeTables.set(modelId.toString(), merges)
        }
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

/** Experimental format-only scan. It does not validate record combinations, merges, or authorize import. */
export function validateIWorkFormats(input: readonly IWorkIwaComponent[]): IWorkGraphSummary {
  return scanIWorkTables(input, undefined, true).summary
}

/** Strict record-combination check; does not validate table-level semantics or authorize import. */
export function validateIWorkCellCombinations(input: readonly IWorkIwaComponent[]): IWorkGraphSummary {
  return scanIWorkTables(input, undefined, true, undefined, true).summary
}

/**
 * Diagnostic only: validate the whole graph and supported merge ranges, and
 * apply strict format/record checks to chosen column indices of one table.
 * It does not validate all table semantics, return cells, or authorize import.
 * Column indexes are zero-based; the caller is responsible for choosing them.
 */
export function validateIWorkProjectedCellCombinations(input: readonly IWorkIwaComponent[], selection: { sheetId: string; tableId: string; columns: readonly number[] }): { summary: IWorkGraphSummary; selectedColumns: number } {
  try {
    if (!Array.isArray(input) || input.length > IWORK_GRAPH_LIMITS.components) return exceeded()
    let totalBytes = 0
    const snapshot = input.map((component) => {
      if (!component || typeof component.path !== 'string' || !(component.data instanceof Uint8Array)) return invalid()
      totalBytes += component.data.byteLength
      if (totalBytes > IWORK_GRAPH_LIMITS.componentBytes) return exceeded()
      return { path: component.path, data: new Uint8Array(component.data) }
    })
    if (!selection || typeof selection.sheetId !== 'string' || typeof selection.tableId !== 'string' || !Array.isArray(selection.columns)) throw new IWorkGraphError('invalid_selection')
    const inspection = scanIWorkTables(snapshot)
    const { table } = selectIWorkTable(inspection, selection)
    if (!selection.columns.length || selection.columns.length > table.columns) throw new IWorkGraphError('invalid_selection')
    const columns = new Set<number>()
    for (const column of selection.columns) {
      if (!Number.isSafeInteger(column) || column < 0 || column >= table.columns || columns.has(column)) throw new IWorkGraphError('invalid_selection')
      columns.add(column)
    }
    const physical = new Map<string, PhysicalTable>(), merges = new Map<string, IWorkMergeRange[]>()
    const summary = scanIWorkTables(snapshot, physical, true, merges, true, { tableId: table.id, columns }).summary
    return { summary, selectedColumns: columns.size }
  } catch (error) {
    if (error instanceof IWorkGraphError) throw error
    throw new IWorkGraphError('invalid_graph')
  }
}

/**
 * Research-only projection. In addition to record/format/merge checks, reject
 * the known active table-level category, filter, hidden, pivot and spill
 * encodings. Further table-level encodings have not yet been verified: do
 * not use this result as an import source or export it from the package root.
 */
export function readIWorkProjectedForResearch(input: readonly IWorkIwaComponent[], selection: { sheetId: string; tableId: string; columns: readonly number[] }): { table: IWorkTableDescriptor; cells: PhysicalCell[] } {
  try {
    if (!Array.isArray(input) || input.length > IWORK_GRAPH_LIMITS.components) return exceeded()
    let total = 0
    const snapshot = input.map((component) => {
      if (!component || typeof component.path !== 'string' || !(component.data instanceof Uint8Array)) return invalid()
      total += component.data.byteLength
      if (total > IWORK_GRAPH_LIMITS.componentBytes) return exceeded()
      return { path: component.path, data: new Uint8Array(component.data) }
    })
    if (!selection || typeof selection.sheetId !== 'string' || typeof selection.tableId !== 'string' || !Array.isArray(selection.columns)) throw new IWorkGraphError('invalid_selection')
    const { table } = selectIWorkTable(scanIWorkTables(snapshot), selection)
    const columns = new Set<number>()
    if (!selection.columns.length || selection.columns.length > table.columns) throw new IWorkGraphError('invalid_selection')
    for (const column of selection.columns) {
      if (!Number.isSafeInteger(column) || column < 0 || column >= table.columns || columns.has(column)) throw new IWorkGraphError('invalid_selection')
      columns.add(column)
    }
    const physical = new Map<string, PhysicalTable>(), merges = new Map<string, IWorkMergeRange[]>()
    scanIWorkTables(snapshot, physical, true, merges, true, { tableId: table.id, columns }, true)
    for (const range of merges.get(table.id) ?? []) for (const column of columns) {
      if (column >= range.column && column < range.column + range.columnCount && (column !== range.column || range.rowCount !== 1)) return unsupported()
    }
    const cells = physical.get(table.id)?.cells
    if (!cells) return invalid()
    return { table, cells: cells.filter((cell) => columns.has(cell.column)) }
  } catch (error) {
    if (error instanceof IWorkGraphError) throw error
    throw new IWorkGraphError('invalid_graph')
  }
}

/** Experimental merge scan for the measured formula encoding; no import authorization. */
export function validateIWorkMerges(input: readonly IWorkIwaComponent[]): { tables: number; merges: number } {
  const physical = new Map<string, PhysicalTable>(), merges = new Map<string, IWorkMergeRange[]>()
  const inspection = scanIWorkTables(input, physical, false, merges)
  return { tables: inspection.summary.tables, merges: [...merges.values()].reduce((n, list) => n + list.length, 0) }
}

/** Internal comparison helper; ranges are private document metadata. */
export function readIWorkMergesForResearch(input: readonly IWorkIwaComponent[], selection: IWorkTableSelection = {}): IWorkMergeRange[] {
  const physical = new Map<string, PhysicalTable>(), merges = new Map<string, IWorkMergeRange[]>()
  const inspection = scanIWorkTables(input, physical, false, merges)
  const { table } = selectIWorkTable(inspection, selection)
  const found = merges.get(table.id)
  if (!found) return invalid()
  return found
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
