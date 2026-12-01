// @vitest-environment happy-dom
//
// DashboardGrid under a dashboard filter: the loader receives the filter and
// reloads by VALUE; deltas carry a glyph + text + compared period; widgets with
// `period_override:false` are "fixed"; money widgets show one line per currency
// without mixing; unavailable widgets explain themselves; charts get one series
// per currency with a legend. Real en/es bundles, axe on every state.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { DashboardGrid } from '../dashboard-grid'
import type { DashboardFilter, DashboardWidgetSpec, WidgetData } from '../dashboard-types'
import { axeViolations, renderI18n } from './i18n-test-utils'

class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
}
;(globalThis as any).ResizeObserver = (globalThis as any).ResizeObserver ?? ResizeObserverStub

beforeEach(() => {
    // Only Date is faked so waitFor/timeouts keep working.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-20T18:00:00Z'))
})
afterEach(() => {
    cleanup()
    vi.useRealTimers()
})

const spec = (over: Partial<DashboardWidgetSpec>): DashboardWidgetSpec => ({
    key: 'k',
    title: 'Ventas',
    kind: 'stat',
    format: 'currency',
    ...over,
})

const FILTER: DashboardFilter = { preset: 'this_month', compare: 'previous_period' }

const loaderOf = (map: Record<string, WidgetData>) =>
    vi.fn(async (keys: string[], _filter?: DashboardFilter) => {
        const out: Record<string, WidgetData> = {}
        for (const k of keys) if (map[k]) out[k] = map[k]
        return out
    })

describe('filter plumbing', () => {
    it('passes the filter to loadData, and only the keys when there is none', async () => {
        const load = loaderOf({ a: { value: 1 } })
        const { unmount } = renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} filter={FILTER} />)
        await waitFor(() => expect(load).toHaveBeenCalledTimes(1))
        expect(load.mock.calls[0]).toEqual([['a'], FILTER])
        unmount()

        const bare = loaderOf({ a: { value: 1 } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={bare} />)
        await waitFor(() => expect(bare).toHaveBeenCalledTimes(1))
        // Compatibility: a host without filters sees the original one-argument call.
        expect(bare.mock.calls[0]).toHaveLength(1)
    })

    it('reloads when the filter changes by value, not when a new equal object arrives', async () => {
        const load = loaderOf({ a: { value: 1 } })
        const widgets = [spec({ key: 'a' })]
        const { rerender } = renderI18n(<DashboardGrid widgets={widgets} loadData={load} filter={{ preset: 'today', branches: ['x', 'y'] }} />)
        await waitFor(() => expect(load).toHaveBeenCalledTimes(1))
        rerender(<DashboardGrid widgets={widgets} loadData={load} filter={{ preset: 'today', branches: ['y', 'x'], compare: 'none' }} />)
        await act(async () => {})
        expect(load).toHaveBeenCalledTimes(1)
        rerender(<DashboardGrid widgets={widgets} loadData={load} filter={{ preset: 'last_7_days' }} />)
        await waitFor(() => expect(load).toHaveBeenCalledTimes(2))
        expect(load.mock.calls[1][1]).toEqual({ preset: 'last_7_days' })
    })

    it('ignores a stale response when the filter changed meanwhile', async () => {
        const resolvers: Array<(v: Record<string, WidgetData>) => void> = []
        const load = vi.fn(
            () => new Promise<Record<string, WidgetData>>((res) => void resolvers.push(res)),
        )
        const widgets = [spec({ key: 'a', format: 'number' })]
        const { rerender } = renderI18n(<DashboardGrid widgets={widgets} loadData={load} filter={{ preset: 'today' }} locale="es-MX" />)
        rerender(<DashboardGrid widgets={widgets} loadData={load} filter={{ preset: 'last_7_days' }} locale="es-MX" />)
        await waitFor(() => expect(resolvers).toHaveLength(2))
        await act(async () => {
            resolvers[1]({ a: { value: 222 } })
            resolvers[0]({ a: { value: 111 } }) // late answer of the old filter
        })
        await waitFor(() => expect(screen.getByTestId('widget-a').textContent).toContain('222'))
        expect(screen.getByTestId('widget-a').textContent).not.toContain('111')
    })
})

