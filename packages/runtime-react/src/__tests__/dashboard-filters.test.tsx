// @vitest-environment happy-dom
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { DashboardFilters, type DashboardFiltersProps } from '../dashboard-filters'
import type { DashboardFilter } from '../dashboard-types'
import axe from 'axe-core'
import { axeViolations, en, es, leafKeys, renderI18n } from './i18n-test-utils'

/**
 * axe for an open Radix Select. The modal layer marks the rest of the page
 * aria-hidden while keeping a focus trap (FocusScope), and adds invisible
 * tabindex=0 focus guards: axe reports both as aria-hidden-focus, a known
 * false positive for any open Radix Select/Dialog. That one rule is waived
 * here; every other rule still applies to the open list.
 */
async function axeOpenViolations(root: HTMLElement) {
    const r = await axe.run(root, {
        rules: {
            'color-contrast': { enabled: false },
            region: { enabled: false },
            'aria-hidden-focus': { enabled: false },
        },
    })
    return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
}

afterEach(cleanup)

/** Opens a Radix Select the way a pointer does (happy-dom needs pointerDown). */
function openSelect(label: string) {
    const trigger = screen.getByRole('combobox', { name: label })
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' })
    return trigger
}
const optionTexts = () => screen.getAllByRole('option').map((o) => o.textContent)
async function pick(label: string, option: string) {
    openSelect(label)
    fireEvent.click(await screen.findByRole('option', { name: option }))
}

const NOW = new Date('2026-11-20T18:00:00Z')
const BRANCHES = [
    { id: 'b1', name: 'Centro' },
    { id: 'b2', name: 'Norte' },
    { id: 'b3', name: 'Miami' },
]

/** Controlled harness: keeps the filter in state like a host would. */
function Harness({
    initial = { preset: 'this_month', compare: 'none' } as DashboardFilter,
    onChange,
    ...rest
}: Partial<DashboardFiltersProps> & { initial?: DashboardFilter }) {
    const [value, setValue] = React.useState<DashboardFilter>(initial)
    return (
        <DashboardFilters
            now={NOW}
            locale="es-MX"
            {...rest}
            value={value}
            onChange={(next) => {
                setValue(next)
                onChange?.(next)
            }}
        />
    )
}

