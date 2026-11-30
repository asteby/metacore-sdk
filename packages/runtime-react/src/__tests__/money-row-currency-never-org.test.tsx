// @vitest-environment happy-dom
//
// Gods scenario end to end: "Pedidos online" (channel_orders) names its currency
// column `currency` (not `currency_code`), the organization is MXN, and the rows
// are USD. An amount must print in ITS ROW's currency, never in the
// organization's; a row with no currency in a scope with no single currency
// prints neutral with "sin moneda" - never MXN, never USD by default.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }))
const I18N = {
    t: (_k: string, o?: { defaultValue?: string } | string) =>
        typeof o === 'string' ? o : (o?.defaultValue ?? _k),
    i18n: { language: 'en-US' },
}
vi.mock('react-i18next', () => ({ useTranslation: () => I18N }))

import * as M from '../money'
const { formatMoney, rowCurrency } = M
const conventionRowCurrency = (...a: any[]) => (M as any).conventionRowCurrency(...a)
const withRootCurrencyField = (...a: any[]) => (M as any).withRootCurrencyField(...a)
import { formatAggregateByCurrency } from '../dynamic-columns'
import { DynamicTable } from '../dynamic-table'
import { ApiProvider, type ApiClient } from '../api-context'
import { OrgRuntimeProvider } from '../org-runtime-provider'
import { useMetadataCache } from '../metadata-cache'
import type { ColumnDefinition, TableMetadata } from '../types'

afterEach(cleanup)

const money = (key: string, styleConfig: Record<string, unknown> = {}): ColumnDefinition => ({
    key,
    label: key,
    type: 'number',
    cellStyle: 'currency',
    sortable: false,
    filterable: false,
    styleConfig,
})

const ORDERS = [
    { id: '1', ref: 'US-1', currency: 'USD', subtotal: 111.98, tax_amount: 0, total: 119.98, channel_fee_total: 0 },
    { id: '2', ref: 'MX-1', currency: 'MXN', subtotal: 200, tax_amount: 32, total: 232, channel_fee_total: 5 },
]

function meta(root: boolean, stamped: boolean): TableMetadata {
    const sc = (extra: Record<string, unknown> = {}) => ({
        ...(stamped ? { currency_field: 'currency' } : {}),
        ...extra,
    })
    return {
        title: 'Orders',
        endpoint: '/data/channel_orders',
        ...(root ? { currency_field: 'currency' } : {}),
        columns: [
            { key: 'ref', label: 'Ref', type: 'text', sortable: false, filterable: false },
            { key: 'currency', label: 'Moneda', type: 'text', sortable: false, filterable: false },
            money('subtotal', sc()),
            money('tax_amount', sc()),
            money('total', sc({ aggregate: 'sum' })),
            money('channel_fee_total', sc()),
        ],
        actions: [],
        perPageOptions: [10],
        defaultPerPage: 10,
        searchPlaceholder: 'Search',
        enableCRUDActions: false,
        hasActions: false,
    } as unknown as TableMetadata
}

let n = 0
function mount(opts: { root: boolean; stamped: boolean; scope?: string; rows?: unknown[]; byCurrency?: unknown }) {
    const model = `gods_orders_${n++}`
    const m = meta(opts.root, opts.stamped)
    useMetadataCache.getState().setMetadata(model, m)
    const client: ApiClient = {
        get: vi.fn(async (url: string) => {
            if (url.startsWith('/metadata/table/')) return { data: { success: true, data: m } }
            if (url.endsWith('/facets')) return { data: { success: true, data: [] } }
            if (url.endsWith('/aggregate'))
                return { data: { success: true, data: { total: null }, meta: { by_currency: opts.byCurrency ?? {} } } }
            return { data: { success: true, data: opts.rows ?? ORDERS, meta: { total: 2 } } }
        }),
        post: vi.fn(async () => ({ data: { success: true, data: null } })),
        put: vi.fn(async () => ({ data: { success: true, data: null } })),
        delete: vi.fn(async () => ({ data: { success: true, data: null } })),
    }
    render(
        <OrgRuntimeProvider currency={opts.scope}>
            <ApiProvider client={client}>
                <DynamicTable model={model} enableUrlSync={false} />
            </ApiProvider>
        </OrgRuntimeProvider>,
    )
}

