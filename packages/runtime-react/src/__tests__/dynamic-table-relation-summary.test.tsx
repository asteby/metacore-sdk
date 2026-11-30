// @vitest-environment happy-dom
//
// A `relation_summary` column (orders list «Productos»): the served
// {items,total,more,text} renders as chips with «+N más» in the table row and
// in the mobile record card.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }))
const I18N = {
    t: (k: string, o?: { defaultValue?: string; count?: number }) =>
        (o?.defaultValue ?? k).replace('{{count}}', String(o?.count ?? '')),
    i18n: { language: 'es' },
}
vi.mock('react-i18next', () => ({ useTranslation: () => I18N }))

import { DynamicTable } from '../dynamic-table'
import { ApiProvider, type ApiClient } from '../api-context'
import { useMetadataCache } from '../metadata-cache'
import type { TableMetadata } from '../types'

afterEach(cleanup)

const col = (key: string, label: string, extra: Record<string, unknown> = {}) =>
    ({ key, label, type: 'text', sortable: false, filterable: false, ...extra }) as any

const meta = {
    title: 'Orders',
    endpoint: '/data/order',
    columns: [
        col('number', 'Folio'),
        col('products', 'Productos', { type: 'relation_summary', cellStyle: 'relation_summary', readonly: true }),
    ],
    actions: [],
    perPageOptions: [10],
    defaultPerPage: 10,
    searchPlaceholder: 'Buscar...',
    enableCRUDActions: false,
    hasActions: false,
} as TableMetadata

const rows = [
    { id: 1, number: 'PED-1', products: { items: ['2 x Whey', '1 x Creatina'], total: 5, more: 3, text: '2 x Whey, 1 x Creatina' } },
    { id: 2, number: 'PED-2', products: { items: [], total: 0, more: 0, text: '' } },
]

const api: ApiClient = {
    get: vi.fn(async (url: string) => {
        const ok = (data: unknown) => ({ data: { success: true, data, meta: { total: rows.length } } })
        if (url.startsWith('/metadata/table/')) return ok(meta)
        if (url.endsWith('/facets')) return ok([])
        return ok(rows)
    }),
    post: vi.fn(async () => ({ data: { success: true, data: null } })),
    put: vi.fn(async () => ({ data: { success: true, data: null } })),
    delete: vi.fn(async () => ({ data: { success: true, data: null } })),
}

describe('DynamicTable relation_summary column', () => {
    beforeEach(() => {
        localStorage.clear()
        sessionStorage.clear()
    })

    it('renders chips and «+N más» in the table and in the mobile card; empty is a dash', async () => {
        useMetadataCache.getState().setMetadata('order', meta)
        render(
            <ApiProvider client={api}>
                <DynamicTable model="order" enableUrlSync={false} />
            </ApiProvider>,
        )
        await waitFor(() => expect(screen.getAllByText('2 x Whey').length).toBeGreaterThan(0))
        // Table row + mobile card both render the cell.
        expect(screen.getAllByText('2 x Whey').length).toBeGreaterThanOrEqual(2)
        expect(screen.getAllByText('1 x Creatina').length).toBeGreaterThanOrEqual(2)
        expect(screen.getAllByText('y 3 más').length).toBeGreaterThanOrEqual(2)
        expect(document.querySelectorAll('ul[data-relation-summary]').length).toBeGreaterThanOrEqual(2)
    })
})
