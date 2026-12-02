// @vitest-environment happy-dom
//
// Columna que el rol puede ESCRIBIR pero no LEER (kernel ColumnReadChecker en
// enforce): el registro llega sin esa columna. Editar OTRO campo no debe mandar
// la columna vacia (pisaria el valor guardado); escribirla explicitamente si viaja.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18next from 'i18next'

import { DynamicRecordDialog } from '../dialogs/dynamic-record'
import { DynamicForm } from '../dynamic-form'
import { ApiProvider } from '../api-context'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

const i18n = (() => {
    const inst = i18next.createInstance()
    void inst.init({ lng: 'es', fallbackLng: 'es', react: { useSuspense: false }, resources: { es: { translation: {} } } })
    return inst
})()

// Se completa la lectura con el registro sin account_number (no legible).
const api = {
    get: vi.fn(async () => ({ data: { data: { id: 'b1', name: 'BBVA' } } })),
    post: vi.fn(async () => ({ data: { data: {} } })),
    put: async () => ({ data: { success: true } }),
    delete: async () => ({ data: { success: true } }),
} as never

afterEach(() => cleanup())

const fields = [
    { key: 'name', label: 'Nombre', type: 'text' },
    { key: 'account_number', label: 'Cuenta', type: 'text' },
]
const record = { id: 'b1', name: 'BBVA' } // sin account_number

function open(onUpdate: (...a: any[]) => Promise<unknown>) {
    return render(
        <I18nextProvider i18n={i18n}>
            <ApiProvider client={api}>
                <DynamicRecordDialog
                    open
                    onOpenChange={() => {}}
                    model="bank_accounts"
                    schema={{ title: 'Cuenta', fields } as never}
                    mode="edit"
                    recordId="b1"
                    initialRecord={record}
                    onUpdate={onUpdate as never}
                />
            </ApiProvider>
        </I18nextProvider>,
    )
}
const inputOf = (label: string) =>
    screen.getByText(label).closest('div')!.parentElement!.querySelector('input') as HTMLInputElement
const save = () => fireEvent.click(screen.getByRole('button', { name: /Guardar|Actualizar/ }))

describe('DynamicRecordDialog — columna no legible', () => {
    it('editar otro campo NO envia la columna no legible vacia, y avisa en el modal', async () => {
        const onUpdate = vi.fn(async () => undefined)
        open(onUpdate)
        await waitFor(() => expect(screen.getByText('Cuenta')).toBeTruthy())
        expect(document.querySelector('[data-aby-unreadable="account_number"]')?.textContent).toMatch(/No tienes permiso/)
        expect(document.querySelector('[data-aby-unreadable="name"]')).toBeNull()
        fireEvent.change(inputOf('Nombre'), { target: { value: 'BBVA 2' } })
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalled())
        const payload = (onUpdate.mock.calls[0] as unknown[])[1] as Record<string, unknown>
        expect(payload.name).toBe('BBVA 2')
        expect('account_number' in payload).toBe(false)
    })

    it('escribir explicitamente la columna no legible SI la envia', async () => {
        const onUpdate = vi.fn(async () => undefined)
        open(onUpdate)
        await waitFor(() => expect(screen.getByText('Cuenta')).toBeTruthy())
        fireEvent.change(inputOf('Cuenta'), { target: { value: '0123456789' } })
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalled())
        const payload = (onUpdate.mock.calls[0] as unknown[])[1] as Record<string, unknown>
        expect(payload.account_number).toBe('0123456789')
    })

    it('vaciar a proposito una columna legible sigue enviandose', async () => {
        const onUpdate = vi.fn(async () => undefined)
        open(onUpdate)
        await waitFor(() => expect(screen.getByText('Nombre')).toBeTruthy())
        fireEvent.change(inputOf('Nombre'), { target: { value: '' } })
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalled())
        const payload = (onUpdate.mock.calls[0] as unknown[])[1] as Record<string, unknown>
        expect(payload.name).toBe('')
    })
})

// Campo anidado (extension fiscal_mexico: `fiscal_data.mx_clave_prod_serv`). Lo que
// decide «no legible» es la AUSENCIA de la clave de primer nivel (el backend la
// filtra por permiso), no que la ruta interna de un jsonb presente no tenga valor.
describe('DynamicRecordDialog — campo anidado en jsonb', () => {
    const nested = [
        { key: 'name', label: 'Nombre', type: 'text' },
        { key: 'fiscal_data.mx_clave_prod_serv', label: 'Clave SAT', type: 'text' },
    ]
    function openNested(rec: Record<string, unknown>, onUpdate: (...a: any[]) => Promise<unknown>) {
        return render(
            <I18nextProvider i18n={i18n}>
                <ApiProvider client={api}>
                    <DynamicRecordDialog
                        open
                        onOpenChange={() => {}}
                        model="products"
                        schema={{ title: 'Producto', fields: nested } as never}
                        mode="edit"
                        recordId="p1"
                        initialRecord={rec}
                        onUpdate={onUpdate as never}
                    />
                </ApiProvider>
            </I18nextProvider>,
        )
    }
    const sel = '[data-aby-unreadable="fiscal_data.mx_clave_prod_serv"]'

    it('fiscal_data = {} -> editable, SIN aviso', async () => {
        openNested({ id: 'p1', name: 'X', fiscal_data: {} }, vi.fn(async () => undefined))
        await waitFor(() => expect(screen.getByText('Clave SAT')).toBeTruthy())
        expect(document.querySelector(sel)).toBeNull()
        expect(inputOf('Clave SAT').value).toBe('')
    })

    it('fiscal_data = null -> editable, SIN aviso', async () => {
        openNested({ id: 'p1', name: 'X', fiscal_data: null }, vi.fn(async () => undefined))
        await waitFor(() => expect(screen.getByText('Clave SAT')).toBeTruthy())
        expect(document.querySelector(sel)).toBeNull()
    })

    it('fiscal_data presente con la ruta en null -> editable, SIN aviso', async () => {
        openNested({ id: 'p1', name: 'X', fiscal_data: { mx_clave_prod_serv: null } }, vi.fn(async () => undefined))
        await waitFor(() => expect(screen.getByText('Clave SAT')).toBeTruthy())
        expect(document.querySelector(sel)).toBeNull()
    })

    it('registro SIN la clave fiscal_data (columna oculta por permiso) -> aviso', async () => {
        openNested({ id: 'p1', name: 'X' }, vi.fn(async () => undefined))
        await waitFor(() => expect(screen.getByText('Clave SAT')).toBeTruthy())
        expect(document.querySelector(sel)?.textContent).toMatch(/No tienes permiso/)
    })
})

describe('DynamicForm — columna no legible', () => {
    it('no manda la columna ausente del registro si nadie la toco', async () => {
        const onSubmit = vi.fn()
        render(<DynamicForm fields={fields as never} initialValues={{ id: 'b1', name: 'BBVA' }} onSubmit={onSubmit} />)
        await act(async () => { screen.getByText('Guardar').click() })
        expect(onSubmit).toHaveBeenCalledTimes(1)
        expect('account_number' in onSubmit.mock.calls[0][0]).toBe(false)
    })
})
