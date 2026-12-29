// @vitest-environment happy-dom
//
// Orders-style list: columns that declare `card_role` lead the table in
// title/subtitle/.../status/metric order, the mobile card becomes
// title+status / subtitle / figures, and a jsonb address reads as one line.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }))
const I18N = {
    t: (k: string, o?: { defaultValue?: string }) => o?.defaultValue ?? k,
    i18n: { language: 'es' },
}
vi.mock('react-i18next', () => ({ useTranslation: () => I18N }))

import { DynamicTable } from '../dynamic-table'
import { ApiProvider, type ApiClient } from '../api-context'
import { useMetadataCache } from '../metadata-cache'
import { makeDefaultGetDynamicColumns } from '../dynamic-columns'
import { orderColumnsByCardRole, columnCardRole } from '../card-roles'
import { formatAddressLine } from '../dynamic-columns-helpers'
import type { TableMetadata } from '../types'

afterEach(cleanup)

const col = (key: string, label: string, extra: Record<string, unknown> = {}) =>
    ({ key, label, type: 'text', sortable: false, filterable: false, ...extra }) as any

function meta(withRoles: boolean): TableMetadata {
    const r = (role: string) => (withRoles ? { card_role: role } : {})
    return {
        title: 'Orders',
        endpoint: '/data/order',
        columns: [
            col('number', 'Folio'),
            col('total', 'Total', { type: 'number', ...r('metric') }),
            col('status', 'Estado', r('status')),
            col('address', 'Direccion', { cellStyle: 'address', ...r('subtitle') }),
            col('customer', 'Cliente', r('title')),
            col('internal', 'Interno', r('hidden')),
        ],
        actions: [],
        perPageOptions: [10],
        defaultPerPage: 10,
        searchPlaceholder: 'Buscar...',
        enableCRUDActions: false,
        hasActions: false,
    } as TableMetadata
}

const rows = [
    {
        id: 1,
        number: 'PED-1',
        total: 120,
        status: 'ok',
        customer: 'Ana Perez',
        internal: 'secreto-interno',
        address: { address1: 'Calle 1 #2', city: 'CDMX', zip: '01000', country_code: 'MX' },
    },
]

function fakeApi(withRoles: boolean): ApiClient {
    const ok = (data: unknown) => ({ data: { success: true, data, meta: { total: rows.length } } })
    return {
        get: vi.fn(async (url: string) => {
            if (url.startsWith('/metadata/table/')) return ok(meta(withRoles))
            if (url.endsWith('/facets')) return ok([])
            return ok(rows)
        }),
        post: vi.fn(async () => ok(null)),
        put: vi.fn(async () => ok(null)),
        delete: vi.fn(async () => ok(null)),
    }
}

describe('card roles helpers', () => {
    it('reads snake and camel case, ignores unknown roles', () => {
        expect(columnCardRole({ card_role: 'title' })).toBe('title')
        expect(columnCardRole({ cardRole: 'metric' })).toBe('metric')
        expect(columnCardRole({ card_role: 'bogus' })).toBeUndefined()
        expect(columnCardRole(undefined)).toBeUndefined()
    })
    it('orders title, subtitle, rest, status, metric; no roles = untouched', () => {
        const items = [
            ['a', 'metric'],
            ['b', undefined],
            ['c', 'status'],
            ['d', 'title'],
            ['e', 'subtitle'],
            ['f', undefined],
        ] as const
        const out = orderColumnsByCardRole([...items], (i) => i[1] as any).map((i) => i[0])
        expect(out).toEqual(['d', 'e', 'b', 'f', 'c', 'a'])
        const plain = [1, 2, 3]
        expect(orderColumnsByCardRole(plain, () => undefined)).toBe(plain)
    })
    it('formats an address on one line', () => {
        expect(formatAddressLine({ address1: 'Calle 1', city: 'CDMX', zip: '01000', country_code: 'MX' })).toBe(
            'Calle 1, 01000 CDMX, MX',
        )
        expect(formatAddressLine({ text: ' Av. Reforma 10 ' })).toBe('Av. Reforma 10')
        expect(formatAddressLine('Calle X')).toBe('Calle X')
        expect(formatAddressLine({ line1: 'Calle 2', line2: 'Int 4', postal_code: '02000', city: 'Puebla' })).toBe(
            'Calle 2, Int 4, 02000 Puebla',
        )
        expect(formatAddressLine(null)).toBe('')
        expect(formatAddressLine([1])).toBe('')
    })
})

