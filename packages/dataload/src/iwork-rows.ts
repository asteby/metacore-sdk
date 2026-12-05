/** A physical cell after the caller has independently validated the document semantics. */
export interface IWorkSourceCell {
  row: number
  column: number
  value: string | number | null
}

export interface IWorkSourceTable {
  rows: number
  columns: number
  cells: readonly IWorkSourceCell[]
}

export type IWorkSourceKind = 'missing' | 'text' | 'number'
export type IWorkRowsErrorCode = 'invalid_table' | 'invalid_header' | 'identifier_requires_text' | 'unsupported_merge' | 'unsupported_format' | 'limit_exceeded'

export class IWorkRowsError extends Error {
  constructor(public readonly code: IWorkRowsErrorCode) { super(code); this.name = 'IWorkRowsError' }
}

export interface IWorkRowsResult {
  /** Indexed in the same order as the source table, with no trimming or renaming. */
  headers: string[]
  /** Data starts after the first row; missing cells and opted-in markers are null. */
  rows: Record<string, string | number | null>[]
  /** One entry per data row and column, kept separately from the JSON payload. */
  sourceKinds: IWorkSourceKind[][]
}

export interface IWorkMergeRange { row: number; column: number; rowCount: number; columnCount: number }

/**
 * Validate a losslessly decoded format descriptor, not an unchecked library's
 * partial rendering of one. The supported subset is plain text or automatic
 * decimal numbers without grouping or custom formatting. Missing descriptors
 * are rejected because their effective inherited format is not known here.
 */
export function validateIWorkBasicFormat(valueType: 'text' | 'number', format: unknown): void {
  const fail = (): never => { throw new IWorkRowsError('unsupported_format') }
  if (!format || typeof format !== 'object' || Array.isArray(format)) return fail()
  const obj = format as Record<string, unknown>
  if (valueType === 'text') {
    if (obj.kind !== 'text' || Object.keys(obj).some((key) => key !== 'kind')) return fail()
  } else if (valueType === 'number') {
    if (obj.kind !== 'number' || Object.keys(obj).some((key) => !['kind', 'decimals', 'thousandsSeparator', 'negativeStyle'].includes(key))) return fail()
    if (obj.decimals !== undefined && obj.decimals !== 'auto') return fail()
    if (obj.thousandsSeparator !== undefined && obj.thousandsSeparator !== false) return fail()
    if (obj.negativeStyle !== undefined && obj.negativeStyle !== 0) return fail()
  } else return fail()
}

/**
 * Validate an already decoded COMPLETE list of merge ranges. Covered data
 * must be missing and merges may not touch headers. This function does not
 * discover merges in an archive; a caller must validate that list separately.
 */
export function validateIWorkMergeRanges(table: IWorkSourceTable, ranges: readonly IWorkMergeRange[]): void {
  const fail = (code: IWorkRowsErrorCode): never => { throw new IWorkRowsError(code) }
  if (!table || !Number.isSafeInteger(table.rows) || !Number.isSafeInteger(table.columns) || table.rows < 1 || table.columns < 1 || !Array.isArray(table.cells) || !Array.isArray(ranges)) return fail('invalid_table')
  if (table.rows > 100000 || table.columns > 1000 || table.rows * table.columns > 250000 || table.cells.length > 250000 || ranges.length > 250000) return fail('limit_exceeded')
  const cells = new Map<number, string | number | null>()
  for (const cell of table.cells) {
    if (!cell || !Number.isSafeInteger(cell.row) || !Number.isSafeInteger(cell.column) || cell.row < 0 || cell.row >= table.rows || cell.column < 0 || cell.column >= table.columns) return fail('invalid_table')
    if (cell.value !== null && typeof cell.value !== 'string' && (typeof cell.value !== 'number' || !Number.isFinite(cell.value) || Object.is(cell.value, -0))) return fail('invalid_table')
    const key = cell.row * table.columns + cell.column
    if (cells.has(key)) return fail('invalid_table')
    cells.set(key, cell.value)
  }
  const occupied = new Set<number>()
  for (const range of ranges) {
    if (!range || !Number.isSafeInteger(range.row) || !Number.isSafeInteger(range.column) || !Number.isSafeInteger(range.rowCount) || !Number.isSafeInteger(range.columnCount) || range.row < 0 || range.column < 0 || range.rowCount < 1 || range.columnCount < 1 || range.rowCount > table.rows - range.row || range.columnCount > table.columns - range.column || range.rowCount * range.columnCount < 2) return fail('unsupported_merge')
    if (range.row === 0) return fail('unsupported_merge')
    for (let row = range.row; row < range.row + range.rowCount; row++) for (let col = range.column; col < range.column + range.columnCount; col++) {
      const key = row * table.columns + col
      if (occupied.has(key)) return fail('unsupported_merge')
      occupied.add(key)
      if ((row !== range.row || col !== range.column) && cells.get(key) != null) return fail('unsupported_merge')
    }
  }
}

