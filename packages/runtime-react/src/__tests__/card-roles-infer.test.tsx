// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }))
const I18N = { t: (k: string, o?: { defaultValue?: string }) => o?.defaultValue ?? k, i18n: { language: 'es' } }
vi.mock('react-i18next', () => ({ useTranslation: () => I18N }))

import { DynamicTable } from '../dynamic-table'
import { ApiProvider } from '../api-context'
import { useMetadataCache } from '../metadata-cache'
import { inferCardRoles } from '../card-roles'

afterEach(cleanup)
const col = (key: string, extra: Record<string, unknown> = {}) =>
    ({ key, label: key, type: 'text', sortable: false, filterable: false, ...extra }) as any
const num = (key: string, extra = {}) => col(key, { type: 'number', ...extra })

describe('inferCardRoles', () => {
    const roles = (cols: any[], hints = {}) => Object.fromEntries(inferCardRoles(cols, hints))
    it('title by hint, by name, then first text column', () => {
        expect(roles([col('sku'), col('name')], { titleField: 'sku' })).toEqual({ sku: 'title' })
        expect(roles([col('code'), col('name')])).toEqual({ name: 'title' })
        expect(roles([col('brand_id', { ref: 'Brand' }), col('color')])).toEqual({ color: 'title' })
    })
    it('status from the stage column, else by name', () => {
        expect(roles([col('name'), col('status'), col('phase')], { stageField: 'phase' })).toEqual({ name: 'title', phase: 'status' })
        expect(roles([col('name'), col('is_active', { type: 'boolean' })])).toEqual({ name: 'title', is_active: 'status' })
    })
    it('at most 2 figures: total, price, stock, then the rest', () => {
        expect(roles([num('weight'), num('stock'), num('sale_price', { cellStyle: 'currency' }), num('cost'), num('company_id')])).toEqual({
            stock: 'metric', sale_price: 'metric',
        })
        expect(roles([num('weight'), num('cost', { cellStyle: 'currency' })])).toEqual({ weight: 'metric', cost: 'metric' })
    })
    it('any declared role turns it off', () => {
        expect(roles([col('name'), col('internal', { card_role: 'hidden' })])).toEqual({})
    })
})

const row = {
    id: 'p1', name: 'Taladro', photo: 'https://x.test/a.png', price: 10, stock: 3, status: 'ok',
    brand: 'Acme', code: 'T-1', active: true, note: null, blank: '', c1: 'uno', c2: 'dos', c3: 'tres', secret: 'oculto',
}
const metaOf = (columns: any[]) => ({
    title: 'P', endpoint: '/data/product', columns, actions: [], perPageOptions: [10], defaultPerPage: 10,
    searchPlaceholder: '', enableCRUDActions: false, hasActions: false,
}) as any
async function list(columns: any[], props = {}, extraMeta = {}) {
    const meta = { ...metaOf(columns), ...extraMeta }
    const ok = (data: unknown) => ({ data: { success: true, data, meta: { total: 1 } } })
    const api = {
        get: vi.fn(async (u: string) => ok(u.startsWith('/metadata/') ? meta : u.endsWith('/facets') ? [] : [row])),
        post: vi.fn(async () => ok(null)), put: vi.fn(), delete: vi.fn(),
    } as never
    useMetadataCache.getState().setMetadata('product', meta)
    render(<ApiProvider client={api}><DynamicTable model="product" enableUrlSync={false} {...props} /></ApiProvider>)
    await waitFor(() => expect(document.querySelector('[data-card-zone="row"]')).toBeTruthy())
}
const labels = () => [...document.querySelectorAll('[data-card-zone="row"]')].map((r) => r.firstElementChild!.textContent!.toLowerCase())

