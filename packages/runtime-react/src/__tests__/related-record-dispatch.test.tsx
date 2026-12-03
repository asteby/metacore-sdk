// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiProvider } from '../api-context'
import { useDynamicRowActions } from '../dynamic-row-actions'
import type { TableMetadata } from '../types'
import type { ReactNode } from 'react'

const navigate = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
const api = { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }
const metadata = { actions: [], relatedRecordActions: [{ key: 'related_record_product_id', type: 'related_record', label: 'Open', targets: [
    { field: 'variant_id', model: 'ProductVariant', canRead: true },
    { field: 'product_id', model: 'Product', canRead: true },
] }] } as unknown as TableMetadata

describe('related row action dispatch', () => {
    it('does not replace a host action with a colliding related-record key', async () => {
        navigate.mockClear()
        const onAction = vi.fn()
        const collision = { ...metadata, actions: [{ key: 'related_record_product_id', type: 'custom' }] } as unknown as TableMetadata
        const { result } = renderHook(() => useDynamicRowActions({ model: 'Stock', metadata: collision, onAction, onRefresh: vi.fn() }), {
            wrapper: ({ children }: { children: ReactNode }) => <ApiProvider client={api as never}>{children}</ApiProvider>,
        })
        await act(async () => result.current.handleInternalAction('related_record_product_id', { product_id: 'p1', variant_id: 'v1' }))
        expect(onAction).toHaveBeenCalledOnce()
        expect(navigate).not.toHaveBeenCalled()
    })
    it('only navigates to the authorized selected destination and never mutates stock', async () => {
        navigate.mockClear()
        const { result } = renderHook(() => useDynamicRowActions({ model: 'Stock', metadata, onRefresh: vi.fn() }), {
            wrapper: ({ children }: { children: ReactNode }) => <ApiProvider client={api as never}>{children}</ApiProvider>,
        })
        await act(async () => result.current.handleInternalAction('related_record_product_id', { product_id: 'p1', variant_id: 'v1' }))
        expect(navigate).toHaveBeenCalledWith({ to: '/m/$model/$id', params: { model: 'ProductVariant', id: 'v1' } })
        await act(async () => result.current.handleInternalAction('related_record_product_id', { product_id: 'p1', variant_id: null }))
        expect(navigate).toHaveBeenLastCalledWith({ to: '/m/$model/$id', params: { model: 'Product', id: 'p1' } })
        await act(async () => result.current.handleInternalAction('related_record_product_id', { product_id: 'p1' }))
        expect(navigate).toHaveBeenCalledTimes(2)
        expect(api.post).not.toHaveBeenCalled()
        expect(api.put).not.toHaveBeenCalled()
        expect(api.delete).not.toHaveBeenCalled()
    })
})