/**
 * Convert a semantically validated physical table to JSON-compatible rows.
 * This does not validate Numbers formats, merges, categories or parser output.
 * Hosts must identify columns that cannot safely accept a numeric identifier.
 * A text marker becomes null only if the caller explicitly opts into it; the
 * source kind remains `text` so a mapped marker differs from a missing cell.
 */
export function iworkTableToRows(table: IWorkSourceTable, options: { textOnlyColumns?: readonly number[]; missingTextValues?: readonly string[] } = {}): IWorkRowsResult {
  const fail = (code: IWorkRowsErrorCode): never => { throw new IWorkRowsError(code) }
  if (!table || !Number.isSafeInteger(table.rows) || !Number.isSafeInteger(table.columns) || table.rows < 1 || table.columns < 1 || !Array.isArray(table.cells)) return fail('invalid_table')
  if (table.rows > 100000 || table.columns > 1000 || table.rows * table.columns > 250000 || table.cells.length > 250000) return fail('limit_exceeded')
  const textOnly = new Set<number>()
  for (const col of options.textOnlyColumns ?? []) {
    if (!Number.isSafeInteger(col) || col < 0 || col >= table.columns || textOnly.has(col)) return fail('invalid_table')
    textOnly.add(col)
  }
  if (options.missingTextValues !== undefined && !Array.isArray(options.missingTextValues)) return fail('invalid_table')
  const missingText = new Set<string>()
  if ((options.missingTextValues?.length ?? 0) > 128) return fail('limit_exceeded')
  for (const marker of options.missingTextValues ?? []) {
    if (typeof marker !== 'string' || marker.length > 256 || missingText.has(marker)) return fail('invalid_table')
    missingText.add(marker)
  }
  const grid: (string | number | null)[][] = Array.from({ length: table.rows }, () => Array(table.columns).fill(null))
  const seen = new Set<number>()
  let textUnits = 0
  for (const cell of table.cells) {
    if (!cell || !Number.isSafeInteger(cell.row) || !Number.isSafeInteger(cell.column) || cell.row < 0 || cell.row >= table.rows || cell.column < 0 || cell.column >= table.columns) return fail('invalid_table')
    if (cell.value !== null && typeof cell.value !== 'string' && (typeof cell.value !== 'number' || !Number.isFinite(cell.value) || Object.is(cell.value, -0))) return fail('invalid_table')
    if (typeof cell.value === 'string') {
      textUnits += cell.value.length
      if (textUnits > 4 * 1024 * 1024) return fail('limit_exceeded')
    }
    const index = cell.row * table.columns + cell.column
    if (seen.has(index)) return fail('invalid_table')
    seen.add(index)
    grid[cell.row]![cell.column] = cell.value
  }
  const headers: string[] = []
  const seenHeaders = new Set<string>()
  for (const value of grid[0]!) {
    if (typeof value !== 'string' || !value.trim() || seenHeaders.has(value) || value === '__proto__' || value === 'constructor' || value === 'prototype') return fail('invalid_header')
    seenHeaders.add(value)
    headers.push(value)
  }
  const rows: IWorkRowsResult['rows'] = [], sourceKinds: IWorkSourceKind[][] = []
  for (let r = 1; r < table.rows; r++) {
    const output = Object.create(null) as Record<string, string | number | null>
    const kinds: IWorkSourceKind[] = []
    for (let c = 0; c < table.columns; c++) {
      const value = grid[r]![c]!
      if (typeof value === 'number' && textOnly.has(c)) return fail('identifier_requires_text')
      output[headers[c]!] = typeof value === 'string' && missingText.has(value) ? null : value
      kinds.push(value === null ? 'missing' : typeof value === 'string' ? 'text' : 'number')
    }
    rows.push(output)
    sourceKinds.push(kinds)
  }
  return { headers, rows, sourceKinds }
}
