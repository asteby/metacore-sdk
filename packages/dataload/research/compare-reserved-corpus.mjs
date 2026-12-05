// Compare header patterns in memory using separately supplied trusted files.
// Cupertino is not a bounded production parser. No paths, IDs, header bytes,
// or cell contents are printed or written; the results are counts only.
// Usage: node compare-reserved-corpus.mjs <package-dir> <source> <corpus-dir>
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

try {
  const [packageDir, sourcePath, corpusDir] = process.argv.slice(2)
  if (!packageDir || !sourcePath || !corpusDir) throw new Error('arguments')
  const { NumbersDocument } = await import(pathToFileURL(join(resolve(packageDir), 'dist/index.js')))
  const source = NumbersDocument.load(readFileSync(sourcePath)), patterns = new Set()
  for (const table of source.tables()) for (const cell of table.cells()) {
    const record = table.recordAt(cell.row, cell.column)
    if (!record) throw new Error('missing record')
    if (record.reserved.some((byte) => byte !== 0)) patterns.add(Buffer.from(record.reserved).toString('hex'))
  }
  if (!patterns.size) throw new Error('no patterns')
  const result = { completed: 0, failed: 0, documentsWithPattern: 0, matchingTextCells: 0, matchingLiteralTextShape: 0 }
  for (const file of readdirSync(corpusDir).filter((name) => name.endsWith('.numbers'))) {
    try {
      const document = NumbersDocument.load(readFileSync(join(corpusDir, file)))
      let found = false, matchingTextCells = 0, matchingLiteralTextShape = 0
      for (const table of document.tables()) for (const cell of table.cells()) {
        const record = table.recordAt(cell.row, cell.column)
        if (!record) throw new Error('missing record')
        if (cell.value.type !== 'text' || !patterns.has(Buffer.from(record.reserved).toString('hex'))) continue
        found = true; matchingTextCells++
        let flags = 0
        for (let i = 0; i < 21; i++) if (record.has(1 << i)) flags |= 1 << i
        if (flags === 0x21008 && record.id(0x1000) === 5) matchingLiteralTextShape++
      }
      result.completed++
      if (found) result.documentsWithPattern++
      result.matchingTextCells += matchingTextCells
      result.matchingLiteralTextShape += matchingLiteralTextShape
    } catch { result.failed++ }
  }
  console.log(JSON.stringify(result))
} catch {
  console.error('comparison failed')
  process.exitCode = 1
}
