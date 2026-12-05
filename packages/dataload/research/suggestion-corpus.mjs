// Trusted, local research only. The upstream parser is not resource bounded.
// Usage: node suggestion-corpus.mjs <unpacked-cupertino-package> <fixture> [...]
// Counts only cells returned by upstream cells() (not all physical records).
// Prints aggregate counts only; no paths, IDs, strings, numbers, or formulas.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [packageDir, ...paths] = process.argv.slice(2)
if (!packageDir || !paths.length) process.exit(2)
const { NumbersDocument } = await import(pathToFileURL(join(resolve(packageDir), 'dist/index.js')))
const results = []
for (const path of paths) {
  try {
    const doc = NumbersDocument.load(readFileSync(path))
    const stats = { tables: 0, textWithFive: 0, textWithOther: 0, numberWithOne: 0, numberWithOther: 0, nonzeroReserved: 0 }
    for (const table of doc.tables()) {
      stats.tables++
      for (const cell of table.cells()) {
        const record = table.recordAt(cell.row, cell.column)
        if (!record) throw new Error('record unavailable')
        if (record.reserved.some((byte) => byte !== 0)) stats.nonzeroReserved++
        if (!record.has(0x1000)) continue
        const suggestion = record.id(0x1000)
        if (cell.value.type === 'text') suggestion === 5 ? stats.textWithFive++ : stats.textWithOther++
        if (cell.value.type === 'number') suggestion === 1 ? stats.numberWithOne++ : stats.numberWithOther++
      }
    }
    results.push(stats)
  } catch {
    results.push({ failed: true })
  }
}
console.log(JSON.stringify(results))
