// @vitest-environment happy-dom
//
// Destination gate (RFC 2026-11-28 §6):
//  - only an «alta» (placement create / replaces_create) goes through the chooser;
//  - custom forms reuse CreateDestinationBoundary + useCreateDestination;
//  - «Cambiar sucursal» confirms with a draft, aborts pending calls and drops
//    late answers of the previous destination;
//  - BranchPicker states and keyboard.
import { useEffect, useState, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (k: string, o?: any) => (o?.defaultValue ?? k).replace(/\{\{(\w+)\}\}/g, (_: string, key: string) => o?.[key] ?? ''),
        i18n: { language: 'es' },
    }),
}))

import { ActionModalDispatcher } from '../action-modal-dispatcher'
import { ApiProvider, type ApiClient } from '../api-context'
import {
    BranchCreateDestinationSummary,
    BranchCreateGateProvider,
    CreateDestinationBoundary,
    useCreateDestination,
    type BranchCreateDestination,
    type BranchCreateDestinationProps,
} from '../branch-create-gate'
import { BranchPicker } from '../branch-picker'
import type { ActionMetadata } from '@asteby/metacore-sdk'

afterEach(cleanup)

const stub = (get?: ApiClient['get']): ApiClient => ({
    get: get ?? vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    put: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({ data: {} }),
})

function Chooser({ branches, onChoose }: { branches: Record<string, ApiClient>; onChoose?: () => void }) {
    return function Choose({ children }: BranchCreateDestinationProps) {
        const [picked, setPicked] = useState<string | null>(null)
        if (picked) {
            const d: BranchCreateDestination = { branchId: picked, branchName: picked, client: branches[picked], changeable: true }
            return <>{children(d)}</>
        }
        return (
            <div>
                {Object.keys(branches).map((id) => (
                    <button key={id} onClick={() => { onChoose?.(); setPicked(id) }}>{`pick-${id}`}</button>
                ))}
            </div>
        )
    } as any
}

/** Mimics Ops: confirms the active branch by itself unless the user asked to reselect. */
function AutoChooser({ branches, active, seen }: { branches: Record<string, ApiClient>; active: string; seen?: BranchCreateDestinationProps[] }) {
    return function Choose(props: BranchCreateDestinationProps) {
        seen?.push(props)
        const [picked, setPicked] = useState<string | null>(props.reselect ? null : active)
        if (picked) return <>{props.children({ branchId: picked, branchName: picked, client: branches[picked], changeable: true })}</>
        return <div>{Object.keys(branches).map((id) => <button key={id} onClick={() => setPicked(id)}>{`pick-${id}`}</button>)}</div>
    } as any
}

function withGate(Choose: any, ui: ReactNode) {
    return (
        <ApiProvider client={stub()} batch={false}>
            <BranchCreateGateProvider value={{ ensureBranchForCreate: vi.fn(), CreateDestination: Choose }}>
                {ui}
            </BranchCreateGateProvider>
        </ApiProvider>
    )
}

const baseAction = { key: 'import', label: 'Importar', icon: 'file', fields: [{ key: 'file', label: 'Archivo', type: 'text' }] }
const dispatch = (action: Record<string, unknown>) => (
    <ActionModalDispatcher
        open
        onOpenChange={() => {}}
        action={{ ...baseAction, ...action } as unknown as ActionMetadata}
        model="product"
        endpoint="/data/product"
    />
)

describe('action gate', () => {
    it('does not ask for a destination on a toolbar action without record id', () => {
        const Choose = Chooser({ branches: { north: stub() } })
        render(withGate(Choose, dispatch({ placement: 'table' })))
        expect(screen.queryByText('pick-north')).toBeNull()
        expect(screen.getByRole('button', { name: 'Importar' })).toBeTruthy()
    })

    it.each([
        ['placement create', { placement: 'create' }],
        ['replaces_create', { placement: 'table', replaces_create: true }],
    ])('asks for a destination before an alta (%s)', (_n, action) => {
        const Choose = Chooser({ branches: { north: stub() } })
        render(withGate(Choose, dispatch(action)))
        expect(screen.getByText('pick-north')).toBeTruthy()
        expect(screen.queryByRole('button', { name: 'Importar' })).toBeNull()
        fireEvent.click(screen.getByText('pick-north'))
        expect(screen.getByRole('button', { name: 'Importar' })).toBeTruthy()
    })
})

