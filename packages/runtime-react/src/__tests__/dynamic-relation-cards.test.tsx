// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DynamicRelation } from '../dynamic-relation'
import { ApiProvider } from '../api-context'

const realMatchMedia = window.matchMedia
afterEach(() => {
    cleanup()
    window.matchMedia = realMatchMedia
})
const col = (key: string, extra = {}) => ({ key, label: key, type: 'text', sortable: false, filterable: false, ...extra })
const META = {
    name: 'line_item', actions: [], hasActions: false, enableCRUDActions: false,
    columns: [col('invoice_id'), col('sku'), col('qty', { type: 'number' })],
}
function mount(total = 1) {
    const get = vi.fn(async (url: string, _opts?: any) =>
        url.startsWith('/metadata/')
            ? { data: { success: true, data: META } }
            : { data: { success: true, data: Array.from({ length: Math.min(total, 25) }, (_, i) => ({ id: `l${i}`, invoice_id: 'i1', sku: `A-${i}`, qty: 2 })), meta: { total } } },
    )
    const api = { get, post: vi.fn(), put: vi.fn(), delete: vi.fn() } as never
    render(
        <ApiProvider client={api}>
            <DynamicRelation kind="one_to_many" model="line_item" foreignKey="invoice_id" parentId="i1" canCreate canEdit canDelete />
        </ApiProvider>,
    )
    return get
}
const phone = () => {
    window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as any
}

describe('DynamicRelation on phones', () => {
    it('without matchMedia it stays a table', async () => {
        ;(window as any).matchMedia = undefined
        mount()
        await waitFor(() => expect(screen.getByText('A-0')).toBeTruthy())
        expect(screen.getByRole('table')).toBeTruthy()
    })
    it('paints cards with their actions, no table and no inner scroll', async () => {
        phone()
        mount()
        await waitFor(() => expect(screen.getByText('A-0')).toBeTruthy())
        expect(screen.queryByRole('table')).toBeNull()
        const list = document.querySelector('[data-relation-cards]')!
        expect(list.className).not.toMatch(/max-h|overflow/)
        expect(list.querySelector('[role="heading"]')!.textContent).toBe('A-0')
        fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
        const dialog = await screen.findByRole('dialog')
        expect(dialog.hasAttribute('data-mobile-fullscreen')).toBe(true)
    })
    it('asks for the next page with a button', async () => {
        phone()
        const get = mount(60)
        fireEvent.click(await screen.findByRole('button', { name: 'Cargar más' }))
        await waitFor(() => expect(get.mock.calls.some((c) => c[1]?.params?.page === 2)).toBe(true))
    })
})
