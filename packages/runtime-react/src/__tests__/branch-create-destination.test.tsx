// @vitest-environment happy-dom
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { ApiProvider } from '../api-context'
import { BranchCreateGateProvider, type BranchCreateDestinationProps } from '../branch-create-gate'
import { DynamicRecordDialog } from '../dialogs/dynamic-record'

afterEach(cleanup)
const modal = {
    title: 'Producto', fields: [{ key: 'name', type: 'text', label: 'Nombre' }, { key: 'price', type: 'number', label: 'Precio', defaultValue: 10 }],
    translation_fields: ['name'], locales: ['es', 'en'], primary_locale: 'es',
}
function client(record?: Record<string, unknown>, meta: Record<string, unknown> = modal) {
    return {
        get: vi.fn(async (url: string) => ({
            data: { data: url === '/metadata/modal/Product' ? meta : url === '/dynamic/Product/1' ? record : {} },
        })),
        post: vi.fn(async () => ({ data: { data: { id: '1' } } })),
        put: vi.fn(async () => ({ data: { data: { id: '1' } } })),
        delete: vi.fn(async () => ({ data: {} })),
    }
}
function language() {
    const instance = i18next.createInstance()
    void instance.init({ lng: 'es', resources: { es: { translation: {} } }, react: { useSuspense: false } })
    return instance
}
const input = () => document.querySelector('[data-aby-field="name"] input') as HTMLInputElement
const changeName = (value: string) => fireEvent.change(input(), { target: { value } })
const submit = () => fireEvent.submit(document.querySelector('form')!)

it('waits for explicit choice and uses only the destination for metadata and create', async () => {
    const global = client()
    const scoped = client()
    const legacyGate = vi.fn()
    function Choose({ children }: BranchCreateDestinationProps) {
        const [selected, choose] = useState(false)
        return selected ? children({ branchId: 'north', branchName: 'Norte', currency: 'MXN', sharedWith: ['Centro'], client: scoped })
            : <button onClick={() => choose(true)}>Norte</button>
    }
    render(
        <I18nextProvider i18n={language()}>
            <ApiProvider client={global} batch={false}>
                <BranchCreateGateProvider value={{ ensureBranchForCreate: legacyGate, CreateDestination: Choose }}>
                    <DynamicRecordDialog open mode="create" model="Product" onOpenChange={() => {}} />
                </BranchCreateGateProvider>
            </ApiProvider>
        </I18nextProvider>,
    )
    expect(global.get).not.toHaveBeenCalled()
    expect(scoped.get).not.toHaveBeenCalled()
    expect(input()).toBeNull()
    fireEvent.click(screen.getByText('Norte'))
    await waitFor(() => expect(input()).toBeTruthy())
    expect(screen.getByRole('status').textContent).toContain('Norte · MXN')
    expect(screen.getByRole('status').textContent).toContain('Centro')
    expect(document.querySelector('[data-aby-field="price"] label')?.textContent).toContain('MXN')
    changeName('Café')
    fireEvent.keyDown(screen.getByRole('button', { name: 'ES' }), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'EN' }))
    expect(input().value).toBe('')
    changeName('Coffee')
    fireEvent.click(screen.getByRole('button', { name: 'ES' }))
    expect(input().value).toBe('Café')
    submit()
    await waitFor(() => expect(scoped.post).toHaveBeenCalledWith('/dynamic/Product', {
        name: 'Café', price: 10, _translation_patches: [{ field: 'name', locale: 'en', expected: null, value: 'Coffee' }],
    }))
    expect(legacyGate).not.toHaveBeenCalled()
    expect(global.get).not.toHaveBeenCalled()
    expect(global.post).not.toHaveBeenCalled()
})

