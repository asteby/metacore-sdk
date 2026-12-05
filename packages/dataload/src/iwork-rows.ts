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
export type IWorkRowsErrorCode = 'invalid_table' | 'invalid_header' | 'identifier_requires_text' | 'invalid_identifier' | 'duplicate_identifier' | 'text_requires_text' | 'quantity_requires_number' | 'unsupported_merge' | 'unsupported_format' | 'limit_exceeded'

export class IWorkRowsError extends Error {
  constructor(public readonly code: IWorkRowsErrorCode) { super(code); this.name = 'IWorkRowsError' }
}

export interface IWorkRowsResult {
  /** Headers in the requested column order, with no trimming or renaming. */
  headers: string[]
  /** Zero-based source column indices, in the same order as headers. */
  sourceColumns: number[]
  /** Data starts after the first row; missing cells and opted-in markers are null. */
  rows: Record<string, string | number | null>[]
  /** Original data cells, before marker conversion, for local preview. */
  originalRows: Record<string, string | number | null>[]
  /** One entry per data row and column, kept separately from the JSON payload. */
  sourceKinds: IWorkSourceKind[][]
}

export interface IWorkMergeRange { row: number; column: number; rowCount: number; columnCount: number }

/** Explicit SDK-side mapping; it is not a kernel profile or a parser proof. */
export interface IWorkImportProfile {
  /** Reject empty, non-exact or duplicate identifiers in the source only. */
  requireUniqueIdentifiers?: boolean
  columns: readonly {
    sourceHeader: string
    role: 'identifier' | 'quantity' | 'text'
    /** Explicitly accept nonnegative safe integer literals without padding. */
    numericIdentifierPolicy?: 'safe_nonnegative_integer'
    /** Only quantity columns may map exact stored text markers to null. */
    missingTextValues?: readonly string[]
  }[]
}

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

export interface IWorkRowOptions { columns?: readonly number[]; textOnlyColumns?: readonly number[] }
interface IWorkInternalRowOptions extends IWorkRowOptions { missingTextByColumn?: readonly { column: number; values: readonly string[] }[] }

