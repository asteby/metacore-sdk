import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { extractBoundedIWorkIwa } from './iwork-zip'
import { inspectIWorkTables } from './iwork-graph'
import { prepareIWorkPreview } from './iwork-preview'
import type { IWorkImportProfile } from './iwork-rows'

export const syntheticProfile: IWorkImportProfile = { requireUniqueIdentifiers: true, columns: [
  { sourceHeader: 'SKU', role: 'identifier', numericIdentifierPolicy: 'safe_nonnegative_integer' },
  { sourceHeader: 'Description', role: 'text' },
  { sourceHeader: 'Quantity', role: 'quantity', missingTextValues: ['#N/D'] },
  { sourceHeader: 'Reserve', role: 'quantity', missingTextValues: ['#N/D'] },
] }

describe('restricted Numbers preview', () => {
  it('requires an explicit table and projects typed cells from either synthetic table', () => {
    const bytes = readFileSync(new URL('./__fixtures__/iwork/synthetic-preview-multitable.numbers', import.meta.url))
    const sheet = inspectIWorkTables(extractBoundedIWorkIwa(bytes)).sheets[0]!
    expect(sheet.tables).toHaveLength(2)
    for (const table of sheet.tables) {
      const result = prepareIWorkPreview(bytes, { sheetId: sheet.id, tableId: table.id, columns: [0, 1, 2, 3] }, syntheticProfile)
      expect(JSON.parse(result.json)).toEqual([
        { SKU: '00012', Description: 'Synthetic A', Quantity: 0, Reserve: null },
        { SKU: '456', Description: 'Synthetic B', Quantity: null, Reserve: 0 },
      ])
      expect(result.originalRows[0]?.Reserve).toBe('#N/D')
      expect(result.originalRows[1]?.SKU).toBe(456)
      expect(result.sourceKinds[1]?.[0]).toBe('number')
      expect(result.json).not.toContain('Synthetic note')
      expect(() => prepareIWorkPreview(bytes, { sheetId: sheet.id, tableId: table.id, columns: [0, 1, 2, 4] }, syntheticProfile)).toThrow('unsupported_cell_metadata')
      expect(() => prepareIWorkPreview(bytes, { sheetId: sheet.id, tableId: table.id, columns: [1, 0, 2, 3] }, syntheticProfile)).toThrow('invalid_header')
      expect(() => prepareIWorkPreview(bytes, { sheetId: sheet.id, tableId: table.id, columns: [0, 1, 2, 3] }, { ...syntheticProfile, requireUniqueIdentifiers: false })).toThrow('invalid_table')
    }
    expect(() => prepareIWorkPreview(bytes, { sheetId: sheet.id, tableId: '', columns: [0, 1, 2, 3] }, syntheticProfile)).toThrow('invalid_selection')
  })
})
