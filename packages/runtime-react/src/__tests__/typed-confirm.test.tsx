// @vitest-environment happy-dom
//
// Confirmación tipada (manifest v3 `confirm_typed` + `tone: danger`):
//  - el botón de confirmar sigue deshabilitado hasta que lo tecleado coincide
//    con el valor del registro (mismo criterio del servidor: trim + exacto);
//  - lo tecleado viaja como `confirm_text`;
//  - tone danger = botón destructivo + icono de advertencia;
//  - teclado: foco inicial en el input, Enter confirma solo si coincide,
//    Escape cancela; textos es-MX / en-US.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'

const lang = { current: 'es-MX' }
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (k: string, o?: any) => o?.defaultValue ?? k,
        i18n: { language: lang.current, isInitialized: true, exists: () => false, t: (k: string) => k },
    }),
}))

import { ActionModalDispatcher } from '../action-modal-dispatcher'
import { ApiProvider, type ApiClient } from '../api-context'
import {
    CONFIRM_TEXT_KEY,
    confirmTypedField,
    isDangerTone,
    typedConfirmExpected,
    typedConfirmMatches,
} from '../typed-confirm'
import type { ActionMetadata } from '@asteby/metacore-sdk'

beforeEach(() => {
    lang.current = 'es-MX'
})
afterEach(cleanup)

const LICENSE = 'lic_8f3a'

function makeAction(extra: Record<string, unknown> = {}): ActionMetadata {
    return {
        key: 'revoke',
        label: 'Revocar',
        icon: 'ban',
        confirm: true,
        confirmMessage: 'Se revoca la licencia.',
        confirmTyped: { field: 'license_id' },
        tone: 'danger',
        ...extra,
    } as unknown as ActionMetadata
}

function setup(action: ActionMetadata, record: Record<string, unknown> = { id: '7', license_id: LICENSE }) {
    const post = vi.fn().mockResolvedValue({ data: { success: true } })
    const api = { get: vi.fn().mockResolvedValue({ data: {} }), post } as unknown as ApiClient
    const onOpenChange = vi.fn()
    const onSuccess = vi.fn()
    render(
        <ApiProvider client={api}>
            <ActionModalDispatcher
                open
                onOpenChange={onOpenChange}
                action={action}
                model="license"
                record={record as any}
                endpoint="/data/license"
                onSuccess={onSuccess}
            />
        </ApiProvider>,
    )
    return { post, onOpenChange, onSuccess }
}

const confirmBtn = () => screen.getByRole('button', { name: 'Revocar' }) as HTMLButtonElement
const input = () => screen.getByTestId('typed-confirm-input') as HTMLInputElement
const type = (v: string) => fireEvent.change(input(), { target: { value: v } })

describe('helpers', () => {
    it('lee confirmTyped.field (camel y snake) y el valor del registro', () => {
        expect(confirmTypedField({ confirmTyped: { field: 'license_id' } })).toBe('license_id')
        expect(confirmTypedField({ confirm_typed: { field: 'id' } })).toBe('id')
        expect(confirmTypedField({ confirmTyped: { field: ' ' } })).toBeNull()
        expect(confirmTypedField({})).toBeNull()
        expect(typedConfirmExpected({ confirmTyped: { field: 'n' } }, { n: 42 })).toBe('42')
        expect(typedConfirmExpected({ confirmTyped: { field: 'n' } }, { n: '' })).toBeNull()
        expect(typedConfirmExpected({ confirmTyped: { field: 'n' } }, {})).toBeNull()
        expect(isDangerTone({ tone: 'danger' })).toBe(true)
        expect(isDangerTone({ tone: 'default' })).toBe(false)
    })
    it('coincide como el servidor: recorta extremos, resto exacto y sensible a mayúsculas', () => {
        expect(typedConfirmMatches('  abc ', 'abc')).toBe(true)
        expect(typedConfirmMatches('ABC', 'abc')).toBe(false)
        expect(typedConfirmMatches('ab', 'abc')).toBe(false)
        expect(typedConfirmMatches('', '')).toBe(false)
        expect(typedConfirmMatches('x', null)).toBe(false)
        expect(CONFIRM_TEXT_KEY).toBe('confirm_text')
    })
})