function convertTable(table: IWorkSourceTable, options: IWorkInternalRowOptions = {}): IWorkRowsResult {
  const fail = (code: IWorkRowsErrorCode): never => { throw new IWorkRowsError(code) }
  if (!table || !Number.isSafeInteger(table.rows) || !Number.isSafeInteger(table.columns) || table.rows < 1 || table.columns < 1 || !Array.isArray(table.cells)) return fail('invalid_table')
  if (table.rows > 100000 || table.columns > 1000 || table.rows * table.columns > 250000 || table.cells.length > 250000) return fail('limit_exceeded')
  if (options.columns !== undefined && !Array.isArray(options.columns)) return fail('invalid_table')
  const sourceColumns = options.columns === undefined ? Array.from({ length: table.columns }, (_, i) => i) : [...options.columns]
  if (!sourceColumns.length || sourceColumns.length > table.columns) return fail('invalid_table')
  const selected = new Set<number>()
  for (const col of sourceColumns) {
    if (!Number.isSafeInteger(col) || col < 0 || col >= table.columns || selected.has(col)) return fail('invalid_table')
    selected.add(col)
  }
  if (options.textOnlyColumns !== undefined && !Array.isArray(options.textOnlyColumns)) return fail('invalid_table')
  const textOnly = new Set<number>()
  for (const col of options.textOnlyColumns ?? []) {
    if (!Number.isSafeInteger(col) || !selected.has(col) || textOnly.has(col)) return fail('invalid_table')
    textOnly.add(col)
  }
  if (options.missingTextByColumn !== undefined && !Array.isArray(options.missingTextByColumn)) return fail('invalid_table')
  const missingText = new Map<number, Set<string>>()
  let markerCount = 0
  for (const mapping of options.missingTextByColumn ?? []) {
    if (!mapping || !Number.isSafeInteger(mapping.column) || !selected.has(mapping.column) || missingText.has(mapping.column) || !Array.isArray(mapping.values)) return fail('invalid_table')
    const markers = new Set<string>()
    for (const marker of mapping.values) {
      if (++markerCount > 128) return fail('limit_exceeded')
      if (typeof marker !== 'string' || marker.length > 256 || markers.has(marker)) return fail('invalid_table')
      markers.add(marker)
    }
    missingText.set(mapping.column, markers)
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
  for (const column of sourceColumns) {
    const value = grid[0]![column]!
    if (typeof value !== 'string' || !value.trim() || seenHeaders.has(value) || value === '__proto__' || value === 'constructor' || value === 'prototype') return fail('invalid_header')
    seenHeaders.add(value)
    headers.push(value)
  }
  const rows: IWorkRowsResult['rows'] = [], originalRows: IWorkRowsResult['originalRows'] = [], sourceKinds: IWorkSourceKind[][] = []
  for (let r = 1; r < table.rows; r++) {
    const output = Object.create(null) as Record<string, string | number | null>
    const original = Object.create(null) as Record<string, string | number | null>
    const kinds: IWorkSourceKind[] = []
    for (let i = 0; i < sourceColumns.length; i++) {
      const c = sourceColumns[i]!
      const value = grid[r]![c]!
      if (typeof value === 'number' && textOnly.has(c)) return fail('identifier_requires_text')
      original[headers[i]!] = value
      output[headers[i]!] = typeof value === 'string' && missingText.get(c)?.has(value) ? null : value
      kinds.push(value === null ? 'missing' : typeof value === 'string' ? 'text' : 'number')
    }
    rows.push(output)
    originalRows.push(original)
    sourceKinds.push(kinds)
  }
  return { headers, sourceColumns, rows, originalRows, sourceKinds }
}

/** Convert an independently validated table without changing any text. */
export function iworkTableToRows(table: IWorkSourceTable, options: IWorkRowOptions = {}): IWorkRowsResult {
  if (!options || typeof options !== 'object' || Object.keys(options).some((key) => key !== 'columns' && key !== 'textOnlyColumns')) throw new IWorkRowsError('invalid_table')
  return convertTable(table, { columns: options.columns, textOnlyColumns: options.textOnlyColumns })
}

/** Internal comparison helper, excluded from the package root. */
export function iworkTableToRowsForResearch(table: IWorkSourceTable, options: IWorkInternalRowOptions): IWorkRowsResult {
  return convertTable(table, options)
}

/**
 * Apply an explicit profile to an independently validated physical table.
 * Exact header matches are required; no name guessing or global marker mapping.
 */
export function iworkTableToProfileRows(table: IWorkSourceTable, profile: IWorkImportProfile): IWorkRowsResult {
  const fail = (code: IWorkRowsErrorCode): never => { throw new IWorkRowsError(code) }
  if (!table || !Number.isSafeInteger(table.rows) || !Number.isSafeInteger(table.columns) || table.rows < 1 || table.columns < 1 || !Array.isArray(table.cells) || !profile || !Array.isArray(profile.columns) || !profile.columns.length || Object.keys(profile).some((key) => key !== 'columns' && key !== 'requireUniqueIdentifiers') || (profile.requireUniqueIdentifiers !== undefined && typeof profile.requireUniqueIdentifiers !== 'boolean')) return fail('invalid_table')
  if (table.rows > 100000 || table.columns > 1000 || table.rows * table.columns > 250000 || table.cells.length > 250000 || profile.columns.length > table.columns) return fail('limit_exceeded')
  const headers = new Map<string, number[]>()
  for (const cell of table.cells) {
    if (!cell || cell.row !== 0 || typeof cell.value !== 'string') continue
    if (!Number.isSafeInteger(cell.column) || cell.column < 0 || cell.column >= table.columns) return fail('invalid_table')
    if (cell.value.length > 4 * 1024 * 1024) return fail('limit_exceeded')
    const columns = headers.get(cell.value) ?? []
    columns.push(cell.column)
    headers.set(cell.value, columns)
  }
  const columns: number[] = [], textOnlyColumns: number[] = [], missingTextByColumn: { column: number; values: readonly string[] }[] = []
  const used = new Set<number>()
  for (const mapping of profile.columns) {
    if (!mapping || typeof mapping.sourceHeader !== 'string' || !mapping.sourceHeader.trim() || !['identifier', 'quantity', 'text'].includes(mapping.role) || Object.keys(mapping).some((key) => !['sourceHeader', 'role', 'missingTextValues', 'numericIdentifierPolicy'].includes(key))) return fail('invalid_table')
    if (mapping.role !== 'quantity' && mapping.missingTextValues !== undefined) return fail('invalid_table')
    if (mapping.numericIdentifierPolicy !== undefined && (mapping.role !== 'identifier' || mapping.numericIdentifierPolicy !== 'safe_nonnegative_integer')) return fail('invalid_table')
    const found = headers.get(mapping.sourceHeader)
    if (!found || found.length !== 1 || used.has(found[0]!)) return fail('invalid_header')
    const column = found[0]!
    used.add(column); columns.push(column)
    if (mapping.role === 'identifier' && mapping.numericIdentifierPolicy === undefined) textOnlyColumns.push(column)
    if (mapping.role === 'quantity' && mapping.missingTextValues !== undefined) missingTextByColumn.push({ column, values: mapping.missingTextValues })
  }
  const result = convertTable(table, { columns, textOnlyColumns, missingTextByColumn })
  const identifiers = profile.columns.flatMap((entry, i) => entry.role === 'identifier' ? [i] : [])
  if (profile.requireUniqueIdentifiers && identifiers.length !== 1) return fail('invalid_table')
  const seenIdentifiers = new Set<string>()
  for (const row of result.rows) for (let i = 0; i < profile.columns.length; i++) {
    const header = result.headers[i]!, mapping = profile.columns[i]!, role = mapping.role
    let value = row[header]!
    if (role === 'identifier' && typeof value === 'number') {
      if (mapping.numericIdentifierPolicy !== 'safe_nonnegative_integer' || !Number.isSafeInteger(value) || value < 0 || Object.is(value, -0)) return fail('invalid_identifier')
      value = String(value)
      row[header] = value
    }
    if (role === 'identifier' && profile.requireUniqueIdentifiers) {
      if (typeof value !== 'string' || !value || value !== value.trim()) return fail('invalid_identifier')
      if (seenIdentifiers.has(value)) return fail('duplicate_identifier')
      seenIdentifiers.add(value)
    }
    if (role === 'text' && typeof value === 'number') return fail('text_requires_text')
    if (role === 'quantity' && typeof value === 'string') return fail('quantity_requires_number')
  }
  return result
}
