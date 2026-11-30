// @vitest-environment happy-dom
//
// Money by ROW currency: the shared primitive (`formatMoney`, `rowCurrency`),
// the per-currency total lines, the table footer and the kanban lane header.
// Contract: an amount prints in the currency of its row, totals are one figure
// per currency, NEVER a conversion, and an old server (no `meta.by_currency`)
// reads exactly as before.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }))
const I18N = {
    t: (_k: string, o?: { defaultValue?: string } | string) =>
        typeof o === 'string' ? o : (o?.defaultValue ?? _k),
    i18n: { language: 'en-US' },
}
vi.mock('react-i18next', () => ({ useTranslation: () => I18N }))

import {
    addToCurrencyGroup,
    columnCurrencyField,
    currencyTotalLines,
    formatMoney,
    rowCurrency,
} from '../money'
import { formatAggregateByCurrency, formatAggregateLines, formatAggregateTotal } from '../dynamic-columns'
import { applyLaneCurrencyOnMove, DynamicKanban, laneDeltasFromOverrides } from '../dynamic-kanban'
import { DynamicTable } from '../dynamic-table'
import { ActivityValueRenderer } from '../activity-value-renderer'
import { ActivityDiff } from '../activity-diff'
import { DynamicRelations } from '../dynamic-relations'
import { ViewValue } from '../dialogs/dynamic-record'
import { useRowCurrency } from '../org-runtime-context'
import { ApiProvider, type ApiClient } from '../api-context'
import { OrgRuntimeProvider } from '../org-runtime-provider'
import { useMetadataCache } from '../metadata-cache'
import type { ColumnDefinition, TableMetadata } from '../types'

afterEach(cleanup)

const col = (styleConfig: Record<string, unknown> = {}): ColumnDefinition => ({
    key: 'total',
    label: 'Total',
    type: 'number',
    cellStyle: 'currency',
    sortable: false,
    filterable: false,
    styleConfig: { aggregate: 'sum', currency_field: 'currency_code', ...styleConfig },
})

describe('formatMoney', () => {
    it('formats in the given currency', () => {
        expect(formatMoney(1234.5, 'USD', { locale: 'en-US' })).toBe('$1,234.50')
        expect(formatMoney('99.9', 'mxn', { locale: 'en-US' })).toBe('MX$99.90')
    })

    it("an empty code takes the scope currency (never throws)", () => {
        expect(formatMoney(10, '', { locale: 'en-US', fallback: 'MXN' })).toBe('MX$10.00')
        expect(formatMoney(10, '  ', { locale: 'en-US', fallback: 'MXN' })).toBe('MX$10.00')
        expect(formatMoney(10, undefined, { locale: 'en-US' })).toBe('10.00 sin moneda')
    })

    it("an invalid code renders '<code> 1,234.56' instead of throwing", () => {
        expect(formatMoney(1234.56, 'Bs', { locale: 'en-US' })).toBe('Bs 1,234.56')
        expect(formatMoney(1234.56, '???', { locale: 'en-US' })).toBe('??? 1,234.56')
    })

    it('honours minor units and decimals', () => {
        expect(formatMoney(12345, 'USD', { locale: 'en-US', minorUnits: true })).toBe('$123.45')
        expect(formatMoney(5, 'USD', { locale: 'en-US', decimals: 0 })).toBe('$5')
        expect(formatMoney(12345, 'USD', { locale: 'en-US', minorUnits: true, decimals: 0 })).toBe('$12,345')
    })

    it('never throws on absurd input: bad decimals, bad locale', () => {
        expect(() => formatMoney(1, 'USD', { decimals: 999 })).not.toThrow()
        expect(() => formatMoney(1, 'USD', { decimals: Number.NaN })).not.toThrow()
        expect(() => formatMoney(1, 'USD', { locale: 'not a locale!!' })).not.toThrow()
    })

    it('returns an empty string for a non-numeric amount', () => {
        expect(formatMoney(null, 'USD')).toBe('')
        expect(formatMoney('abc', 'USD')).toBe('')
        expect(formatMoney(undefined, 'USD')).toBe('')
    })
})

