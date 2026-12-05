// Local comparison helper. Only row-independent merge digests go to parent.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { extractBoundedIWorkIwa } from '../dist/iwork-zip.js'
import { readIWorkMergesForResearch } from '../dist/iwork-graph.js'

if (process.env.IWORK_COMPARISON_CHILD !== '1' || process.argv.length !== 3) process.exit(2)
try {
  const bytes = readFileSync(process.argv[2])
  const ranges = readIWorkMergesForResearch(extractBoundedIWorkIwa(bytes))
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
