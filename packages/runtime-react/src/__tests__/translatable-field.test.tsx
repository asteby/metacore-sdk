// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { ApiProvider } from '../api-context'
import { DynamicRecordDialog } from '../dialogs/dynamic-record'
import { parseTranslationConflict } from '../translatable'

afterEach(cleanup)

const modal = {
    title: 'Producto',
    fields: [
        { key: 'name', type: 'text', label: 'Nombre', required: true },
        { key: 'note', type: 'text', label: 'Nota' },
    ],
    translation_fields: ['name', 'note'], locales: ['es', 'en'], primary_locale: 'es',
}

function client(record?: Record<string, unknown>, failure?: unknown) {
    const fail = vi.fn(async () => { throw failure })
    return {
        get: vi.fn(async (url: string) => ({
            data: { data: url === '/metadata/modal/Product' ? modal : url === '/dynamic/Product/1' ? record : {} },
        })),
        post: vi.fn(async () => ({ data: { data: { id: '1' } } })),
        put: failure ? fail : vi.fn(async () => ({ data: { data: { id: '1' } } })),
        delete: vi.fn(async () => ({ data: {} })),
    }
}
function language() {
    const instance = i18next.createInstance()
    void instance.init({ lng: 'es', resources: { es: { translation: {} } }, react: { useSuspense: false } })
    return instance
}
function open(api: ReturnType<typeof client>, mode: 'create' | 'edit' = 'edit') {
    render(
        <I18nextProvider i18n={language()}>
            <ApiProvider client={api} batch={false}>
                <DynamicRecordDialog open mode={mode} recordId={mode === 'edit' ? '1' : undefined} model="Product" onOpenChange={() => {}} />
            </ApiProvider>
        </I18nextProvider>,
    )
}
const input = (key = 'name') => document.querySelector(`[data-aby-field="${key}"] input`) as HTMLInputElement
const change = (value: string, key = 'name') => fireEvent.change(input(key), { target: { value } })
const submit = () => fireEvent.submit(document.querySelector('form')!)
const group = (key = 'name') => document.querySelector(`[data-aby-field="${key}"] [role="radiogroup"]`) as HTMLElement
const radio = (key: string, name: string) => Array.from(group(key).querySelectorAll("[role=\"radio\"]")).find(el => el.textContent === name) as HTMLElement
const stored = { id: '1', name: 'Café', note: 'Nota', translations: { en: { name: 'Coffee' } } }

