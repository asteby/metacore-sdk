// @vitest-environment happy-dom
//
// Data that a folded section, a wizard step or a hidden field could lose or
// block without a word.
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../dynamic-relations', () => ({ DynamicRelations: () => null }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { DynamicForm } from '../dynamic-form'
import { DynamicRecordDialog } from '../dialogs/dynamic-record'
import { ApiProvider } from '../api-context'
import { DecimalInput, parseDecimal } from '../business/decimal-input'

afterEach(cleanup)
const text = (key: string, extra = {}) => ({ key, label: key, type: 'text', ...extra }) as any
const api = { get: vi.fn(async () => ({ data: { data: { relations: [] } } })), post: vi.fn(), put: vi.fn(), delete: vi.fn() } as never
const save = () => act(async () => { fireEvent.submit(document.querySelector('form')!) })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

function form(fields: any[], props: Record<string, any> = {}) {
    const onSubmit = vi.fn()
    render(<ApiProvider client={api}><DynamicForm fields={fields} onSubmit={onSubmit} {...props} /></ApiProvider>)
    return onSubmit
}
async function dialog(fields: any[], props: Record<string, any> = {}, form_layout?: any) {
    const onCreate = vi.fn(async (_v: Record<string, any>) => undefined)
    const schema = { title: 'X', fields, form_layout }
    render(
        <ApiProvider client={api}>
            <DynamicRecordDialog open onOpenChange={() => {}} model="products" mode="create" schema={schema as any} onCreate={onCreate} {...props} />
        </ApiProvider>,
    )
    await waitFor(() => expect(document.querySelector('[data-aby-field]')).toBeTruthy())
    return onCreate
}

const steps = { mode: 'steps', sections: [{ key: 'a', title: 'Uno' }, { key: 'b', title: 'Dos' }] }
const wizard = [text('name', { section: 'a' }), text('lot', { section: 'a', org_unmet: true, required: true }), text('note', { section: 'b' })]

describe('wizard: an error in an earlier step', () => {
    it('DynamicForm goes back to it', async () => {
        const onSubmit = form(wizard, { formLayout: steps })
        click('Siguiente')
        click(/Mostrar 1/)
        await save()
        expect(onSubmit).not.toHaveBeenCalled()
        await waitFor(() => expect(document.activeElement).toBe(document.getElementById('lot')))
    })
    it('the record dialog goes back to it', async () => {
        const onCreate = await dialog(wizard, {}, steps)
        click('Siguiente')
        click(/Mostrar/)
        await save()
        expect(onCreate).not.toHaveBeenCalled()
        await waitFor(() => expect(document.activeElement).toBe(document.querySelector('[data-aby-field="lot"] input')))
    })
})

describe('DynamicForm: options that depend on another field', () => {
    const kind = text('kind')
    const mode = (extra = {}) => ({
        key: 'mode', label: 'mode', type: 'select', section: 'extra', defaultValue: 'x',
        options: [{ value: 'x', label: 'X', when: { field: 'kind', in: ['a'] } }], ...extra,
    })
    const formLayout = { sections: [{ key: 'extra', title: 'Extra', collapsed: true }] }
    it('a value no longer allowed is cleared even while its section is closed', async () => {
        const onSubmit = form([kind, mode()], { formLayout, initialValues: { kind: 'a' } })
        fireEvent.change(document.getElementById('kind')!, { target: { value: 'b' } })
        await save()
        expect(onSubmit.mock.calls[0][0]).toMatchObject({ kind: 'b', mode: '' })
    })
    it('a required select with no option left is not shown and does not block', async () => {
        const onSubmit = form([kind, mode({ required: true, section: undefined })])
        expect(document.querySelector('[data-form-field="mode"]')).toBeNull()
        await save()
        expect(onSubmit).toHaveBeenCalledTimes(1)
    })
})

describe('create: a yes/no given by code', () => {
    it('org_unmet: `true` in `defaults` shows and travels', async () => {
        const onCreate = await dialog([text('name'), { key: 'bulk', label: 'bulk', type: 'boolean', org_unmet: true }], { defaults: { bulk: true } })
        await save()
        expect(onCreate.mock.calls[0][0]).toMatchObject({ bulk: true })
    })
})

describe('DecimalInput: deleting what was there', () => {
    function Field({ emit, initial }: { emit: (n: number) => void; initial: number }) {
        const [n, setN] = useState(initial)
        return <DecimalInput aria-label="n" value={n} onValueChange={(v) => (emit(v), setN(v))} />
    }
    it('backspacing 150 to nothing never leaves 1', () => {
        const emit = vi.fn()
        render(<Field emit={emit} initial={150} />)
        const el = screen.getByLabelText('n') as HTMLInputElement
        el.focus()
        for (const v of ['15', '1', '']) fireEvent.change(el, { target: { value: v } })
        expect(el.value).toBe('')
        expect(emit).toHaveBeenLastCalledWith(150)
        fireEvent.blur(el)
        expect(el.value).toBe('150')
    })
    it.each([['1,234,567', 1234567], ['1.234.567', 1234567]])('%s is a grouped integer', (s, n) => expect(parseDecimal(s)).toBe(n))
})
