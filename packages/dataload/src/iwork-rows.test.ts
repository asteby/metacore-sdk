import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { iworkTableToProfileRows, iworkTableToRows, iworkTableToRowsForResearch, IWorkRowsError, validateIWorkBasicFormat, validateIWorkMergeRanges, type IWorkImportProfile, type IWorkSourceTable } from './iwork-rows'
import { extractBoundedIWorkIwa } from './iwork-zip'
import { inspectIWorkTables, readIWorkPhysicalCellsForResearch } from './iwork-graph'

const table = (): IWorkSourceTable => ({
  rows: 4, columns: 3,
  cells: [
    { row: 0, column: 0, value: 'sku' }, { row: 0, column: 1, value: 'price' }, { row: 0, column: 2, value: 'note' },
    { row: 1, column: 0, value: '00012' }, { row: 1, column: 1, value: 0 }, { row: 1, column: 2, value: '#N/D' },
    { row: 2, column: 0, value: '456' }, { row: 2, column: 2, value: '' },
  ],
})

describe('typed iWork row conversion', () => {
  it('keeps numbers, strings, nulls and source kinds through JSON', () => {
    const converted = iworkTableToRows(table(), { textOnlyColumns: [0] })
    expect(JSON.parse(JSON.stringify(converted.rows))).toEqual([
      { sku: '00012', price: 0, note: '#N/D' },
      { sku: '456', price: null, note: '' },
      { sku: null, price: null, note: null },
    ])
    expect(converted.sourceKinds).toEqual([
      ['text', 'number', 'text'], ['text', 'missing', 'text'], ['missing', 'missing', 'missing'],
    ])
  })

  it('maps an explicitly configured missing marker to null without converting zero or losing the source kind', () => {
    const converted = iworkTableToRowsForResearch(table(), { textOnlyColumns: [0], missingTextByColumn: [{ column: 2, values: ['#N/D'] }] })
    expect(JSON.parse(JSON.stringify(converted.rows))).toEqual([
      { sku: '00012', price: 0, note: null },
      { sku: '456', price: null, note: '' },
      { sku: null, price: null, note: null },
    ])
    expect(converted.sourceKinds[0]).toEqual(['text', 'number', 'text'])
    expect(converted.sourceKinds[1]).toEqual(['text', 'missing', 'text'])
    expect(converted.originalRows[0]).toMatchObject({ sku: '00012', price: 0, note: '#N/D' })
    const mixed = table(); mixed.cells = [...mixed.cells, { row: 3, column: 0, value: '#N/D' }]
    const projected = iworkTableToRowsForResearch(mixed, { missingTextByColumn: [{ column: 2, values: ['#N/D'] }] })
    expect(projected.rows[3 - 1]?.sku).toBe('#N/D')
    expect(projected.originalRows[0]?.note).toBe('#N/D')
    expect(iworkTableToRows(table()).rows[0]?.note).toBe('#N/D')
    expect(() => iworkTableToRows(table(), { missingTextByColumn: [{ column: 2, values: ['#N/D'] }] } as never)).toThrow('invalid_table')
    expect(() => iworkTableToRowsForResearch(table(), { missingTextByColumn: [{ column: 2, values: ['#N/D', '#N/D'] }] })).toThrow('invalid_table')
    expect(() => iworkTableToRowsForResearch(table(), { missingTextByColumn: [{ column: 2, values: ['x'.repeat(257)] }] })).toThrow('invalid_table')
    expect(() => iworkTableToRowsForResearch(table(), { missingTextByColumn: [{ column: 3, values: ['#N/D'] }] })).toThrow('invalid_table')
    expect(() => iworkTableToRowsForResearch(table(), { missingTextByColumn: [{ column: 2, values: ['#N/D'] }, { column: 2, values: [] }] })).toThrow('invalid_table')
    expect(() => iworkTableToRowsForResearch(table(), { missingTextByColumn: [{ column: 2, values: Array.from({ length: 129 }, (_, i) => `${i}`) }] })).toThrow('limit_exceeded')
  })

  it('projects only explicit columns while retaining original rows and source-column mapping', () => {
    const result = iworkTableToRowsForResearch(table(), { columns: [2, 0], textOnlyColumns: [0], missingTextByColumn: [{ column: 2, values: ['#N/D'] }] })
    expect(result.headers).toEqual(['note', 'sku'])
    expect(result.sourceColumns).toEqual([2, 0])
    expect(result.rows[0]).toEqual({ note: null, sku: '00012' })
    expect(result.originalRows[0]).toEqual({ note: '#N/D', sku: '00012' })
    expect(result.sourceKinds[0]).toEqual(['text', 'text'])
    expect('price' in result.rows[0]!).toBe(false)
    for (const columns of [[], [0, 0], [-1], [3]]) {
      expect(() => iworkTableToRows(table(), { columns })).toThrow('invalid_table')
    }
    expect(() => iworkTableToRows(table(), { columns: [0], textOnlyColumns: [1] })).toThrow('invalid_table')
    expect(() => iworkTableToRowsForResearch(table(), { columns: [0], missingTextByColumn: [{ column: 2, values: ['#N/D'] }] })).toThrow('invalid_table')
    const malformed = table(); malformed.cells = [...malformed.cells, { row: 0, column: 2, value: 'duplicate' }]
    expect(() => iworkTableToRows(malformed, { columns: [0] })).toThrow('invalid_table')
  })

  it('applies an explicit profile marker only to a mapped quantity column', () => {
    const profile: IWorkImportProfile = { columns: [
      { sourceHeader: 'sku', role: 'identifier' },
      { sourceHeader: 'price', role: 'quantity', missingTextValues: ['#N/D'] },
      { sourceHeader: 'note', role: 'text' },
    ] }
    const input = table(); input.cells = [...input.cells, { row: 2, column: 1, value: '#N/D' }]
    const result = iworkTableToProfileRows(input, profile)
    expect(result.rows[0]).toEqual({ sku: '00012', price: 0, note: '#N/D' })
    expect(result.rows[1]).toEqual({ sku: '456', price: null, note: '' })
    expect(result.originalRows[1]).toEqual({ sku: '456', price: '#N/D', note: '' })
    expect(result.sourceKinds[1]).toEqual(['text', 'text', 'text'])
    expect(() => iworkTableToProfileRows(input, { columns: [{ sourceHeader: 'price', role: 'quantity' }] })).toThrow('quantity_requires_number')
    expect(() => iworkTableToProfileRows(input, { columns: [{ sourceHeader: 'note', role: 'text', missingTextValues: ['#N/D'] }] })).toThrow('invalid_table')
    expect(() => iworkTableToProfileRows(input, { columns: [{ sourceHeader: 'missing', role: 'quantity' }] })).toThrow('invalid_header')
    expect(() => iworkTableToProfileRows(input, { columns: [{ sourceHeader: 'sku', role: 'identifier' }, { sourceHeader: 'sku', role: 'text' }] })).toThrow('invalid_header')
    const numericId = table(); numericId.cells = [...numericId.cells, { row: 3, column: 0, value: 456 }]
    expect(() => iworkTableToProfileRows(numericId, profile)).toThrow('identifier_requires_text')
    const numericText = table(); numericText.cells = [...numericText.cells, { row: 3, column: 2, value: 456 }]
    expect(() => iworkTableToProfileRows(numericText, profile)).toThrow('text_requires_text')
    const otherQuantity = table(); otherQuantity.cells = [...otherQuantity.cells, { row: 3, column: 1, value: '123' }]
    expect(() => iworkTableToProfileRows(otherQuantity, profile)).toThrow('quantity_requires_number')
    const ambiguous = table(); ambiguous.cells = ambiguous.cells.map((cell) => cell.row === 0 && cell.column === 1 ? { ...cell, value: 'sku' } : cell)
    expect(() => iworkTableToProfileRows(ambiguous, profile)).toThrow('invalid_header')
  })

  it('fails on numeric identifiers without leaking values', () => {
    const input = table(); input.cells = [...input.cells, { row: 3, column: 0, value: 456 }]
    try { iworkTableToRows(input, { textOnlyColumns: [0] }) } catch (error) {
      expect(error).toBeInstanceOf(IWorkRowsError)
      expect(String(error)).toBe('IWorkRowsError: identifier_requires_text')
      return
    }
    throw new Error('expected rejection')
  })

  it('accepts explicitly permitted integer identifiers exactly and retains their original types', () => {
    const input: IWorkSourceTable = { rows: 5, columns: 1, cells: [
      { row: 0, column: 0, value: 'sku' }, { row: 1, column: 0, value: '00012' },
      { row: 2, column: 0, value: 456 }, { row: 3, column: 0, value: 0 },
      { row: 4, column: 0, value: Number.MAX_SAFE_INTEGER },
    ] }
    const profile: IWorkImportProfile = { requireUniqueIdentifiers: true, columns: [{ sourceHeader: 'sku', role: 'identifier', numericIdentifierPolicy: 'safe_nonnegative_integer' }] }
    const result = iworkTableToProfileRows(input, profile)
    expect(result.rows.map((row) => row.sku)).toEqual(['00012', '456', '0', String(Number.MAX_SAFE_INTEGER)])
    expect(result.originalRows.map((row) => row.sku)).toEqual(['00012', 456, 0, Number.MAX_SAFE_INTEGER])
    expect(result.sourceKinds.map((row) => row[0])).toEqual(['text', 'number', 'number', 'number'])
    for (const value of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      const invalid = { ...input, cells: input.cells.map((cell) => cell.row === 2 ? { ...cell, value } : cell) }
      expect(() => iworkTableToProfileRows(invalid, profile)).toThrow('invalid_identifier')
    }
    for (const value of [null, '', '  ', ' x', 'x ']) {
      const invalid = { ...input, cells: input.cells.map((cell) => cell.row === 2 ? { ...cell, value } : cell) }
      expect(() => iworkTableToProfileRows(invalid, profile)).toThrow('invalid_identifier')
    }
    const duplicate = { ...input, cells: input.cells.map((cell) => cell.row === 1 ? { ...cell, value: '456' } : cell) }
    expect(() => iworkTableToProfileRows(duplicate, profile)).toThrow(/^duplicate_identifier$|IWorkRowsError: duplicate_identifier/)
    expect(() => iworkTableToProfileRows(input, { columns: [{ sourceHeader: 'sku', role: 'text', numericIdentifierPolicy: 'safe_nonnegative_integer' }] })).toThrow('invalid_table')
    expect(() => iworkTableToProfileRows(input, { columns: [{ sourceHeader: 'sku', role: 'identifier', numericIdentifierPolicy: 'other' as never }] })).toThrow('invalid_table')
    expect(() => iworkTableToProfileRows(input, { requireUniqueIdentifiers: true, columns: [{ sourceHeader: 'sku', role: 'text' }] })).toThrow('invalid_table')
  })

  it('rejects ambiguous headers, duplicate or invalid cells, and excessive dimensions', () => {
    for (const value of ['', '  ', '__proto__', 'constructor', 'prototype', 'sku', null, 1]) {
      const input = table(); input.cells = input.cells.map((cell) => cell.row === 0 && cell.column === 1 ? { ...cell, value } : cell)
      expect(() => iworkTableToRows(input)).toThrow('invalid_header')
    }
    for (const value of [NaN, Infinity, -0]) {
      const input = table(); input.cells = [...input.cells, { row: 3, column: 0, value }]
      expect(() => iworkTableToRows(input)).toThrow('invalid_table')
    }
    const duplicate = table(); duplicate.cells = [...duplicate.cells, duplicate.cells[0]!]
    expect(() => iworkTableToRows(duplicate)).toThrow('invalid_table')
    expect(() => iworkTableToRows({ rows: 100000, columns: 1000, cells: [] })).toThrow('limit_exceeded')
    expect(() => iworkTableToRows(table(), { textOnlyColumns: [3] })).toThrow('invalid_table')
    const oversized = table(); oversized.cells = [...oversized.cells, { row: 3, column: 0, value: 'x'.repeat(4 * 1024 * 1024 + 1) }]
    expect(() => iworkTableToRows(oversized)).toThrow('limit_exceeded')
  })

  it('accepts only disjoint data merges with no covered values', () => {
    const input = table()
    const valid = { row: 2, column: 0, rowCount: 2, columnCount: 1 }
    expect(() => validateIWorkMergeRanges(input, [valid])).not.toThrow()
    for (const ranges of [
      [{ ...valid, row: 0 }],
      [{ ...valid, rowCount: 3 }],
      [{ ...valid, rowCount: 1 }],
      [{ row: 1, column: 0, rowCount: 1, columnCount: 2 }],
      [valid, valid],
      [{ ...valid, column: -1 }],
    ]) expect(() => validateIWorkMergeRanges(input, ranges)).toThrow('unsupported_merge')
    const covered = table(); covered.cells = [...covered.cells, { row: 3, column: 0, value: '' }]
    expect(() => validateIWorkMergeRanges(covered, [valid])).toThrow('unsupported_merge')
  })

  it('permits only explicitly decoded plain text and automatic number formats', () => {
    expect(() => validateIWorkBasicFormat('text', { kind: 'text' })).not.toThrow()
    expect(() => validateIWorkBasicFormat('number', { kind: 'number', decimals: 'auto', thousandsSeparator: false, negativeStyle: 0 })).not.toThrow()
    for (const format of [undefined, { kind: 'text' }, { kind: 'number', decimals: 2 }, { kind: 'number', thousandsSeparator: true }, { kind: 'number', leadingZeros: 5 }, { kind: 'percentage' }, { kind: 'number', extra: undefined }]) {
      expect(() => validateIWorkBasicFormat('number', format)).toThrow('unsupported_format')
    }
    expect(() => validateIWorkBasicFormat('text', { kind: 'text', custom: 'hidden' })).toThrow('unsupported_format')
  })

  it('converts each explicitly selected synthetic table and preserves cell types', () => {
    const components = extractBoundedIWorkIwa(readFileSync(new URL('./__fixtures__/iwork/synthetic-rows-multitable.numbers', import.meta.url)))
    const inspection = inspectIWorkTables(components)
    expect(inspection.sheets).toHaveLength(1)
    const sheet = inspection.sheets[0]!
    expect(sheet.tables).toHaveLength(2)
    expect(() => readIWorkPhysicalCellsForResearch(components, { sheetId: sheet.id })).toThrow('selection_required')
    const results = sheet.tables.map((table) => {
      const physical = readIWorkPhysicalCellsForResearch(components, { sheetId: sheet.id, tableId: table.id })
      return iworkTableToRows({ ...physical.table, cells: physical.cells })
    })
    expect(results[0]!.rows[0]).toMatchObject({ column_0: '00012', column_1: 0 })
    expect(results[0]!.rows[1]).toMatchObject({ column_0: '#N/D', column_1: null })
    expect(results[0]!.sourceKinds[0]).toEqual(['text', 'number'])
    expect(results[1]!.rows[0]).toMatchObject({ column_0: 'other', column_1: 456 })
    const first = readIWorkPhysicalCellsForResearch(components, { sheetId: sheet.id, tableId: sheet.tables[0]!.id })
    expect(() => validateIWorkMergeRanges({ ...first.table, cells: first.cells }, [{ row: 3, column: 1, rowCount: 2, columnCount: 1 }])).not.toThrow()
    const normalized = iworkTableToRowsForResearch({ ...first.table, cells: first.cells }, { missingTextByColumn: [{ column: 0, values: ['#N/D'] }], textOnlyColumns: [0] })
    expect(normalized.rows[0]).toMatchObject({ column_0: '00012', column_1: 0 })
    expect(normalized.rows[1]).toMatchObject({ column_0: null, column_1: null })
    expect(normalized.sourceKinds[1]).toEqual(['text', 'missing'])
    expect(normalized.originalRows[1]).toMatchObject({ column_0: '#N/D', column_1: null })
  })
})
