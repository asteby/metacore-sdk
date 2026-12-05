import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { iworkTableToRows, IWorkRowsError, validateIWorkBasicFormat, validateIWorkMergeRanges, type IWorkSourceTable } from './iwork-rows'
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
    const converted = iworkTableToRows(table(), { textOnlyColumns: [0], missingTextValues: ['#N/D'] })
    expect(JSON.parse(JSON.stringify(converted.rows))).toEqual([
      { sku: '00012', price: 0, note: null },
      { sku: '456', price: null, note: '' },
      { sku: null, price: null, note: null },
    ])
    expect(converted.sourceKinds[0]).toEqual(['text', 'number', 'text'])
    expect(converted.sourceKinds[1]).toEqual(['text', 'missing', 'text'])
    expect(iworkTableToRows(table()).rows[0]?.note).toBe('#N/D')
    expect(() => iworkTableToRows(table(), { missingTextValues: ['#N/D', '#N/D'] })).toThrow('invalid_table')
    expect(() => iworkTableToRows(table(), { missingTextValues: ['x'.repeat(257)] })).toThrow('invalid_table')
    expect(() => iworkTableToRows(table(), { missingTextValues: Array(129).fill('x') })).toThrow('limit_exceeded')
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
    const normalized = iworkTableToRows({ ...first.table, cells: first.cells }, { missingTextValues: ['#N/D'], textOnlyColumns: [0] })
    expect(normalized.rows[0]).toMatchObject({ column_0: '00012', column_1: 0 })
    expect(normalized.rows[1]).toMatchObject({ column_0: null, column_1: null })
    expect(normalized.sourceKinds[1]).toEqual(['text', 'missing'])
  })
})
