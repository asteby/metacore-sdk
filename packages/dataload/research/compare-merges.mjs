// Local research only; Cupertino is not a bounded production parser.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { extractBoundedIWorkIwa } from '../dist/iwork-zip.js'
import { readIWorkPhysicalCellsForResearch } from '../dist/iwork-graph.js'
import { validateIWorkMergeRanges } from '../dist/iwork-rows.js'

if (process.env.IWORK_COMPARISON_CHILD !== '1' || process.argv.length !== 4) process.exit(2)
try {
  const bytes = readFileSync(process.argv[2])
  const physical = readIWorkPhysicalCellsForResearch(extractBoundedIWorkIwa(bytes))
  const modulePath = pathToFileURL(join(resolve(process.argv[3]), 'dist/index.js'))
  const { NumbersDocument } = await import(modulePath)
  const tables = NumbersDocument.load(bytes).tables()
  if (tables.length !== 1) throw new Error('ambiguous')
  const ranges = tables[0].merges()
  validateIWorkMergeRanges({ rows: physical.table.rows, columns: physical.table.columns, cells: physical.cells }, ranges)
  const digests = ranges.map((range) => {
    const b = Buffer.alloc(16)
    b.writeUInt32BE(range.row, 0); b.writeUInt32BE(range.column, 4)
    b.writeUInt32BE(range.rowCount, 8); b.writeUInt32BE(range.columnCount, 12)
    return createHash('sha256').update(b).digest('hex')
  }).sort()
  process.stdout.write(JSON.stringify({ digests }))
} catch {
  process.stderr.write('comparison child failed\n')
  process.exitCode = 1
}
