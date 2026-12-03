// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18next from 'i18next'
import { DynamicDateField } from '../dynamic-date-field'
import { DynamicRecordDialog } from '../dialogs/dynamic-record'
import { ApiProvider } from '../api-context'
import type { ActionFieldDef } from '../types'

afterEach(cleanup)

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

const i18n = (() => {
    const inst = i18next.createInstance()
    void inst.init({
        lng: 'es',
        fallbackLng: 'es',
        react: { useSuspense: false },
        resources: { es: { translation: {} } },
    })
    return inst
})()

const api = {
    get: vi.fn(async () => ({ data: { data: {} } })),
    post: vi.fn(async () => ({ data: { data: {} } })),
    put: vi.fn(async () => ({ data: { success: true } })),
    delete: vi.fn(async () => ({ data: { success: true } })),
} as never

const field = (over: Partial<ActionFieldDef> = {}): ActionFieldDef => ({
    key: 'preorder_release_at',
    label: 'Fecha de lanzamiento',
    type: 'date',
    ...over,
})

describe('DynamicDateField', () => {
    it('shows clear button when optional and has a value, and clears to empty string on click', () => {
        const onChange = vi.fn()
        const { container } = render(
            <DynamicDateField field={field({ required: false })} value="2026-12-20" onChange={onChange} />,
        )
        const clearBtn = container.querySelector('[data-clear-date]') as HTMLButtonElement | null
        expect(clearBtn).not.toBeNull()
        fireEvent.click(clearBtn!)
        expect(onChange).toHaveBeenCalledWith('')
    })

    it('hides clear button when field is required or empty', () => {
        const { container, rerender } = render(
            <DynamicDateField field={field({ required: true })} value="2026-12-20" onChange={() => {}} />,
        )
        expect(container.querySelector('[data-clear-date]')).toBeNull()

        rerender(<DynamicDateField field={field({ required: false })} value="" onChange={() => {}} />)
        expect(container.querySelector('[data-clear-date]')).toBeNull()
    })

    it('disables out-of-range dates via minDate/maxDate props and validation.min/max ISO strings', async () => {
        const { container } = render(
            <DynamicDateField
                field={field()}
                value="2026-12-15"
                minDate="2026-12-10"
                maxDate="2026-12-20"
                onChange={() => {}}
            />,
        )
        fireEvent.click(container.querySelector('#preorder_release_at')!)
        await waitFor(() => {
            const buttons = [...document.querySelectorAll('button')]
            const day9 = buttons.find((b) => b.textContent?.trim() === '9' && b.closest('[data-day]'))
            const day15 = buttons.find((b) => b.textContent?.trim() === '15' && b.closest('[data-day]'))
            const day21 = buttons.find((b) => b.textContent?.trim() === '21' && b.closest('[data-day]'))
            expect(day9?.disabled).toBe(true)
            expect(day15?.disabled).toBe(false)
            expect(day21?.disabled).toBe(true)
        })

        cleanup()
        const second = render(
            <DynamicDateField
                field={field({ validation: { min: '2026-12-12' as unknown as number, max: '2026-12-18' as unknown as number } })}
                value="2026-12-15"
                onChange={() => {}}
            />,
        )
        fireEvent.click(second.container.querySelector('#preorder_release_at')!)
        await waitFor(() => {
            const buttons = [...document.querySelectorAll('button')]
            const day11 = buttons.find((b) => b.textContent?.trim() === '11' && b.closest('[data-day]'))
            const day15 = buttons.find((b) => b.textContent?.trim() === '15' && b.closest('[data-day]'))
            const day19 = buttons.find((b) => b.textContent?.trim() === '19' && b.closest('[data-day]'))
            expect(day11?.disabled).toBe(true)
            expect(day15?.disabled).toBe(false)
            expect(day19?.disabled).toBe(true)
        })
    })
})

describe('DynamicRecordDialog date field clearable button', () => {
    it('shows clear button on optional date fields with a value and hides it on required date fields', async () => {
        const onUpdate = vi.fn(async () => undefined)
        const schema = {
            title: 'Variante',
            fields: [
                { key: 'restock_eta', label: 'ETA de restock', type: 'date', required: false },
                { key: 'required_date', label: 'Fecha requerida', type: 'date', required: true },
            ],
        }
        render(
            <I18nextProvider i18n={i18n}>
                <ApiProvider client={api}>
                    <DynamicRecordDialog
                        open
                        onOpenChange={() => {}}
                        mode="edit"
                        recordId="v-1"
                        model="variants"
                        schema={schema as never}
                        initialRecord={{ id: 'v-1', restock_eta: '2026-12-20', required_date: '2026-12-25' }}
                        onUpdate={onUpdate}
                    />
                </ApiProvider>
            </I18nextProvider>,
        )
        await waitFor(() => expect(screen.getByText('ETA de restock')).toBeTruthy())
        const clearButtons = document.querySelectorAll('[data-clear-date]')
        expect(clearButtons).toHaveLength(1)
        fireEvent.click(clearButtons[0]!)
        expect(document.querySelectorAll('[data-clear-date]')).toHaveLength(0)
    })
})
