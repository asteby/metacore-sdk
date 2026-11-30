// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    cacheScope,
    peekCacheScope,
    resetCacheScopeTracking,
    setCacheScopeBranchProvider,
    setCacheScopeLanguageProvider,
    setCacheScopeProvider,
    syncCacheScope,
} from './cache-scope'
import { clearMetadataCache, useMetadataCache } from './metadata-cache'
import { loadQueryPart, resetQueryBatchCache } from './query-batch'
import type { TableMetadata } from './types'

function login(user: string, org: string, lang = 'es') {
    localStorage.setItem('auth_user', JSON.stringify({ id: user, organization_id: org }))
    localStorage.setItem('i18nextLng', lang)
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const meta = (title: string) => ({ title, actions: [{ key: 'x' }] }) as unknown as TableMetadata

function countingApi(rowId: () => string) {
    return {
        get: vi.fn(),
        put: vi.fn(),
        delete: vi.fn(),
        post: vi.fn(async () => ({
            data: { success: true, parts: { q1: { success: true, data: [{ id: rowId() }] } } },
        })),
    }
}

let branch: string | number | null | undefined
beforeEach(() => {
    vi.useRealTimers()
    branch = undefined
    setCacheScopeProvider(null)
    setCacheScopeLanguageProvider(null)
    setCacheScopeBranchProvider(null)
    localStorage.removeItem('auth_token')
    resetQueryBatchCache()
    clearMetadataCache()
    resetCacheScopeTracking()
    login('u1', 'o1')
    cacheScope()
})
afterEach(() => {
    setCacheScopeProvider(null)
    setCacheScopeBranchProvider(null)
    login('u-test', 'o-test', 'en')
})

describe('branch as part of the cache scope', () => {
    it('keeps the exact legacy format without provider or without a branch', () => {
        expect(cacheScope()).toBe('o1:u1:es')
        setCacheScopeBranchProvider(() => branch)
        for (const none of [undefined, null, '', '  ']) {
            branch = none
            expect(cacheScope()).toBe('o1:u1:es')
        }
        setCacheScopeProvider(() => ({ org: 'o1', user: 'u1', lang: 'es' }))
        expect(cacheScope()).toBe('o1:u1:es')
        // The pre-existing explicit-branch format is untouched.
        setCacheScopeProvider(() => ({ org: 'o1', user: 'u1', lang: 'es', branch: null, market: null }))
        expect(cacheScope()).toBe('o1:u1:es:branch=all:market=all')
    })

    it('adds the branch as a segment, encoded, on both read paths', () => {
        setCacheScopeBranchProvider(() => branch)
        branch = 'b:1'
        expect(cacheScope()).toBe('o1:u1:es:branch=id=b%3A1:market=legacy')
        branch = 7
        expect(cacheScope()).toBe('o1:u1:es:branch=id=7:market=legacy')
        setCacheScopeProvider(() => ({ org: 'o1', user: 'u1', lang: 'es' }))
        expect(cacheScope()).toBe('o1:u1:es:branch=id=7:market=legacy')
        // An explicit branch of the whole-scope provider wins.
        setCacheScopeProvider(() => ({ org: 'o1', user: 'u1', lang: 'es', branch: 'x' }))
        expect(cacheScope()).toBe('o1:u1:es:branch=id=x:market=legacy')
    })

    it('fails closed when the provider throws', () => {
        setCacheScopeBranchProvider(() => {
            throw new Error('boom')
        })
        expect(peekCacheScope()).toBeNull()
        setCacheScopeProvider(() => ({ org: 'o1', user: 'u1', lang: 'es' }))
        expect(peekCacheScope()).toBeNull()
    })

    it('drops metadata when the branch changes and again when it comes back', () => {
        setCacheScopeBranchProvider(() => branch)
        branch = 'A'
        syncCacheScope()
        useMetadataCache.getState().setMetadata('Product', meta('A'))
        expect(useMetadataCache.getState().getMetadata('Product')?.title).toBe('A')
        branch = 'B'
        syncCacheScope()
        expect(useMetadataCache.getState().getMetadata('Product')).toBeUndefined()
        useMetadataCache.getState().setMetadata('Product', meta('B'))
        branch = 'A'
        syncCacheScope()
        expect(useMetadataCache.getState().getMetadata('Product')).toBeUndefined()
    })

    it('accepts only strings and finite numbers; other types fail closed', () => {
        setCacheScopeBranchProvider(() => branch)
        const bad = [{ id: 'x' }, { id: 'y' }, false, true, NaN, Infinity, [], ['a'], () => 'a', Symbol('s'), BigInt(1)]
        for (const v of bad) {
            branch = v as never
            expect(peekCacheScope()).toBeNull()
        }
        branch = 0
        expect(peekCacheScope()).toBe('o1:u1:es:branch=id=0:market=legacy')
        branch = 7
        expect(peekCacheScope()).toBe('o1:u1:es:branch=id=7:market=legacy')
        branch = ' b1 '
        expect(peekCacheScope()).toBe('o1:u1:es:branch=id=b1:market=legacy')
        setCacheScopeProvider(() => ({ org: 'o1', user: 'u1', lang: 'es' }))
        branch = { id: 'x' } as never
        expect(peekCacheScope()).toBeNull()
    })

    it('mm: batch part loaded as branch A is requested again as branch B', async () => {
        setCacheScopeBranchProvider(() => branch)
        const token = 'mm:Stock?q=a'
        branch = 'A'
        const api = countingApi(() => `row-${String(branch)}`)
        expect((await loadQueryPart(api, token)).data).toEqual([{ id: 'row-A' }])
        expect((await loadQueryPart(api, token)).data).toEqual([{ id: 'row-A' }])
        expect(api.post).toHaveBeenCalledTimes(1) // memory hit within the same branch
        branch = 'B'
        expect((await loadQueryPart(api, token)).data).toEqual([{ id: 'row-B' }])
        expect(api.post).toHaveBeenCalledTimes(2)
    })

    it('an answer in flight for branch A is discarded after switching to B', async () => {
        setCacheScopeBranchProvider(() => branch)
        branch = 'A'
        let release: (body: unknown) => void = () => {}
        const gate = new Promise<unknown>((r) => (release = r))
        const api = { get: vi.fn(), put: vi.fn(), delete: vi.fn(), post: vi.fn(async () => ({ data: await gate })) }
        const outcome = loadQueryPart(api, 't:Stock?q=z').then(
            () => 'resolved',
            (e: Error) => e.message,
        )
        await sleep(30)
        expect(api.post).toHaveBeenCalledTimes(1)
        branch = 'B'
        release({ success: true, parts: { q1: { success: true, data: [{ id: 'branch-A-secret' }] } } })
        expect(await outcome).toBe('batch scope changed')
    })
})