it('puts the switch to the right of the label as one tab stop with arrows and Home/End', async () => {
    open(client(stored))
    await waitFor(() => expect(group()).toBeTruthy())
    const header = group().parentElement!
    expect(header.firstElementChild!.tagName).toBe('LABEL')
    expect(header.lastElementChild).toBe(group())
    expect(group().getAttribute('aria-label')).toContain('Nombre')
    const tabbable = Array.from(group().querySelectorAll('[role="radio"]')).filter(el => (el as HTMLElement).tabIndex === 0)
    expect(tabbable).toHaveLength(1)
    expect(tabbable[0].textContent).toBe('ES')
    fireEvent.keyDown(radio('name', 'ES'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(radio('name', 'EN'))
    expect(radio('name', 'EN').getAttribute('aria-checked')).toBe('true')
    expect(input().value).toBe('Coffee')
    fireEvent.keyDown(radio('name', 'EN'), { key: 'Home' })
    expect(document.activeElement).toBe(radio('name', 'ES'))
    fireEvent.keyDown(radio('name', 'ES'), { key: 'End' })
    expect(document.activeElement).toBe(radio('name', 'EN'))
})

it('keeps the draft while switching and tells untouched, edited and cleared translations apart', async () => {
    const api = client(stored)
    open(api)
    await waitFor(() => expect(input()).toBeTruthy())
    // Nothing touched: no patch at all.
    submit()
    await waitFor(() => expect(api.put).toHaveBeenCalled())
    expect((api.put.mock.calls[0] as unknown[])[1]).not.toHaveProperty('_translation_patches')
    cleanup()

    const edited = client(stored)
    open(edited)
    await waitFor(() => expect(input()).toBeTruthy())
    fireEvent.click(radio('name', 'EN'))
    change('Coffee!')
    fireEvent.click(radio('name', 'ES'))
    expect(input().value).toBe('Café')
    fireEvent.click(radio('name', 'EN'))
    expect(input().value).toBe('Coffee!')
    // Editing back to the stored text drops the patch again.
    change('Coffee')
    submit()
    await waitFor(() => expect(edited.put).toHaveBeenCalled())
    expect((edited.put.mock.calls[0] as unknown[])[1]).not.toHaveProperty('_translation_patches')
    cleanup()

    const cleared = client(stored)
    open(cleared)
    await waitFor(() => expect(input()).toBeTruthy())
    fireEvent.click(radio('name', 'EN'))
    change('Coffee!')
    fireEvent.click(radio('note', 'EN'))
    change('', 'name')
    submit()
    await waitFor(() => expect(cleared.put).toHaveBeenCalledWith('/dynamic/Product/1', expect.objectContaining({
        _translation_patches: [{ field: 'name', locale: 'en', expected: 'Coffee', value: null }],
    })))
})

it('jumps to the source language when its own validation fails', async () => {
    const api = client(stored)
    open(api)
    await waitFor(() => expect(input()).toBeTruthy())
    change('')
    fireEvent.click(radio('name', 'EN'))
    submit()
    await waitFor(() => expect(radio('name', 'ES').getAttribute('aria-checked')).toBe('true'))
    expect(api.put).not.toHaveBeenCalled()
})

it('jumps to the secondary language named by a server validation error', async () => {
    const failure = { response: { status: 422, data: { success: false, errors: { 'translations.en.name': ['too long'] } } } }
    const api = client(stored, failure)
    open(api)
    await waitFor(() => expect(input()).toBeTruthy())
    fireEvent.click(radio('name', 'EN'))
    change('Coffee!')
    fireEvent.click(radio('name', 'ES'))
    submit()
    await waitFor(() => expect(radio('name', 'EN').getAttribute('aria-checked')).toBe('true'))
    expect(input().value).toBe('Coffee!')
    expect(document.querySelector('[data-aby-field="name"] p.text-destructive')).toBeTruthy()
})

it('on a 409 translation_conflict focuses the field and language and keeps the operator text', async () => {
    const failure = { response: { status: 409, data: { code: 'translation_conflict', field: 'note', locale: 'en', current: 'Someone else' } } }
    const api = client(stored, failure)
    open(api)
    await waitFor(() => expect(input()).toBeTruthy())
    fireEvent.click(radio('note', 'EN'))
    change('My note', 'note')
    fireEvent.click(radio('note', 'ES'))
    submit()
    await waitFor(() => expect(radio('note', 'EN').getAttribute('aria-checked')).toBe('true'))
    expect(input('note').value).toBe('My note')
    expect(document.querySelector('[data-aby-field="note"] p.text-destructive')?.textContent).toContain('traducción')
    // A second save is an explicit overwrite against the value the server reported.
    submit()
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2))
    expect((api.put.mock.calls[1] as unknown[])[1]).toEqual(expect.objectContaining({
        _translation_patches: [{ field: 'note', locale: 'en', expected: 'Someone else', value: 'My note' }],
    }))
})

it('keeps the rebased expected when the operator edits again after a 409', async () => {
    const failure = { response: { status: 409, data: { code: 'translation_conflict', field: 'note', locale: 'en', current: 'Someone else' } } }
    const api = client(stored, failure)
    open(api)
    await waitFor(() => expect(input()).toBeTruthy())
    fireEvent.click(radio('note', 'EN'))
    change('My note', 'note')
    submit()
    await waitFor(() => expect(document.querySelector('[data-aby-field="note"] p.text-destructive')).toBeTruthy())
    // The competing value is shown to the operator.
    expect(document.querySelector('[data-aby-field="note"] p.text-destructive')?.textContent).toContain('Someone else')
    change('My note, edited', 'note')
    submit()
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2))
    expect((api.put.mock.calls[1] as unknown[])[1]).toEqual(expect.objectContaining({
        _translation_patches: [{ field: 'note', locale: 'en', expected: 'Someone else', value: 'My note, edited' }],
    }))
})

it('creates with drafts per language and no stored translations', async () => {
    const api = client()
    open(api, 'create')
    await waitFor(() => expect(input()).toBeTruthy())
    change('Café')
    fireEvent.click(radio('name', 'EN'))
    expect(input().value).toBe('')
    change('Coffee')
    submit()
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/dynamic/Product', expect.objectContaining({
        name: 'Café', _translation_patches: [{ field: 'name', locale: 'en', expected: null, value: 'Coffee' }],
    })))
})

it('parses conflicts out of axios errors and envelopes, and ignores other errors', () => {
    const body = { code: 'translation_conflict', field: 'name', locale: 'en' }
    expect(parseTranslationConflict({ response: { status: 409, data: body } })).toEqual({ field: 'name', locale: 'en' })
    expect(parseTranslationConflict({ error: 'translation_conflict', details: { field: 'name', locale: 'en', current: null } }))
        .toEqual({ field: 'name', locale: 'en', current: null })
    expect(parseTranslationConflict({ response: { status: 409, data: { code: 'revision_conflict' } } })).toBeNull()
    expect(parseTranslationConflict({ code: 'translation_conflict' })).toBeNull()
    expect(parseTranslationConflict(undefined)).toBeNull()
})