describe('DynamicTable with card roles', () => {
    beforeEach(() => {
        localStorage.clear()
        sessionStorage.clear()
    })

    it('leads with customer, then address; figure last; mobile card by zones', async () => {
        useMetadataCache.getState().setMetadata('order', meta(true))
        render(
            <ApiProvider client={fakeApi(true)}>
                <DynamicTable model="order" enableUrlSync={false} />
            </ApiProvider>,
        )
        await waitFor(() => expect(screen.getAllByText('Ana Perez').length).toBeGreaterThan(0))
        const headers = screen.getAllByRole('columnheader')
        // The selection checkbox keeps the first place (it is not reordered).
        expect(headers[0].querySelector('[role="checkbox"], input[type="checkbox"]')).toBeTruthy()
        const heads = headers.map((h) => h.textContent?.trim())
        const order = ['Cliente', 'Direccion', 'Folio', 'Estado', 'Total']
        const idx = order.map((l) => heads.findIndex((h) => h?.includes(l)))
        expect(idx.every((i) => i >= 0)).toBe(true)
        expect([...idx].sort((a, b) => a - b)).toEqual(idx)

        // Address on one readable line, in the table and in the card.
        expect(screen.getAllByText('Calle 1 #2, 01000 CDMX, MX').length).toBeGreaterThan(0)

        const card = document.querySelector('[data-card-zone="head"]')!.parentElement!
        expect(within(card as HTMLElement).getByText('Ana Perez')).toBeTruthy()
        expect(card.querySelector('[data-card-zone="subtitle"]')?.textContent).toContain('Calle 1 #2')
        expect(card.querySelector('[data-card-zone="metrics"]')?.textContent).toContain('Total')
        expect(card.querySelector('dl[data-card-zone="metrics"] dt')?.textContent).toBe('Total')
        expect(card.querySelector('[role="heading"]')?.textContent).toContain('Ana Perez')
        // `hidden` role: left out of the card.
        expect(card.textContent).not.toContain('secreto-interno')
    })

    it('a host with its own getDynamicColumns still gets the roles', async () => {
        useMetadataCache.getState().setMetadata('order', meta(true))
        const base = makeDefaultGetDynamicColumns({ getImageUrl: (p: any) => p, apiBaseUrl: '' })
        // Simulates a host factory that knows nothing about card roles.
        const hostColumns = ((...args: any[]) =>
            (base as any)(...args).map((c: any) => {
                const { cardRole: _drop, ...meta } = c.meta ?? {}
                return { ...c, meta }
            })) as any
        render(
            <ApiProvider client={fakeApi(true)}>
                <DynamicTable model="order" enableUrlSync={false} getDynamicColumns={hostColumns} />
            </ApiProvider>,
        )
        await waitFor(() => expect(screen.getAllByText('Ana Perez').length).toBeGreaterThan(0))
        expect(document.querySelector('[data-card-zone="head"]')).toBeTruthy()
        const heads = screen.getAllByRole('columnheader').map((h) => h.textContent?.trim())
        expect(heads.findIndex((h) => h?.includes('Cliente'))).toBeLessThan(heads.findIndex((h) => h?.includes('Folio')))
    })

    it('without roles the mobile card guesses title, status and figures (was: only label/value rows); the desktop table keeps its order', async () => {
        useMetadataCache.getState().setMetadata('order', meta(false))
        render(
            <ApiProvider client={fakeApi(false)}>
                <DynamicTable model="order" enableUrlSync={false} />
            </ApiProvider>,
        )
        await waitFor(() => expect(screen.getAllByText('Ana Perez').length).toBeGreaterThan(0))
        const card = document.querySelector('[data-card-zone="head"]')!.parentElement!
        expect(card.querySelector('[role="heading"]')?.textContent).toBe('PED-1')
        expect(card.querySelector('[data-card-zone="metrics"]')?.textContent).toContain('Total')
        const rowLabels = [...card.querySelectorAll('[data-card-zone="row"]')].map((r) => r.firstElementChild?.textContent)
        expect(rowLabels).toEqual(['Direccion', 'Cliente', 'Interno'])
        const heads = screen.getAllByRole('columnheader').map((h) => h.textContent?.trim())
        expect(heads.findIndex((h) => h?.includes('Folio'))).toBeLessThan(heads.findIndex((h) => h?.includes('Cliente')))
    })
})