describe('rowCurrency / formatMoney: nothing is invented', () => {
    it('the row convention (currency_code, currency, moneda) is read in ONE place', () => {
        expect(conventionRowCurrency({ currency: 'usd' })).toBe('usd')
        expect(conventionRowCurrency({ currency_code: 'EUR', currency: 'USD' })).toBe('EUR')
        expect(conventionRowCurrency({ moneda: 'MXN' })).toBe('MXN')
        expect(conventionRowCurrency({ currency: 'Dollars' })).toBe('')
        expect(conventionRowCurrency({})).toBe('')
    })
    it('declared field > column fixed currency > convention > scope', () => {
        const row = { currency: 'USD', cur: 'EUR' }
        expect(rowCurrency(money('t', { currency_field: 'cur' }), row, 'MXN')).toBe('EUR')
        expect(rowCurrency(money('t', { currency: 'CAD' }), row, 'MXN')).toBe('CAD')
        expect(rowCurrency(money('t'), row, 'MXN')).toBe('USD')
        expect(rowCurrency(money('t'), {}, 'MXN')).toBe('MXN')
        expect(rowCurrency(money('t'), {}, undefined)).toBe('')
    })
    it('a column that DECLARES its source never borrows another column when the row leaves it empty', () => {
        // change_amount is base money; its own code is empty, the sibling currency_code is another currency.
        const row = { currency_code: 'USD', change_currency_code: '' }
        const col = money('change_amount', { currency_field: 'change_currency_code' })
        expect(rowCurrency(col, row, undefined)).toBe('')
        expect(rowCurrency(col, row, 'MXN')).toBe('MXN')
        expect(formatMoney(5, rowCurrency(col, row), { locale: 'en-US' })).toBe('5.00 sin moneda')
        // the convention still serves a column that names no source (old server)
        expect(rowCurrency(money('amount'), row, 'MXN')).toBe('USD')
    })
    it('the marker is translated (es/en) and noCurrencyLabel overrides it', () => {
        expect(formatMoney(1, '', { locale: 'en-US', language: 'en' })).toBe('1.00 no currency')
        expect(formatMoney(1, '', { locale: 'en-US', language: 'es-MX' })).toBe('1.00 sin moneda')
        expect(formatMoney(1, '', { locale: 'en-US', language: 'fr' })).toBe('1.00 sin moneda')
        expect(formatMoney(1, '', { locale: 'en-US', language: 'en', noCurrencyLabel: 'n/a' })).toBe('1.00 n/a')
        expect((M as any).noCurrencyLabelFor('en')).toBe('no currency')
    })
    it('footer lines: the empty group stays apart even WITH a scope currency; alone it is the whole column figure', () => {
        const col = money('total', { aggregate: 'sum', currency_field: 'currency' })
        expect(formatAggregateByCurrency(col, { MXN: 5, '': 2 }, 'MXN', 'en-US')).toEqual(['MX$5.00', '2.00 sin moneda'])
        expect(formatAggregateByCurrency(col, { '': 2 }, 'MXN', 'en-US')).toEqual(['MX$2.00'])
    })
    it('no currency at all: neutral number + marker, never MXN or USD', () => {
        expect(formatMoney(119.98, '', { locale: 'en-US' })).toBe('119.98 sin moneda')
        expect(formatMoney(119.98, '', { locale: 'en-US', noCurrencyLabel: 'no currency' })).toBe('119.98 no currency')
    })
    it('withRootCurrencyField stamps only money columns with no source of their own', () => {
        const out = withRootCurrencyField({
            currency_field: 'currency',
            columns: [
                money('a'),
                money('b', { currency_field: 'other' }),
                money('c', { currency: 'CAD' }),
                { ...money('d'), cellStyle: 'text' },
            ],
        } as unknown as TableMetadata)
        expect(out.columns.map((c) => (c.styleConfig as any)?.currency_field)).toEqual(['currency', 'other', undefined, undefined])
    })
})

describe('Gods: DynamicTable "Pedidos online" in an MXN organization', () => {
    it('USD row paints USD, MXN row paints MXN, even with NO currency_field served (convention)', async () => {
        mount({ root: false, stamped: false, scope: 'MXN' })
        expect((await screen.findAllByText('$119.98')).length).toBeGreaterThan(0)
        expect(screen.getAllByText('$111.98').length).toBeGreaterThan(0)
        expect(screen.queryByText('MX$119.98')).toBeNull()
        expect(screen.queryByText('MX$111.98')).toBeNull()
        expect(screen.getAllByText('MX$232.00').length).toBeGreaterThan(0)
    })

    it('the root currency_field reaches the money columns', async () => {
        mount({ root: true, stamped: false, scope: 'MXN' })
        expect((await screen.findAllByText('$119.98')).length).toBeGreaterThan(0)
        expect(screen.queryByText('MX$119.98')).toBeNull()
    })

    it('"Todas" (no single scope currency): rows with a currency keep it; a row with none is marked, never MXN', async () => {
        mount({
            root: true,
            stamped: true,
            scope: undefined,
            rows: [ORDERS[0], { id: '3', ref: 'X', currency: null, subtotal: 5, total: 7, tax_amount: 0, channel_fee_total: 0 }],
        })
        expect((await screen.findAllByText('$119.98')).length).toBeGreaterThan(0)
        expect(screen.getAllByText('7.00 sin moneda').length).toBeGreaterThan(0)
        expect(screen.queryByText(/MX\$/)).toBeNull()
    })

    it('single US branch: only USD rows, USD everywhere', async () => {
        mount({ root: true, stamped: true, scope: 'USD', rows: [ORDERS[0]] })
        expect((await screen.findAllByText('$119.98')).length).toBeGreaterThan(0)
        expect(screen.queryByText(/MX\$/)).toBeNull()
    })

    it('single MX branch: only MXN rows, MXN everywhere', async () => {
        mount({ root: true, stamped: true, scope: 'MXN', rows: [ORDERS[1]] })
        expect((await screen.findAllByText('MX$232.00')).length).toBeGreaterThan(0)
        expect(screen.queryByText('$232.00')).toBeNull()
    })

    it('footer: one line per currency; the "" group stays apart when the scope has no currency', async () => {
        mount({ root: true, stamped: true, scope: undefined, byCurrency: { total: { USD: 119.98, MXN: 232, '': 7 } } })
        await waitFor(() => expect(screen.getByText('MX$232.00', { selector: 'div' })).toBeTruthy())
        expect(screen.getByText('7.00 sin moneda', { selector: 'div' })).toBeTruthy()
        expect(screen.getAllByText('$119.98', { selector: 'div' }).length).toBeGreaterThan(0)
    })
})

describe('aggregate lines without a scope currency', () => {
    it("'' is its own marked line, never merged into USD/MXN", () => {
        const col = money('total', { aggregate: 'sum', currency_field: 'currency' })
        expect(formatAggregateByCurrency(col, { USD: 1, '': 2 }, undefined, 'en-US')).toEqual(['$1.00', '2.00 sin moneda'])
    })
})