it('ignores regional locales on the destination and never patches the primary locale', async () => {
    const scoped = client(undefined, { ...modal, locales: ['es-MX', 'en-US'] })
    render(
        <I18nextProvider i18n={language()}>
            <ApiProvider client={client()} batch={false}>
                <BranchCreateGateProvider value={{ ensureBranchForCreate: vi.fn(), CreateDestination: ({ children }: BranchCreateDestinationProps) => children({
                    branchId: 'north', client: scoped, primaryLocale: 'es-MX', locales: ['es-MX', 'en-US'],
                }) }}>
                    <DynamicRecordDialog open mode="create" model="Product" onOpenChange={() => {}} />
                </BranchCreateGateProvider>
            </ApiProvider>
        </I18nextProvider>,
    )
    await waitFor(() => expect(input()).toBeTruthy())
    changeName('Café')
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    changeName('Coffee')
    fireEvent.click(screen.getByRole('button', { name: 'ES' }))
    submit()
    await waitFor(() => expect(scoped.post).toHaveBeenCalledWith('/dynamic/Product', {
        name: 'Café', price: 10, _translation_patches: [{ field: 'name', locale: 'en', expected: null, value: 'Coffee' }],
    }))
    const body = (scoped.post.mock.calls[0] as unknown[])[1] as { _translation_patches: { locale: string }[] }
    expect(body._translation_patches.some(patch => patch.locale === 'es')).toBe(false)
})

it('offers no translation when the modal lacks locales, whatever the destination advertises', async () => {
    const { locales: _locales, ...withoutLocales } = modal
    const scoped = client(undefined, withoutLocales)
    render(
        <I18nextProvider i18n={language()}>
            <ApiProvider client={client()} batch={false}>
                <BranchCreateGateProvider value={{ ensureBranchForCreate: vi.fn(), CreateDestination: ({ children }: BranchCreateDestinationProps) => children({
                    branchId: 'north', client: scoped, primaryLocale: 'es-MX', locales: ['es-MX', 'en-US'],
                }) }}>
                    <DynamicRecordDialog open mode="create" model="Product" onOpenChange={() => {}} />
                </BranchCreateGateProvider>
            </ApiProvider>
        </I18nextProvider>,
    )
    await waitFor(() => expect(input()).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'EN' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'ES' })).toBeNull()
    changeName('Café')
    submit()
    await waitFor(() => expect(scoped.post).toHaveBeenCalledWith('/dynamic/Product', { name: 'Café', price: 10 }))
})

it('sends a compare-and-delete patch for an existing translation without resubmitting the full map', async () => {
    const api = client({ id: '1', name: 'Café', translations: { en: { name: 'Coffee' } } })
    render(
        <I18nextProvider i18n={language()}>
            <ApiProvider client={api} batch={false}>
                <DynamicRecordDialog open mode="edit" recordId="1" model="Product" onOpenChange={() => {}} />
            </ApiProvider>
        </I18nextProvider>,
    )
    await screen.findByRole('button', { name: 'EN' })
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(input().value).toBe('Coffee')
    changeName('')
    submit()
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/dynamic/Product/1', expect.objectContaining({
        _translation_patches: [{ field: 'name', locale: 'en', expected: 'Coffee', value: null }],
    })))
    expect(api.put.mock.calls[0]).not.toContainEqual(expect.objectContaining({ translations: expect.anything() }))
})

it('retains the submit-time stamp for a model explicitly marked legacy by the host', async () => {
    const api = client()
    const legacyGate = vi.fn().mockResolvedValue('old-branch')
    render(
        <I18nextProvider i18n={language()}>
            <ApiProvider client={api} batch={false}>
                <BranchCreateGateProvider value={{
                    ensureBranchForCreate: legacyGate,
                    CreateDestination: ({ children }) => children(null, { legacy: true }),
                }}>
                    <DynamicRecordDialog open mode="create" model="Product" onOpenChange={() => {}} />
                </BranchCreateGateProvider>
            </ApiProvider>
        </I18nextProvider>,
    )
    await waitFor(() => expect(input()).toBeTruthy())
    submit()
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/dynamic/Product', expect.objectContaining({
        branch_id: 'old-branch',
    })))
    expect(legacyGate).toHaveBeenCalledWith('Product')
})
