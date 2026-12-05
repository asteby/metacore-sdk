// Research only. Run against an independently downloaded and verified package:
// node cupertino-audit.mjs <unpacked-package-directory> <synthetic.numbers> [private.numbers] [public-error-fixture.numbers]
// Emits aggregates only. Never prints input paths, sheet names, cell data or caught errors.
import { readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { deflateRawSync } from 'node:zlib'

const [packageDir, syntheticPath, privatePath, publicErrorPath] = process.argv.slice(2)
if (!packageDir || !syntheticPath) throw new Error('package and synthetic fixture arguments required')
const moduleAt = (relativePath) => pathToFileURL(join(resolve(packageDir), 'dist', relativePath))
const { NumbersDocument, inflateRaw } = await import(moduleAt('index.js'))
const { snappyUncompressBlock } = await import(moduleAt('base/snappy.js'))
const { packDecimal128, decodeDecimal128 } = await import(moduleAt('tst/cellrecord.js'))
const { ZipReader, buildZip } = await import(moduleAt('base/zip.js'))

function inspect(path, synthetic) {
  try {
    const doc = NumbersDocument.load(readFileSync(path))
    const sheets = doc.sheets()
    const counts = { sheets: sheets.length, tables: 0, sheetsWithMultipleTables: 0, cells: 0, emptyTables: 0, unreadableTables: 0, opaqueComponents: doc.store.components.filter((c) => c.isOpaque).length }
    if (synthetic) Object.assign(counts, { identifierMatches: 0, numericMatches: 0, zeroMatches: 0, missingTextMatches: 0 })
    for (const sheet of sheets) {
      const sheetTables = doc.tables(sheet.id)
      if (sheetTables.length > 1) counts.sheetsWithMultipleTables++
      for (const table of sheetTables) {
      counts.tables++
      if (!table.hasReadableCells) counts.unreadableTables++
      const cells = table.cells()
      counts.cells += cells.length
      if (!cells.length) counts.emptyTables++
      if (synthetic) for (const { value } of cells) {
        if (value.type === 'text' && value.value === '00012') counts.identifierMatches++
        if (value.type === 'number' && value.value === 456) counts.numericMatches++
        if (value.type === 'number' && Object.is(value.value, 0)) counts.zeroMatches++
        if (value.type === 'text' && value.value === '#N/D') counts.missingTextMatches++
      }
      }
    }
    return counts
  } catch { return { failed: 1 } }
}

console.log('synthetic', JSON.stringify(inspect(syntheticPath, true)))
if (privatePath && privatePath !== '-') console.log('private', JSON.stringify(inspect(privatePath, false)))

// Remove one synthetic table tile at a time in memory. Only counts are
// reported; this is intentionally never run on the optional private file.
try {
  const zip = ZipReader.parse(readFileSync(syntheticPath))
  const entries = zip.entries.filter((entry) => !entry.isDirectory).map((entry) => ({ name: entry.name, data: zip.read(entry) }))
  const baseline = inspect(syntheticPath, true)
  let tested = 0, loaded = 0, partialWithoutOpaque = 0, rejected = 0
  for (const dropped of entries.filter((entry) => /\/Tile[^/]*\.iwa$/.test(entry.name))) {
    tested++
    try {
      const doc = NumbersDocument.load(buildZip(entries.filter((entry) => entry !== dropped)))
      let cells = 0
      for (const sheet of doc.sheets()) for (const table of doc.tables(sheet.id)) cells += table.cells().length
      loaded++
      if ('cells' in baseline && cells < baseline.cells && !doc.store.components.some((component) => component.isOpaque)) partialWithoutOpaque++
    } catch { rejected++ }
  }
  console.log('removedSyntheticTiles', JSON.stringify({ tested, loaded, partialWithoutOpaque, rejected }))
} catch { console.log('removedSyntheticTiles', JSON.stringify({ failed: 1 })) }

// These use small, artificial data only. expectedSize is not an enforced limit.
const compressed = deflateRawSync(new Uint8Array(1024 * 1024))
console.log('deflate', JSON.stringify({ declaredBytes: 1, actualBytes: inflateRaw(compressed, 1).length }))
const snappyHeader = new Uint8Array([0x80, 0x80, 0x80, 0x04]) // 8 MiB varint, no body
const NativeUint8Array = globalThis.Uint8Array
let allocations = 0
globalThis.Uint8Array = new Proxy(NativeUint8Array, {
  construct(target, args, newTarget) {
    if (args[0] === 8 * 1024 * 1024) allocations++
    return Reflect.construct(target, args, newTarget)
  },
})
try { snappyUncompressBlock(snappyHeader) } catch { /* invalid body */ } finally { globalThis.Uint8Array = NativeUint8Array }
console.log('snappy', JSON.stringify({ declaredBytes: 8 * 1024 * 1024, allocationsBeforeFailure: allocations }))

let formulaChecks = 0, formulaPassed = 0, formulaFailures = 0
try {
  const doc = NumbersDocument.blank()
  doc.tables()[0].setFormula(1, 1, '=1+1', { value: 2 })
  const table = NumbersDocument.load(doc.save()).tables()[0]
  const value = table.cellValue(1, 1)
  formulaChecks += 3
  if (table.cellFormula(1, 1) === '=1+1') formulaPassed++
  if (value?.type === 'number' && value.value === 2) formulaPassed++
  if (value?.isFormula === true) formulaPassed++
} catch { formulaFailures++ }
try {
  const doc = NumbersDocument.blank()
  doc.tables()[0].setFormula(1, 1, '=1+1')
  const table = NumbersDocument.load(doc.save()).tables()[0]
  formulaChecks += 2
  if (table.formulas().length === 1) formulaPassed++
  if (table.cellValue(1, 1) === undefined) formulaPassed++
} catch { formulaFailures++ }
console.log('formula', JSON.stringify({ checks: formulaChecks, passed: formulaPassed, failures: formulaFailures }))

// The library's own writer is not an independent oracle, but this checks
// whether basic typed values survive its own save/load path.
let typeChecks = 0, typePassed = 0, typeFailures = 0
try {
  const doc = NumbersDocument.blank()
  const table = doc.tables()[0]
  table.setCell(1, 0, '00012')
  table.setCell(2, 0, 0)
  table.setCell(3, 0, false)
  table.setCell(4, 0, new Date('2024-01-02T00:00:00.000Z'))
  table.setCell(5, 0, null)
  const reopened = NumbersDocument.load(doc.save()).tables()[0]
  const values = [1, 2, 3, 4, 5].map((row) => reopened.cellValue(row, 0))
  typeChecks = 5
  if (values[0]?.type === 'text' && values[0].value === '00012') typePassed++
  if (values[1]?.type === 'number' && values[1].value === 0) typePassed++
  if (values[2]?.type === 'bool' && values[2].value === false) typePassed++
  if (values[3]?.type === 'date' && values[3].value.getTime() === Date.parse('2024-01-02T00:00:00.000Z')) typePassed++
  if (values[4] === undefined) typePassed++
} catch { typeFailures++ }
// Decimal128 can store this integer exactly; a JS number cannot.
const exactInteger = 9007199254740993n
const roundedInteger = decodeDecimal128(packDecimal128(exactInteger, 0, false))
console.log('types', JSON.stringify({ checks: typeChecks, passed: typePassed, failures: typeFailures, decimalPrecisionLost: BigInt(roundedInteger) !== exactInteger ? 1 : 0 }))

// Self-authored check only: does not replace a multi-table fixture written by Numbers.
try {
  const doc = NumbersDocument.blank()
  const sheet = doc.sheets()[0]
  doc.addTable(sheet.id, { withContent: false })
  const reopened = NumbersDocument.load(doc.save())
  const sheets = reopened.sheets()
  console.log('selfAuthoredTables', JSON.stringify({ sheets: sheets.length, tablesOnFirstSheet: reopened.tables(sheets[0].id).length }))
} catch { console.log('selfAuthoredTables', JSON.stringify({ failed: 1 })) }

if (publicErrorPath) {
  try {
    const doc = NumbersDocument.load(readFileSync(publicErrorPath))
    let errors = 0, errorsWithoutCode = 0, genericText = 0, formulas = 0, unresolved = 0
    for (const table of doc.tables()) {
      for (const cell of table.cells()) if (cell.value.type === 'error') {
        errors++
        if (!('code' in cell.value)) errorsWithoutCode++
        if (table.cellText(cell.row, cell.column) === '#ERROR') genericText++
      }
      for (const formula of table.formulas()) {
        formulas++
        const detail = table.cellFormulaDetail(formula.row, formula.column)
        if (!detail || detail.unknownFunctions.length || detail.hasUnnamedCrossTables) unresolved++
      }
    }
    console.log('errorFixture', JSON.stringify({ errors, errorsWithoutCode, genericText, formulas, unresolved }))
  } catch { console.log('errorFixture', JSON.stringify({ failed: 1 })) }
}