describe('phone card', () => {
    it('title, thumbnail, figures, 4 rows at most, empties skipped; «Ver más» does not open the record', async () => {
        const onRowClick = vi.fn()
        await list(
            [col('photo', { type: 'image' }), col('code'), col('name'), col('note'), col('blank'), col('brand'), num('price'), num('stock'), col('status'), col('c1'), col('c2'), col('c3')],
            { onRowClick },
        )
        expect(document.querySelector('[role="heading"]')!.textContent).toBe('Taladro')
        expect(document.querySelector('[data-card-zone="image"] img')).toBeTruthy()
        expect(document.querySelectorAll('[data-card-zone="metrics"] dt')).toHaveLength(2)
        expect(labels()).toEqual(['code', 'brand', 'c1', 'c2'])
        const more = screen.getByRole('button', { name: 'Ver más' })
        expect(more.className).toContain('min-h-11')
        fireEvent.click(more)
        expect(onRowClick).not.toHaveBeenCalled()
        expect(labels()).toEqual(['code', 'brand', 'c1', 'c2', 'c3'])
        expect(screen.getByRole('button', { name: 'Ver menos' })).toBeTruthy()
    })
    it('a model with declared roles keeps them and gets the same cap', async () => {
        await list([col('name'), col('brand', { card_role: 'title' }), col('secret', { card_role: 'hidden' }), col('code'), num('price'), col('c1'), col('c2')])
        expect(document.querySelector('[role="heading"]')!.textContent).toBe('Acme')
        expect(labels()).toEqual(['name', 'code', 'price', 'c1'])
        const card = document.querySelector('[data-card-zone="head"]')!.parentElement!
        expect(card.textContent).not.toContain('oculto')
    })
    it('org_unmet columns start hidden in the table and in the card', async () => {
        await list([col('name'), col('brand', { org_unmet: true }), col('code')])
        expect(screen.queryAllByText('Acme')).toHaveLength(0)
        expect(labels()).toEqual(['code'])
    })
    it('the row menu sits in the head, with 44px targets, and does not open the record', async () => {
        const onRowClick = vi.fn()
        await list([col('name'), col('status'), col('code')], { onRowClick }, { enableCRUDActions: true, hasActions: true })
        const actions = document.querySelector('[data-card-zone="actions"]')!
        expect(actions.parentElement!.getAttribute('data-card-zone')).toBe('head')
        expect(actions.previousElementSibling!.textContent).toBe('ok')
        expect(actions.className).toContain('[&_button]:size-11')
        const head = actions.parentElement!
        const card = head.parentElement!
        expect(card.querySelectorAll('button[aria-haspopup="menu"]')).toHaveLength(1)
        fireEvent.click(actions)
        expect(onRowClick).not.toHaveBeenCalled()
        fireEvent.click(head)
        expect(onRowClick).toHaveBeenCalledTimes(1)
    })
    it('a single figure takes one line: label, then value', async () => {
        await list([col('name', { card_role: 'title' }), num('price', { card_role: 'metric' }), col('code')])
        const metrics = document.querySelector('dl[data-card-zone="metrics"]')!
        expect(metrics.className).toContain('justify-between')
        expect(metrics.className).not.toContain('grid')
        expect([...metrics.children].map((e) => e.tagName + e.textContent)).toEqual(['DTPrice', 'DD10'])
    })
    it('a yes/no status keeps its label, also with declared roles; a worded one does not repeat it', async () => {
        await list([col('name', { card_role: 'title' }), col('active', { type: 'boolean', card_role: 'status' }), col('status', { card_role: 'status' }), col('code')])
        const head = document.querySelector('[data-card-zone="head"]')!
        expect(head.textContent).toBe('TaladroActiveSíok')
    })
    it('with a subtitle, the yes/no shares its line so the title keeps the width of the head', async () => {
        await list([col('name', { card_role: 'title' }), col('active', { type: 'boolean', card_role: 'status' }), col('status', { card_role: 'status' }), col('code', { card_role: 'subtitle' }), col('brand')])
        expect(document.querySelector('[data-card-zone="head"]')!.textContent).toBe('Taladrook')
        const subtitle = document.querySelector('[data-card-zone="subtitle"]')!
        expect(subtitle.textContent).toBe('T-1')
        expect(subtitle.parentElement!.textContent).toBe('T-1ActiveSí')
    })
})
