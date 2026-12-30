// @vitest-environment happy-dom
// Renglones como tarjetas bajo 640 px: mismo contrato que la tabla.
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('react-i18next', () => {
    const t = (k: string, o?: Record<string, any>) => {
        let s: string = o?.defaultValue ?? k
        for (const [key, v] of Object.entries(o ?? {})) s = s.replace(`{{${key}}}`, String(v))
        return s
    }
    const value = { t, i18n: { language: 'es' } }
    return { useTranslation: () => value }
})

import { DocumentLinesGrid, type DocumentLinesGridProps } from '../business/line-items-editor'
import { makeLine, type LineItem } from '../business/line-items'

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

let lines: LineItem[] = []
function Harness({ initial, ...props }: { initial: LineItem[] } & Partial<DocumentLinesGridProps>) {
    const [value, setValue] = useState(initial)
    lines = value
    return <DocumentLinesGrid currency="MXN" {...props} value={value} onChange={setValue} />
}
const tire = () => makeLine({ key: 'a', product_id: 'p1', description: 'Llanta', sku: 'LX', quantity: 2, unit_price: 1200, discount: 10, tax_rate: 0.16 })
const bolt = () => makeLine({ key: 'b', product_id: 'p2', description: 'Birlo', quantity: 3, unit_price: 15.5, tax_rate: 0.16 })
const card = (key: string) => document.querySelector<HTMLElement>(`[data-line-key="${key}"]`)!
const toggle = (key: string) => card(key).querySelector<HTMLButtonElement>('button[aria-expanded]')!
const amounts = () => [...document.querySelectorAll('[data-slot="line-amount"], [data-slot="tax-total"], [data-slot="grand-total"]')].map((e) => e.textContent)

describe('renglones en teléfono', () => {
    it('sin media query de teléfono sigue la tabla', () => {
        render(<Harness initial={[tire()]} />)
        expect(document.querySelector('table')).not.toBeNull()
        expect(document.querySelector('[data-slot="line-card"]')).toBeNull()
    })

    it('pinta tarjetas, sin tabla, con los mismos importes', () => {
        render(<Harness initial={[tire(), bolt()]} />)
        const table = amounts()
        cleanup()
        phone()
        render(<Harness initial={[tire(), bolt()]} />)
        expect(document.querySelector('table')).toBeNull()
        expect(document.querySelectorAll('[data-slot="line-card"]')).toHaveLength(2)
        expect(amounts()).toEqual(table)
        expect(toggle('a').textContent).toMatch(/Llanta2 × \$1,200\.00 · LX/)
    })

    it('plegada deja nombre, stepper y borrar a 44 px; el resto se abre al tocarla', () => {
        phone()
        render(<Harness initial={[tire()]} columns={['discount', 'tax', 'unit', 'lot', 'dot', 'technician']} />)
        expect(toggle('a').getAttribute('aria-expanded')).toBe('false')
        expect(screen.queryByLabelText('Precio')).toBeNull()
        for (const name of ['Disminuir cantidad', 'Aumentar cantidad', 'Eliminar']) expect(screen.getByLabelText(name).className).toContain('size-11')
        expect(toggle('a').className).toContain('min-h-11')
        fireEvent.click(screen.getByLabelText('Aumentar cantidad'))
        expect(lines[0].quantity).toBe(3)

        fireEvent.click(toggle('a'))
        expect(toggle('a').getAttribute('aria-expanded')).toBe('true')
        const edits: Array<[string, string, Partial<LineItem>]> = [
            ['Descripción', 'Llanta R16', { description: 'Llanta R16' }],
            ['Precio', '12,5', { unit_price: 12.5 }],
            ['Desc. %', '5', { discount: 5 }],
            ['IVA %', '8', { tax_rate: 0.08 }],
            ['Unidad', 'pza', { unit: 'pza' }],
            ['Lote', 'L1', { lot: 'L1' }],
            ['DOT', '2326', { dot: '2326' }],
            ['Técnico', 'Ana', { technician_id: 'Ana' }],
        ]
        for (const [label, text, expected] of edits) {
            const el = within(card('a')).getByLabelText(label)
            expect(el.className).toContain('h-11')
            fireEvent.change(el, { target: { value: text } })
            expect(lines[0]).toMatchObject(expected)
        }
    })

    it('solo ofrece las columnas declaradas', () => {
        phone()
        render(<Harness initial={[tire()]} columns={['tax']} />)
        fireEvent.click(toggle('a'))
        expect([...document.querySelectorAll('[data-field]')].map((e) => e.getAttribute('data-field'))).toEqual(['unit_price', 'tax'])
    })

    it('un renglón incompleto nace abierto y no se cierra al completarlo', () => {
        phone()
        render(<Harness initial={[tire(), makeLine({ key: 'n' })]} />)
        expect(toggle('a').getAttribute('aria-expanded')).toBe('false')
        expect(toggle('n').getAttribute('aria-expanded')).toBe('true')
        fireEvent.change(within(card('n')).getByLabelText('Descripción'), { target: { value: 'S' } })
        fireEvent.change(within(card('n')).getByLabelText('Precio'), { target: { value: '9' } })
        expect(toggle('n').getAttribute('aria-expanded')).toBe('true')
    })

    it('plegada muestra los errores de los campos escondidos', () => {
        phone()
        render(<Harness initial={[tire()]} serverErrors={{ '0.tax_rate': 'Tasa inválida' }} />)
        // Nace abierta por el error; al plegarla el mensaje sigue a la vista.
        fireEvent.click(toggle('a'))
        expect(card('a').textContent).toContain('Tasa inválida')
    })

    it('borrar y deshacer', () => {
        phone()
        render(<Harness initial={[tire(), bolt()]} />)
        fireEvent.click(within(card('a')).getByLabelText('Eliminar'))
        expect(lines.map((l) => l.key)).toEqual(['b'])
        fireEvent.click(screen.getByText('Deshacer'))
        expect(lines.map((l) => l.key)).toEqual(['a', 'b'])
    })

    it('solo lectura: sin borrar y con los campos bloqueados', () => {
        phone()
        render(<Harness initial={[tire()]} readOnly />)
        fireEvent.click(toggle('a'))
        expect(screen.queryByLabelText('Eliminar')).toBeNull()
        for (const el of card('a').querySelectorAll('input')) expect(el.disabled).toBe(true)
        expect((screen.getByLabelText('Aumentar cantidad') as HTMLButtonElement).disabled).toBe(true)
    })

    it('el buscador va arriba de las tarjetas y elegir agrega sin robar el foco', async () => {
        phone()
        const search = vi.fn(async () => [{ id: 'p9', name: 'Rin', price: 500 }])
        render(<Harness initial={[tire()]} search={search} />)
        const box = screen.getByLabelText('Buscar producto')
        expect(box.compareDocumentPosition(card('a')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        act(() => box.focus())
        fireEvent.change(box, { target: { value: 'rin' } })
        fireEvent.click(await screen.findByRole('option', { name: /Rin/ }))
        await waitFor(() => expect(lines).toHaveLength(2))
        expect(document.activeElement?.getAttribute('data-cell')).not.toBe('quantity')
    })
})