function Form({ onData }: { onData?: (v: string) => void }) {
    const { client, destination } = useCreateDestination()
    const [text, setText] = useState('')
    useEffect(() => {
        let alive = true
        client!.get('/x').then((r) => alive && setText(String(r.data.value)), () => {})
        return () => { alive = false }
    }, [client])
    onData?.(text)
    return (
        <form>
            <BranchCreateDestinationSummary />
            <input aria-label="nombre" />
            <output data-testid="loaded">{`${destination?.branchId}:${text}`}</output>
        </form>
    )
}
const custom = (Choose: any) =>
    withGate(Choose, <CreateDestinationBoundary model="product" onCancel={() => {}}><Form /></CreateDestinationBoundary>)

describe('custom form with the exported boundary', () => {
    it('changes destination without draft and shows the chooser again', () => {
        const Choose = Chooser({ branches: { north: stub(), south: stub() } })
        render(custom(Choose))
        fireEvent.click(screen.getByText('pick-north'))
        fireEvent.click(screen.getByRole('button', { name: 'Cambiar sucursal' }))
        expect(screen.getByText('pick-south')).toBeTruthy()
        expect(screen.queryByLabelText('nombre')).toBeNull()
    })

    it('confirms before discarding a draft, and keeps it on cancel', async () => {
        const Choose = Chooser({ branches: { north: stub(), south: stub() } })
        render(custom(Choose))
        fireEvent.click(screen.getByText('pick-north'))
        fireEvent.change(screen.getByLabelText('nombre'), { target: { value: 'Café' } })
        fireEvent.click(screen.getByRole('button', { name: 'Cambiar sucursal' }))
        const dialog = await screen.findByRole('alertdialog')
        fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
        await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
        expect((screen.getByLabelText('nombre') as HTMLInputElement).value).toBe('Café')
        fireEvent.click(screen.getByRole('button', { name: 'Cambiar sucursal' }))
        await screen.findByRole('alertdialog')
        fireEvent.click(screen.getAllByRole('button', { name: 'Cambiar sucursal' }).pop()!)
        expect(await screen.findByText('pick-south')).toBeTruthy()
        expect(dialog).toBeTruthy()
    })

    it('aborts the previous destination and rejects its late reads and writes', async () => {
        let resolveRead!: (v: any) => void
        let resolveWrite!: (v: any) => void
        let readSignal: AbortSignal | undefined
        const north = stub(((_u: string, cfg: any) => {
            readSignal = cfg?.signal
            return new Promise((r) => { resolveRead = r })
        }) as ApiClient['get'])
        north.post = (() => new Promise((r) => { resolveWrite = r })) as ApiClient['post']
        const south = stub()
        const Choose = Chooser({ branches: { north, south } })
        const grabbed: { client: ApiClient | null } = { client: null }
        function Grab() {
            grabbed.client = useCreateDestination().client
            return <BranchCreateDestinationSummary />
        }
        render(withGate(Choose, <CreateDestinationBoundary model="product" onCancel={() => {}}><Grab /></CreateDestinationBoundary>))
        fireEvent.click(screen.getByText('pick-north'))
        const oldClient = grabbed.client!
        const read = oldClient.get('/x').then(() => 'resolved', (e) => e.name)
        const write = oldClient.post('/x', {}).then(() => 'resolved', (e) => e.name)
        await waitFor(() => expect(readSignal).toBeTruthy())
        fireEvent.click(screen.getByRole('button', { name: 'Cambiar sucursal' }))
        expect(readSignal!.aborted).toBe(true)
        fireEvent.click(await screen.findByText('pick-south'))
        await act(async () => { resolveRead({ data: 1 }); resolveWrite({ data: 1 }) })
        expect(await read).toBe('AbortError')
        expect(await write).toBe('AbortError')
        expect(grabbed.client).not.toBe(oldClient)
    })

    it('tells the host to reselect and announces the switch, with a host that auto-confirms the active branch', async () => {
        const seen: BranchCreateDestinationProps[] = []
        const Choose = AutoChooser({ branches: { north: stub(), south: stub() }, active: 'north', seen })
        render(custom(Choose))
        const live = () => document.querySelector('[aria-live="polite"]')!.textContent
        expect(screen.getByTestId('loaded').textContent).toContain('north')
        expect(live()).toBe('')
        expect(seen[0].reselect).toBeFalsy()
        fireEvent.click(screen.getByRole('button', { name: 'Cambiar sucursal' }))
        // not auto-confirmed: the picker is shown again
        expect(screen.getByText('pick-south')).toBeTruthy()
        expect(seen.at(-1)).toMatchObject({ reselect: true, previousBranchId: 'north' })
        expect(live()).toBe('')
        fireEvent.click(screen.getByText('pick-south'))
        await waitFor(() => expect(live()).toBe('Sucursal: south'))
        // picking the same branch again is not a switch
        fireEvent.click(screen.getByRole('button', { name: 'Cambiar sucursal' }))
        fireEvent.click(screen.getByText('pick-south'))
        await act(async () => {})
        expect(live()).toBe('Sucursal: south')
        expect(document.querySelector('[role="status"]')).toBeNull()
    })

    it('hides the change action unless the host opts in with changeable', () => {
        const Choose = function Only({ children }: BranchCreateDestinationProps) {
            return <>{children({ branchId: 'solo', client: stub() })}</>
        }
        render(custom(Choose))
        expect(screen.queryByRole('button', { name: 'Cambiar sucursal' })).toBeNull()
    })
})