describe('rowCurrency', () => {
    it("reads the row's own currency first", () => {
        expect(rowCurrency(col(), { currency_code: 'USD' }, 'MXN')).toBe('USD')
        expect(rowCurrency(col({ currency_field: 'cur.code' }), { cur: { code: 'EUR' } }, 'MXN')).toBe('EUR')
    })
    it('falls back to the column currency, then the scope, then nothing (never a guessed currency)', () => {
        expect(rowCurrency(col({ currency: 'CAD' }), { currency_code: '' }, 'MXN')).toBe('CAD')
        expect(rowCurrency(col(), { currency_code: null }, 'MXN')).toBe('MXN')
        expect(rowCurrency(col(), {}, undefined)).toBe('')
    })
    it('a column without currency_field reads the conventional row column', () => {
        const plain: ColumnDefinition = { ...col(), styleConfig: {} }
        expect(columnCurrencyField(plain)).toBe('')
        expect(rowCurrency(plain, { currency_code: 'EUR' }, 'MXN')).toBe('EUR')
        expect(rowCurrency(plain, { name: 'x' }, 'MXN')).toBe('MXN')
    })
})

describe('currencyTotalLines', () => {
    it("scope first, then alphabetical; '' is ALWAYS its own last line, even with a scope currency", () => {
        expect(currencyTotalLines({ USD: 2046.72, '': 10, MXN: 23067.3, EUR: 1 }, 'mxn')).toEqual([
            { code: 'MXN', value: 23067.3 },
            { code: 'EUR', value: 1 },
            { code: 'USD', value: 2046.72 },
            { code: '', value: 10 },
        ])
    })
    it('accepts decimal strings and drops non-numeric entries', () => {
        expect(currencyTotalLines({ USD: '5.50', MXN: null, EUR: 'x' }, 'MXN')).toEqual([
            { code: 'USD', value: 5.5 },
        ])
        expect(currencyTotalLines(undefined, 'MXN')).toEqual([])
    })
    it('never merges different currencies', () => {
        const lines = currencyTotalLines({ USD: 1, MXN: 1 }, 'MXN')
        expect(lines).toHaveLength(2)
    })
    it('addToCurrencyGroup shifts one group and drops zeros', () => {
        expect(addToCurrencyGroup({ USD: 5 }, 'usd', 3)).toEqual({ USD: 8 })
        expect(addToCurrencyGroup({ USD: 5 }, 'USD', -5)).toEqual({})
        expect(addToCurrencyGroup({ USD: 5 }, '', 2)).toEqual({ USD: 5, '': 2 })
    })
})

describe('formatAggregateTotal / formatAggregateByCurrency', () => {
    it('keeps the legacy output for a single total (scope currency)', () => {
        expect(formatAggregateTotal(col({ currency_field: undefined }), 575.9, 'MXN', 'en-US')).toBe('MX$575.90')
        expect(formatAggregateTotal(col(), null, 'MXN', 'en-US')).toBe('—')
    })
    it('does not throw on an invalid scope currency (used to RangeError)', () => {
        expect(formatAggregateTotal(col(), 5, 'Bs', 'en-US')).toBe('Bs 5.00')
    })
    it('divides a minor-units column', () => {
        expect(formatAggregateTotal(col({ minor_units: true }), 12345, 'USD', 'en-US')).toBe('$123.45')
    })
    it('one line per currency, scope first', () => {
        expect(
            formatAggregateByCurrency(col(), { USD: 2046.72, MXN: 23067.3 }, 'MXN', 'en-US'),
        ).toEqual(['MX$23,067.30', '$2,046.72'])
    })
    it('a single group reads like the legacy total; no groups = null (old server)', () => {
        expect(formatAggregateByCurrency(col(), { '': 575.9 }, 'MXN', 'en-US')).toEqual(['MX$575.90'])
        expect(formatAggregateByCurrency(col(), undefined, 'MXN', 'en-US')).toBeNull()
        expect(formatAggregateByCurrency(col(), {}, 'MXN', 'en-US')).toBeNull()
    })
})

