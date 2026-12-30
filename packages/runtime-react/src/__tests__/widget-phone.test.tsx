// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

vi.mock('react-i18next', () => {
    const t = (k: string, o?: Record<string, any>) => {
        let s: string = o?.defaultValue ?? k
        for (const [key, v] of Object.entries(o ?? {})) s = s.replace(`{{${key}}}`, String(v))
        return s
    }
    const value = { t, i18n: { language: 'es' } }
    return { useTranslation: () => value }
})

import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router'
import { ListWidget } from '../widgets/renderers'
import { spanClass, SIZE_CLASS } from '../widgets/widget-renderer'
import type { DashboardWidgetSpec } from '../dashboard-types'

/** Pantalla de 390 px: cumple los max-width de teléfono. */
const phone = () =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
        (query: string) =>
            ({ matches: 390 <= Number(/max-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
    )

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

const spec = (extra: object = {}) => ({ key: 'top', title: 'Top', kind: 'list', ...extra }) as DashboardWidgetSpec
const data = (n: number) => ({ series: Array.from({ length: n }, (_, i) => ({ key: String(i), label: `Fila ${i}`, value: n - i })) })
const list = (n: number, extra?: object) => render(<ListWidget spec={spec(extra)} data={data(n)} emptyText="—" />)
const rows = () => screen.getAllByRole('listitem').length

describe('widgets en teléfono', () => {
    it('la lista muestra 5 filas y «Ver todo» la despliega', () => {
        phone()
        list(8)
        expect(rows()).toBe(5)
        fireEvent.click(screen.getByRole('button', { name: 'Ver todo' }))
        expect(rows()).toBe(8)
        fireEvent.click(screen.getByRole('button', { name: 'Ver menos' }))
        expect(rows()).toBe(5)
    })
    it('con enlace del widget, «Ver todo» lleva ahí; un enlace externo se ignora', () => {
        phone()
        list(8, { link: { href: '/m/orders?f_x=eq:1' } })
        expect(screen.getByRole('link', { name: 'Ver todo' }).getAttribute('href')).toBe('/m/orders?f_x=eq:1')
        cleanup()
        list(8, { link: { href: '//evil.example' } })
        expect(screen.queryByRole('link')).toBeNull()
    })
    it('con router navega dentro de la app y respeta su basepath', () => {
        phone()
        const history = createMemoryHistory({ initialEntries: ['/app'] })
        const router = createRouter({ routeTree: createRootRoute(), basepath: '/app', history })
        render(
            <RouterContextProvider router={router}>
                <ListWidget spec={spec({ link: { href: '/m/orders?f_x=eq:1' } })} data={data(8)} emptyText="—" />
            </RouterContextProvider>,
        )
        const link = screen.getByRole('link', { name: 'Ver todo' })
        expect(link.getAttribute('href')).toBe('/app/m/orders?f_x=eq:1')
        // `false`: el clic no dejó pasar la navegación completa del navegador.
        expect(fireEvent.click(link)).toBe(false)
        expect(history.location.href).toBe('/app/m/orders?f_x=eq:1')
    })
    it('con 5 o menos no hay control, y en escritorio salen todas', () => {
        phone()
        list(5)
        expect(screen.queryByText('Ver todo')).toBeNull()
        cleanup()
        vi.restoreAllMocks()
        list(8)
        expect(rows()).toBe(8)
        expect(screen.queryByText('Ver todo')).toBeNull()
    })
    it('una gráfica «sm» ocupa la fila completa del teléfono y su cuarto de siempre en escritorio', () => {
        for (const kind of ['bar', 'line', 'area', 'pie', 'donut']) {
            expect(spanClass(spec({ kind, size: 'sm' }))).toBe('col-span-2 lg:col-span-1 row-span-2')
        }
        expect(spanClass(spec({ kind: 'stat', size: 'sm' }))).toContain(SIZE_CLASS.sm)
    })
})
