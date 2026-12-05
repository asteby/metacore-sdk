// Trusted local research only: the upstream parser is not resource bounded.
// Usage: node audit-missing-markers.mjs <unpacked-cupertino-package> <file>
// Counts only upstream nonempty cells. Never prints paths, IDs, or cell values.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

try {
  const [packageDir, path] = process.argv.slice(2)
  if (!packageDir || !path) throw new Error('arguments')
  const { NumbersDocument } = await import(pathToFileURL(join(resolve(packageDir), 'dist/index.js')))
  const document = NumbersDocument.load(readFileSync(path))
  const result = { tables: 0, markerText: 0, markerWithReservedBytes: 0, numericZeros: 0, errorCells: 0, reservedDataText: 0, reservedWhitespaceText: 0, reservedHeaderOrOther: 0 }
  for (const table of document.tables()) {
    result.tables++
    for (const cell of table.cells()) {
      const record = table.recordAt(cell.row, cell.column)
      if (!record) throw new Error('missing record')
      const reserved = record.reserved.some((byte) => byte !== 0)
      if (cell.value.type === 'text' && cell.value.value === '#N/D') {
        result.markerText++
        if (reserved) result.markerWithReservedBytes++
      }
      if (cell.value.type === 'number' && cell.value.value === 0) result.numericZeros++
      if (cell.value.type === 'error') result.errorCells++
      if (reserved) {
        if (cell.row > 0 && cell.value.type === 'text' && cell.value.value !== '') {
          result.reservedDataText++
          if (!cell.value.value.trim()) result.reservedWhitespaceText++
        }
        else result.reservedHeaderOrOther++
      }
    }
  }
  console.log(JSON.stringify(result))
} catch {
  console.error('audit failed')
  process.exitCode = 1
}