describe('kanban lane deltas by currency', () => {
    const cards = [
        { id: 1, stage: 'a', total: 100, currency_code: 'USD' },
        { id: 2, stage: 'a', total: 40, currency_code: 'MXN' },
    ]
    it('moves a card out of its lane in ITS currency', () => {
        const d = laneDeltasFromOverrides(cards, { '1': 'b' }, 'stage', ['total'], { total: 'currency_code' })
        expect(d.a.byCurrency).toEqual({ total: { USD: -100 } })
        expect(d.b.byCurrency).toEqual({ total: { USD: 100 } })
    })
    it('omits byCurrency when no column carries a per-row currency (legacy shape)', () => {
        const d = laneDeltasFromOverrides(cards, { '1': 'b' }, 'stage', ['total'])
        expect(d.a).toEqual({ count: -1, sums: { total: -100 } })
    })
    it('applyLaneCurrencyOnMove shifts both lanes and leaves unknown lanes alone', () => {
        const next = applyLaneCurrencyOnMove(
            { a: { total: { USD: 100, MXN: 40 } }, b: { total: { MXN: 5 } } },
            cards[0],
            'a',
            'b',
            { total: 'currency_code' },
        )
        expect(next).toEqual({ a: { total: { MXN: 40 } }, b: { total: { MXN: 5, USD: 100 } } })
        expect(applyLaneCurrencyOnMove({}, cards[0], 'a', 'b', { total: 'currency_code' })).toEqual({})
    })
})

// ---------------------------------------------------------------------------
// Table footer
// ---------------------------------------------------------------------------

const tableMeta = (): TableMetadata =>
    ({
        title: 'Orders',
        endpoint: '/data/orders',
        currency_field: 'currency_code',
        columns: [
            { key: 'name', label: 'Name', type: 'text', sortable: false, filterable: false },
            col(),
        ],
        actions: [],
        perPageOptions: [10],
        defaultPerPage: 10,
        searchPlaceholder: 'Search',
        enableCRUDActions: false,
        hasActions: false,
    }) as unknown as TableMetadata

function mountTable(model: string, aggregate: unknown) {
    useMetadataCache.getState().setMetadata(model, tableMeta())
    const client: ApiClient = {
        get: vi.fn(async (url: string) => {
            if (url.startsWith('/metadata/table/')) return { data: { success: true, data: tableMeta() } }
            if (url.endsWith('/facets')) return { data: { success: true, data: [] } }
            if (url.endsWith('/aggregate')) return { data: aggregate }
            return {
                data: {
                    success: true,
                    data: [{ id: '1', name: 'Order A', total: 159.97, currency_code: 'USD' }],
                    meta: { total: 1 },
                },
            }
        }),
        post: vi.fn(async () => ({ data: { success: true, data: null } })),
        put: vi.fn(async () => ({ data: { success: true, data: null } })),
        delete: vi.fn(async () => ({ data: { success: true, data: null } })),
    }
    render(
        <OrgRuntimeProvider currency="MXN">
            <ApiProvider client={client}>
                <DynamicTable model={model} enableUrlSync={false} />
            </ApiProvider>
        </OrgRuntimeProvider>,
    )
}

