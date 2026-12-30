// @vitest-environment happy-dom
//
// DynamicForm (short forms, child rows) and the child table with a view profile.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DynamicForm } from '../dynamic-form'
import { DynamicRelation } from '../dynamic-relation'
import { ApiProvider } from '../api-context'

const viewMeta = { view_profile: { profile: 'p', version: '1', order: { form: ['b', 'a'], table: ['sku'] } } }
const f = (key: string, level?: string, extra = {}) => ({ key, label: key, type: 'text', ...(level ? { view_levels: { form: level } } : {}), ...extra }) as any
const FIELDS = [f('a'), f('b'), f('s', 'secondary'), f('o', 'off')]
const keys = () => [...document.querySelectorAll('[data-form-field]')].map((e) => e.getAttribute('data-form-field'))
const more = () => document.querySelector('[data-view-more]') as HTMLButtonElement
const input = (key: string) => document.querySelector(`[data-form-field="${key}"] input`) as HTMLInputElement
const save = () => act(async () => { fireEvent.submit(document.querySelector('form')!) })
const api = { get: vi.fn(async () => ({ data: { success: true, data: [] } })), post: vi.fn(), put: vi.fn(), delete: vi.fn() } as never
const mount = (props: any) => {
    const onSubmit = props.onSubmit ?? vi.fn(async (_v: any) => undefined)
    render(<ApiProvider client={api}><DynamicForm fields={FIELDS} viewMeta={viewMeta} onCancel={() => {}} {...props} onSubmit={onSubmit} /></ApiProvider>)
    return onSubmit
}
afterEach(cleanup)

describe('DynamicForm with a view profile', () => {
    it('main first; loaded secondary and off values neither travel nor get emptied', async () => {
        const onSubmit = mount({ initialValues: { id: '1', a: '1', b: '2', s: '3', o: '4' } })
        expect(keys()).toEqual(['b', 'a'])
        await save()
        expect(onSubmit.mock.calls[0][0]).toEqual({ a: '1', b: '2' })
        fireEvent.click(more())
        fireEvent.change(input('s'), { target: { value: 'typed' } })
        fireEvent.click(more())
        expect(keys()).toEqual(['b', 'a'])
        await save()
        expect(onSubmit.mock.calls[1][0]).toEqual({ a: '1', b: '2', s: 'typed' })
    })
    it('what a new record was given travels, whatever its level', async () => {
        const onSubmit = mount({ initialValues: { o: 'given' } })
        expect(keys()).toEqual(['b', 'a'])
        await save()
        expect(onSubmit.mock.calls[0][0]).toMatchObject({ o: 'given' })
    })
    it('a field error from the server opens and marks an off field; any other error goes on', async () => {
        mount({ initialValues: { id: '1' }, onSubmit: vi.fn(async () => { throw { response: { data: { errors: { o: ['mal'] } } } } }) })
        await save()
        expect(input('o')).toBeTruthy()
        await waitFor(() => expect(document.activeElement).toBe(input('o')))
    })
    it('no viewMeta: every field, as before', () => {
        mount({ viewMeta: undefined })
        expect(keys()).toEqual(['a', 'b', 's', 'o'])
        expect(more()).toBeNull()
    })
})

describe('DynamicRelation with a view profile', () => {
    it('shows the main columns, offers the secondary ones with data, never the off ones', async () => {
        const col = (key: string, table?: string) => ({ key, label: key.toUpperCase(), type: 'text', sortable: false, filterable: false, ...(table ? { view_levels: { table } } : {}) })
        const meta = { ...viewMeta, name: 'v', actions: [], hasActions: false, columns: [col('parent_id'), col('name'), col('sku'), col('weight', 'secondary'), col('empty', 'secondary'), col('legacy', 'off')] }
        const get = vi.fn(async (url: string) => ({ data: { success: true, data: url.startsWith('/metadata/') ? meta : [{ id: '1', parent_id: 'p', name: 'N', sku: 'S', weight: '2', legacy: 'x' }], meta: { total: 1 } } }))
        render(
            <ApiProvider client={{ get, post: vi.fn(), put: vi.fn(), delete: vi.fn() } as never}>
                <DynamicRelation kind="one_to_many" model="view_variant" foreignKey="parent_id" parentId="p" />
            </ApiProvider>,
        )
        await screen.findByText('N')
        const heads = () => screen.getAllByRole('columnheader').map((h) => h.textContent?.toUpperCase()).filter((x) => x && x !== 'EDITAR')
        expect(heads()).toEqual(['SKU', 'NAME'])
        expect(more().textContent).toContain('(1)')
        fireEvent.click(more())
        expect(heads()).toEqual(['SKU', 'NAME', 'WEIGHT'])
    })
})
