import { describe, expect, it } from 'vitest'
import { sortByViewOrder, viewLevel, type ViewSurface } from '../view-levels'
import { columnCardLevel, viewOffColumnKeys } from '../column-visibility'
import { selectCardColumns } from '../kanban-helpers'
import { groupMainFields, groupViewSteps, splitByViewLevel } from '../view-form'
import { isFormFieldVisible, type FieldViewScope } from '../form-field-visibility'

const meta = { view_profile: { profile: 'grocery', version: '1', order: { form: ['b', 'relation:x', 'a'], card: ['c'] } } }
const col = (key: string, extra = {}) => ({ key, label: key, type: 'text', sortable: false, filterable: false, ...extra }) as any
const field = (key: string, levels?: string, extra = {}) =>
    ({ key, label: key, type: 'text', ...(levels ? { view_levels: { form: levels } } : {}), ...extra }) as any

describe('view levels', () => {
    it('reads each surface on its own; unknown or missing is main', () => {
        const entry = { view_levels: { table: 'off', card: 'secondary', form: 'whatever' } }
        const at = (s: ViewSurface) => viewLevel(entry, s, meta)
        expect([at('table'), at('card'), at('form'), at('detail')]).toEqual(['off', 'secondary', 'main', 'main'])
        expect(viewLevel({}, 'form', meta)).toBe('main')
    })
    it('org_unmet only counts when no profile is served, and the marks only when one is', () => {
        expect(viewLevel({ org_unmet: true }, 'table', {})).toBe('secondary')
        expect(viewLevel({ org_unmet: true }, 'table', meta)).toBe('main')
        expect(viewLevel({ view_levels: { table: 'off' } }, 'table', {})).toBe('main')
    })
    it('named first, the rest in their own order; no order returns the same list', () => {
        const items = [{ key: 'z' }, { key: 'a' }, { key: 'y' }, { key: 'b' }]
        expect(sortByViewOrder(items, 'form', meta).map((i) => i.key)).toEqual(['b', 'a', 'z', 'y'])
        expect(sortByViewOrder(items, 'table', meta)).toBe(items)
        expect(sortByViewOrder(items, 'form', {})).toBe(items)
    })
    it('a card_role hidden column enters the card only when the profile names it', () => {
        expect(columnCardLevel(col('a', { card_role: 'hidden' }), meta)).toBe('off')
        expect(columnCardLevel(col('a', { card_role: 'hidden', view_levels: { card: 'main' } }), meta)).toBe('main')
        expect(columnCardLevel(col('a', { visibility: 'modal', view_levels: { card: 'main' } }), meta)).toBe('off')
    })
    it('columns off everywhere are never offered; none without a profile', () => {
        const columns = [col('a', { view_levels: { table: 'off', card: 'off' } }), col('b', { view_levels: { table: 'off' } }), col('c')]
        expect(viewOffColumnKeys({ ...meta, columns })).toEqual(['a'])
        expect(viewOffColumnKeys({ columns })).toEqual([])
    })
    it('the board shows what is main on the card, in its order', () => {
        const columns = [col('a'), col('b', { view_levels: { card: 'secondary' } }), col('d', { view_levels: { card: 'off' } }), col('c')]
        const shown = selectCardColumns({ ...meta, columns } as any, 'stage')
        expect(JSON.stringify(shown)).toContain('"c"')
        expect(JSON.stringify(shown)).not.toMatch(/"key":"(b|d)"/)
    })
})

describe('form by level', () => {
    const view = (extra: Partial<FieldViewScope> = {}): FieldViewScope => ({ meta, surface: 'form', ...extra })
    it('a required field of a new record is always main; readonly and edit are not', () => {
        const f = field('a', 'off', { required: true })
        const main = (v: FieldViewScope, x = f) => splitByViewLevel([x], v).main.length
        expect(main(view({ create: true }))).toBe(1)
        expect(main(view())).toBe(0)
        expect(main(view({ create: true }), { ...f, readonly: true })).toBe(0)
    })
    it('data in an off field counts, defaults and zeros do not', () => {
        const fields = [
            field('text', 'off'), field('zero', 'off', { type: 'number' }), field('same', 'off', { view_default: 'inherit' }),
            field('flag', 'off', { type: 'boolean', view_default: true }), field('no', 'off', { type: 'boolean' }), field('list', 'off'),
            field('other', 'off', { view_default: 'inherit' }),
        ]
        const record = { text: 'x', zero: 0, same: 'inherit', flag: true, no: false, list: [], other: 'deny' }
        expect(splitByViewLevel(fields, view(), { record }).heldOff.map((f) => f.key)).toEqual(['text', 'other'])
    })
    it('visibility: secondary once open or typed, off once brought back', () => {
        const sees = (f: any, v: FieldViewScope, revealed?: Set<string>) => isFormFieldVisible(f, 'edit', {}, { view: v, revealed })
        expect(sees(field('s', 'secondary'), view())).toBe(false)
        expect(sees(field('s', 'secondary'), view({ open: true }))).toBe(true)
        expect(sees(field('s', 'secondary'), view({ touched: new Set(['s']) }))).toBe(true)
        expect(sees(field('o', 'off'), view({ open: true }))).toBe(false)
        expect(sees(field('o', 'off'), view({ shown: new Set(['o']) }))).toBe(true)
        expect(sees(field('o', 'off'), view(), new Set(['o']))).toBe(true)
    })
    it('one plain list up to 12, today\'s sections open beyond', () => {
        const layout = { sections: [{ key: 's', title: 'S', collapsed: true }] } as any
        const groups = groupMainFields([field('a', undefined, { section: 's' })], layout, {}, false)
        expect(groups.map((g) => [g.title, g.collapsed])).toEqual([['S', false]])
        expect(groupMainFields([field('a', undefined, { section: 's' })], layout, {}, true)[0].title).toBeUndefined()
    })
    it('steps: a step with nothing main is skipped and its secondary fields move to the last one', () => {
        const layout = { mode: 'steps', sections: [{ key: '1', title: '1' }, { key: '2', title: '2' }, { key: '3', title: '3' }] } as any
        const fields = [field('a', undefined, { section: '1' }), field('b', 'secondary', { section: '1' }), field('c', 'secondary', { section: '2' }), field('d', undefined, { section: '3' })]
        const steps = groupViewSteps(splitByViewLevel(fields, view()), fields, layout, {})
        expect(steps.map((s) => [s.key, s.fields.map((f) => f.key), s.extra.map((f) => f.key)])).toEqual([['1', ['a'], ['b']], ['3', ['d'], ['c']]])
    })
})
