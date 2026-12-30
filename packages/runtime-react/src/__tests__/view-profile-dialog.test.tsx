// @vitest-environment happy-dom
//
// Record dialog with a view profile: short at first, nothing lost on save.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18next from 'i18next'
import { DynamicRecordDialog } from '../dialogs/dynamic-record'
import { ApiProvider } from '../api-context'

vi.mock('../dynamic-relations', () => ({ DynamicRelations: ({ relations }: any) => <div data-testid="panels">{relations.map((r: any) => r.name).join()}</div> }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

const i18nOf = (lng: string) => {
    const i = i18next.createInstance()
    void i.init({ lng, fallbackLng: lng, react: { useSuspense: false }, resources: { [lng]: { translation: {} } } })
    return i
}
const f = (key: string, level?: string, extra = {}) =>
    ({ key, label: key, type: 'text', ...(level ? { view_levels: { form: level, detail: level } } : {}), ...extra })
const profile = { profile: 'grocery', version: '1', order: { form: ['name', 'sku'], detail: ['name', 'sku'] } }

async function open(fields: any[], o: { record?: any; relations?: any[]; counts?: Record<string, number>; mode?: string; schema?: any; lng?: string; onUpdate?: any; onCreate?: any; defaults?: any; profile?: any } = {}) {
    const get = vi.fn(async (url: string) => {
        if (url.startsWith('/metadata/table')) return { data: { success: true, data: { view_profile: profile, columns: [], relations: o.relations ?? [] } } }
        const through = url.split('/').pop()!
        if (url.startsWith('/data/') && o.counts && through in o.counts) return { data: { success: true, data: [], meta: { total: o.counts[through] } } }
        return { data: { success: true, data: o.record ?? {} } }
    })
    const onCreate = o.onCreate ?? vi.fn(async () => undefined)
    const onUpdate = o.onUpdate ?? vi.fn(async () => undefined)
    const schema = { title: 'X', fields, view_profile: 'profile' in o ? o.profile : profile, ...o.schema }
    render(
        <I18nextProvider i18n={i18nOf(o.lng ?? 'es')}>
            <ApiProvider client={{ get, post: vi.fn(), put: vi.fn(), delete: vi.fn() } as never}>
                <DynamicRecordDialog
                    open onOpenChange={() => {}} model="products" mode={(o.mode ?? (o.record ? 'edit' : 'create')) as any}
                    recordId={o.record ? '1' : undefined} schema={schema as any} defaults={o.defaults} onCreate={onCreate} onUpdate={onUpdate}
                />
            </ApiProvider>
        </I18nextProvider>,
    )
    await waitFor(() => expect(document.querySelector('[data-aby-field]')).toBeTruthy())
    return { onCreate, onUpdate }
}
const keys = () => [...document.querySelectorAll('[data-aby-field]')].map((e) => e.getAttribute('data-aby-field'))
const input = (key: string) => document.querySelector(`[data-aby-field="${key}"] input`) as HTMLInputElement
const more = () => document.querySelector('[data-view-more]') as HTMLButtonElement | null
const held = () => document.querySelector('[data-view-more-data]') as HTMLButtonElement | null
const type = (key: string, value: string) => fireEvent.change(input(key), { target: { value } })
const save = () => act(async () => { fireEvent.submit(document.querySelector('form')!) })

afterEach(cleanup)

describe('DynamicRecordDialog with a view profile', () => {
    const FIELDS = [f('note', 'secondary', { section: 'extra' }), f('sku'), f('name'), f('legacy', 'off')]
    const layout = { form_layout: { mode: 'sections', sections: [{ key: 'extra', title: 'Extra', collapsed: true }] } }

    it('opens with the main fields in their order and saves without touching the rest', async () => {
        const { onUpdate } = await open(FIELDS, { record: { id: '1', name: 'A', sku: 'S', note: 'n', legacy: 'old' }, schema: layout })
        expect(keys()).toEqual(['name', 'sku'])
        expect(more()!.textContent).toBe('Más campos (1)')
        type('name', 'B')
        await save()
        expect(onUpdate.mock.calls[0][1]).toEqual({ name: 'B', sku: 'S' })
    })

    it('«Más campos» opens in place by section; what was typed travels even folded back', async () => {
        const { onUpdate } = await open(FIELDS, { record: { id: '1', name: 'A', sku: 'S', note: 'n' }, schema: layout })
        fireEvent.click(more()!)
        expect(keys()).toEqual(['name', 'sku', 'note'])
        expect(screen.getByText('Extra')).toBeTruthy()
        expect(more()!.textContent).toBe('Menos campos')
        expect(more()!.getAttribute('aria-expanded')).toBe('true')
        type('note', 'typed')
        fireEvent.click(more()!)
        await save()
        expect(onUpdate.mock.calls[0][1]).toEqual({ name: 'A', sku: 'S', note: 'typed' })
    })

    it('one quiet line for data in an off field; it opens here and only then travels', async () => {
        const { onUpdate } = await open(FIELDS, { record: { id: '1', name: 'A', sku: 'S', legacy: 'old' } })
        expect(held()!.textContent).toBe('Hay 1 dato más')
        fireEvent.click(held()!)
        expect(held()).toBeNull()
        expect(input('legacy').value).toBe('old')
        await save()
        expect(onUpdate.mock.calls[0][1]).toMatchObject({ legacy: 'old' })
    })

    it('says it in English too, with no host keys', async () => {
        await open(FIELDS, { record: { id: '1', name: 'A', sku: 'S', legacy: 'old' }, lng: 'en' })
        expect(more()!.textContent).toBe('More fields (1)')
        expect(held()!.textContent).toBe('1 more value')
    })

    it('defaults and zeros in off fields say nothing', async () => {
        await open([f('name'), f('n', 'off', { type: 'number' }), f('m', 'off', { view_default: 'inherit' })], { record: { id: '1', name: 'A', n: 0, m: 'inherit' } })
        expect(held()).toBeNull()
    })

    it('a server error on an off field brings it back, marked and focused', async () => {
        const onUpdate = vi.fn(async () => { throw { response: { data: { message: 'x', errors: { legacy: ['no válido'] } } } } })
        await open(FIELDS, { record: { id: '1', name: 'A', sku: 'S' }, onUpdate })
        await save()
        await waitFor(() => expect(input('legacy')).toBeTruthy())
        expect(input('legacy').getAttribute('aria-invalid')).toBe('true')
        await waitFor(() => expect(document.activeElement).toBe(input('legacy')))
    })

    it('a new record always asks for what is required', async () => {
        const { onCreate } = await open([f('name'), f('code', 'off', { required: true })])
        expect(keys()).toEqual(['name', 'code'])
        await save()
        expect(onCreate).not.toHaveBeenCalled()
        type('code', 'C')
        await save()
        expect(onCreate.mock.calls[0][0]).toMatchObject({ code: 'C' })
    })

    it('what the caller gives a new record travels, a declared default is left to the server', async () => {
        const { onCreate } = await open([f('name'), f('kind', 'off'), f('tax', 'off', { create_default: 'x' })], { defaults: { kind: 'service' } })
        expect(keys()).toEqual(['name'])
        await save()
        expect(onCreate.mock.calls[0][0]).toEqual({ name: '', kind: 'service' })
    })

    it('more than 12 main fields keep their sections, open', async () => {
        const many = Array.from({ length: 13 }, (_, i) => f(`c${i}`, undefined, i > 5 ? { section: 'extra' } : {}))
        await open([...many, f('z', 'secondary')], { schema: layout })
        expect(keys()).toHaveLength(13)
        expect(screen.getByText('Extra')).toBeTruthy()
    })

    it('without a profile the marks are ignored', async () => {
        await open(FIELDS, { record: { id: '1', name: 'A', sku: 'S', note: 'n', legacy: 'old' }, profile: undefined })
        expect(keys()).toEqual(['note', 'sku', 'name', 'legacy'])
        expect(more()).toBeNull()
    })

    it('detail: secondary behind «Ver más», off only as the quiet line', async () => {
        await open(FIELDS, { record: { id: '1', name: 'A', sku: 'S', note: 'n', legacy: 'old' }, mode: 'view' })
        expect(keys()).toEqual(['name', 'sku'])
        expect(more()!.textContent).toBe('Ver más')
        fireEvent.click(more()!)
        expect(keys()).toContain('note')
        expect(held()).toBeTruthy()
    })

    it('relations: folded with their count, empty ones inside «Más campos», off ones on the quiet line', async () => {
        const rel = (name: string, level: string) => ({ name, label: name, kind: 'one_to_many', through: name, foreign_key: 'product_id', embed: true, view_levels: { form: level, detail: level } })
        await open(FIELDS, {
            record: { id: '1', name: 'A', sku: 'S' }, relations: [rel('variants', 'secondary'), rel('images', 'secondary'), rel('prices', 'off')],
            counts: { variants: 4, images: 0, prices: 2 },
        })
        const fold = await screen.findByRole('button', { name: 'variants (4)' })
        expect(screen.queryByText('images')).toBeNull()
        await waitFor(() => expect(held()!.textContent).toBe('Hay 1 dato más'))
        fireEvent.click(fold)
        expect(screen.getByTestId('panels').textContent).toBe('variants')
        fireEvent.click(more()!)
        expect(screen.getAllByTestId('panels').map((e) => e.textContent)).toContain('images')
    })
})
