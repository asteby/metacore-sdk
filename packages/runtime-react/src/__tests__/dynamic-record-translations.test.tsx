// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18next from 'i18next'
import { DynamicRecordDialog } from '../dialogs/dynamic-record'
import { ApiProvider } from '../api-context'

vi.mock('../dynamic-relations', () => ({ DynamicRelations: ({ onChange }: { onChange: () => void }) => <button type="button" onClick={onChange}>Cambiar relación</button> }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
const i18n = i18next.createInstance()
void i18n.init({ lng: 'en', fallbackLng: 'en', react: { useSuspense: false }, resources: { en: { translation: {} } } })
const get = vi.fn(async (..._args: unknown[]) => ({ data: { data: {} } }))
const api = { get, post: vi.fn(async () => ({ data: { data: {} } })), put: vi.fn(), delete: vi.fn() } as never
const fields = [
    { key: 'name', label: 'Nombre', type: 'text', required: true, validation: 'min:3' },
    { key: 'description', label: 'Descripción', type: 'text' },
    { key: 'sku', label: 'SKU', type: 'text' },
]
const metadata = { fields, translation_fields: ['name', 'description'], locales: ['es', 'en', 'fr'], primary_locale: 'es' }
const initialRecord = { id: '1', name: 'Mesa', description: 'Madera', sku: 'A', translations: { en: { name: 'Table' }, fr: { name: 'Table FR', extra: 'keep' }, de: { name: 'Tisch' } } }
const input = (label: string) => screen.getByText(label).closest('div')!.parentElement!.querySelector('input') as HTMLInputElement
const language = () => screen.getByLabelText('Idioma de traducción') as HTMLSelectElement
const selectLanguage = (value: string) => fireEvent.change(language(), { target: { value } })
const save = () => fireEvent.click(screen.getByRole('button', { name: /Guardar|Actualizar|Crear/ }))
function open(props: Record<string, unknown> = {}) {
    return render(<I18nextProvider i18n={i18n}><ApiProvider client={api}>
        <DynamicRecordDialog open onOpenChange={() => {}} model="products" mode="edit" recordId="1" schema={metadata} initialRecord={initialRecord} {...props} />
    </ApiProvider></I18nextProvider>)
}
beforeEach(async () => { get.mockReset(); get.mockResolvedValue({ data: { data: {} } }); await i18n.changeLanguage('en') })
afterEach(cleanup)

describe('DynamicRecordDialog translations', () => {
    it('keeps drafts across languages and submits only CAS patches and common fields', async () => {
        const onUpdate = vi.fn(async () => undefined)
        open({ onUpdate })
        await waitFor(() => expect(language().value).toBe('en'))
        expect(input('Nombre').value).toBe('Table')
        fireEvent.change(input('Nombre'), { target: { value: 'Desk' } })
        fireEvent.change(input('SKU'), { target: { value: 'B' } })
        selectLanguage('fr')
        expect(input('Nombre').value).toBe('Table FR')
        fireEvent.change(input('Nombre'), { target: { value: '' } })
        selectLanguage('es')
        expect(input('Nombre').value).toBe('Mesa')
        expect(input('SKU').value).toBe('B')
        selectLanguage('en')
        expect(input('Nombre').value).toBe('Desk')
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
        const payload = (onUpdate.mock.calls[0] as unknown as [string, Record<string, unknown>])[1]
        expect(payload).toEqual({ sku: 'B', _translation_patches: [
            { locale: 'en', field: 'name', expected: 'Table', value: 'Desk' },
            { locale: 'fr', field: 'name', expected: 'Table FR', value: null },
        ] })
    })
    it('creates base values in primary locale and translations from a secondary locale', async () => {
        const onCreate = vi.fn(async () => undefined)
        open({ mode: 'create', recordId: undefined, initialRecord: undefined, onCreate })
        await waitFor(() => expect(language().value).toBe('en'))
        fireEvent.change(input('Nombre'), { target: { value: 'Table' } })
        selectLanguage('es')
        fireEvent.change(input('Nombre'), { target: { value: 'Mesa' } })
        save()
        await waitFor(() => expect(onCreate).toHaveBeenCalledOnce())
        expect((onCreate.mock.calls[0] as unknown as [Record<string, unknown>])[0]).toMatchObject({ name: 'Mesa', _translation_patches: [{ locale: 'en', field: 'name', expected: null, value: 'Table' }] })
    })
    it('loads missing translations and never guesses unknown expected values', async () => {
        get.mockResolvedValue({ data: { data: { ...initialRecord, translations: { en: { name: 'Existing' } } } } })
        open({ initialRecord: { id: '1', name: 'Mesa', description: 'Madera', sku: 'A' } })
        await waitFor(() => expect(input('Nombre').value).toBe('Existing'))
        expect(get.mock.calls.some(c => c[0] === '/dynamic/products/1')).toBe(true)
    })
    it.each([null, '{}', {}])('treats a loaded empty translations column as absent entries (%s)', async translations => {
        const onUpdate = vi.fn(async () => undefined)
        open({ onUpdate, initialRecord: { ...initialRecord, translations } })
        await waitFor(() => expect(language().value).toBe('en'))
        expect(input('Nombre').value).toBe('')
        fireEvent.change(input('Nombre'), { target: { value: 'Table' } })
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
        expect((onUpdate.mock.calls[0] as unknown as [string, Record<string, any>])[1]._translation_patches).toEqual([{ locale: 'en', field: 'name', expected: null, value: 'Table' }])
    })
    it('preserves the draft and expected value after an OPS conflict', async () => {
        const onUpdate = vi.fn(async () => { throw { response: { status: 409, data: { code: 'translation_conflict', message: 'la traducción cambió' } } } })
        open({ onUpdate })
        await waitFor(() => expect(input('Nombre').value).toBe('Table'))
        fireEvent.change(input('Nombre'), { target: { value: 'Desk' } })
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
        expect(input('Nombre').value).toBe('Desk')
        expect((onUpdate.mock.calls[0] as unknown as [string, Record<string, any>])[1]._translation_patches).toEqual([{ locale: 'en', field: 'name', expected: 'Table', value: 'Desk' }])
    })
    it('disables secondary languages when the translations column remains unavailable', async () => {
        const onUpdate = vi.fn(async () => undefined)
        get.mockResolvedValue({ data: { data: { id: '1', name: 'Mesa', description: 'Madera', sku: 'A' } } })
        open({ onUpdate, initialRecord: { id: '1', name: 'Mesa', description: 'Madera', sku: 'A' } })
        await waitFor(() => expect(language().value).toBe('es'))
        expect(language().options[1].disabled).toBe(true)
        fireEvent.change(input('SKU'), { target: { value: 'B' } })
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
        expect((onUpdate.mock.calls[0] as unknown as [string, Record<string, unknown>])[1]).toEqual({ sku: 'B' })
    })
    it('validates the primary and edited translations even when another language is selected', async () => {
        const onUpdate = vi.fn(async () => undefined)
        open({ onUpdate })
        await waitFor(() => expect(language().value).toBe('en'))
        fireEvent.change(input('Nombre'), { target: { value: 'x' } })
        selectLanguage('es')
        save()
        await waitFor(() => expect(language().value).toBe('en'))
        expect(onUpdate).not.toHaveBeenCalled()
        expect(input('Nombre').value).toBe('x')
    })
    it('does not derive a common slug from a secondary translation', async () => {
        const withSlug = { ...metadata, fields: [...fields, { key: 'slug', label: 'Slug', type: 'text', deriveFrom: { field: 'name', transform: 'slug' } }] }
        open({ schema: withSlug, mode: 'create', recordId: undefined, initialRecord: undefined })
        await waitFor(() => expect(language().value).toBe('en'))
        fireEvent.change(input('Nombre'), { target: { value: 'Dining Table' } })
        expect(input('Slug').value).toBe('')
        selectLanguage('es')
        fireEvent.change(input('Nombre'), { target: { value: 'Mesa' } })
        expect(input('Slug').value).toBe('mesa')
    })
    it('falls back to the primary locale if the panel language is not available', async () => {
        await i18n.changeLanguage('de')
        open()
        await waitFor(() => expect(language().value).toBe('es'))
        expect(input('Nombre').value).toBe('Mesa')
    })
    it.each([
        ['en-US', metadata, 'en'],
        ['EN_us', metadata, 'en'],
        ['es', { ...metadata, locales: ['en-US', 'es-MX', 'fr-FR'], primary_locale: 'en-US' }, 'es-MX'],
        ['es-AR', { ...metadata, locales: ['en-US', 'es-MX', 'fr-FR'], primary_locale: 'en-US' }, 'es-MX'],
        ['es-MX', { ...metadata, locales: ['es-ES', 'es-MX', 'en-US'], primary_locale: 'es-ES' }, 'es-MX'],
        ['es', { ...metadata, locales: ['es-ES', 'es-MX', 'en-US'], primary_locale: 'es-ES' }, 'es-ES'],
    ])('selects the best supported locale for panel %s', async (panel, schema, expected) => {
        await i18n.changeLanguage(panel)
        open({ schema, mode: 'create', recordId: undefined, initialRecord: undefined })
        await waitFor(() => expect(language().value).toBe(expected))
    })
    it('creates and edits using the exact complete locale keys supplied by metadata', async () => {
        const schema = { ...metadata, locales: ['es-MX', 'en-US', 'fr-CA'], primary_locale: 'es-MX' }
        const onCreate = vi.fn(async () => undefined)
        const mounted = open({ schema, mode: 'create', recordId: undefined, initialRecord: undefined, onCreate })
        await waitFor(() => expect(language().value).toBe('en-US'))
        fireEvent.change(input('Nombre'), { target: { value: 'Table' } })
        selectLanguage('fr-CA')
        fireEvent.change(input('Nombre'), { target: { value: 'Bureau' } })
        selectLanguage('es-MX')
        fireEvent.change(input('Nombre'), { target: { value: 'Mesa' } })
        save()
        await waitFor(() => expect(onCreate).toHaveBeenCalledOnce())
        expect((onCreate.mock.calls[0] as unknown as [Record<string, unknown>])[0]).toMatchObject({ name: 'Mesa', _translation_patches: [
            { locale: 'en-US', field: 'name', expected: null, value: 'Table' },
            { locale: 'fr-CA', field: 'name', expected: null, value: 'Bureau' },
        ] })
        mounted.unmount()
        const onUpdate = vi.fn(async () => undefined)
        open({ schema, onUpdate, initialRecord: { ...initialRecord, translations: { 'en-US': { name: 'Table' }, 'fr-CA': { name: 'Bureau' } } } })
        await waitFor(() => expect(language().value).toBe('en-US'))
        fireEvent.change(input('Nombre'), { target: { value: 'Desk' } })
        selectLanguage('fr-CA')
        fireEvent.change(input('Nombre'), { target: { value: '' } })
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
        expect((onUpdate.mock.calls[0] as unknown as [string, Record<string, unknown>])[1]).toMatchObject({ _translation_patches: [
            { locale: 'en-US', field: 'name', expected: 'Table', value: 'Desk' },
            { locale: 'fr-CA', field: 'name', expected: 'Bureau', value: null },
        ] })
    })
    it('waits for the individual GET before applying an initial proposal', async () => {
        let resolveRecord!: (value: { data: { data: typeof initialRecord } }) => void
        const pending = new Promise<{ data: { data: typeof initialRecord } }>(resolve => { resolveRecord = resolve })
        get.mockImplementation(async (url: unknown) => url === '/dynamic/products/1' ? pending : { data: { data: {} } })
        const onUpdate = vi.fn(async () => undefined)
        open({ initialRecord: { id: '1', name: 'Mesa', sku: 'A' }, onUpdate, initialProposal: { patch: { name: 'Proposed' }, apply: 'auto' } })
        await waitFor(() => expect(get.mock.calls.some(c => c[0] === '/dynamic/products/1')).toBe(true))
        expect(screen.queryByLabelText('Idioma de traducción')).toBeNull()
        await act(async () => { resolveRecord({ data: { data: initialRecord } }); await pending })
        await waitFor(() => expect(input('Nombre').value).toBe('Proposed'))
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
        expect((onUpdate.mock.calls[0] as unknown as [string, Record<string, any>])[1]._translation_patches).toEqual([{ locale: 'en', field: 'name', expected: 'Table', value: 'Proposed' }])
    })
    it('keeps drafts when a parent rerenders with equivalent metadata', async () => {
        const onUpdate = vi.fn(async () => undefined)
        const props = { onUpdate, ensureFields: [{ key: 'sku', label: 'SKU', type: 'text' }] }
        const mounted = open(props)
        await waitFor(() => expect(input('Nombre').value).toBe('Table'))
        fireEvent.change(input('Nombre'), { target: { value: 'Draft' } })
        mounted.rerender(<I18nextProvider i18n={i18n}><ApiProvider client={api}>
            <DynamicRecordDialog open onOpenChange={() => {}} model="products" mode="edit" recordId="1" schema={{ ...metadata, fields: fields.map(f => ({ ...f })) }} initialRecord={initialRecord} onUpdate={onUpdate} ensureFields={[{ key: 'sku', label: 'SKU', type: 'text' }]} />
        </ApiProvider></I18nextProvider>)
        await waitFor(() => expect(input('Nombre').value).toBe('Draft'))
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
        expect((onUpdate.mock.calls[0] as unknown as [string, Record<string, any>])[1]._translation_patches).toEqual([{ locale: 'en', field: 'name', expected: 'Table', value: 'Draft' }])
    })
    it('keeps translated and common drafts during an asynchronous child-triggered parent refresh', async () => {
        let resolveRecord!: (value: { data: { data: typeof initialRecord } }) => void
        const pending = new Promise<{ data: { data: typeof initialRecord } }>(resolve => { resolveRecord = resolve })
        get.mockImplementation(async (url: unknown) => {
            if (url === '/metadata/table/products') return { data: { data: { relations: [{ name: 'lines', embed: true, kind: 'one_to_many' }] } } }
            return url === '/dynamic/products/1' ? pending : { data: { data: {} } }
        })
        const onUpdate = vi.fn(async () => undefined)
        open({ onUpdate })
        await waitFor(() => expect(input('Nombre').value).toBe('Table'))
        fireEvent.change(input('Nombre'), { target: { value: 'Draft' } })
        fireEvent.change(input('SKU'), { target: { value: 'Changed' } })
        fireEvent.click(await screen.findByRole('button', { name: 'Cambiar relación' }))
        await act(async () => { resolveRecord({ data: { data: { ...initialRecord, name: 'Remote', sku: 'Server' } } }); await pending })
        expect(input('Nombre').value).toBe('Draft')
        expect(input('SKU').value).toBe('Changed')
        selectLanguage('es')
        expect(input('Nombre').value).toBe('Mesa')
        selectLanguage('en')
        save()
        await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
        const payload = (onUpdate.mock.calls[0] as unknown as [string, Record<string, any>])[1]
        expect(payload.sku).toBe('Changed')
        expect(payload._translation_patches).toEqual([{ locale: 'en', field: 'name', expected: 'Table', value: 'Draft' }])
    })
    it('keeps the old behavior without complete multilingual metadata', async () => {
        open({ schema: { fields } })
        await waitFor(() => expect(input('Nombre').value).toBe('Mesa'))
        expect(screen.queryByLabelText('Idioma de traducción')).toBeNull()
    })
})