describe('delta and comparison', () => {
    it('shows glyph + percentage + compared period, and a full sentence for screen readers', async () => {
        const load = loaderOf({ a: { value: 1200, delta: 0.142 } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} filter={FILTER} locale="es-MX" currency="MXN" />, 'es')
        const card = await screen.findByTestId('widget-a')
        const delta = within(card).getByTestId('widget-delta')
        expect(delta.textContent).toContain('▲')
        expect(delta.textContent).toContain('+14.2%')
        expect(delta.textContent).toContain('vs 01/10–20/10')
        expect(within(delta).getByText('Sube 14.2% frente a 01/10–20/10')).toBeTruthy()
    })

    it('labels a decrease with a down glyph and "Baja"', async () => {
        const load = loaderOf({ a: { value: 10, delta: -0.05 } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} filter={FILTER} locale="es-MX" currency="MXN" />, 'es')
        const delta = await screen.findByTestId('widget-delta')
        expect(delta.textContent).toContain('▼')
        expect(within(delta).getByText(/^Baja 5%/)).toBeTruthy()
    })

    it('uses the compared window the host sent over the derived one', async () => {
        const load = loaderOf({ a: { value: 1, delta: 0.1, compare_period: { from: '2026-09-01', to: '2026-09-20' } } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} filter={FILTER} locale="es-MX" currency="MXN" />)
        expect((await screen.findByTestId('widget-delta')).textContent).toContain('vs 01/09–20/09')
    })

    it('has no comparison caption without a filter, and keeps the legacy chip', async () => {
        const load = loaderOf({ a: { value: 1, delta: 0.1 } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} locale="es-MX" currency="MXN" />, 'en')
        const delta = await screen.findByTestId('widget-delta')
        expect(delta.textContent).not.toMatch(/vs /)
        expect(delta.textContent).toContain('+10%')
    })

    it('marks period_override:false widgets as fixed, with no delta', async () => {
        const load = loaderOf({ a: { value: 500, delta: 0.3 }, b: { value: 7, delta: 0.3 } })
        renderI18n(
            <DashboardGrid
                widgets={[
                    spec({ key: 'a', params: { period_override: false } }),
                    spec({ key: 'b', title: 'Otro', format: 'number' }),
                ]}
                loadData={load}
                filter={FILTER}
                locale="es-MX"
                currency="MXN"
            />,
            'es',
        )
        const fixed = await screen.findByTestId('widget-a')
        expect(within(fixed).getByTestId('widget-fixed').textContent).toContain('Fijo')
        expect(within(fixed).getByText(/ignora el filtro de período/)).toBeTruthy()
        expect(within(fixed).queryByTestId('widget-delta')).toBeNull()
        // The sibling that follows the filter keeps its delta and has no badge.
        const follows = screen.getByTestId('widget-b')
        expect(within(follows).queryByTestId('widget-fixed')).toBeNull()
        expect(within(follows).getByTestId('widget-delta')).toBeTruthy()
    })

    it('without a filter period_override is inert (everything as before)', async () => {
        const load = loaderOf({ a: { value: 500, delta: 0.3 } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a', params: { period_override: false } })]} loadData={load} currency="MXN" />)
        const card = await screen.findByTestId('widget-a')
        expect(within(card).queryByTestId('widget-fixed')).toBeNull()
        expect(within(card).getByTestId('widget-delta')).toBeTruthy()
    })
})

describe('money in several currencies', () => {
    const MULTI: WidgetData = {
        by_currency: [
            { currency: 'USD', value: 200, delta: 0.1 },
            { currency: 'MXN', value: 1000, delta: -0.2 },
        ],
        by_branch: [
            { branch_id: 'b1', name: 'Centro', currency: 'MXN', value: 1000 },
            { branch_id: 'b2', name: 'Miami', currency: 'USD', value: 200 },
        ],
    }

    it('shows one line per currency in its own format, scope currency first, never a mixed total', async () => {
        const load = loaderOf({ a: MULTI })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} filter={FILTER} locale="es-MX" currency="MXN" />, 'es')
        const card = await screen.findByTestId('widget-a')
        const lines = within(card).getAllByRole('listitem')
        expect(lines.map((l) => l.getAttribute('data-currency'))).toEqual(['MXN', 'USD'])
        expect(lines[0].textContent).toContain('1,000.00')
        expect(lines[0].textContent).toContain('$')
        expect(lines[1].textContent).toContain('200.00')
        expect(lines[1].textContent).toContain('USD')
        expect(within(card).getByText('2 monedas · sin convertir')).toBeTruthy()
        // Each line carries its own delta (glyph + text), not a blended one.
        expect(lines[0].textContent).toContain('▼')
        expect(lines[1].textContent).toContain('▲')
        expect(card.textContent).not.toContain('1,200')
    })

    it('opens the by-branch breakdown in a named dialog', async () => {
        const load = loaderOf({ a: MULTI })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} filter={FILTER} locale="es-MX" currency="MXN" />, 'es')
        await screen.findByTestId('widget-a')
        fireEvent.click(screen.getByRole('button', { name: /ver el detalle por sucursal/ }))
        const dlg = await screen.findByRole('dialog', { name: 'Por sucursal' })
        expect(within(dlg).getByText('Centro')).toBeTruthy()
        expect(within(dlg).getByText('Miami')).toBeTruthy()
        expect(within(dlg).getByText('Cada importe está en su moneda; no se convierten.')).toBeTruthy()
        expect(await axeViolations(document.body)).toEqual([])
    })

    it('a single remaining currency renders as the regular KPI in that currency', async () => {
        const load = loaderOf({ a: { by_currency: [{ currency: 'USD', value: 50, delta: 0.5 }] } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} filter={FILTER} locale="es-MX" currency="MXN" />)
        const card = await screen.findByTestId('widget-a')
        expect(card.textContent).toContain('USD')
        expect(card.textContent).toContain('50.00')
        expect(within(card).queryByText(/sin convertir/)).toBeNull()
    })

    it('uses the rows currency (data.currency) instead of the board currency', async () => {
        const load = loaderOf({ a: { value: 99, currency: 'USD' } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} locale="es-MX" currency="MXN" />)
        expect((await screen.findByTestId('widget-a')).textContent).toContain('USD')
    })

    it('a fixed multi-currency widget keeps its lines but drops every delta', async () => {
        const load = loaderOf({ a: MULTI })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a', params: { period_override: false } })]} loadData={load} filter={FILTER} locale="es-MX" currency="MXN" />)
        const card = await screen.findByTestId('widget-a')
        expect(within(card).getAllByRole('listitem')).toHaveLength(2)
        expect(within(card).queryByTestId('widget-delta')).toBeNull()
        expect(within(card).getByTestId('widget-fixed')).toBeTruthy()
    })
})

