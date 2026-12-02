import { describe, expect, it } from 'vitest'
import { isUnreadableColumn, omitUnreadableUntouched } from '../unreadable-fields'

const fields = [
    { key: 'name', type: 'text' },
    { key: 'account_number', type: 'text' },
    { key: 'note', type: 'text' },
]
// El rol escribe pero no lee account_number: el registro no la trae.
const record: Record<string, unknown> = { name: 'BBVA', note: 'x' }
const read = (k: string) => record[k]
const seeded = { name: 'BBVA', account_number: '', note: 'x' }

describe('omitUnreadableUntouched', () => {
    it('detects a column missing from the record as unreadable (null is readable)', () => {
        expect(isUnreadableColumn(fields[1], read)).toBe(true)
        expect(isUnreadableColumn(fields[0], read)).toBe(false)
        expect(isUnreadableColumn({ key: 'k' }, () => null)).toBe(false)
    })

    it('nested path: only a missing top-level key is unreadable', () => {
        const f = { key: 'fiscal_data.mx_clave_prod_serv', type: 'text' }
        const rd = (rec: Record<string, any>) => (k: string) => k.split('.').reduce((a: any, p) => a?.[p], rec)
        expect(isUnreadableColumn(f, rd({ fiscal_data: {} }))).toBe(false)
        expect(isUnreadableColumn(f, rd({ fiscal_data: null }))).toBe(false)
        expect(isUnreadableColumn(f, rd({ fiscal_data: { mx_clave_prod_serv: null } }))).toBe(false)
        expect(isUnreadableColumn(f, rd({ fiscal_data: { mx_clave_prod_serv: '01010101' } }))).toBe(false)
        expect(isUnreadableColumn(f, rd({}))).toBe(true)
    })

    it('editing another field does not send the unreadable column empty', () => {
        const out = omitUnreadableUntouched({ ...seeded, name: 'Nuevo' }, fields, read, seeded)
        expect('account_number' in out).toBe(false)
        expect(out.name).toBe('Nuevo')
    })

    it('sends the unreadable column when the user explicitly typed a new value', () => {
        const out = omitUnreadableUntouched({ ...seeded, account_number: '123' }, fields, read, seeded)
        expect(out.account_number).toBe('123')
    })

    it('still sends an explicit clear of a READABLE field', () => {
        const rec: Record<string, unknown> = { name: 'BBVA', account_number: '999', note: 'x' }
        const s = { name: 'BBVA', account_number: '999', note: 'x' }
        const out = omitUnreadableUntouched({ ...s, account_number: '' }, fields, (k) => rec[k], s)
        expect(out.account_number).toBe('')
    })
})
