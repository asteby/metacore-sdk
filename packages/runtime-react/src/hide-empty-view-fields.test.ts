import { describe, expect, it } from 'vitest'
import { hideEmptyViewFields, isEmptyViewValue } from './dialogs/dynamic-record'

const f = (key: string, extra: Record<string, unknown> = {}) => ({ key, label: key, type: 'text', ...extra }) as any

describe('hideEmptyViewFields', () => {
    it('hides empty values but keeps real ones (0 and false are real)', () => {
        const fields = [f('a'), f('b'), f('c'), f('d'), f('e'), f('g'), f('h')]
        const values = { a: 'x', b: '', c: null, d: 0, e: false, g: [], h: '00000000-0000-0000-0000-000000000000' }
        expect(hideEmptyViewFields(fields, values).map(x => x.key)).toEqual(['a', 'd', 'e'])
    })
    it('keeps boolean fields even when NULL (tri-state)', () => {
        const fields = [f('a', { type: 'boolean' }), f('b')]
        expect(hideEmptyViewFields(fields, { a: null, b: null }).map(x => x.key)).toEqual(['a'])
    })
    it('keeps fields flagged show_when_empty', () => {
        const fields = [f('a', { show_when_empty: true }), f('b', { showWhenEmpty: true }), f('c')]
        expect(hideEmptyViewFields(fields, { a: '', b: null, c: '' }).map(x => x.key)).toEqual(['a', 'b'])
    })
    it('is a no-op while the record has not loaded', () => {
        const fields = [f('a'), f('b')]
        expect(hideEmptyViewFields(fields, {})).toBe(fields)
        expect(hideEmptyViewFields(fields, undefined)).toBe(fields)
    })
    it('treats blank strings and the Go zero time as empty', () => {
        expect(isEmptyViewValue('   ')).toBe(true)
        expect(isEmptyViewValue('0001-01-01T00:00:00Z')).toBe(true)
        expect(isEmptyViewValue({})).toBe(true)
        expect(isEmptyViewValue('hola')).toBe(false)
    })
})