const branches = [{ id: 'a', name: 'Norte' }, { id: 'b', name: 'Sur' }, { id: 'c', name: 'Centro' }]

describe('BranchPicker', () => {
    it('shows an empty state with 0 branches', () => {
        render(<BranchPicker branches={[]} onChange={() => {}} />)
        expect(screen.getByRole('status').textContent).toContain('No tienes sucursales')
    })

    it('shows a busy disabled trigger while loading', () => {
        render(<BranchPicker branches={[]} loading onChange={() => {}} />)
        const trigger = screen.getByRole('combobox')
        expect(trigger.getAttribute('aria-busy')).toBe('true')
        expect((trigger as HTMLButtonElement).disabled).toBe(true)
    })

    it('shows an error with retry', () => {
        const retry = vi.fn()
        render(<BranchPicker branches={[]} error onRetry={retry} onChange={() => {}} />)
        expect(screen.getByRole('alert')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
        expect(retry).toHaveBeenCalled()
    })

    it('renders the sole branch without choosing it', () => {
        const change = vi.fn()
        render(<BranchPicker branches={[branches[0]]} value="a" onChange={change} />)
        expect(screen.getByRole('combobox').textContent).toContain('Norte')
        expect(change).not.toHaveBeenCalled()
    })

    it('is labelled and picks with the keyboard among N branches', async () => {
        const change = vi.fn()
        Element.prototype.scrollIntoView ??= () => {}
        Element.prototype.hasPointerCapture ??= () => false
        Element.prototype.releasePointerCapture ??= () => {}
        render(<BranchPicker branches={branches} onChange={change} />)
        const trigger = screen.getByRole('combobox', { name: 'Sucursal' })
        trigger.focus()
        fireEvent.keyDown(trigger, { key: 'Enter' })
        const options = await screen.findAllByRole('option')
        expect(options).toHaveLength(3)
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
        await waitFor(() => expect(document.activeElement?.textContent).toContain('Sur'))
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
        await waitFor(() => expect(change).toHaveBeenCalledWith('b'))
    })
})
