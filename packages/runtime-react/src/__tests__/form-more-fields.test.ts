import { describe, expect, it } from 'vitest'
import { groupFieldsBySection, MORE_FIELDS_KEY, pickMoreFieldKeys, splitMoreFields } from '../form-layout'

type F = { key: string; required?: boolean; section?: string }
const many = (n: number, patch: Record<number, Partial<F>> = {}): F[] =>
    Array.from({ length: n }, (_, i) => ({ key: `f${i + 1}`, ...patch[i + 1] }))
const pick = (fields: F[], stays: string[] = [], layout?: any) =>
    [...pickMoreFieldKeys(groupFieldsBySection(fields, layout), layout, (f) => stays.includes(f.key))]

describe('long-form fallback', () => {
    it('12 fields: untouched, same array', () => {
        const groups = groupFieldsBySection(many(12), undefined)
        const keys = pickMoreFieldKeys(groups, undefined, () => false)
        expect(keys.size).toBe(0)
        expect(splitMoreFields(groups, keys, 'Más datos')).toBe(groups)
    })
    it('13 fields: the first 8 stay, the rest fold right after them', () => {
        const layout = { mode: 'sections' as const, sections: [{ key: 's', title: 'S' }] }
        const groups = groupFieldsBySection([...many(13), { key: 'z', section: 's' }], layout)
        const out = splitMoreFields(groups, pickMoreFieldKeys(groups, layout, () => false), 'Más datos')
        expect(out.map((g) => g.key)).toEqual(['__default__', MORE_FIELDS_KEY, 's'])
        expect(out[0].fields).toHaveLength(8)
        expect(out[1]).toMatchObject({ title: 'Más datos', collapsed: true, isDefault: false })
        expect(out[1].fields.map((f) => f.key)).toEqual(['f9', 'f10', 'f11', 'f12', 'f13'])
    })
    it('required and pinned fields stay; fewer than 4 movable does nothing', () => {
        expect(pick(many(13, { 9: { required: true } }))).toEqual(['f10', 'f11', 'f12', 'f13'])
        expect(pick(many(13), ['f13'])).toEqual(['f9', 'f10', 'f11', 'f12'])
        expect(pick(many(13, { 9: { required: true } }), ['f13'])).toEqual([])
    })
    it('never in a wizard', () => {
        expect(pick(many(20), [], { mode: 'steps', sections: [{ key: 's' }] })).toEqual([])
    })
})