describe('confirmación tipada (acción de solo confirmar)', () => {
    it('deshabilita el botón hasta que coincide EXACTAMENTE y no ejecuta antes', async () => {
        const { post } = setup(makeAction())
        expect(confirmBtn().disabled).toBe(true)
        type('lic_8f3')
        expect(confirmBtn().disabled).toBe(true)
        type('LIC_8F3A')
        expect(confirmBtn().disabled).toBe(true)
        fireEvent.click(confirmBtn())
        expect(post).not.toHaveBeenCalled()
        type(LICENSE)
        expect(confirmBtn().disabled).toBe(false)
    })

    it('envía confirm_text en el payload', async () => {
        const { post, onSuccess } = setup(makeAction())
        type(`  ${LICENSE} `)
        fireEvent.click(confirmBtn())
        await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
        const [url, body] = post.mock.calls[0]
        expect(url).toContain('/7/action/revoke')
        expect(body).toMatchObject({ confirm_text: LICENSE })
        await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    })

    it('tone danger: icono de advertencia y botón destructivo', () => {
        setup(makeAction())
        expect(screen.getByTestId('typed-confirm-danger')).toBeTruthy()
        expect(confirmBtn().className).toMatch(/bg-destructive/)
    })

    it('sin tone danger no pinta advertencia ni destructivo, pero sigue exigiendo el texto', () => {
        setup(makeAction({ tone: undefined }))
        expect(screen.queryByTestId('typed-confirm-danger')).toBeNull()
        expect(confirmBtn().className).not.toMatch(/bg-destructive/)
        expect(confirmBtn().disabled).toBe(true)
    })

    it('confirmTyped sin confirm ni mensaje igual abre el diálogo de confirmación', () => {
        setup(makeAction({ confirm: false, confirmMessage: undefined }))
        expect(input()).toBeTruthy()
    })

    it('accesibilidad: label asociado, aria-describedby y foco inicial en el input', async () => {
        setup(makeAction())
        const el = input()
        expect(screen.getByLabelText(new RegExp(LICENSE))).toBe(el)
        const hint = document.getElementById(el.getAttribute('aria-describedby')!)
        expect(hint?.textContent).toMatch(/exactamente/)
        await waitFor(() => expect(document.activeElement).toBe(el))
    })

    it('Enter confirma solo si coincide', async () => {
        const { post } = setup(makeAction())
        type('mal')
        fireEvent.keyDown(input(), { key: 'Enter' })
        expect(post).not.toHaveBeenCalled()
        type(LICENSE)
        fireEvent.keyDown(input(), { key: 'Enter' })
        await waitFor(() => expect(post).toHaveBeenCalled())
        expect(post.mock.calls[0][1]).toMatchObject({ confirm_text: LICENSE })
    })

    it('Escape cancela sin ejecutar', () => {
        const { post, onOpenChange } = setup(makeAction())
        type(LICENSE)
        fireEvent.keyDown(input(), { key: 'Escape' })
        expect(onOpenChange).toHaveBeenCalledWith(false)
        expect(post).not.toHaveBeenCalled()
    })

    it('registro sin valor para confirmar: bloquea (falla cerrado) y avisa', () => {
        const { post } = setup(makeAction(), { id: '7' })
        expect(screen.getByRole('alert').textContent).toMatch(/no tiene un valor/)
        expect(confirmBtn().disabled).toBe(true)
        fireEvent.click(confirmBtn())
        expect(post).not.toHaveBeenCalled()
    })

    it('textos es-MX y en-US', () => {
        setup(makeAction())
        expect(screen.getByText(/Para confirmar, escribe/)).toBeTruthy()
        cleanup()
        lang.current = 'en-US'
        setup(makeAction())
        expect(screen.getByText(/To confirm, type/)).toBeTruthy()
        expect(screen.getByText('Dangerous action')).toBeTruthy()
    })

    it('una acción sin confirm_typed no cambia: sin input y sin confirm_text', async () => {
        const { post } = setup(makeAction({ confirmTyped: undefined, tone: undefined }))
        expect(screen.queryByTestId('typed-confirm-input')).toBeNull()
        fireEvent.click(confirmBtn())
        await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
        expect(post.mock.calls[0][1]).not.toHaveProperty('confirm_text')
    })
})

describe('confirmación tipada (formulario con campos, p. ej. revoke)', () => {
    const withFields = () =>
        makeAction({ fields: [{ key: 'reason', label: 'Motivo', type: 'text' }] })

    it('bloquea el envío hasta coincidir y manda campos + confirm_text', async () => {
        const { post } = setup(withFields())
        fireEvent.change(document.getElementById('reason')!, { target: { value: 'impago' } })
        expect(confirmBtn().disabled).toBe(true)
        type(LICENSE)
        expect(confirmBtn().disabled).toBe(false)
        expect(confirmBtn().className).toMatch(/destructive/)
        fireEvent.click(confirmBtn())
        await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
        expect(post.mock.calls[0][1]).toMatchObject({ reason: 'impago', confirm_text: LICENSE })
    })
})
