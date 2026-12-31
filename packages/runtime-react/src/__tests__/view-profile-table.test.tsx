// @vitest-environment happy-dom
//
// List with a view profile: columns, chooser, phone card and what each person
// shows or hides (kept per organization and user).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }))
const I18N = { t: (k: string, o?: { defaultValue?: string }) => o?.defaultValue ?? k, i18n: { language: 'es' } }
vi.mock('react-i18next', () => ({ useTranslation: () => I18N }))

import { DynamicTable } from '../dynamic-table'
import { ApiProvider } from '../api-context'
import { useMetadataCache } from '../metadata-cache'
import { columnChoiceKey } from '../table-column-choice'

const col = (key: string, view_levels?: any, extra = {}) => ({ key, label: `Col ${key}`, type: 'text', sortable: true, filterable: true, ...(view_levels ? { view_levels } : {}), ...extra })
const both = (l: string) => ({ table: l, card: l })
const META: any = {
    title: 'T', endpoint: '/data/item', actions: [], perPageOptions: [10], defaultPerPage: 10, searchPlaceholder: '', enableCRUDActions: false, hasActions: false,
    view_profile: { profile: 'grocery', version: '1', order: { table: ['sku', 'name'] } },
    columns: [
        col('name', undefined, { card_role: 'title' }), col('sku'), col('price'), col('stock'), col('place'), col('kind'),
        col('brand', both('secondary')), col('blank', both('secondary')), col('legacy', both('off')), col('barcode', { table: 'off' }),
        col('secret', undefined, { card_role: 'hidden' }),
    ],
}
const ROW = { id: 1, name: 'Agua', sku: 'S-1', price: 'P-1', stock: 'E-1', place: 'L-1', kind: 'K-1', brand: 'Marca Uno', blank: '', legacy: 'viejo', barcode: 'B-1', secret: 'oculto' }

async function open(meta = META, model = 'item') {
    cleanup()
    useMetadataCache.getState().setMetadata(model, meta)
    const get = vi.fn(async (url: string) => ({ data: { success: true, data: url.startsWith('/metadata/') ? meta : url.endsWith('/facets') ? [] : [ROW], meta: { total: 1 } } }))
    render(<ApiProvider client={{ get, post: vi.fn(), put: vi.fn(), delete: vi.fn() } as never}><DynamicTable model={model} enableUrlSync={false} /></ApiProvider>)
    await waitFor(() => expect(screen.getAllByText('Agua').length).toBeGreaterThan(0))
}
const LABEL = /^col /i
const heads = () => screen.getAllByRole('columnheader').map((h) => h.textContent?.trim() ?? '').filter((x) => LABEL.test(x)).map((x) => x.slice(4).toUpperCase())
const card = () => document.querySelector('[data-card-zone="head"]')!.parentElement!
async function chooser() {
    const button = screen.getAllByRole('button').find((b) => /view|vista|ver|columnas/i.test(b.textContent ?? '') && b.getAttribute('aria-haspopup') === 'menu')!
    fireEvent.keyDown(button, { key: 'Enter' })
    await screen.findByRole('menu')
    return screen.getAllByRole('menuitemcheckbox').map((i) => i.textContent?.trim().slice(4).toUpperCase())
}
const account = (organization_id: string, id: string) => localStorage.setItem('auth_user', JSON.stringify({ organization_id, id }))

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('i18nextLng', 'es'); account('o1', 'u1') })
afterEach(cleanup)

describe('DynamicTable with a view profile', () => {
    it('main shows in its order, secondary waits in the chooser, off is nowhere', async () => {
        await open()
        expect(heads()).toEqual(['SKU', 'NAME', 'PRICE', 'STOCK', 'PLACE', 'KIND', 'SECRET'])
        const offered = await chooser()
        expect(offered).toEqual(expect.arrayContaining(['BRAND', 'BLANK']))
        expect(offered.join()).not.toMatch(/LEGACY|BARCODE/)
    })

    it('card: all main rows, secondary with a value behind «Ver más», off and hidden never', async () => {
        await open()
        expect(card().textContent).toMatch(/S-1.*P-1.*E-1.*L-1.*K-1/)
        expect(card().textContent).toContain('B-1') // off in the table, main on the card
        expect(card().textContent).not.toMatch(/Marca Uno|viejo|oculto/i)
        fireEvent.click(screen.getByText('Ver más'))
        expect(card().textContent).toContain('Marca Uno')
        expect(card().textContent).not.toMatch(/col blank|viejo|oculto/i)
    })

    it('what a person toggles stays for them only, and can be undone', async () => {
        await open()
        await chooser()
        fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /col brand/i }))
        fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /col price/i }))
        expect(JSON.parse(localStorage.getItem('metacore:table-columns:v1:o1:u1:item')!)).toEqual({ brand: true, price: false })

        await open()
        expect(heads()).toContain('BRAND')
        expect(heads()).not.toContain('PRICE')
        expect(card().textContent).not.toContain('P-1')

        for (const [org, user] of [['o1', 'u2'], ['o2', 'u1']]) {
            account(org, user)
            await open()
            expect(heads()).toContain('PRICE')
            expect(heads()).not.toContain('BRAND')
        }

        account('o1', 'u1')
        await open()
        await chooser()
        fireEvent.click(screen.getByRole('menuitem', { name: 'Restablecer columnas' }))
        expect(heads()).toContain('PRICE')
        expect(heads()).not.toContain('BRAND')
        expect(localStorage.getItem('metacore:table-columns:v1:o1:u1:item')).toBeNull()
    })

    it('a stored choice does not bring back an off column', async () => {
        localStorage.setItem('metacore:table-columns:v1:o1:u1:item', JSON.stringify({ legacy: true, barcode: true }))
        await open()
        expect(heads()).not.toContain('LEGACY')
        expect(heads()).not.toContain('BARCODE')
        expect(localStorage.getItem('metacore:table-columns:v1:o1:u1:item')).toContain('legacy')
    })

    it('without a profile every column shows and there is nothing to reset', async () => {
        await open({ ...META, view_profile: undefined }, 'item_plain')
        expect(heads()).toEqual(expect.arrayContaining(['LEGACY', 'BARCODE', 'BRAND']))
        await chooser()
        expect(screen.queryByText('Restablecer columnas')).toBeNull()
    })

    it('no known account: nothing is stored; a broken storage is ignored', async () => {
        localStorage.removeItem('auth_user')
        expect(columnChoiceKey('item')).toBeNull()
        account('o1', 'u1')
        localStorage.setItem('metacore:table-columns:v1:o1:u1:item', '{oops')
        await open()
        expect(heads()).toContain('PRICE')
    })
})