describe('<DashboardFilters>', () => {
    it('shows the presets in Spanish with this month as the default and the resolved period', () => {
        const { missing } = renderI18n(<Harness branches={BRANCHES} />, 'es')
        expect(document.querySelector('select')).toBeNull()
        const select = openSelect('Período')
        expect(select.textContent).toContain('Este mes')
        expect(optionTexts()).toEqual([
            'Hoy',
            '7 días',
            '30 días',
            'Este mes',
            'Mes anterior',
            'Este año',
            'Rango personalizado',
        ])
        expect(screen.getByTestId('dashboard-filters-period').textContent).toBe('Período: 01/11/2026 – 20/11/2026')
        expect(missing).toEqual([])
    })

    it('speaks English when the language is English', () => {
        const { missing } = renderI18n(<Harness onRefresh={() => {}} branches={BRANCHES} />, 'en')
        expect(screen.getByLabelText('Period')).toBeTruthy()
        expect(screen.getByRole('button', { name: /Refresh/ })).toBeTruthy()
        expect(screen.getByRole('combobox', { name: 'Compare' })).toBeTruthy()
        expect(screen.getByTestId('dashboard-filters-period').textContent).toMatch(/^Period: /)
        expect(missing).toEqual([])
    })

    it('emits the chosen preset and updates the period label', async () => {
        const onChange = vi.fn()
        renderI18n(<Harness onChange={onChange} />)
        await pick('Período', '7 días')
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'last_7_days', compare: 'none' })
        expect(screen.getByTestId('dashboard-filters-period').textContent).toBe('Período: 14/11/2026 – 20/11/2026')
    })

    it('compares against the previous period and labels the compared window', async () => {
        const onChange = vi.fn()
        renderI18n(<Harness onChange={onChange} />)
        openSelect('Comparar')
        expect(optionTexts()).toEqual(['Sin comparar', 'Período anterior', 'Mismo período del año pasado'])
        fireEvent.click(screen.getByRole('option', { name: 'Período anterior' }))
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'this_month', compare: 'previous_period' })
        expect(screen.getByTestId('dashboard-filters-period').textContent).toBe(
            'Período: 01/11/2026 – 20/11/2026 · vs 01/10–20/10',
        )
        await pick('Comparar', 'Mismo período del año pasado')
        expect(screen.getByTestId('dashboard-filters-period').textContent).toContain('vs 01/11/2025–20/11/2025')
    })

    it('hides the comparison selector when no modes are offered and honours a preset subset', () => {
        renderI18n(<Harness compares={[]} presets={['today', 'this_month']} />)
        expect(screen.queryByRole('combobox', { name: 'Comparar' })).toBeNull()
        openSelect('Período')
        expect(screen.getAllByRole('option')).toHaveLength(2)
    })

    it('hides the branch selector with one branch or none, shows it with several', () => {
        const { unmount } = renderI18n(<Harness branches={[]} />)
        expect(screen.queryByTestId('dashboard-filters-branches')).toBeNull()
        unmount()
        const one = renderI18n(<Harness branches={[BRANCHES[0]]} />)
        expect(one.queryByTestId('dashboard-filters-branches')).toBeNull()
        one.unmount()
        renderI18n(<Harness branches={BRANCHES} />)
        expect(screen.getByTestId('dashboard-filters-branches').textContent).toContain('Todas las sucursales')
    })

    it('selects several branches and summarizes them', async () => {
        const onChange = vi.fn()
        renderI18n(<Harness branches={BRANCHES} onChange={onChange} />)
        fireEvent.click(screen.getByTestId('dashboard-filters-branches'))
        fireEvent.click(await screen.findByRole('checkbox', { name: 'Centro' }))
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'this_month', compare: 'none', branches: ['b1'] })
        expect(screen.getByTestId('dashboard-filters-branches').textContent).toContain('Centro')
        fireEvent.click(screen.getByRole('checkbox', { name: 'Miami' }))
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'this_month', compare: 'none', branches: ['b1', 'b3'] })
        expect(screen.getByTestId('dashboard-filters-branches').textContent).toContain('2 sucursales')
        fireEvent.click(screen.getByRole('button', { name: 'Quitar selección' }))
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'this_month', compare: 'none' })
    })

    it('Refresh calls the handler and shows a disabled, busy loading state', () => {
        const onRefresh = vi.fn()
        const { rerender } = renderI18n(<Harness onRefresh={onRefresh} />)
        fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
        expect(onRefresh).toHaveBeenCalledTimes(1)
        rerender(<Harness onRefresh={onRefresh} refreshing />)
        const busy = screen.getByRole('button', { name: 'Actualizando…' }) as HTMLButtonElement
        expect(busy.disabled).toBe(true)
        expect(busy.getAttribute('aria-busy')).toBe('true')
    })

    it('has no Refresh button without a handler', () => {
        renderI18n(<Harness />)
        expect(screen.queryByTestId('dashboard-filters-refresh')).toBeNull()
    })

    it('custom range: prefills the current period, opens the calendar and applies a picked range', async () => {
        const onChange = vi.fn()
        renderI18n(<Harness onChange={onChange} />)
        await pick('Período', 'Rango personalizado')
        // Prefilled with the period on screen, so the filter is never half-empty.
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'custom', compare: 'none', from: '2026-11-01', to: '2026-11-20' })
        expect(screen.getByTestId('dashboard-filters-range').textContent).toContain('01/11/2026 – 20/11/2026')

        const apply = await screen.findByRole('button', { name: 'Aplicar' })
        // Calendar rendered (a grid per month) inside the popover.
        expect(screen.getAllByRole('grid').length).toBeGreaterThan(0)
        const day = (n: number) =>
            screen
                .getAllByRole('button')
                .find((b) => new RegExp(`${n} de noviembre de 2026`).test(b.getAttribute('aria-label') ?? ''))!
        fireEvent.click(day(3))
        fireEvent.click(day(9))
        expect((apply as HTMLButtonElement).disabled).toBe(false)
        fireEvent.click(apply)
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'custom', compare: 'none', from: '2026-11-03', to: '2026-11-09' })
        expect(screen.getByTestId('dashboard-filters-period').textContent).toBe('Período: 03/11/2026 – 09/11/2026')
    })

    it('collapses behind a toggle on phones and reports aria-expanded', () => {
        renderI18n(<Harness />)
        const toggle = screen.getByTestId('dashboard-filters-toggle')
        const panel = document.getElementById(toggle.getAttribute('aria-controls')!)!
        expect(toggle.getAttribute('aria-expanded')).toBe('false')
        // Hidden below md, always shown from md up (CSS classes carry both).
        expect(panel.className).toMatch(/\bhidden\b/)
        expect(panel.className).toMatch(/md:flex/)
        expect(toggle.textContent).toContain('Filtros (Este mes)')
        fireEvent.click(toggle)
        expect(toggle.getAttribute('aria-expanded')).toBe('true')
        expect(panel.className).not.toMatch(/\bhidden\b/)
    })

    it('phones, folded: one row, with the dates inside the toggle; opening shows the period line', () => {
        renderI18n(<Harness onRefresh={() => {}} />)
        const period = screen.getByTestId('dashboard-filters-period')
        const toggle = screen.getByTestId('dashboard-filters-toggle')
        const inToggle = screen.getByTestId('dashboard-filters-toggle-period')
        expect(inToggle.textContent).toBe('01/11/2026 – 20/11/2026')
        expect(inToggle.className).toMatch(/\btruncate\b/)
        expect(period.className).toContain('max-md:sr-only')
        // Icon only below md, still named; every class is scoped to phones.
        const refresh = screen.getByRole('button', { name: 'Actualizar' })
        expect(refresh.className).toContain('max-md:size-11')
        expect(refresh.querySelector('span')!.className).toBe('max-md:sr-only')
        fireEvent.click(toggle)
        expect(period.className).not.toContain('sr-only')
        expect(screen.queryByTestId('dashboard-filters-toggle-period')).toBeNull()
    })

    it('a custom range names its dates in the toggle', () => {
        renderI18n(<Harness initial={{ preset: 'custom', from: '2026-11-01', to: '2026-11-09' }} />)
        expect(screen.getByTestId('dashboard-filters-toggle').textContent).toBe('Filtros (01/11/2026 – 09/11/2026)')
    })

    it('can start expanded and can be non-collapsible', () => {
        const a = renderI18n(<Harness defaultOpen />)
        expect(a.getByTestId('dashboard-filters-toggle').getAttribute('aria-expanded')).toBe('true')
        a.unmount()
        renderI18n(<Harness collapsible={false} />)
        expect(screen.queryByTestId('dashboard-filters-toggle')).toBeNull()
    })

    it('has no axe violations (closed, branches open, calendar open), in both languages', async () => {
        for (const lng of ['es', 'en'] as const) {
            const { container, unmount } = renderI18n(
                <Harness branches={BRANCHES} onRefresh={() => {}} initial={{ preset: 'custom', from: '2026-11-01', to: '2026-11-09', compare: 'previous_period' }} />,
                lng,
            )
            expect(await axeViolations(container)).toEqual([])
            fireEvent.click(screen.getByTestId('dashboard-filters-branches'))
            await screen.findByRole('checkbox', { name: 'Centro' })
            expect(await axeViolations(document.body)).toEqual([])
            fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
            openSelect(lng === 'es' ? 'Período' : 'Period')
            await screen.findAllByRole('option')
            expect(await axeOpenViolations(document.body)).toEqual([])
            fireEvent.keyDown(screen.getAllByRole('option')[0], { key: 'Escape' })
            fireEvent.click(screen.getByTestId('dashboard-filters-range'))
            await screen.findAllByRole('grid')
            expect(await axeViolations(document.body)).toEqual([])
            unmount()
        }
    })
})

