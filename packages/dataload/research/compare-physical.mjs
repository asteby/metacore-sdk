// Research helper: emits row digests only to the parent comparison process.
// Physical values omit display semantics; this is not an import implementation.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { extractBoundedIWorkIwa } from '../dist/iwork-zip.js'
import { readIWorkPhysicalCellsForResearch } from '../dist/iwork-graph.js'
import { iworkTableToRows } from '../dist/iwork-rows.js'

if (process.env.IWORK_COMPARISON_CHILD !== '1' || process.argv.length !== 3) process.exit(2)
try {
  const input = readFileSync(process.argv[2])
  const { table, cells } = readIWorkPhysicalCellsForResearch(extractBoundedIWorkIwa(input))
  if (table.rows * table.columns > 250000) throw new Error('limit')
  const byRow = Array.from({ length: table.rows }, () => new Map())
  for (const cell of cells) byRow[cell.row].set(cell.column, cell.value)
  const rowDigest = (row) => {
    const hash = createHash('sha256')
    for (let c = 0; c < table.columns; c++) {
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
  const digests = byRow.map(rowDigest)
  // Research-only: conversion here does not assert the input's display semantics.
  const converted = iworkTableToRows({ rows: table.rows, columns: table.columns, cells })
  const jsonRows = JSON.parse(JSON.stringify(converted.rows))
  const jsonDigests = jsonRows.map((row) => rowDigest(new Map(converted.headers.map((key, column) => [column, row[key]]))))
  const missingConverted = iworkTableToRows({ rows: table.rows, columns: table.columns, cells }, { missingTextValues: ['#N/D'] })
  const missingRows = JSON.parse(JSON.stringify(missingConverted.rows))
  const missingJsonDigests = missingRows.map((row) => rowDigest(new Map(missingConverted.headers.map((key, column) => [column, row[key]]))))
  process.stdout.write(JSON.stringify({ rows: table.rows, columns: table.columns, digests, jsonDigests, missingJsonDigests }))
} catch {
  process.stderr.write('comparison child failed\n')
  process.exitCode = 1
}