describe('DynamicTable footer by currency', () => {
    it('paints the row in ITS currency, not the scope one', async () => {
        mountTable('mbr_row', { success: true, data: { total: 159.97 }, meta: { by_currency: { total: { USD: 159.97 } } } })
        expect((await screen.findAllByText('$159.97')).length).toBeGreaterThan(0)
        expect(screen.queryByText('MX$159.97')).toBeNull()
    })

    it('several currencies: one line each, the scope currency first, never summed', async () => {
        mountTable('mbr_multi', {
            success: true,
            data: { total: null },
            meta: { by_currency: { total: { USD: 2046.72, MXN: 23067.3 } } },
        })
        const mx = await screen.findByText('MX$23,067.30')
        const us = await screen.findByText('$2,046.72')
        expect(mx.compareDocumentPosition(us) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(screen.queryByText(/25,114/)).toBeNull()
    })

    it("a single group (and the '' group) reads like today's single total", async () => {
        mountTable('mbr_one', { success: true, data: { total: 575.9 }, meta: { by_currency: { total: { '': 575.9 } } } })
        expect(await screen.findByText('MX$575.90')).toBeTruthy()
    })

    it('an old server (no by_currency) keeps the plain total', async () => {
        mountTable('mbr_old', { success: true, data: { total: 575.9 } })
        expect(await screen.findByText('MX$575.90')).toBeTruthy()
    })

    it('a new server with a mixed set (data null, no by_currency) shows a dash, never a number', async () => {
        mountTable('mbr_null', { success: true, data: { total: null } })
        await waitFor(() => expect(screen.getAllByText('—').length).toBeGreaterThan(0))
        expect(screen.queryByText(/MX\$0\.00/)).toBeNull()
    })
})

// ---------------------------------------------------------------------------
// Kanban lane header
// ---------------------------------------------------------------------------

const STAGES = [{ key: 'open', label: 'Open', color: 'slate', order: 0 }]

const boardMeta = (): TableMetadata =>
    ({
        title: 'Deals',
        endpoint: '/data/deals',
        view_type: 'kanban',
        group_by: 'stage',
        stages: STAGES,
        columns: [
            { key: 'title', label: 'Title', type: 'text', sortable: true, filterable: false, searchable: true },
            { ...col(), key: 'amount', label: 'Amount' },
            { key: 'stage', label: 'Stage', type: 'status', sortable: false, filterable: true, options: [{ value: 'open', label: 'Open' }] },
        ],
        actions: [],
        perPageOptions: [50],
        defaultPerPage: 50,
        searchPlaceholder: 'Search',
        enableCRUDActions: false,
        hasActions: false,
    }) as unknown as TableMetadata

function mountBoard(aggregate: unknown) {
    useMetadataCache.getState().setMetadata('deals', boardMeta())
    const client: ApiClient = {
        get: vi.fn(async (url: string) => {
            if (url.startsWith('/metadata/table/')) return { data: { success: true, data: boardMeta() } }
            if (url.startsWith('/stage-layout')) return { data: { success: true, data: { model: 'deals', stage_order: null } } }
            if (url.startsWith('/custom-stages') || url.startsWith('/stage-')) return { data: { success: false } }
            if (url.endsWith('/aggregate')) return { data: aggregate }
            return {
                data: {
                    success: true,
                    data: [{ id: 1, title: 'Deal A', amount: 10, currency_code: 'USD', stage: 'open' }],
                    meta: { total: 1 },
                },
            }
        }),
        post: vi.fn(async () => ({ data: { success: true, data: null } })),
        put: vi.fn(async () => ({ data: { success: true, data: null } })),
        delete: vi.fn(async () => ({ data: { success: true, data: null } })),
    }
    render(
        <OrgRuntimeProvider currency="MXN">
            <ApiProvider client={client}>
                <DynamicKanban model="deals" />
            </ApiProvider>
        </OrgRuntimeProvider>,
    )
}

describe('DynamicKanban lane header by currency', () => {
    it("shows 'a · b' with the scope currency first", async () => {
        mountBoard({ success: true, data: { amount: null }, meta: { by_currency: { amount: { USD: 100, MXN: 40 } } } })
        const el = await screen.findByTestId('lane-total-open-amount')
        await waitFor(() => expect(el.textContent).toContain('MX$40.00 · $100.00'))
    })

    it('one currency reads like the legacy single total', async () => {
        mountBoard({ success: true, data: { amount: 40 }, meta: { by_currency: { amount: { '': 40 } } } })
        const el = await screen.findByTestId('lane-total-open-amount')
        await waitFor(() => expect(el.textContent).toContain('MX$40.00'))
        expect(el.textContent).not.toContain('·')
    })

    it('an old server keeps the plain sum', async () => {
        mountBoard({ success: true, data: { amount: 40 } })
        const el = await screen.findByTestId('lane-total-open-amount')
        await waitFor(() => expect(el.textContent).toContain('MX$40.00'))
    })

    it('a null total without a breakdown is a dash, not zero', async () => {
        mountBoard({ success: true, data: { amount: null } })
        const el = await screen.findByTestId('lane-total-open-amount')
        await waitFor(() => expect(el.textContent).toContain('—'))
        expect(el.textContent).not.toContain('0.00')
    })
})

// ---------------------------------------------------------------------------
// Kanban cards / activity diff (ActivityValueRenderer), record dialog, relations
// ---------------------------------------------------------------------------

const inScope = (ui: React.ReactElement, currency = 'MXN') =>
    render(<OrgRuntimeProvider currency={currency}>{ui}</OrgRuntimeProvider>)

describe('ActivityValueRenderer money (kanban card / activity diff)', () => {
    it('a USD card under an MXN scope prints $, not MX$', () => {
        const { container } = render(
            <ActivityValueRenderer value={159.97} col={col()} row={{ currency_code: 'USD' }} currency="MXN" locale="en-US" />,
        )
        expect(container.textContent).toBe('$159.97')
    })

    it('single currency (no row currency): identical to the scope output', () => {
        // The row carries its own code by convention: it wins over the scope even without a declared field.
        const { container } = render(
            <ActivityValueRenderer value={40} col={col({ currency_field: undefined })} row={{ currency_code: 'USD' }} currency="MXN" locale="en-US" />,
        )
        expect(container.textContent).toBe('$40.00')
        cleanup()
        const r1 = render(
            <ActivityValueRenderer value={40} col={col({ currency_field: undefined })} row={{ name: 'x' }} currency="MXN" locale="en-US" />,
        )
        expect(r1.container.textContent).toBe('MX$40.00')
        cleanup()
        const r2 = render(<ActivityValueRenderer value={40} col={col()} currency="MXN" locale="en-US" />)
        expect(r2.container.textContent).toBe('MX$40.00')
    })

    it("an invalid code ('Bs') does not throw", () => {
        const { container } = render(
            <ActivityValueRenderer value={1} col={col()} row={{ currency_code: 'Bs' }} currency="MXN" locale="en-US" />,
        )
        expect(container.textContent).toBe('Bs 1.00')
        cleanup()
        const r2 = render(<ActivityValueRenderer value={1} col={col({ currency_field: undefined })} currency="???" locale="en-US" />)
        expect(r2.container.textContent).toBe('??? 1.00')
    })

    it('honours minor_units like the table cell', () => {
        const { container } = render(
            <ActivityValueRenderer value={15997} col={col({ minor_units: true })} row={{ currency_code: 'USD' }} currency="MXN" locale="en-US" />,
        )
        expect(container.textContent).toBe('$159.97')
    })

    it('activity diff: each side prints in its own snapshot currency', () => {
        const { container } = render(
            <ActivityDiff
                event={{
                    action: 'updated',
                    before: { total: 10, currency_code: 'USD' },
                    after: { total: 20, currency_code: 'MXN' },
                    changes: { total: { from: 10, to: 20 } },
                } as any}
                columns={[col()]}
                currency="EUR"
                locale="en-US"
            />,
        )
        expect(container.textContent).toContain('$10.00')
        expect(container.textContent).toContain('MX$20.00')
    })
})

describe('ViewValue money (record dialog)', () => {
    const field = (extra: Record<string, unknown> = {}) => ({ ...col(extra), cellStyle: 'currency' }) as any
    it('prints in the record currency under another scope', () => {
        const { container } = inScope(<ViewValue field={field()} value={159.97} record={{ currency_code: 'USD' }} />)
        expect(container.textContent).toContain('$159.97')
    })
    it('divides minor units', () => {
        const { container } = inScope(<ViewValue field={field({ minor_units: true })} value={15997} record={{ currency_code: 'USD' }} />)
        expect(container.textContent).toContain('$159.97')
    })
    it("an invalid code reads 'Bs 1.00' without throwing", () => {
        const { container } = inScope(<ViewValue field={field()} value={1} record={{ currency_code: 'Bs' }} />)
        expect(container.textContent).toContain('Bs 1.00')
    })
})

describe('DynamicRelations parent currency', () => {
    const Probe = () => <span data-testid="probe">{useRowCurrency() ?? 'none'}</span>
    const rel = [{ name: 'lines' }] as any
    const mount = (record: any, currencyField?: string) =>
        render(
            <ApiProvider client={{ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } as unknown as ApiClient}>
                <DynamicRelations
                    record={record}
                    relations={rel}
                    currencyField={currencyField}
                    renderRelation={() => <Probe />}
                />
            </ApiProvider>,
        )
    it("children inherit the parent's currency when the server names the field", () => {
        mount({ id: 'p1', currency_code: 'usd' }, 'currency_code')
        expect(screen.getByTestId('probe').textContent).toBe('usd')
    })
    it('a parent without a code keeps the scope (no row currency)', () => {
        mount({ id: 'p1', currency_code: '' }, 'currency_code')
        expect(screen.getByTestId('probe').textContent).toBe('none')
    })
    it('without a served currency_field the SDK does not guess one', () => {
        mount({ id: 'p1', currency_code: 'USD' })
        expect(screen.getByTestId('probe').textContent).toBe('none')
    })
})

describe('formatAggregateLines', () => {
    it('exposes the code of each line (stable React key)', () => {
        expect(formatAggregateLines(col(), { USD: 2, MXN: 1 }, 'MXN', 'en-US')?.map((l) => l.code)).toEqual(['MXN', 'USD'])
    })
})

describe('DynamicKanban card money', () => {
    it("a USD card under an MXN scope prints $ (never MX$)", async () => {
        mountBoard({ success: true, data: { amount: null }, meta: { by_currency: { amount: { USD: 10 } } } })
        await screen.findByText('Deal A')
        await waitFor(() => expect(document.body.textContent).toContain('$10.00'))
        expect(document.body.textContent).not.toContain('MX$10.00')
    })
})
