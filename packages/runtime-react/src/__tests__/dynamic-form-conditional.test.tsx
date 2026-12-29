// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DynamicForm } from '../dynamic-form'
import { ApiProvider } from '../api-context'
import { registerFieldWidget } from '../field-widget-registry'

afterEach(cleanup)
const text = (key: string, extra = {}) => ({ key, label: key, type: 'text', ...extra }) as any
const api = { get: vi.fn(async () => ({ data: { data: [] } })), post: vi.fn(), put: vi.fn(), delete: vi.fn() } as never
function mount(fields: any[], props: Record<string, any> = {}) {
    const onSubmit = vi.fn()
    render(<ApiProvider client={api}><DynamicForm fields={fields} onSubmit={onSubmit} {...props} /></ApiProvider>)
    return onSubmit
}
const save = () => act(async () => { fireEvent.submit(document.querySelector('form')!) })

describe('DynamicForm: conditional fields', () => {
    const formLayout = {
        sections: [
            { key: 'ship', title: 'Envío', visible_when: { field: 'kind', equals: 'storable' } },
            { key: 'extra', title: 'Extra', collapsed: true },
        ],
    }
    it('a required field in a hidden section neither blocks the save nor travels', async () => {
        const onSubmit = mount([text('kind'), text('weight', { section: 'ship', required: true })], { formLayout })
        await save()
        expect(onSubmit).toHaveBeenCalledWith({ kind: '' })
    })
    it('org_unmet: omitted, then revealed by the button', async () => {
        const onSubmit = mount([text('kind'), text('lot', { org_unmet: true, required: true })])
        await save()
        expect(onSubmit).toHaveBeenCalledWith({ kind: '' })
        fireEvent.click(screen.getByRole('button', { name: 'Mostrar 1 campos más' }))
        expect(document.getElementById('lot')).toBeTruthy()
    })
    it('org_unmet: a widget that patches siblings reveals them', async () => {
        const dispose = registerFieldWidget('scan-doc', ({ setValues }) => (
            <button type="button" onClick={() => setValues!({ lot: 'L1' })}>leer</button>
        ))
        const onSubmit = mount([text('doc', { widget: 'scan-doc' }), text('lot', { org_unmet: true })])
        fireEvent.click(screen.getByText('leer'))
        await save()
        expect(onSubmit.mock.calls[0][0]).toMatchObject({ lot: 'L1' })
        dispose()
    })
    it('create_default seeds only without a record', async () => {
        const fields = [text('track', { create_default: 'none' })]
        const created = mount(fields)
        await save()
        expect(created).toHaveBeenCalledWith({ track: 'none' })
        cleanup()
        const edited = mount(fields, { initialValues: { id: '1', track: null } })
        await save()
        expect(edited).toHaveBeenCalledWith({ track: '' })
    })
    it('a closed section opens on the error and focuses the field', async () => {
        mount([text('kind'), text('note', { section: 'extra', required: true })], { formLayout })
        expect(document.getElementById('note')).toBeNull()
        await save()
        await waitFor(() => expect(document.activeElement).toBe(document.getElementById('note')))
    })
    it('12 fields render flat; 13 fold the tail', () => {
        const many = (n: number) => Array.from({ length: n }, (_, i) => text(`f${i + 1}`))
        mount(many(12))
        expect(document.querySelectorAll('[data-form-field]')).toHaveLength(12)
        expect(screen.queryByText('Más datos')).toBeNull()
        cleanup()
        mount(many(13))
        expect(document.querySelectorAll('[data-form-field]')).toHaveLength(8)
        expect(screen.getByText('Más datos')).toBeTruthy()
    })
})
