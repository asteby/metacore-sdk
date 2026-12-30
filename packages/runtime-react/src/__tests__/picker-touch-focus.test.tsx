// @vitest-environment happy-dom
// On touch, opening a picker must not focus its search box: the on-screen
// keyboard would cover the options. With a mouse the box keeps the focus.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (k: string, o?: { defaultValue?: string }) => o?.defaultValue ?? k, i18n: { language: 'es' } }),
}))

import { RecordPicker } from '../record-picker'
import { IconPickerField } from '../icon-picker-field'
import { ProductPicker } from '../business/product-picker'
import { ApiProvider, type ApiClient } from '../api-context'

const realMatchMedia = window.matchMedia
afterEach(() => {
    cleanup()
    window.matchMedia = realMatchMedia
})
const pointer = (kind: 'coarse' | 'fine') => {
    window.matchMedia = ((q: string) => ({
        matches: q === `(pointer: ${kind})`,
        media: q,
        addEventListener() {},
        removeEventListener() {},
    })) as never
}

const rows = [
    { id: 'a', name: 'Norte' },
    { id: 'b', name: 'Sur' },
]
const Picker = () => (
    <RecordPicker items={rows} getKey={(r) => r.id} getLabel={(r) => r.name} entityLabel="Proveedor" searchPlaceholder="Buscar" value={null} onSelect={() => {}} />
)
const trigger = () => document.querySelector<HTMLElement>('[aria-haspopup="listbox"]')!
const panel = (box: HTMLElement) => box.closest('[data-radix-popper-content-wrapper]')!.firstElementChild

describe('RecordPicker focus on open', () => {
    it('mouse: focuses the search box', async () => {
        pointer('fine')
        render(<Picker />)
        fireEvent.click(trigger())
        const box = await screen.findByPlaceholderText('Buscar')
        await waitFor(() => expect(document.activeElement).toBe(box))
    })

    it('touch: focuses the panel, not the search box', async () => {
        pointer('coarse')
        render(<Picker />)
        fireEvent.pointerDown(trigger())
        fireEvent.click(trigger())
        const box = await screen.findByPlaceholderText('Buscar')
        await waitFor(() => expect(document.activeElement).toBe(panel(box)))
    })

    it('touch device with a hardware keyboard: opening with a key still focuses the box', async () => {
        pointer('coarse')
        render(<Picker />)
        fireEvent.keyDown(trigger(), { key: 's' })
        const box = await screen.findByPlaceholderText('Buscar')
        await waitFor(() => expect(document.activeElement).toBe(box))
        expect((box as HTMLInputElement).value).toBe('s')
    })
})

describe.each([
    ['fine', true],
    ['coarse', false],
] as const)('other pickers with a %s pointer', (kind, focused) => {
    it('icon picker', async () => {
        pointer(kind)
        render(<IconPickerField field={{ key: 'icon', label: 'Ícono', type: 'icon' } as never} value="" onChange={() => {}} />)
        fireEvent.click(screen.getByRole('combobox'))
        const box = await screen.findByLabelText('Buscar ícono')
        await waitFor(() => expect(document.activeElement).toBe(focused ? box : panel(box)))
    })

    it('ProductPicker autoFocus', () => {
        pointer(kind)
        const api = { get: vi.fn(async () => ({ data: { data: [] } })) } as unknown as ApiClient
        render(
            <ApiProvider client={api}>
                <ProductPicker autoFocus onPick={() => {}} {...({} as never)} />
            </ApiProvider>,
        )
        expect(document.activeElement === screen.getByRole('combobox')).toBe(focused)
    })
})