describe('dashboard i18n bundles', () => {
    it('Spanish and English define exactly the same dashboardFilters / dashboardWidget keys', () => {
        for (const ns of ['dashboardFilters', 'dashboardWidget'] as const) {
            const a = leafKeys((en as Record<string, unknown>)[ns]).sort()
            const b = leafKeys((es as Record<string, unknown>)[ns]).sort()
            expect(b).toEqual(a)
            expect(a.length).toBeGreaterThan(5)
        }
    })

    it('uses the shadcn Select: no native <select>, each field labelled, controlled value shown', () => {
        renderI18n(<Harness branches={BRANCHES} />)
        expect(document.querySelector('select')).toBeNull()
        for (const name of ['Período', 'Comparar']) {
            const t = screen.getByRole('combobox', { name })
            expect(t.getAttribute('aria-labelledby')).toBeTruthy()
            expect(t.getAttribute('data-slot')).toBe('select-trigger')
        }
        expect(screen.getByRole('combobox', { name: 'Comparar' }).textContent).toContain('Sin comparar')
    })

    it('is fully operable from the keyboard: open, arrows, Enter, Esc', async () => {
        const onChange = vi.fn()
        renderI18n(<Harness onChange={onChange} />)
        const trigger = screen.getByRole('combobox', { name: 'Período' })
        trigger.focus()
        fireEvent.keyDown(trigger, { key: 'ArrowDown' })
        await screen.findByRole('listbox')
        expect(screen.getByRole('option', { name: 'Este mes' }).getAttribute('aria-selected')).toBe('true')
        // Radix moves focus onto the selected option once the list is open.
        await waitFor(() => expect(document.activeElement?.getAttribute('role')).toBe('option'))
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
        await waitFor(() => expect(document.activeElement?.textContent).toBe('Mes anterior'))
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'last_month', compare: 'none' })
        await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
        // Escape closes without changing anything.
        fireEvent.keyDown(trigger, { key: 'Enter' })
        const again = await screen.findByRole('listbox')
        fireEvent.keyDown(again, { key: 'Escape' })
        await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
        expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('type-ahead jumps to the matching option', async () => {
        const onChange = vi.fn()
        renderI18n(<Harness onChange={onChange} />, 'en')
        const trigger = screen.getByRole('combobox', { name: 'Period' })
        fireEvent.keyDown(trigger, { key: 'ArrowDown' })
        await screen.findByRole('listbox')
        await waitFor(() => expect(document.activeElement?.getAttribute('role')).toBe('option'))
        fireEvent.keyDown(document.activeElement!, { key: 't' })
        fireEvent.keyDown(document.activeElement!, { key: 'o' })
        await waitFor(() => expect(document.activeElement?.textContent).toBe('Today'))
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'today', compare: 'none' })
    })

    it('switching to a custom range shows the from/to range picker, back to a preset hides it', async () => {
        renderI18n(<Harness />)
        expect(screen.queryByTestId('dashboard-filters-range')).toBeNull()
        await pick('Período', 'Rango personalizado')
        expect(screen.getByTestId('dashboard-filters-range').textContent).toContain('01/11/2026')
        await pick('Período', 'Hoy')
        expect(screen.queryByTestId('dashboard-filters-range')).toBeNull()
    })

    it('shows search in the branch picker only with 8 or more branches, and filters', async () => {
        const many = Array.from({ length: 8 }, (_, i) => ({ id: `m${i}`, name: i === 5 ? 'Zapopan' : `Sucursal ${i}` }))
        const few = renderI18n(<Harness branches={many.slice(0, 7)} />)
        fireEvent.click(few.getByTestId('dashboard-filters-branches'))
        await screen.findByRole('checkbox', { name: 'Sucursal 0' })
        expect(screen.queryByRole('searchbox')).toBeNull()
        few.unmount()
        const onChange = vi.fn()
        renderI18n(<Harness branches={many} onChange={onChange} />)
        fireEvent.click(screen.getByTestId('dashboard-filters-branches'))
        const search = await screen.findByRole('searchbox', { name: 'Buscar sucursal' })
        fireEvent.change(search, { target: { value: 'zap' } })
        expect(screen.getAllByRole('checkbox')).toHaveLength(1)
        fireEvent.click(screen.getByRole('checkbox', { name: 'Zapopan' }))
        expect(onChange).toHaveBeenLastCalledWith({ preset: 'this_month', compare: 'none', branches: ['m5'] })
        fireEvent.change(search, { target: { value: 'nada' } })
        expect(screen.getByText('Sin resultados')).toBeTruthy()
    })
})
