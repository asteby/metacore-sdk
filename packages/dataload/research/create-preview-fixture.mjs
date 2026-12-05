// Deterministic synthetic wire fixture; contains no user data. Run with Node.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const B = (...a) => Buffer.concat(a.map(x => Buffer.from(x)))
function v(n) { n = BigInt(n); const a = []; do { const b = Number(n & 127n); n >>= 7n; a.push(b | (n ? 128 : 0)) } while (n); return Buffer.from(a) }
const num = (n, x) => B(v(n * 8), v(x)), bin = (n, x) => B(v(n * 8 + 2), v(x.length), x), ref = n => num(1, n)
const fixed = n => B(v(n * 8 + 5), Buffer.alloc(4))
function obj(id, type, data) { const info = B(num(1, id), bin(2, B(num(1, type), num(3, data.length)))); return B(v(info.length), info, data) }
function decimal(n) { let x = BigInt(n); const out = Buffer.alloc(16); for (let i = 0; i < 14; i++) { out[i] = Number(x & 255n); x >>= 8n } out[14] = Number(x & 1n) | ((6176 & 127) << 1); out[15] = 6176 >> 7; return out }
const strings = ['SKU', 'Description', 'Quantity', 'Reserve', 'Observation', '00012', 'Synthetic A', '#N/D', 'Synthetic note', 'Synthetic B']
function cell(value, privateMetadata = false) {
  const h = Buffer.alloc(12); h[0] = 5; const number = typeof value === 'number'; h[1] = number ? 2 : 3; h.writeUInt32LE(number ? 0x2001 : 0x20008, 8); if (privateMetadata) h[2] = 1
  const id = Buffer.alloc(4), format = Buffer.alloc(4); format.writeUInt32LE(number ? 2 : 1)
  if (number) return B(h, decimal(value), format)
  id.writeUInt32LE(strings.indexOf(value) + 1); if (!id.readUInt32LE()) throw new Error('missing string')
  return B(h, id, format)
}
const rows = [strings.slice(0, 5), ['00012', 'Synthetic A', 0, '#N/D', 'Synthetic note'], [456, 'Synthetic B', null, 0, 'Synthetic note']]
const uuid = B(num(1, 1), num(2, 1)), cfuid = B(num(2, 1), num(3, 2), num(4, 3), num(5, 4))
function table(base) {
  const [info, model, tile, list, formats, hidden1, hidden2, filter1, filter2, category, group, rowHeader, colHeader, uidMap] = Array.from({ length: 14 }, (_, i) => base + i)
  const counts = Array(5).fill(0)
  const rowInfos = rows.map((values, r) => {
    const offsets = Buffer.alloc(10, 255), oldOffsets = Buffer.alloc(10, 255), records = [], old = []
    let at = 0, legacyAt = 0
    values.forEach((value, column) => {
      if (value === null) return
      const record = cell(value, r > 0 && column === 4)
      offsets.writeUInt16LE(at, column * 2); oldOffsets.writeUInt16LE(legacyAt, column * 2)
      records.push(record); at += record.length; counts[column]++
      const stub = Buffer.alloc(12); stub[0] = 4; old.push(stub); legacyAt += 12
    })
    return bin(5, B(num(1, r), num(2, records.length), bin(3, B(...old)), bin(4, oldOffsets), num(5, 5), bin(6, B(...records)), bin(7, offsets)))
  })
  const filter = B(num(1, 0), num(2, 0), num(4, 0), num(5, 0))
  const extent = (dir, id) => B(bin(1, uuid), num(3, dir), num(6, 0), bin(8, ref(id)))
  const hidden = B(bin(1, uuid), bin(2, B(bin(1, uuid), bin(2, extent(0, filter1)), bin(3, extent(1, filter2)))))
  const header = (index, n) => bin(2, B(num(1, index), fixed(2), num(3, 0), num(4, n)))
  const rowsHeader = B(num(1, 1), ...rows.map((row, i) => header(i, row.filter(x => x !== null).length)))
  const colsHeader = B(num(1, 1), ...counts.map((n, i) => header(i, n)))
  const uidEntry = i => B(num(1, i + 1), num(2, 1))
  const uidAxis = (n, a, b, c) => B(...Array.from({ length: n }, (_, i) => bin(a, uidEntry(i))), ...Array.from({ length: n }, (_, i) => num(b, i)), ...Array.from({ length: n }, (_, i) => num(c, i)))
  const tiles = B(bin(1, B(num(1, 0), bin(2, ref(tile)))), num(2, 256))
  const ds = B(bin(1, B(num(1, 1), bin(2, ref(rowHeader)))), bin(2, ref(colHeader)), bin(3, tiles), bin(4, ref(list)), bin(9, bin(1, B(num(1, 0), num(2, 0)))), bin(10, Buffer.alloc(0)), bin(22, ref(formats)))
  const merge = B(bin(1, cfuid), bin(2, num(2, 1)))
  const data = B(bin(1, Buffer.from('00112233-4455-6677-8899-aabbccddeeff')), bin(4, ds), num(6, rows.length), num(7, 5), bin(8, Buffer.from(`Synthetic ${base}`)), num(9, 1), bin(34, ref(hidden1)), bin(35, ref(hidden2)), bin(44, num(1, 0)), bin(46, ref(uidMap)), bin(47, merge), bin(70, hidden), bin(81, B(bin(1, uuid), bin(2, num(6, 0)))), bin(84, bin(1, uuid)), bin(86, ref(category)), bin(93, bin(1, uuid)))
  const formatList = B(bin(3, B(num(1, 1), bin(6, num(1, 260)))), bin(3, B(num(1, 2), bin(6, B(num(1, 256), num(2, 253), num(4, 0), num(5, 0))))))
  return B(obj(info, 6000, bin(2, ref(model))), obj(model, 6001, data), obj(tile, 6002, B(num(3, 0), num(4, rows.length), ...rowInfos, num(6, 5), num(7, 1))), obj(list, 6005, B(...strings.map((s, i) => bin(3, B(num(1, i + 1), bin(3, Buffer.from(s))))))), obj(formats, 6005, formatList), obj(hidden1, 6204, B(bin(1, cfuid), num(3, 0))), obj(hidden2, 6204, B(bin(1, cfuid), num(3, 0))), obj(filter1, 6220, filter), obj(filter2, 6220, filter), obj(category, 6372, bin(1, ref(group))), obj(group, 6373, num(6, 0)), obj(rowHeader, 6006, rowsHeader), obj(colHeader, 6006, colsHeader), obj(uidMap, 6267, B(uidAxis(5, 1, 2, 3), uidAxis(rows.length, 4, 5, 6))))
}
function snappy(data) { const length = data.length - 1; const width = length < 256 ? 1 : length < 65536 ? 2 : 3; const size = Buffer.alloc(width); size.writeUIntLE(length, 0, width); const block = B(v(data.length), [(59 + width) << 2], size, data); return B([0, block.length & 255, (block.length >> 8) & 255, (block.length >> 16) & 255], block) }
function crc(data) { let c = 0xffffffff; for (const b of data) { c ^= b; for (let n = 0; n < 8; n++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1 } return (c ^ 0xffffffff) >>> 0 }
function zip(entries) { let off = 0; const locals = [], central = []; for (const [path, data] of entries) { const name = Buffer.from(path), sum = crc(data), l = Buffer.alloc(30), d = Buffer.alloc(46); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt32LE(sum, 14); l.writeUInt32LE(data.length, 18); l.writeUInt32LE(data.length, 22); l.writeUInt16LE(name.length, 26); d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 4); d.writeUInt16LE(20, 6); d.writeUInt32LE(sum, 16); d.writeUInt32LE(data.length, 20); d.writeUInt32LE(data.length, 24); d.writeUInt16LE(name.length, 28); d.writeUInt32LE(off, 42); locals.push(l, name, data); central.push(d, name); off += l.length + name.length + data.length } const dir = B(...central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(off, 16); return B(...locals, dir, end) }
const document = B(obj(1, 1, bin(1, ref(2))), obj(2, 2, B(bin(1, Buffer.from('Synthetic sheet')), bin(2, ref(20)), bin(2, ref(40)))))
const archive = zip([['Index/Document.iwa', snappy(document)], ['Index/Tables/Synthetic.iwa', snappy(B(table(20), table(40)))]] )
writeFileSync(fileURLToPath(new URL('../src/__fixtures__/iwork/synthetic-preview-multitable.numbers', import.meta.url)), archive)
