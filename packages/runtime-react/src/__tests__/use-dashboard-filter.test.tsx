// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import {
    useDashboardFilter,
    webStorageDashboardFilter,
    type DashboardFilterStorage,
    type DashboardFilterUrlAdapter,
} from '../use-dashboard-filter'

afterEach(cleanup)

const memoryUrl = (initial = ''): DashboardFilterUrlAdapter & { search: string } => {
    const a = {
        search: initial,
        read: () => a.search,
        write: (s: string) => {
            a.search = s
        },
    }
    return a
}

describe('useDashboardFilter', () => {
    it('starts on this month with no comparison by default', () => {
        const { result } = renderHook(() => useDashboardFilter())
        expect(result.current.filter).toEqual({ preset: 'this_month', compare: 'none' })
        expect(result.current.period.from <= result.current.period.to).toBe(true)
    })

    it('uses `initial` and normalizes it', () => {
        const { result } = renderHook(() => useDashboardFilter({ preset: 'last_7_days', compare: 'previous_period', branches: ['a'] }))
        expect(result.current.filter).toEqual({ preset: 'last_7_days', compare: 'previous_period', branches: ['a'] })
        expect(result.current.period.compare).toBeDefined()
    })

    it('setFilter keeps the same object for an equal value (no spurious reload)', () => {
        const { result } = renderHook(() => useDashboardFilter({ preset: 'today' }))
        const before = result.current.filter
        act(() => result.current.setFilter({ preset: 'today', compare: 'none' }))
        expect(result.current.filter).toBe(before)
        act(() => result.current.setFilter((f) => ({ ...f, preset: 'last_30_days' })))
        expect(result.current.filter.preset).toBe('last_30_days')
    })

    it('reset returns to the initial filter', () => {
        const { result } = renderHook(() => useDashboardFilter({ preset: 'last_month' }))
        act(() => result.current.setFilter({ preset: 'today' }))
        act(() => result.current.reset())
        expect(result.current.filter.preset).toBe('last_month')
    })

    it('reads the URL first, then storage, then initial, and writes changes back', () => {
        const url = memoryUrl('?preset=last_7_days&branches=a,b&tab=x')
        const saved: DashboardFilterStorage = { load: () => ({ preset: 'today', compare: 'previous_period' }), save: vi.fn() }
        const { result } = renderHook(() => useDashboardFilter({ preset: 'this_year' }, { url, storage: saved }))
        // URL wins for what it carries; storage fills the rest (compare); initial is the base.
        expect(result.current.filter).toEqual({ preset: 'last_7_days', compare: 'previous_period', branches: ['a', 'b'] })
        // Mount reflects the restored filter in the URL and keeps unrelated params.
        expect(url.search).toContain('tab=x')
        expect(url.search).toContain('preset=last_7_days')

        act(() => result.current.setFilter({ preset: 'custom', from: '2026-01-01', to: '2026-01-31' }))
        expect(new URLSearchParams(url.search).get('from')).toBe('2026-01-01')
        expect(new URLSearchParams(url.search).get('branches')).toBeNull()
        expect(new URLSearchParams(url.search).get('tab')).toBe('x')
        expect(saved.save).toHaveBeenLastCalledWith(expect.objectContaining({ preset: 'custom' }))
    })

    it('omits the URL params when the filter equals the initial one', () => {
        const url = memoryUrl('')
        const { result } = renderHook(() => useDashboardFilter({ preset: 'last_30_days' }, { url }))
        expect(url.search).toBe('')
        act(() => result.current.setFilter({ preset: 'today' }))
        expect(url.search).toBe('preset=today')
    })

    it('syncs with window.location when url:true', () => {
        window.history.replaceState(null, '', '/dash?preset=last_month')
        const { result } = renderHook(() => useDashboardFilter(undefined, { url: true }))
        expect(result.current.filter.preset).toBe('last_month')
        act(() => result.current.setFilter({ preset: 'today', compare: 'previous_period' }))
        expect(window.location.search).toBe('?preset=today&compare=previous_period')
        window.history.replaceState(null, '', '/')
    })

    it('webStorageDashboardFilter persists and never throws', () => {
        const mem = new Map<string, string>()
        const storage = webStorageDashboardFilter('k', {
            getItem: (k) => mem.get(k) ?? null,
            setItem: (k, v) => void mem.set(k, v),
        })
        const { result } = renderHook(() => useDashboardFilter(undefined, { storage }))
        act(() => result.current.setFilter({ preset: 'last_7_days', branches: ['x'] }))
        expect(JSON.parse(mem.get('k')!)).toMatchObject({ preset: 'last_7_days', branches: ['x'] })
        const again = renderHook(() => useDashboardFilter(undefined, { storage }))
        expect(again.result.current.filter.preset).toBe('last_7_days')

        const broken = webStorageDashboardFilter('k', {
            getItem: () => {
                throw new Error('denied')
            },
            setItem: () => {
                throw new Error('denied')
            },
        })
        expect(broken.load()).toBeNull()
        expect(() => broken.save({ preset: 'today' })).not.toThrow()
        mem.set('bad', '{not json')
        expect(webStorageDashboardFilter('bad', { getItem: (k) => mem.get(k) ?? null, setItem: () => {} }).load()).toBeNull()
    })
})
