// Research helper: emits row digests only to the parent comparison process.
// Physical values omit display semantics; this is not an import implementation.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { extractBoundedIWorkIwa } from '../dist/iwork-zip.js'
import { inspectIWorkTables, readIWorkPhysicalCellsForResearch, readIWorkProjectedForResearch } from '../dist/iwork-graph.js'
import { iworkTableToProfileRows, iworkTableToRows, iworkTableToRowsForResearch } from '../dist/iwork-rows.js'

if (process.env.IWORK_COMPARISON_CHILD !== '1' || process.argv.length !== 3) process.exit(2)
try {
  const input = readFileSync(process.argv[2])
  const components = extractBoundedIWorkIwa(input)
  const { table, cells } = readIWorkPhysicalCellsForResearch(components)
  if (table.rows * table.columns > 250000) throw new Error('limit')
  const byRow = Array.from({ length: table.rows }, () => new Map())
  for (const cell of cells) byRow[cell.row].set(cell.column, cell.value)
  const rowDigest = (row, width = table.columns) => {
    const hash = createHash('sha256')
    for (let c = 0; c < width; c++) {
      const value = row.get(c) ?? null
      if (value === null) hash.update(Buffer.from([0]))
      else if (typeof value === 'string') {
        const encoded = Buffer.from(value, 'utf8'), len = Buffer.alloc(4)
        len.writeUInt32BE(encoded.length)
        hash.update(Buffer.from([1])).update(len).update(encoded)
      } else {
        const encoded = Buffer.alloc(8); encoded.writeDoubleBE(value)
        hash.update(Buffer.from([2])).update(encoded)
      }
    }
    return hash.digest('hex')
  }
  const digests = byRow.map((row) => rowDigest(row))
  // Research-only: conversion here does not assert the input's display semantics.
  const converted = iworkTableToRows({ rows: table.rows, columns: table.columns, cells })
  const jsonRows = JSON.parse(JSON.stringify(converted.rows))
  const jsonDigests = jsonRows.map((row) => rowDigest(new Map(converted.headers.map((key, column) => [column, row[key]]))))
  // Research-only discovery for this one local comparison. Production must
  // receive explicit quantity-column mappings from the host profile.
  const quantityColumns = converted.headers.flatMap((header, column) => /existenc|stock|inventario|almacen|disponib/.test(header.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()) ? [column] : [])
  if (quantityColumns.length !== 2) throw new Error('quantity columns ambiguous')
  const normal = (header) => header.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  const ids = converted.headers.flatMap((header, column) => normal(header) === 'codigo' ? [column] : [])
  const descriptions = converted.headers.flatMap((header, column) => normal(header) === 'nueva descripcion' ? [column] : [])
  if (ids.length !== 1 || descriptions.length !== 1) throw new Error('profile columns ambiguous')
  const profileColumns = [...ids, ...descriptions, ...quantityColumns]
  if (new Set(profileColumns).size !== 4) throw new Error('profile columns overlap')
  const missingConverted = iworkTableToRowsForResearch({ rows: table.rows, columns: table.columns, cells }, { missingTextByColumn: quantityColumns.map((column) => ({ column, values: ['#N/D'] })) })
  const missingRows = JSON.parse(JSON.stringify(missingConverted.rows))
  const missingJsonDigests = missingRows.map((row) => rowDigest(new Map(missingConverted.headers.map((key, column) => [column, row[key]]))))
  const previewDigests = missingConverted.originalRows.map((row) => rowDigest(new Map(missingConverted.headers.map((key, column) => [column, row[key]]))))
  const projected = iworkTableToRowsForResearch({ rows: table.rows, columns: table.columns, cells }, { columns: profileColumns, missingTextByColumn: quantityColumns.map((column) => ({ column, values: ['#N/D'] })) })
  const projectedDigests = projected.rows.map((row) => rowDigest(new Map(projected.headers.map((key, column) => [column, row[key]])), profileColumns.length))
  const projectedPreviewDigests = projected.originalRows.map((row) => rowDigest(new Map(projected.headers.map((key, column) => [column, row[key]])), profileColumns.length))
  const inspection = inspectIWorkTables(components)
  if (inspection.sheets.length !== 1 || inspection.sheets[0].tables.length !== 1) throw new Error('ambiguous')
  const checked = readIWorkProjectedForResearch(components, { sheetId: inspection.sheets[0].id, tableId: table.id, columns: profileColumns })
  const profile = iworkTableToProfileRows({ ...checked.table, cells: checked.cells }, { requireUniqueIdentifiers: true, columns: [
    { sourceHeader: converted.headers[ids[0]], role: 'identifier', numericIdentifierPolicy: 'safe_nonnegative_integer' },
    { sourceHeader: converted.headers[descriptions[0]], role: 'text' },
    ...quantityColumns.map((column) => ({ sourceHeader: converted.headers[column], role: 'quantity', missingTextValues: ['#N/D'] })),
  ] })
  const profileDigests = profile.rows.map((row) => rowDigest(new Map(profile.headers.map((key, column) => [column, row[key]])), profileColumns.length))
  const profilePreviewDigests = profile.originalRows.map((row) => rowDigest(new Map(profile.headers.map((key, column) => [column, row[key]])), profileColumns.length))
  process.stdout.write(JSON.stringify({ rows: table.rows, columns: table.columns, digests, jsonDigests, missingJsonDigests, previewDigests, projectedDigests, projectedPreviewDigests, profileDigests, profilePreviewDigests, quantityColumns, profileColumns }))
} catch {
  process.stderr.write('comparison child failed\n')
  process.exitCode = 1
}