describe('unavailable widgets', () => {
    it.each([
        ['mixed_currencies', undefined, /Elige una sucursal para ver este widget/],
        ['mixed_currencies', ['b1'], /abarca varias monedas y no se convierten/],
        ['too_many_currencies', undefined, /demasiadas monedas/],
        ['too_many_branches', undefined, /demasiadas sucursales/],
        [undefined, undefined, /No hay un total disponible/],
    ])('explains reason %s (branches %j) as a status, not an error', async (reason, branches, text) => {
        const load = loaderOf({ a: { unavailable: true, reason } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} filter={{ ...FILTER, branches }} />, 'es')
        const card = await screen.findByTestId('widget-a')
        const status = within(card).getByRole('status')
        expect(status.textContent).toMatch(text)
        expect(within(card).queryByRole('alert')).toBeNull()
    })

    it('treats a guard reason as unavailable even when `unavailable` is not set', async () => {
        const load = loaderOf({ a: { reason: 'too_many_branches', value: 10 } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a' })]} loadData={load} />, 'es')
        expect((await screen.findByRole('status')).textContent).toMatch(/demasiadas sucursales/)
    })
})

describe('series per currency', () => {
    // recharts is a lazy chunk: warm it once so the first chart test is not a cold import.
    beforeAll(async () => {
        await import('../widgets/charts')
    }, 60_000)

    const SERIES: WidgetData = {
        series_by_currency: [
            { currency: 'USD', series: [{ key: '1', label: 'L', value: 5 }, { key: '2', label: 'M', value: 7 }] },
            { currency: 'MXN', series: [{ key: '1', label: 'L', value: 100 }, { key: '2', label: 'M', value: 120 }] },
        ],
    }

    it.each(['line', 'area', 'bar'] as const)('%s chart: one series per currency with a legend, not marked unavailable', async (kind) => {
        const load = loaderOf({ a: SERIES })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a', kind })]} loadData={load} filter={FILTER} locale="es-MX" currency="MXN" />, 'es')
        const legend = await screen.findByTestId('chart-legend', undefined, { timeout: 5000 })
        expect(legend.getAttribute('aria-label')).toBe('Series por moneda')
        expect(within(legend).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['MXN', 'USD'])
        const card = screen.getByTestId('widget-a')
        expect(within(card).getByText(/Cada serie está en su moneda y escala/)).toBeTruthy()
        expect(within(card).queryByRole('status')).toBeNull()
        expect(await axeViolations(card)).toEqual([])
    })

    it('accepts the { currency: points } map form', async () => {
        const load = loaderOf({
            a: { series_by_currency: { MXN: [{ key: '1', label: 'L', value: 1 }], USD: [{ key: '1', label: 'L', value: 2 }] } },
        })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a', kind: 'line' })]} loadData={load} currency="MXN" />)
        const legend = await screen.findByTestId('chart-legend', undefined, { timeout: 5000 })
        expect(within(legend).getAllByRole('listitem')).toHaveLength(2)
    })

    it('a list widget splits into one titled section per currency', async () => {
        const load = loaderOf({ a: SERIES })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a', kind: 'list' })]} loadData={load} locale="es-MX" currency="MXN" />)
        const card = await screen.findByTestId('widget-a')
        const sections = within(card).getAllByRole('region')
        expect(sections.map((s) => s.getAttribute('aria-label'))).toEqual(['MXN', 'USD'])
        expect(within(sections[1]).getByText(/200|7/)).toBeTruthy()
        expect(await axeViolations(card)).toEqual([])
    })

    it('a single-currency series_by_currency renders as a normal series (no legend)', async () => {
        const load = loaderOf({ a: { series_by_currency: [{ currency: 'MXN', series: [{ key: '1', label: 'Lun', value: 3 }] }] } })
        renderI18n(<DashboardGrid widgets={[spec({ key: 'a', kind: 'list' })]} loadData={load} locale="es-MX" currency="MXN" />)
        const card = await screen.findByTestId('widget-a')
        expect(within(card).getByText('Lun')).toBeTruthy()
        expect(within(card).queryByRole('region')).toBeNull()
    })
})

describe('whole board a11y', () => {
    it('has no axe violations with deltas, fixed widgets and several currencies, in es and en', async () => {
        for (const lng of ['es', 'en'] as const) {
            const load = loaderOf({
                a: { value: 100, delta: 0.1 },
                b: { value: 100, delta: -0.1 },
                c: { by_currency: [{ currency: 'MXN', value: 1 }, { currency: 'USD', value: 2 }] },
                d: { unavailable: true, reason: 'mixed_currencies' },
            })
            const { container, unmount, missing } = renderI18n(
                <DashboardGrid
                    widgets={[
                        spec({ key: 'a' }),
                        spec({ key: 'b', params: { period_override: false } }),
                        spec({ key: 'c' }),
                        spec({ key: 'd' }),
                    ]}
                    loadData={load}
                    filter={FILTER}
                    locale="es-MX"
                    currency="MXN"
                />,
                lng,
            )
            await screen.findByTestId('widget-c')
            expect(await axeViolations(container)).toEqual([])
            // Spec titles are raw keys by contract; only the SDK's own keys must exist.
            expect(missing.filter((k) => /^dashboard(Filters|Widget)./.test(k))).toEqual([])
            unmount()
        }
    })
})
