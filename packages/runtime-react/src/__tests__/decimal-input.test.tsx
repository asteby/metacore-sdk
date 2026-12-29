// @vitest-environment happy-dom
import { useState } from 'react'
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

import { DecimalInput, parseDecimal } from '../business/decimal-input'
import { DocumentLinesGrid } from '../business/line-items-editor'
import { makeLine, type LineItem } from '../business/line-items'

afterEach(cleanup)

const type = (el: HTMLElement, text: string) => fireEvent.change(el, { target: { value: text } })
/** Teclea carácter por carácter, como una persona. */
const keys = (el: HTMLElement, text: string) => {
    for (let n = 1; n <= text.length; n++) type(el, text.slice(0, n))
}

function setup(initial = 1, clamp?: (n: number) => number) {
    const emit = vi.fn()
    let external: (n: number) => void = () => {}
    function Field() {
        const [n, setN] = useState(initial)
        external = setN
        return (
            <>
                <DecimalInput aria-label="n" value={n} clamp={clamp} onValueChange={(v) => (emit(v), setN(v))} onKeyDown={(e) => e.key === 'Enter' && emit('enter')} />
                <button type="button" onClick={() => setN((x) => x + 1)}>
                    más
                </button>
            </>
        )
    }
    render(<Field />)
    return { emit, el: screen.getByLabelText('n') as HTMLInputElement, external: (n: number) => external(n) }
}

describe('parseDecimal', () => {
    it.each([
        ['12.5', 12.5], ['12,5', 12.5], ['12.', 12], [',5', 0.5], ['-3', -3], ['1,234.50', 1234.5], ['1.234,50', 1234.5],
        ['', null], ['-', null], ['.', null], ['abc', null], ['1.2.3', null],
    ])('%s → %s', (text, n) => expect(parseDecimal(text)).toBe(n))
})

describe('DecimalInput', () => {
    it.each(['12.5', '12,5'])('se puede teclear %s sin perder el separador', (text) => {
        const { el, emit } = setup()
        el.focus()
        keys(el, text)
        expect(el.value).toBe(text)
        expect(emit).toHaveBeenLastCalledWith(12.5)
        fireEvent.blur(el)
        expect(el.value).toBe('12.5')
    })
    it('vaciar no emite y al salir vuelve el último valor', () => {
        const { el, emit } = setup(7)
        el.focus()
        type(el, '')
        expect(el.value).toBe('')
        expect(emit).not.toHaveBeenCalled()
        fireEvent.blur(el)
        expect(el.value).toBe('7')
    })
    it('Enter deja el valor y normaliza el texto antes de avisar al contenedor', () => {
        const { el, emit } = setup()
        el.focus()
        type(el, '12,')
        fireEvent.keyDown(el, { key: 'Enter' })
        expect(emit.mock.calls.map((c) => c[0])).toEqual([12, 'enter'])
        expect(el.value).toBe('12')
    })
    it('un cambio externo se ve sin foco, y también gana si llega con el campo enfocado', () => {
        const { el, emit } = setup(2)
        fireEvent.click(screen.getByText('más'))
        expect(el.value).toBe('3')
        el.focus()
        type(el, '5,')
        fireEvent.click(screen.getByText('más'))
        expect(el.value).toBe('6')
        fireEvent.blur(el)
        expect(el.value).toBe('6')
        expect(emit).toHaveBeenCalledTimes(1)
    })
    it('selecciona el contenido al enfocar y abre teclado decimal', () => {
        const { el } = setup(100)
        const select = vi.spyOn(el, 'select')
        el.focus()
        expect(select).toHaveBeenCalled()
        expect([el.type, el.inputMode]).toEqual(['text', 'decimal'])
    })
    it('el tope se refleja en el texto', () => {
        const { el, emit } = setup(1, (n) => Math.min(n, 5))
        el.focus()
        type(el, '99')
        expect(emit).toHaveBeenLastCalledWith(5)
        expect(el.value).toBe('5')
    })
})

describe('en los renglones', () => {
    function Grid({ report }: { report: (l: LineItem) => void }) {
        const [lines, setLines] = useState([makeLine({ key: 'a', description: 'X', unit_price: 100 })])
        report(lines[0])
        return <DocumentLinesGrid value={lines} onChange={setLines} columns={['discount', 'tax']} />
    }
    it.each([
        ['Cant.', 'quantity', 12.5],
        ['Precio', 'unit_price', 12.5],
        ['Desc. %', 'discount', 12.5],
        ['IVA %', 'tax_rate', 0.125],
    ] as const)('%s acepta 12.5 y 12,5', (label, field, expected) => {
        for (const text of ['12.5', '12,5']) {
            let line!: LineItem
            render(<Grid report={(l) => (line = l)} />)
            const el = screen.getByLabelText(label) as HTMLInputElement
            el.focus()
            keys(el, text)
            expect(el.value).toBe(text)
            expect(line[field]).toBe(expected)
            cleanup()
        }
    })
})
