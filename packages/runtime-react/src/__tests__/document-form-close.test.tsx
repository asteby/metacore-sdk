// @vitest-environment happy-dom
// Cerrar un documento con captura sin guardar pregunta antes; y la versión de teléfono.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }))
vi.mock('react-i18next', () => {
    const t = (k: string, o?: Record<string, any>) => {
        let s: string = o?.defaultValue ?? k
        for (const [key, v] of Object.entries(o ?? {})) s = s.replace(`{{${key}}}`, String(v))
        return s
    }
    const value = { t, i18n: { language: 'es' } }
    return { useTranslation: () => value }
})

import { DocumentFormDialog } from '../document-form-dialog'
import { ApiProvider, type ApiClient } from '../api-context'
import type { DocumentFormsManifest } from '../types'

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

const manifest = (layout?: 'editor'): DocumentFormsManifest => ({
    types: [
        {
            key: 'quote',
            label: 'Cotización',
            layout,
            fields: [{ key: 'customer_name', label: 'Cliente', type: 'text' }],
            lines: { columns: ['tax'] },
            ...(layout ? { sources: [{ key: 'so', label: 'Venta', model: 'sales.Order', lines: 'items', map: {} }] } : {}),
        },
    ],
})

function setup(layout?: 'editor', post = vi.fn().mockResolvedValue({ data: { success: true, data: { id: '1' } } })) {
    const onOpenChange = vi.fn()
    const client = { get: vi.fn().mockResolvedValue({ data: { data: [] } }), post, put: vi.fn(), delete: vi.fn() } as unknown as ApiClient
    render(
        <ApiProvider client={client}>
            <DocumentFormDialog open onOpenChange={onOpenChange} model="sales.Quote" forms={manifest(layout)} currency="MXN" />
        </ApiProvider>,
    )
    return { onOpenChange, post }
}
const addLine = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Renglón libre' }))
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio' } })
    // La lista del buscador queda abierta al escribir: su Escape es de ella, no del diálogo.
    fireEvent.keyDown(document.querySelector('input[data-cell="description"]')!, { key: 'Escape' })
    expect(prompt()).toBeNull()
    fireEvent.change(screen.getByLabelText('Precio'), { target: { value: '100' } })
}
const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
const prompt = () => screen.queryByRole('alertdialog')

describe('cerrar con captura', () => {
    it('sin cambios cierra directo', () => {
        const { onOpenChange } = setup('editor')
        escape()
        expect(onOpenChange).toHaveBeenCalledWith(false)
        expect(prompt()).toBeNull()
    })

    it.each([
        ['Escape', escape],
        ['la X', () => fireEvent.click(document.querySelector('[data-slot="dialog-close"]')!)],
        ['Cancelar', () => fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))],
    ])('editor con renglones: %s pregunta; seguir no pierde nada y descartar cierra', async (_name, close) => {
        const { onOpenChange } = setup('editor')
        addLine()
        close()
        await waitFor(() => expect(prompt()).not.toBeNull())
        expect(onOpenChange).not.toHaveBeenCalled()
        fireEvent.click(screen.getByRole('button', { name: 'Seguir editando' }))
        await waitFor(() => expect(prompt()).toBeNull())
        expect((screen.getByLabelText('Descripción') as HTMLInputElement).value).toBe('Servicio')
        close()
        fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }))
        expect(onOpenChange).toHaveBeenCalledWith(false)
    })

    it.each(['editor', undefined] as const)('un campo del encabezado cambiado también pregunta; volver al valor original no (%s)', async (layout) => {
        const { onOpenChange } = setup(layout)
        const name = document.querySelector<HTMLInputElement>('input#customer_name') ?? document.querySelectorAll('input')[0]
        fireEvent.change(name, { target: { value: 'ACME' } })
        escape()
        await waitFor(() => expect(prompt()).not.toBeNull())
        expect(onOpenChange).not.toHaveBeenCalled()
        fireEvent.click(screen.getByRole('button', { name: 'Seguir editando' }))
        await waitFor(() => expect(prompt()).toBeNull())
        fireEvent.change(name, { target: { value: '' } })
        escape()
        expect(onOpenChange).toHaveBeenCalledWith(false)
    })

    it('guardar cierra sin preguntar (editor)', async () => {
        const { onOpenChange, post } = setup('editor')
        addLine()
        fireEvent.click(document.querySelector('[data-primary=true]')!)
        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
        expect(post).toHaveBeenCalled()
        expect(prompt()).toBeNull()
    })

    it('guardar cierra sin preguntar (pasos)', async () => {
        const { onOpenChange } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
        addLine()
        fireEvent.click(screen.getByRole('button', { name: 'Crear' }))
        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
        expect(prompt()).toBeNull()
    })
})

describe('teléfono', () => {
    it('el editor ocupa la pantalla, sin tamaños en línea, con el total junto a la acción', () => {
        phone()
        setup('editor')
        const dialog = document.querySelector<HTMLElement>('[data-slot="document-editor-dialog"]')!
        expect(dialog.hasAttribute('data-mobile-fullscreen')).toBe(true)
        expect(dialog.className).toContain('max-md:h-dvh')
        for (const p of ['width', 'height', 'maxWidth', 'maxHeight'] as const) expect(dialog.style[p]).toBe('')
        const source = document.querySelector('[data-slot="load-from-source"]')!
        expect(source.getAttribute('data-state')).toBe('closed')
        addLine()
        const total = document.querySelector('[data-slot="footer-total"]')!
        expect(total.textContent).toContain('100.00')
        const primary = document.querySelectorAll('[data-primary=true]')
        expect(primary).toHaveLength(1)
        expect(total.nextElementSibling).toBe(primary[0])
        expect(document.querySelectorAll('[data-slot="grand-total"]')).toHaveLength(0)
    })

    it('en escritorio conserva sus tamaños y no duplica el total', () => {
        setup('editor')
        const dialog = document.querySelector<HTMLElement>('[data-slot="document-editor-dialog"]')!
        expect(dialog.style.maxWidth).not.toBe('')
        expect(document.querySelector('[data-slot="footer-total"]')).toBeNull()
        cleanup()
        setup()
        expect(document.querySelector<HTMLElement>('[data-slot="document-form-dialog"]')!.style.maxHeight).toBe('90dvh')
    })
})
