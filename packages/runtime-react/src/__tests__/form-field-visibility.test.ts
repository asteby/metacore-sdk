import { describe, expect, it } from 'vitest'
import {
    fieldHoldsData,
    isFormFieldVisible,
    type FieldVisibilityScope,
    type VisibilityField,
} from '../form-field-visibility'
import { filterVisibleFields, hideEmptyViewFields, pickDeclaredFieldValues, stripHiddenFieldValues } from '../dialogs/dynamic-record'
import type { FormLayout } from '../form-layout'

const layout: FormLayout = {
    mode: 'sections',
    sections: [
        { key: 'general', title: 'General' },
        { key: 'shipping', title: 'Envío', visible_when: { field: 'type', equals: 'storable' } },
        { key: 'extra', title: 'Extra', collapsed: true },
    ],
}
const f = (key: string, extra: Partial<VisibilityField> = {}) => ({ key, label: key, type: 'text', ...extra }) as any

describe('fieldHoldsData', () => {
    it.each([
        ['empty string', f('a'), '', false],
        ['null', f('a'), null, false],
        ['zero is data', f('a', { type: 'number' }), 0, true],
        ['equal to create_default', f('a', { create_default: 'none' }), 'none', false],
        ['different from create_default', f('a', { create_default: 'none' }), 'lot', true],
        ['create_default wins over defaultValue', f('a', { create_default: 'x', defaultValue: 'y' }), 'y', true],
        ['camelCase alias', f('a', { createDefault: 'x' }), 'x', false],
        ['boolean without default never counts', f('a', { type: 'boolean' }), true, false],
        ['boolean equal to its default', f('a', { type: 'boolean', create_default: false }), false, false],
        ['boolean different from its default', f('a', { type: 'boolean', create_default: false }), true, true],
    ])('%s', (_name, field, value, expected) => {
        expect(fieldHoldsData(field, value)).toBe(expected)
    })
})

describe('org_unmet matrix', () => {
    const lot = f('lot', { org_unmet: true, create_default: 'none' })
    const visible = (scope: FieldVisibilityScope, live: Record<string, any> = {}) => isFormFieldVisible(lot, 'edit', live, scope)

    it('hides when the record holds nothing, or only the default', () => {
        expect(visible({ baseline: {} })).toBe(false)
        expect(visible({ baseline: { lot: null } })).toBe(false)
        expect(visible({ baseline: { lot: 'none' } })).toBe(false)
    })
    it('shows with stored data, and keeps showing after the user clears it', () => {
        expect(visible({ baseline: { lot: 'serial' } }, { lot: 'serial' })).toBe(true)
        expect(visible({ baseline: { lot: 'serial' } }, { lot: '' })).toBe(true)
    })
    it('live values alone never reveal it; code writes and the button do', () => {
        expect(visible({ baseline: {} }, { lot: 'serial' })).toBe(false)
        expect(visible({ baseline: {}, revealed: new Set(['lot']) })).toBe(true)
        expect(visible({ baseline: {}, showOrgUnmet: true })).toBe(true)
    })
    it('reads a nested extension value', () => {
        const nested = f('fiscal.regime', { orgUnmet: true })
        expect(isFormFieldVisible(nested, 'edit', {}, { baseline: { fiscal: { regime: '601' } } })).toBe(true)
        expect(isFormFieldVisible(nested, 'edit', {}, { baseline: { 'fiscal.regime': '601' } })).toBe(true)
    })
    it('the button does not bypass visible_when', () => {
        const gated = f('x', { org_unmet: true, visible_when: { field: 'type', equals: 'storable' } })
        expect(isFormFieldVisible(gated, 'edit', { type: 'service' }, { showOrgUnmet: true })).toBe(false)
    })
})

describe('section gate and payload', () => {
    const fields = [
        f('type'),
        f('weight', { section: 'shipping', required: true } as any),
        f('lot', { org_unmet: true }),
        f('origin', { type: 'hidden', defaultValue: 'web' }),
        f('carrier', { type: 'hidden', section: 'shipping' }),
    ]
    const values = { type: 'service', weight: '', lot: '', origin: 'web', carrier: 'ups' }

    it('without a scope nothing changes (older callers)', () => {
        expect(filterVisibleFields(fields, 'create', values).map((x) => x.key)).toEqual(['type', 'weight', 'lot'])
        expect(stripHiddenFieldValues(values, fields, 'create')).toEqual(values)
    })
    it('with a scope a hidden section and an unused field leave the payload; plain hidden stays', () => {
        const scope = { layout, baseline: null }
        expect(filterVisibleFields(fields, 'create', values, undefined, scope).map((x) => x.key)).toEqual(['type'])
        expect(stripHiddenFieldValues(values, fields, 'create', undefined, scope)).toEqual({ type: 'service', origin: 'web' })
    })
    it("editPayload 'declared' does not send a stripped key as ''", () => {
        expect(pickDeclaredFieldValues({ type: 'service' }, fields, new Set(['weight', 'lot']))).toEqual({ type: 'service' })
    })
})

describe('hideEmptyViewFields with a layout', () => {
    const flag = (key: string, extra = {}) => f(key, { type: 'boolean', create_default: false, ...extra })
    it('drops a default boolean only inside a collapsed section', () => {
        const fields = [
            flag('open', { section: 'general' }),
            flag('folded', { section: 'extra' }),
            flag('changed', { section: 'extra' }),
            f('undeclared', { type: 'boolean', section: 'extra' }),
            flag('unset', { section: 'extra' }),
        ]
        const values = { open: false, folded: false, changed: true, undeclared: false, unset: null }
        expect(hideEmptyViewFields(fields, values, layout).map((x) => x.key)).toEqual(['open', 'changed', 'undeclared', 'unset'])
        expect(hideEmptyViewFields(fields, values)).toHaveLength(5)
    })
})
