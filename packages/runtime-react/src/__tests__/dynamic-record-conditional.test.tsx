// @vitest-environment happy-dom
//
// Conditional record forms end to end: what the dialog shows, validates and
// submits comes from one rule (form-field-visibility.ts).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18next from 'i18next'
import { DynamicRecordDialog } from '../dialogs/dynamic-record'
import { ApiProvider } from '../api-context'
import { registerFieldWidget } from '../field-widget-registry'

vi.mock('../dynamic-relations', () => ({ DynamicRelations: () => null }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
const prefill = vi.hoisted(() => ({ apply: undefined as undefined | ((p: Record<string, unknown>) => void) }))
vi.mock('../record-prefill-bar', () => ({
    RecordPrefillBar: ({ onApply }: any) => {
        prefill.apply = onApply
        return null
    },
}))
vi.mock('../assist-interview', () => ({
    AssistInterview: ({ onApply }: any) => <button type="button" onClick={() => onApply({ lot: 'IA' })}>asistir</button>,
}))

const i18n = i18next.createInstance()
void i18n.init({ lng: 'es', fallbackLng: 'es', react: { useSuspense: false }, resources: { es: { translation: {} } } })

const text = (key: string, extra = {}) => ({ key, label: key, type: 'text', ...extra })
const layout = {
    mode: 'sections',
    sections: [
        { key: 'shipping', title: 'Envío', visible_when: { field: 'kind', equals: 'storable' } },
        { key: 'extra', title: 'Extra', collapsed: true },
    ],
}

async function open(fields: any[], props: Record<string, any> = {}, form_layout: any = layout) {
    const get = vi.fn(async (url: string) => ({ data: { data: url.startsWith('/metadata/table') ? { relations: [] } : {} } }))
    const api = { get, post: vi.fn(), put: vi.fn(), delete: vi.fn() } as never
    const onCreate = vi.fn(async (_v: Record<string, any>) => undefined)
    const onUpdate = vi.fn(async (_id: string, _v: Record<string, any>) => undefined)
    // One object: the dialog reloads when the schema changes.
    const schema = { title: 'X', fields, form_layout }
    const ui = (extra = {}) => (
        <I18nextProvider i18n={i18n}>
            <ApiProvider client={api}>
                <DynamicRecordDialog
                    open onOpenChange={() => {}} model="products" mode="create" schema={schema as any}
                    onCreate={onCreate} onUpdate={onUpdate} {...props} {...extra}
                />
            </ApiProvider>
        </I18nextProvider>
    )
    const r = render(ui())
    await waitFor(() => expect(document.querySelector('[data-aby-field]')).toBeTruthy())
    return { onCreate, onUpdate, update: (extra: any) => r.rerender(ui(extra)) }
}
const row = (key: string) => document.querySelector(`[data-aby-field="${key}"]`)
const input = (key: string) => row(key)!.querySelector('input') as HTMLInputElement
const save = () => act(async () => { fireEvent.submit(document.querySelector('form')!) })
const moreButton = () => screen.queryByRole('button', { name: /Mostrar \d+ campos más/ })

afterEach(cleanup)

describe('DynamicRecordDialog: conditional fields', () => {
    it('a required field in a hidden section neither blocks the save nor travels', async () => {
        const { onCreate } = await open([text('kind', { defaultValue: 'service' }), text('weight', { section: 'shipping', required: true })])
        expect(row('weight')).toBeNull()
        await save()
        expect(onCreate).toHaveBeenCalledWith({ kind: 'service' })
    })

    it('org_unmet: hidden and omitted, then revealed by the button in its own section', async () => {
        const { onCreate, update } = await open([text('kind'), text('lot', { org_unmet: true, required: true, section: 'extra' })])
        expect(row('lot')).toBeNull()
        await save()
        expect(onCreate.mock.calls[0][0]).toEqual({ kind: '' })

        expect(moreButton()!.textContent).toBe('Mostrar 1 campos más')
        fireEvent.click(moreButton()!)
        expect(moreButton()).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: 'Extra' }))
        expect(row('lot')).toBeTruthy()
        fireEvent.change(input('lot'), { target: { value: 'L1' } })
        await save()
        expect(onCreate.mock.calls[1][0]).toEqual({ kind: '', lot: 'L1' })

        // Closing forgets the choice.
        update({ open: false })
        update({ open: true })
        await waitFor(() => expect(moreButton()).toBeTruthy())
    })

    it('org_unmet: a prefill reveals the field and its value is submitted', async () => {
        const { onCreate } = await open([text('kind'), text('lot', { org_unmet: true })])
        act(() => prefill.apply!({ lot: 'L9' }))
        expect(input('lot').value).toBe('L9')
        await save()
        expect(onCreate.mock.calls[0][0]).toEqual({ kind: '', lot: 'L9' })
    })

    it('org_unmet: what the assist proposes is shown and submitted', async () => {
        const { onCreate } = await open([text('kind', { section: 'ai' }), text('lot', { org_unmet: true })], {}, {
            mode: 'sections', sections: [{ key: 'ai', title: 'IA', assist: { provider: 'x' } }],
        })
        fireEvent.click(screen.getByText('asistir'))
        expect(input('lot').value).toBe('IA')
        await save()
        expect(onCreate.mock.calls[0][0]).toEqual({ kind: '', lot: 'IA' })
    })

    it('org_unmet: a field derived from what the user types is shown and submitted', async () => {
        const { onCreate } = await open([text('name'), text('slug', { org_unmet: true, deriveFrom: { field: 'name', transform: 'slug' } })])
        fireEvent.change(input('name'), { target: { value: 'Mesa Roja' } })
        expect(input('slug').value).toBe('mesa-roja')
        await save()
        expect(onCreate.mock.calls[0][0]).toEqual({ name: 'Mesa Roja', slug: 'mesa-roja' })
    })

    it('org_unmet on edit: stored data shows and can be cleared; an empty one is omitted', async () => {
        const { onUpdate } = await open([text('kind'), text('lot', { org_unmet: true }), text('serial', { org_unmet: true })], {
            mode: 'edit', recordId: '1', initialRecord: { id: '1', kind: 'a', lot: 'L1', serial: null },
        })
        expect(row('serial')).toBeNull()
        fireEvent.change(input('lot'), { target: { value: '' } })
        expect(row('lot')).toBeTruthy()
        await save()
        expect(onUpdate.mock.calls[0][1]).toEqual({ kind: 'a', lot: '' })
    })

    it('org_unmet on view: data shows, the rest does not, and there is no button', async () => {
        await open([text('kind'), text('lot', { org_unmet: true }), text('mode', { org_unmet: true, create_default: 'none' })], {
            mode: 'view', recordId: '1', initialRecord: { id: '1', kind: 'a', lot: 'L1', mode: 'none' },
        })
        expect(row('lot')).toBeTruthy()
        expect(row('mode')).toBeNull()
        expect(moreButton()).toBeNull()
    })

    it('create_default seeds a new record only', async () => {
        const fields = [text('kind'), { key: 'track', label: 'track', type: 'select', create_default: 'none', options: [{ value: 'none', label: 'Ninguno' }] }]
        const created = await open(fields)
        await save()
        expect(created.onCreate.mock.calls[0][0]).toEqual({ kind: '', track: 'none' })
        cleanup()
        const edited = await open(fields, { mode: 'edit', recordId: '1', initialRecord: { id: '1', kind: 'a', track: null } })
        await save()
        expect(edited.onUpdate.mock.calls[0][1].track).toBe('')
    })

    it('a closed section opens on the error and the field takes the focus', async () => {
        const { onCreate } = await open([text('kind'), text('note', { section: 'extra', required: true })])
        expect(row('note')).toBeNull()
        await save()
        expect(onCreate).not.toHaveBeenCalled()
        await waitFor(() => expect(document.activeElement).toBe(input('note')))
    })

    it('view: a collapsed section with data starts open', async () => {
        await open([text('kind'), text('note', { section: 'extra' })], {
            mode: 'view', recordId: '1', initialRecord: { id: '1', kind: 'a', note: 'hola' },
        })
        expect(row('note')).toBeTruthy()
    })

    it('long form: the tail folds, an addon widget stays, and typing moves nothing', async () => {
        const dispose = registerFieldWidget('pin-map', () => <b>mapa</b>)
        const fields = Array.from({ length: 15 }, (_, i) => text(`f${i + 1}`))
        ;(fields[13] as any).widget = 'pin-map'
        ;(fields[14] as any).widget = 'fleet.Picker'
        await open(fields, {}, undefined)
        const keys = () => [...document.querySelectorAll('[data-aby-field]')].map((e) => e.getAttribute('data-aby-field'))
        const lead = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f14', 'f15']
        expect(keys()).toEqual(lead)
        fireEvent.change(input('f1'), { target: { value: 'x' } })
        expect(keys()).toEqual(lead)
        fireEvent.click(screen.getByRole('button', { name: /Más datos/ }))
        fireEvent.change(input('f9'), { target: { value: 'y' } })
        expect(keys()).toEqual([...lead, 'f9', 'f10', 'f11', 'f12', 'f13'])
        dispose()
    })

    it('fills the phone screen with classes, never with an inline height', async () => {
        await open([text('kind')])
        const dialog = document.querySelector('[role="dialog"]') as HTMLElement
        expect(dialog.hasAttribute('data-mobile-fullscreen')).toBe(true)
        expect(dialog.className).toContain('max-md:h-dvh')
        expect(dialog.className).toContain('md:max-w-2xl')
        expect(dialog.style.maxHeight).toBe('')
    })
})
